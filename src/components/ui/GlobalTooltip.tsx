import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

interface TooltipSnapshot {
  text: string;
  isDark: boolean;
  isLiquid: boolean;
  accentColor: string;
  anchorRect: {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
  };
  pointerX: number;
  seq: number;
}

const TOOLTIP_ID = "wdi-global-tooltip";
const SHOW_DELAY_MS = 300;
const WARM_WINDOW_MS = 450;
const VIEWPORT_PAD_PX = 8;
const ANCHOR_GAP_PX = 8;
const WIDE_ANCHOR_PX = 180;

function readTooltipTheme(el: Element): {
  isDark: boolean;
  isLiquid: boolean;
  accentColor: string;
} {
  const surfaceEl = el.closest(".wdi-surface-dark, .wdi-surface-light");
  const isDark = surfaceEl
    ? surfaceEl.classList.contains("wdi-surface-dark")
    : document.documentElement.classList.contains("dark");
  const isLiquid = surfaceEl
    ? surfaceEl.classList.contains("wdi-surface-liquid")
    : false;
  const computedAccent = window
    .getComputedStyle(el)
    .getPropertyValue("--wdi-accent")
    .trim();
  return {
    isDark,
    isLiquid,
    accentColor: computedAccent || "#0ea5e9",
  };
}

function isElementDisabled(el: Element): boolean {
  try {
    return el.matches(":disabled");
  } catch {
    return false;
  }
}

function readParkedOrTitle(el: Element): string {
  if (el.hasAttribute("data-wdi-tooltip")) {
    return el.getAttribute("data-wdi-tooltip") ?? "";
  }
  return el.getAttribute("title") ?? "";
}

/**
 * Intercetta tutti gli attributi `title` dell'app e li renderizza come
 * pillola flottante nello stile della notifica HUD (Volume/Luminosità),
 * seguendo il tema effettivo della superficie (chiaro/scuro/liquid glass + accento)
 * anziché i tooltip nativi del sistema operativo.
 */
export const GlobalTooltip: React.FC = () => {
  const [tooltip, setTooltip] = useState<TooltipSnapshot | null>(null);
  const [coords, setCoords] = useState<{ left: number; top: number } | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);

  const activeElRef = useRef<Element | null>(null);
  const describedElRef = useRef<Element | null>(null);
  const isShowingRef = useRef<boolean>(false);
  const parkedRef = useRef<Map<Element, string>>(new Map());
  const titleObserverRef = useRef<MutationObserver | null>(null);
  const domObserverRef = useRef<MutationObserver | null>(null);
  const showTimerRef = useRef<number | null>(null);
  const lastHiddenAtRef = useRef<number>(0);
  const pointerXRef = useRef<number>(0);
  const seqRef = useRef<number>(0);

  useEffect(() => {
    const clearShowTimer = () => {
      if (showTimerRef.current !== null) {
        window.clearTimeout(showTimerRef.current);
        showTimerRef.current = null;
      }
    };

    const disconnectObservers = () => {
      if (titleObserverRef.current) {
        titleObserverRef.current.disconnect();
        titleObserverRef.current = null;
      }
      if (domObserverRef.current) {
        domObserverRef.current.disconnect();
        domObserverRef.current = null;
      }
    };

    const recordHidden = () => {
      if (isShowingRef.current) {
        isShowingRef.current = false;
        lastHiddenAtRef.current = Date.now();
      }
    };

    const detachAriaDescribedBy = () => {
      const prevEl = describedElRef.current;
      describedElRef.current = null;
      if (!prevEl || !prevEl.isConnected) return;
      const current = prevEl.getAttribute("aria-describedby")?.trim() ?? "";
      if (!current) return;
      const next = current
        .split(/\s+/)
        .filter((token) => token !== TOOLTIP_ID);
      if (next.length > 0) {
        prevEl.setAttribute("aria-describedby", next.join(" "));
      } else {
        prevEl.removeAttribute("aria-describedby");
      }
    };

    const attachAriaDescribedBy = (el: Element) => {
      if (describedElRef.current === el) return;
      detachAriaDescribedBy();
      const current = el.getAttribute("aria-describedby")?.trim() ?? "";
      const tokens = current ? current.split(/\s+/) : [];
      if (!tokens.includes(TOOLTIP_ID)) {
        tokens.push(TOOLTIP_ID);
        el.setAttribute("aria-describedby", tokens.join(" "));
      }
      describedElRef.current = el;
    };

    const restoreParkedTitles = (keepFor?: Element | null) => {
      const keepSet = new Set<Element>();
      let cur: Element | null = keepFor ?? null;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        keepSet.add(cur);
        cur = cur.parentElement;
      }

      for (const [el, saved] of Array.from(parkedRef.current.entries())) {
        if (keepSet.has(el)) continue;
        parkedRef.current.delete(el);
        if (!el.isConnected) continue;
        const liveTitle = el.getAttribute("title");
        if (liveTitle === "" && el.hasAttribute("data-wdi-tooltip")) {
          el.setAttribute("title", saved);
        }
        el.removeAttribute("data-wdi-tooltip");
      }
    };

    const parkTitleChain = (el: Element) => {
      let cur: Element | null = el;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        if (cur.hasAttribute("title")) {
          const val = cur.getAttribute("title") ?? "";
          if (!parkedRef.current.has(cur) || val !== "") {
            parkedRef.current.set(cur, val);
            cur.setAttribute("data-wdi-tooltip", val);
            cur.setAttribute("title", "");
          }
        }
        cur = cur.parentElement;
      }
    };

    const hideTooltip = (restoreAll: boolean) => {
      clearShowTimer();
      recordHidden();
      detachAriaDescribedBy();
      setTooltip(null);
      setCoords(null);
      if (restoreAll) {
        disconnectObservers();
        activeElRef.current = null;
        restoreParkedTitles(null);
      }
    };

    const commitShow = (el: Element) => {
      if (!el.isConnected || isElementDisabled(el)) {
        hideTooltip(true);
        return;
      }
      const text = readParkedOrTitle(el).trim();
      if (!text) {
        hideTooltip(true);
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        recordHidden();
        detachAriaDescribedBy();
        setTooltip(null);
        setCoords(null);
        return;
      }

      const theme = readTooltipTheme(el);
      seqRef.current += 1;
      isShowingRef.current = true;
      attachAriaDescribedBy(el);
      setCoords(null);
      setTooltip({
        text,
        isDark: theme.isDark,
        isLiquid: theme.isLiquid,
        accentColor: theme.accentColor,
        anchorRect: {
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
        },
        pointerX: pointerXRef.current || rect.left + rect.width / 2,
        seq: seqRef.current,
      });
    };

    const attachObservers = (el: Element) => {
      disconnectObservers();
      const titleObserver = new MutationObserver(() => {
        if (!el.isConnected) {
          hideTooltip(true);
          return;
        }
        if (!el.hasAttribute("title")) {
          parkedRef.current.delete(el);
          el.removeAttribute("data-wdi-tooltip");
          hideTooltip(true);
          return;
        }

        const updated = el.getAttribute("title") ?? "";
        parkedRef.current.set(el, updated);
        el.setAttribute("data-wdi-tooltip", updated);
        el.setAttribute("title", "");
        titleObserver.takeRecords();

        const trimmed = updated.trim();
        if (!trimmed) {
          hideTooltip(true);
          return;
        }
        if (!isShowingRef.current) return;

        const theme = readTooltipTheme(el);
        setTooltip((prev) => {
          if (!prev || activeElRef.current !== el) return prev;
          return {
            ...prev,
            text: trimmed,
            isDark: theme.isDark,
            isLiquid: theme.isLiquid,
            accentColor: theme.accentColor,
          };
        });
      });
      titleObserver.observe(el, { attributes: true, attributeFilter: ["title"] });
      titleObserverRef.current = titleObserver;

      if (document.body) {
        const domObserver = new MutationObserver(() => {
          const active = activeElRef.current;
          if (!active || !active.isConnected) {
            hideTooltip(true);
          }
        });
        domObserver.observe(document.body, { childList: true, subtree: true });
        domObserverRef.current = domObserver;
      }
    };

    const activateElement = (el: Element, immediateIfWarm: boolean) => {
      if (activeElRef.current === el) return;
      if (isElementDisabled(el)) {
        hideTooltip(true);
        return;
      }

      clearShowTimer();
      recordHidden();
      detachAriaDescribedBy();
      restoreParkedTitles(el);
      parkTitleChain(el);

      const text = readParkedOrTitle(el).trim();
      if (!text) {
        disconnectObservers();
        activeElRef.current = null;
        restoreParkedTitles(null);
        setTooltip(null);
        setCoords(null);
        return;
      }

      activeElRef.current = el;
      attachObservers(el);

      const isWarm =
        immediateIfWarm && Date.now() - lastHiddenAtRef.current < WARM_WINDOW_MS;
      if (isWarm) {
        commitShow(el);
      } else {
        setTooltip(null);
        setCoords(null);
        showTimerRef.current = window.setTimeout(() => {
          showTimerRef.current = null;
          if (activeElRef.current === el) {
            commitShow(el);
          }
        }, SHOW_DELAY_MS);
      }
    };

    const findTooltipTarget = (raw: EventTarget | null): Element | null => {
      if (!(raw instanceof Element)) return null;
      return raw.closest("[title], [data-wdi-tooltip]");
    };

    const handlePointerOver = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointerXRef.current = e.clientX;
      const candidate = findTooltipTarget(e.target);
      if (!candidate) {
        hideTooltip(true);
        return;
      }
      activateElement(candidate, true);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointerXRef.current = e.clientX;
      const active = activeElRef.current;
      if (active && (!active.isConnected || isElementDisabled(active))) {
        hideTooltip(true);
      }
    };

    const handlePointerOut = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const active = activeElRef.current;
      if (!active) return;
      const nextTarget = findTooltipTarget(e.relatedTarget);
      if (nextTarget === active) return;
      if (!nextTarget || isElementDisabled(nextTarget)) {
        hideTooltip(true);
      }
    };

    const handlePointerDown = () => {
      // Nasconde subito il tooltip al clic o inizio drag senza ripristinare il title nativo sotto il cursore
      hideTooltip(false);
    };

    const handleFocusIn = (e: FocusEvent) => {
      const candidate = findTooltipTarget(e.target);
      if (!candidate) return;
      let isKeyboardFocus = false;
      try {
        isKeyboardFocus = candidate.matches(":focus-visible");
      } catch {
        isKeyboardFocus = false;
      }
      if (!isKeyboardFocus) return;
      const rect = candidate.getBoundingClientRect();
      pointerXRef.current = rect.left + rect.width / 2;
      activateElement(candidate, false);
    };

    const handleFocusOut = () => {
      hideTooltip(true);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        hideTooltip(true);
      }
    };

    const handleViewportDismiss = () => {
      hideTooltip(true);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        hideTooltip(true);
      }
    };

    document.addEventListener("pointerover", handlePointerOver, true);
    document.addEventListener("pointermove", handlePointerMove, true);
    document.addEventListener("pointerout", handlePointerOut, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("focusin", handleFocusIn, true);
    document.addEventListener("focusout", handleFocusOut, true);
    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("wheel", handleViewportDismiss, {
      capture: true,
      passive: true,
    });
    document.addEventListener("scroll", handleViewportDismiss, {
      capture: true,
      passive: true,
    });
    document.documentElement.addEventListener("mouseleave", handleViewportDismiss);
    window.addEventListener("blur", handleViewportDismiss);
    window.addEventListener("resize", handleViewportDismiss);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearShowTimer();
      disconnectObservers();
      detachAriaDescribedBy();
      restoreParkedTitles(null);
      document.removeEventListener("pointerover", handlePointerOver, true);
      document.removeEventListener("pointermove", handlePointerMove, true);
      document.removeEventListener("pointerout", handlePointerOut, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("focusin", handleFocusIn, true);
      document.removeEventListener("focusout", handleFocusOut, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("wheel", handleViewportDismiss, true);
      document.removeEventListener("scroll", handleViewportDismiss, true);
      document.documentElement.removeEventListener(
        "mouseleave",
        handleViewportDismiss
      );
      window.removeEventListener("blur", handleViewportDismiss);
      window.removeEventListener("resize", handleViewportDismiss);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useLayoutEffect(() => {
    if (!tooltip || !tipRef.current) return;
    const tipRect = tipRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const { anchorRect, pointerX } = tooltip;

    const anchorCenterX =
      anchorRect.width > WIDE_ANCHOR_PX
        ? pointerX
        : anchorRect.left + anchorRect.width / 2;

    const rawLeft = anchorCenterX - tipRect.width / 2;
    const left = Math.max(
      VIEWPORT_PAD_PX,
      Math.min(vw - tipRect.width - VIEWPORT_PAD_PX, rawLeft)
    );

    const belowTop = anchorRect.bottom + ANCHOR_GAP_PX;
    const aboveTop = anchorRect.top - tipRect.height - ANCHOR_GAP_PX;
    const fitsBelow = belowTop + tipRect.height <= vh - VIEWPORT_PAD_PX;
    const fitsAbove = aboveTop >= VIEWPORT_PAD_PX;
    const rawTop = fitsBelow || !fitsAbove ? belowTop : aboveTop;
    const top = Math.max(
      VIEWPORT_PAD_PX,
      Math.min(vh - tipRect.height - VIEWPORT_PAD_PX, rawTop)
    );

    setCoords({ left: Math.round(left), top: Math.round(top) });
  }, [tooltip]);

  if (!tooltip) return null;

  const isPositioned = coords !== null;
  const variantClass = tooltip.isDark
    ? "dark wdi-surface-dark wdi-tooltip-pill--dark"
    : "wdi-surface-light wdi-tooltip-pill--light";
  const liquidClass = tooltip.isLiquid ? " wdi-tooltip-pill--liquid" : "";

  return (
    <div
      id={TOOLTIP_ID}
      ref={tipRef}
      key={tooltip.seq}
      role="tooltip"
      aria-live="off"
      style={
        {
          left: `${coords?.left ?? 0}px`,
          top: `${coords?.top ?? 0}px`,
          visibility: isPositioned ? "visible" : "hidden",
          "--wdi-tooltip-accent": tooltip.accentColor,
        } as React.CSSProperties
      }
      className={`wdi-tooltip-pill ${variantClass}${liquidClass}${
        isPositioned ? " wdi-tooltip-pill--ready" : ""
      }`}
    >
      <span aria-hidden="true" className="wdi-tooltip-dot" />
      <span className="min-w-0 wrap-break-word">{tooltip.text}</span>
    </div>
  );
};
