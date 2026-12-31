import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../i18n";

const EDGE_PAD = 10;
const ANCHOR_GAP = 10;
const DEFAULT_NARROW_WIDTH = 276;
const DEFAULT_WIDE_WIDTH = 472;
const DEFAULT_EST_NARROW_HEIGHT = 432;
const DEFAULT_EST_WIDE_HEIGHT = 286;
const DRAG_ACTIVATION_PX = 3;

interface SavedPopoverPos {
  left: number;
  top: number;
}

interface PopoverDragSession {
  pointerId: number;
  startX: number;
  startY: number;
  origLeft: number;
  origTop: number;
  width: number;
  height: number;
  curLeft: number;
  curTop: number;
  moved: boolean;
}

interface PopoverPlacement {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  wideMode: boolean;
}

function clampNum(v: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.max(min, Math.min(max, v));
}

function loadSavedPopoverPos(storageKey: string): SavedPopoverPos | null {
  if (typeof localStorage === "undefined" || !storageKey) return null;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const rec = parsed as Record<string, unknown>;
    if (
      typeof rec.left !== "number" ||
      typeof rec.top !== "number" ||
      !Number.isFinite(rec.left) ||
      !Number.isFinite(rec.top)
    ) {
      return null;
    }
    return { left: Math.round(rec.left), top: Math.round(rec.top) };
  } catch {
    return null;
  }
}

function savePopoverPos(storageKey: string, pos: SavedPopoverPos | null): void {
  if (typeof localStorage === "undefined" || !storageKey) return;
  try {
    if (pos === null) {
      localStorage.removeItem(storageKey);
    } else {
      localStorage.setItem(storageKey, JSON.stringify(pos));
    }
  } catch {
    // Ignora errori quota/storage
  }
}

function computeFloatingPopoverPlacement(
  panelRect: DOMRect | null | undefined,
  anchorRect: DOMRect | null | undefined,
  vw: number,
  vh: number,
  narrowWidth: number,
  wideWidth: number,
  estNarrowHeight: number,
  estWideHeight: number,
  forceSingleColumn: boolean
): PopoverPlacement {
  const safeVw = Math.max(300, vw);
  const safeVh = Math.max(240, vh);
  const basePanel = panelRect ?? anchorRect ?? null;
  const focusCenterX = anchorRect
    ? anchorRect.left + anchorRect.width / 2
    : basePanel
    ? basePanel.left + basePanel.width / 2
    : safeVw / 2;

  const allowWide = !forceSingleColumn && safeVw >= wideWidth + EDGE_PAD * 2;

  if (!basePanel) {
    const width = allowWide
      ? wideWidth
      : Math.min(narrowWidth, safeVw - EDGE_PAD * 2);
    return {
      left: Math.round((safeVw - width) / 2),
      top: EDGE_PAD + 40,
      width,
      maxHeight: safeVh - EDGE_PAD * 2 - 40,
      wideMode: allowWide,
    };
  }

  const spaceRight = safeVw - basePanel.right - ANCHOR_GAP - EDGE_PAD;
  const spaceLeft = basePanel.left - ANCHOR_GAP - EDGE_PAD;
  const spaceBelow = safeVh - basePanel.bottom - ANCHOR_GAP - EDGE_PAD;

  // Pannelli larghi (>= 420 px, es. Focus / Oggi / 3x2): popover 2 colonne sotto il pannello
  if (allowWide && basePanel.width >= 420 && spaceBelow >= 230) {
    const width = Math.min(wideWidth, safeVw - EDGE_PAD * 2);
    const left = Math.round(
      clampNum(focusCenterX - width / 2, EDGE_PAD, safeVw - width - EDGE_PAD)
    );
    const top = Math.round(basePanel.bottom + ANCHOR_GAP);
    return {
      left,
      top,
      width,
      maxHeight: Math.max(210, Math.min(340, spaceBelow)),
      wideMode: width >= Math.min(430, wideWidth),
    };
  }

  // Pannelli compatti (1x1, 1x2, 2x1, 2x2): popover 1 colonna a destra o sinistra
  if (spaceRight >= narrowWidth) {
    const top = Math.round(
      clampNum(basePanel.top, EDGE_PAD, safeVh - estNarrowHeight - EDGE_PAD)
    );
    return {
      left: Math.round(basePanel.right + ANCHOR_GAP),
      top,
      width: narrowWidth,
      maxHeight: Math.max(220, safeVh - top - EDGE_PAD),
      wideMode: false,
    };
  }

  if (spaceLeft >= narrowWidth) {
    const top = Math.round(
      clampNum(basePanel.top, EDGE_PAD, safeVh - estNarrowHeight - EDGE_PAD)
    );
    return {
      left: Math.round(basePanel.left - ANCHOR_GAP - narrowWidth),
      top,
      width: narrowWidth,
      maxHeight: Math.max(220, safeVh - top - EDGE_PAD),
      wideMode: false,
    };
  }

  if (spaceBelow >= 200) {
    const width = allowWide
      ? Math.min(wideWidth, safeVw - EDGE_PAD * 2)
      : Math.min(narrowWidth, safeVw - EDGE_PAD * 2);
    const left = Math.round(
      clampNum(focusCenterX - width / 2, EDGE_PAD, safeVw - width - EDGE_PAD)
    );
    return {
      left,
      top: Math.round(basePanel.bottom + ANCHOR_GAP),
      width,
      maxHeight: Math.max(190, spaceBelow),
      wideMode: allowWide,
    };
  }

  // Fallback per pannelli molto grandi (es. 6x5): card flottante centrata con scroll interno
  const width = allowWide
    ? Math.min(wideWidth, safeVw - EDGE_PAD * 2)
    : Math.min(narrowWidth, safeVw - EDGE_PAD * 2);
  const estH = allowWide ? estWideHeight : estNarrowHeight;
  return {
    left: Math.round((safeVw - width) / 2),
    top: Math.round(
      clampNum((safeVh - estH) / 2, EDGE_PAD + 36, safeVh - EDGE_PAD - 160)
    ),
    width,
    maxHeight: Math.max(200, safeVh - EDGE_PAD * 2 - 40),
    wideMode: allowWide,
  };
}

export const PopoverToggleSwitch: React.FC<{ checked: boolean }> = ({
  checked,
}) => (
  <span
    aria-hidden="true"
    style={checked ? { backgroundColor: "var(--wdi-accent)" } : undefined}
    className={`relative inline-flex h-[17px] w-[30px] shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 ${
      checked ? "" : "bg-zinc-600/80"
    }`}
  >
    <span
      className={`h-[13px] w-[13px] rounded-full bg-white shadow-sm transition-transform duration-150 ${
        checked ? "translate-x-[13px]" : "translate-x-0"
      }`}
    />
  </span>
);

export interface FloatingWidgetPopoverRenderCtx {
  wideMode: boolean;
}

export interface FloatingWidgetPopoverProps {
  title: string;
  storageKey: string;
  anchorRect?: DOMRect | null;
  panelRect?: DOMRect | null;
  narrowWidth?: number;
  wideWidth?: number;
  estNarrowHeight?: number;
  estWideHeight?: number;
  forceSingleColumn?: boolean;
  triggerSelector?: string;
  headerBadge?: React.ReactNode;
  contentVersion?: string | number | boolean;
  onClose: () => void;
  children:
    | React.ReactNode
    | ((ctx: FloatingWidgetPopoverRenderCtx) => React.ReactNode);
}

export const FloatingWidgetPopover: React.FC<FloatingWidgetPopoverProps> = ({
  title,
  storageKey,
  anchorRect,
  panelRect,
  narrowWidth = DEFAULT_NARROW_WIDTH,
  wideWidth = DEFAULT_WIDE_WIDTH,
  estNarrowHeight = DEFAULT_EST_NARROW_HEIGHT,
  estWideHeight = DEFAULT_EST_WIDE_HEIGHT,
  forceSingleColumn = false,
  triggerSelector = "[data-widget-settings-trigger='true']",
  headerBadge,
  contentVersion,
  onClose,
  children,
}) => {
  const { t } = useI18n();
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const lastSentRef = useRef<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const dragSessionRef = useRef<PopoverDragSession | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const cleanupDragRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef<boolean>(true);
  const [customPos, setCustomPos] = useState<SavedPopoverPos | null>(() =>
    loadSavedPopoverPos(storageKey)
  );
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 960,
    h: typeof window !== "undefined" ? window.innerHeight : 560,
  }));

  useEffect(() => {
    setCustomPos(loadSavedPopoverPos(storageKey));
  }, [storageKey]);

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (target.closest(triggerSelector)) return;
      onClose();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", onPointerDown, true);
  }, [onClose, triggerSelector]);

  const autoPlacement = useMemo(
    () =>
      computeFloatingPopoverPlacement(
        panelRect,
        anchorRect,
        viewport.w,
        viewport.h,
        narrowWidth,
        wideWidth,
        estNarrowHeight,
        estWideHeight,
        forceSingleColumn
      ),
    [
      panelRect,
      anchorRect,
      viewport.w,
      viewport.h,
      narrowWidth,
      wideWidth,
      estNarrowHeight,
      estWideHeight,
      forceSingleColumn,
    ]
  );

  const placement = useMemo<PopoverPlacement>(() => {
    if (!customPos) return autoPlacement;
    const { width, wideMode } = autoPlacement;
    const maxCap = wideMode ? 340 : 460;
    const left = Math.round(
      clampNum(
        customPos.left,
        EDGE_PAD,
        Math.max(EDGE_PAD, viewport.w - width - EDGE_PAD)
      )
    );
    const top = Math.round(
      clampNum(
        customPos.top,
        EDGE_PAD,
        Math.max(EDGE_PAD, viewport.h - EDGE_PAD - 160)
      )
    );
    return {
      left,
      top,
      width,
      maxHeight: Math.max(180, Math.min(maxCap, viewport.h - top - EDGE_PAD)),
      wideMode,
    };
  }, [autoPlacement, customPos, viewport.w, viewport.h]);

  const reportPopoverBounds = useCallback(() => {
    const el = popoverRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    const next = {
      x: Math.round(r.left),
      y: Math.round(r.top),
      w: Math.round(r.width),
      h: Math.round(r.height),
    };
    const prev = lastSentRef.current;
    if (
      prev &&
      Math.abs(prev.x - next.x) < 1 &&
      Math.abs(prev.y - next.y) < 1 &&
      Math.abs(prev.w - next.w) < 1 &&
      Math.abs(prev.h - next.h) < 1
    ) {
      return;
    }
    lastSentRef.current = next;
    invoke("update_popover_interactive_bounds", {
      rect: {
        x: next.x,
        y: next.y,
        width: next.w,
        height: next.h,
        earWidth: 0,
      },
    }).catch(() => {});
  }, []);

  useLayoutEffect(() => {
    if (dragSessionRef.current?.moved) return;
    reportPopoverBounds();
    const el = popoverRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (!dragSessionRef.current?.moved) {
        reportPopoverBounds();
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [placement, contentVersion, reportPopoverBounds]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupDragRef.current?.();
      lastSentRef.current = null;
      invoke("update_popover_interactive_bounds", { rect: null }).catch(
        () => {}
      );
    };
  }, []);

  const handleResetPosition = useCallback(() => {
    setCustomPos(null);
    savePopoverPos(storageKey, null);
  }, [storageKey]);

  const handleHeaderPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("button")) return;
      const popEl = popoverRef.current;
      if (!popEl) return;

      e.stopPropagation();
      cleanupDragRef.current?.();

      const headerEl = e.currentTarget;
      const rect = popEl.getBoundingClientRect();
      const session: PopoverDragSession = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origLeft: rect.left,
        origTop: rect.top,
        width: rect.width,
        height: rect.height,
        curLeft: rect.left,
        curTop: rect.top,
        moved: false,
      };
      dragSessionRef.current = session;

      try {
        headerEl.setPointerCapture?.(e.pointerId);
      } catch {
        // Fallback ai listener su window
      }

      const applyDragFrame = () => {
        dragRafRef.current = null;
        const ds = dragSessionRef.current;
        const el = popoverRef.current;
        if (!ds || !el) return;
        el.style.left = `${Math.round(ds.curLeft)}px`;
        el.style.top = `${Math.round(ds.curTop)}px`;
      };

      const detachListeners = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerEnd);
        window.removeEventListener("pointercancel", onPointerEnd);
        window.removeEventListener("blur", onWindowBlur);
        if (dragRafRef.current !== null) {
          window.cancelAnimationFrame(dragRafRef.current);
          dragRafRef.current = null;
        }
        try {
          if (headerEl.hasPointerCapture?.(session.pointerId)) {
            headerEl.releasePointerCapture(session.pointerId);
          }
        } catch {
          // Ignora se gia' rilasciato
        }
        cleanupDragRef.current = null;
      };

      const finalizeDrag = (commit: boolean) => {
        const ds = dragSessionRef.current;
        dragSessionRef.current = null;
        detachListeners();
        if (!ds || !mountedRef.current) return;

        if (ds.moved) {
          setIsDragging(false);
          const finalPos: SavedPopoverPos = {
            left: Math.round(ds.curLeft),
            top: Math.round(ds.curTop),
          };
          if (commit) {
            if (popoverRef.current) {
              popoverRef.current.style.left = `${finalPos.left}px`;
              popoverRef.current.style.top = `${finalPos.top}px`;
            }
            setCustomPos(finalPos);
            savePopoverPos(storageKey, finalPos);
          } else if (popoverRef.current) {
            popoverRef.current.style.left = `${Math.round(ds.origLeft)}px`;
            popoverRef.current.style.top = `${Math.round(ds.origTop)}px`;
          }
          lastSentRef.current = null;
          reportPopoverBounds();
        }
      };

      const onPointerMove = (ev: PointerEvent) => {
        const ds = dragSessionRef.current;
        if (!ds || ev.pointerId !== ds.pointerId) return;
        if (ev.buttons === 0) {
          finalizeDrag(true);
          return;
        }
        const dx = ev.clientX - ds.startX;
        const dy = ev.clientY - ds.startY;
        if (!ds.moved) {
          if (Math.hypot(dx, dy) < DRAG_ACTIVATION_PX) return;
          ds.moved = true;
          setIsDragging(true);
          // Espande temporaneamente il box del popover al canvas per evitare click-through
          // durante trascinamenti rapidi (resta escluso dai drag OLE esterni lato Rust).
          lastSentRef.current = null;
          invoke("update_popover_interactive_bounds", {
            rect: {
              x: 0,
              y: 0,
              width: Math.max(300, Math.round(window.innerWidth)),
              height: Math.max(240, Math.round(window.innerHeight)),
              earWidth: 0,
            },
          }).catch(() => {});
        }

        const maxLeft = Math.max(
          EDGE_PAD,
          window.innerWidth - ds.width - EDGE_PAD
        );
        const maxTop = Math.max(
          EDGE_PAD,
          window.innerHeight - ds.height - EDGE_PAD
        );
        ds.curLeft = clampNum(ds.origLeft + dx, EDGE_PAD, maxLeft);
        ds.curTop = clampNum(ds.origTop + dy, EDGE_PAD, maxTop);

        if (dragRafRef.current === null) {
          dragRafRef.current = window.requestAnimationFrame(applyDragFrame);
        }
      };

      const onPointerEnd = (ev: PointerEvent) => {
        const ds = dragSessionRef.current;
        if (!ds || ev.pointerId !== ds.pointerId) return;
        finalizeDrag(ev.type === "pointerup");
      };

      const onWindowBlur = () => {
        finalizeDrag(true);
      };

      cleanupDragRef.current = () => {
        dragSessionRef.current = null;
        detachListeners();
      };

      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerEnd);
      window.addEventListener("pointercancel", onPointerEnd);
      window.addEventListener("blur", onWindowBlur);
    },
    [reportPopoverBounds, storageKey]
  );

  const renderedBody =
    typeof children === "function"
      ? children({ wideMode: placement.wideMode })
      : children;

  const node = (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        left: `${placement.left}px`,
        top: `${placement.top}px`,
        width: `${placement.width}px`,
        maxHeight: `${placement.maxHeight}px`,
      }}
      className={`fixed z-50 flex flex-col overflow-hidden rounded-[18px] border bg-[#141416]/96 text-zinc-100 backdrop-blur-xl ${
        isDragging
          ? "border-[var(--wdi-accent)]/60 shadow-[0_22px_56px_rgba(0,0,0,0.72)] transition-none"
          : "border-white/14 shadow-[0_18px_48px_rgba(0,0,0,0.62)]"
      }`}
    >
      {/* Header trascinabile (doppio clic o ↺ per ripristinare la posizione automatica) */}
      <div
        onPointerDown={handleHeaderPointerDown}
        onDoubleClick={(e) => {
          if ((e.target as HTMLElement | null)?.closest("button")) return;
          handleResetPosition();
        }}
        title={t("popover.dragTitle")}
        className="flex shrink-0 cursor-grab select-none touch-none items-center justify-between gap-2 border-b border-white/8 px-3 py-1.5 active:cursor-grabbing"
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <svg
            aria-hidden="true"
            className="h-3 w-3 shrink-0 text-zinc-500"
            fill="currentColor"
            viewBox="0 0 16 16"
          >
            <circle cx="5.5" cy="4" r="1.15" />
            <circle cx="10.5" cy="4" r="1.15" />
            <circle cx="5.5" cy="8" r="1.15" />
            <circle cx="10.5" cy="8" r="1.15" />
            <circle cx="5.5" cy="12" r="1.15" />
            <circle cx="10.5" cy="12" r="1.15" />
          </svg>
          <span className="truncate text-[13px] font-bold tracking-tight text-white">
            {title}
          </span>
          {headerBadge}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {customPos !== null && (
            <button
              type="button"
              onClick={handleResetPosition}
              aria-label={t("popover.resetPosTitle")}
              title={t("popover.resetPosTitle")}
              className="flex h-5 w-5 items-center justify-center rounded-full bg-white/8 text-[11px] font-semibold leading-none text-zinc-300 transition hover:bg-white/16 hover:text-white cursor-pointer"
            >
              ↺
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            title={t("common.close")}
            className="flex h-5 w-5 items-center justify-center rounded-full bg-white/8 text-[13px] font-medium leading-none text-zinc-300 transition hover:bg-white/16 hover:text-white cursor-pointer"
          >
            ×
          </button>
        </div>
      </div>

      {/* Body */}
      <div
        className={`min-h-0 flex-1 overflow-y-auto px-3 py-2 ${
          placement.wideMode ? "grid grid-cols-2 gap-3" : "space-y-2.5"
        }`}
      >
        {renderedBody}
      </div>
    </div>
  );

  if (typeof document === "undefined") {
    return node;
  }
  return createPortal(node, document.body);
};
