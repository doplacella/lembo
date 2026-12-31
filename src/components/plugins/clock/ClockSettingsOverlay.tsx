import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../../i18n";
import {
  CLOCK_FLIP_STYLE_OPTIONS,
  CLOCK_MAX_RADIUS_PX,
  CLOCK_MAX_SIZE_PCT,
  CLOCK_MIN_RADIUS_PX,
  CLOCK_MIN_SIZE_PCT,
  CLOCK_SECONDS_SCALES,
  CLOCK_THEMES,
  CLOCK_THEME_ORDER,
  type ClockFlipStyleId,
  type ClockLayoutPref,
  type ClockModulePrefs,
  TIMEZONE_PRESETS,
  clampClockRadiusPx,
  clampClockSizePct,
  resolveClockLayoutRule,
} from "./clockTypes";

const EDGE_PAD = 10;
const ANCHOR_GAP = 10;
const NARROW_WIDTH = 276;
const WIDE_WIDTH = 472;
const EST_NARROW_HEIGHT = 432;
const EST_WIDE_HEIGHT = 286;
const POPOVER_POS_STORAGE_KEY = "wdi_clock_popover_pos_v1";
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

function loadSavedPopoverPos(): SavedPopoverPos | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(POPOVER_POS_STORAGE_KEY);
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

function savePopoverPos(pos: SavedPopoverPos | null): void {
  if (typeof localStorage === "undefined") return;
  try {
    if (pos === null) {
      localStorage.removeItem(POPOVER_POS_STORAGE_KEY);
    } else {
      localStorage.setItem(POPOVER_POS_STORAGE_KEY, JSON.stringify(pos));
    }
  } catch {
    // Ignora errori quota/storage
  }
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

function computeFloatingPopoverPlacement(
  panelRect: DOMRect | null | undefined,
  anchorRect: DOMRect | null | undefined,
  vw: number,
  vh: number
): PopoverPlacement {
  const safeVw = Math.max(300, vw);
  const safeVh = Math.max(240, vh);
  const basePanel = panelRect ?? anchorRect ?? null;
  const focusCenterX = anchorRect
    ? anchorRect.left + anchorRect.width / 2
    : basePanel
    ? basePanel.left + basePanel.width / 2
    : safeVw / 2;

  if (!basePanel) {
    const wideMode = safeVw >= WIDE_WIDTH + EDGE_PAD * 2;
    const width = wideMode ? WIDE_WIDTH : Math.min(NARROW_WIDTH, safeVw - EDGE_PAD * 2);
    return {
      left: Math.round((safeVw - width) / 2),
      top: EDGE_PAD + 40,
      width,
      maxHeight: safeVh - EDGE_PAD * 2 - 40,
      wideMode,
    };
  }

  const spaceRight = safeVw - basePanel.right - ANCHOR_GAP - EDGE_PAD;
  const spaceLeft = basePanel.left - ANCHOR_GAP - EDGE_PAD;
  const spaceBelow = safeVh - basePanel.bottom - ANCHOR_GAP - EDGE_PAD;

  // Pannelli larghi (>= 420 px, es. Focus / Oggi / 3x2): popover 2 colonne sotto il pannello
  if (basePanel.width >= 420 && spaceBelow >= 230) {
    const width = Math.min(WIDE_WIDTH, safeVw - EDGE_PAD * 2);
    const left = Math.round(
      clampNum(focusCenterX - width / 2, EDGE_PAD, safeVw - width - EDGE_PAD)
    );
    const top = Math.round(basePanel.bottom + ANCHOR_GAP);
    return {
      left,
      top,
      width,
      maxHeight: Math.max(210, Math.min(340, spaceBelow)),
      wideMode: width >= 430,
    };
  }

  // Pannelli compatti (1x1, 1x2, 2x1, 2x2): popover 1 colonna a destra o sinistra senza coprire l'orologio
  if (spaceRight >= NARROW_WIDTH) {
    const top = Math.round(
      clampNum(basePanel.top, EDGE_PAD, safeVh - EST_NARROW_HEIGHT - EDGE_PAD)
    );
    return {
      left: Math.round(basePanel.right + ANCHOR_GAP),
      top,
      width: NARROW_WIDTH,
      maxHeight: Math.max(220, safeVh - top - EDGE_PAD),
      wideMode: false,
    };
  }

  if (spaceLeft >= NARROW_WIDTH) {
    const top = Math.round(
      clampNum(basePanel.top, EDGE_PAD, safeVh - EST_NARROW_HEIGHT - EDGE_PAD)
    );
    return {
      left: Math.round(basePanel.left - ANCHOR_GAP - NARROW_WIDTH),
      top,
      width: NARROW_WIDTH,
      maxHeight: Math.max(220, safeVh - top - EDGE_PAD),
      wideMode: false,
    };
  }

  if (spaceBelow >= 200) {
    const wideMode = safeVw >= WIDE_WIDTH + EDGE_PAD * 2;
    const width = wideMode ? WIDE_WIDTH : Math.min(NARROW_WIDTH, safeVw - EDGE_PAD * 2);
    const left = Math.round(
      clampNum(focusCenterX - width / 2, EDGE_PAD, safeVw - width - EDGE_PAD)
    );
    return {
      left,
      top: Math.round(basePanel.bottom + ANCHOR_GAP),
      width,
      maxHeight: Math.max(190, spaceBelow),
      wideMode,
    };
  }

  // Fallback per pannelli molto grandi (es. 6x5): card flottante centrata con scroll interno
  const wideMode = safeVw >= WIDE_WIDTH + EDGE_PAD * 2;
  const width = wideMode ? WIDE_WIDTH : Math.min(NARROW_WIDTH, safeVw - EDGE_PAD * 2);
  const estH = wideMode ? EST_WIDE_HEIGHT : EST_NARROW_HEIGHT;
  return {
    left: Math.round((safeVw - width) / 2),
    top: Math.round(clampNum((safeVh - estH) / 2, EDGE_PAD + 36, safeVh - EDGE_PAD - 160)),
    width,
    maxHeight: Math.max(200, safeVh - EDGE_PAD * 2 - 40),
    wideMode,
  };
}

const IosToggle: React.FC<{ checked: boolean }> = ({ checked }) => (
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

function renderStylePreview(styleId: ClockFlipStyleId) {
  return (
    <div
      className={`relative flex h-8 w-8 items-center justify-center rounded-lg text-[11px] font-bold tabular-nums text-zinc-100 ${
        styleId === "simple"
          ? "bg-[#111113]"
          : styleId === "standard"
          ? "border border-white/10 bg-gradient-to-b from-[#1e1e22] to-[#0e0e11] shadow-sm"
          : "border border-white/16 bg-gradient-to-b from-[#25252b] via-[#131316] to-[#09090b] shadow-md"
      }`}
    >
      <span>12</span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 ${
          styleId === "simple"
            ? "h-px bg-black/50"
            : styleId === "standard"
            ? "h-px bg-black/85"
            : "h-[1.5px] bg-black"
        }`}
      />
      {styleId === "professional" && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-[1.5px] top-1/2 h-2 w-[3px] -translate-y-1/2 rounded-r bg-black"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-[1.5px] top-1/2 h-2 w-[3px] -translate-y-1/2 rounded-l bg-black"
          />
        </>
      )}
    </div>
  );
}

interface ClockSettingsOverlayProps {
  prefs: ClockModulePrefs;
  colSpan: number;
  rowSpan: number;
  anchorRect?: DOMRect | null;
  panelRect?: DOMRect | null;
  onUpdatePrefs: (patch: Partial<ClockModulePrefs>) => void;
  onClose: () => void;
}

export const ClockSettingsOverlay: React.FC<ClockSettingsOverlayProps> = ({
  prefs,
  colSpan,
  rowSpan,
  anchorRect,
  panelRect,
  onUpdatePrefs,
  onClose,
}) => {
  const { t } = useI18n();
  const rule = resolveClockLayoutRule(colSpan, rowSpan);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const lastSentRef = useRef<{ x: number; y: number; w: number; h: number } | null>(
    null
  );
  const dragSessionRef = useRef<PopoverDragSession | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const cleanupDragRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef<boolean>(true);
  const [customPos, setCustomPos] = useState<SavedPopoverPos | null>(
    loadSavedPopoverPos
  );
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 960,
    h: typeof window !== "undefined" ? window.innerHeight : 560,
  }));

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
      if (target.closest("[data-clock-settings-trigger='true']")) return;
      onClose();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [onClose]);

  const autoPlacement = useMemo(
    () =>
      computeFloatingPopoverPlacement(panelRect, anchorRect, viewport.w, viewport.h),
    [panelRect, anchorRect, viewport.w, viewport.h]
  );

  const placement = useMemo<PopoverPlacement>(() => {
    if (!customPos) return autoPlacement;
    const width = autoPlacement.width;
    const wideMode = autoPlacement.wideMode;
    const maxCap = wideMode ? 340 : 460;
    const left = Math.round(
      clampNum(customPos.left, EDGE_PAD, Math.max(EDGE_PAD, viewport.w - width - EDGE_PAD))
    );
    const top = Math.round(
      clampNum(customPos.top, EDGE_PAD, Math.max(EDGE_PAD, viewport.h - EDGE_PAD - 160))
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
  }, [placement, rule.separateSecondsTile, reportPopoverBounds]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupDragRef.current?.();
      lastSentRef.current = null;
      invoke("update_popover_interactive_bounds", { rect: null }).catch(() => {});
    };
  }, []);

  const handleResetPosition = useCallback(() => {
    setCustomPos(null);
    savePopoverPos(null);
  }, []);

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
            savePopoverPos(finalPos);
          } else if (popoverRef.current) {
            popoverRef.current.style.left = `${Math.round(ds.origLeft)}px`;
            popoverRef.current.style.top = `${Math.round(ds.origTop)}px`;
          }
          // Forza l'invio del rettangolo finale stretto al posto di quello temporaneo a tutto canvas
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
          // Espande temporaneamente il box del popover all'intero canvas per evitare click-through
          // durante trascinamenti veloci (resta dentro is_left_button_down && !drag_started_outside).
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

        const maxLeft = Math.max(EDGE_PAD, window.innerWidth - ds.width - EDGE_PAD);
        const maxTop = Math.max(EDGE_PAD, window.innerHeight - ds.height - EDGE_PAD);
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
    [reportPopoverBounds]
  );

  const lockHintKey =
    rule.ruleKind === "wide-multi-row"
      ? "clock.lockHint3x2"
      : rule.ruleKind === "single-row"
      ? "clock.lockHintHoriz"
      : rule.ruleKind === "single-col"
      ? "clock.lockHintVert"
      : null;

  const isLayoutOptionDisabled = (opt: ClockLayoutPref): boolean => {
    if (!rule.lockedOrientation) return false;
    return opt !== rule.lockedOrientation;
  };

  const effectiveActiveLayout: ClockLayoutPref = rule.lockedOrientation ?? prefs.layout;

  const LeftColumn = (
    <div className="space-y-2.5">
      {/* SELEZIONE TEMA */}
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("clock.themeSelection")}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {CLOCK_THEME_ORDER.map((tid) => {
            const th = CLOCK_THEMES[tid];
            const active = prefs.theme === tid;
            return (
              <button
                key={tid}
                type="button"
                onClick={() => onUpdatePrefs({ theme: tid })}
                className="flex flex-col items-center gap-1 cursor-pointer"
              >
                <span
                  style={{
                    backgroundColor: th.previewBg,
                    borderColor: active
                      ? "var(--wdi-accent)"
                      : "rgba(255,255,255,0.12)",
                  }}
                  className={`flex h-11 w-full items-center justify-center rounded-xl border-2 transition ${
                    active ? "scale-[1.02]" : "opacity-85 hover:opacity-100"
                  }`}
                >
                  <span
                    style={{
                      backgroundColor: th.previewTileBg,
                      color: th.previewText,
                    }}
                    className="relative flex h-7 w-7 items-center justify-center rounded-md text-[10.5px] font-extrabold tabular-nums shadow-xs"
                  >
                    12
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: th.hingeColor }}
                      className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2"
                    />
                  </span>
                </span>
                <span
                  className={`text-[9px] font-semibold leading-none ${
                    active ? "text-white" : "text-zinc-400"
                  }`}
                >
                  {t(th.labelKey)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* STILE FLIP */}
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("clock.flipStyleSection")}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {CLOCK_FLIP_STYLE_OPTIONS.map((opt) => {
            const active = prefs.flipStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdatePrefs({ flipStyle: opt.id })}
                className="flex flex-col items-center gap-1 cursor-pointer"
              >
                <span
                  style={{
                    borderColor: active
                      ? "var(--wdi-accent)"
                      : "rgba(255,255,255,0.12)",
                  }}
                  className={`flex h-11 w-full items-center justify-center rounded-xl border-2 bg-[#08080a] transition ${
                    active ? "scale-[1.02]" : "opacity-85 hover:opacity-100"
                  }`}
                >
                  {renderStylePreview(opt.id)}
                </span>
                <span
                  className={`text-[9px] font-semibold leading-none ${
                    active ? "text-white" : "text-zinc-400"
                  }`}
                >
                  {t(opt.labelKey)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* FUSO ORARIO (configurabile solo qui, badge LOC rimosso dal quadrante) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("clock.timezoneLabel")}
          </span>
          <span className="text-[9px] font-semibold text-zinc-300">
            {t(
              (TIMEZONE_PRESETS.find((z) => z.id === prefs.tzId) ??
                TIMEZONE_PRESETS[0]
              ).labelKey
            )}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1 rounded-xl bg-[#222224] p-1">
          {TIMEZONE_PRESETS.map((tz) => {
            const active = prefs.tzId === tz.id;
            return (
              <button
                key={tz.id}
                type="button"
                onClick={() => onUpdatePrefs({ tzId: tz.id })}
                style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                title={t(tz.labelKey)}
                className={`rounded-lg py-1 text-[9px] font-bold leading-none transition cursor-pointer ${
                  active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                }`}
              >
                {tz.shortCode}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const RightColumn = (
    <div className="space-y-2.5">
      {/* VISUALIZZAZIONE */}
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("clock.displaySection")}
        </div>
        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          <button
            type="button"
            onClick={() => onUpdatePrefs({ use24h: !prefs.use24h })}
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("clock.use24hLabel")}</span>
            <IosToggle checked={prefs.use24h} />
          </button>
          <button
            type="button"
            onClick={() => onUpdatePrefs({ showSeconds: !prefs.showSeconds })}
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("clock.showSecondsLabel")}</span>
            <IosToggle checked={prefs.showSeconds} />
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdatePrefs({ showDateAndDay: !prefs.showDateAndDay })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("clock.showDateDayLabel")}</span>
            <IosToggle checked={prefs.showDateAndDay} />
          </button>
        </div>
      </div>

      {/* STILE OROLOGIO */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("clock.clockStyleSection")}
          </span>
          {lockHintKey && (
            <span className="rounded bg-white/10 px-1.5 py-px text-[8px] font-bold text-zinc-300">
              {t(lockHintKey)}
            </span>
          )}
        </div>

        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          {/* Layout: Auto | Orizzontale | Verticale */}
          <div className="space-y-1 px-2.5 py-1.5">
            <div className="text-[10.5px] font-medium text-zinc-100">
              {t("clock.layoutLabel")}
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#141416] p-0.5">
              {(
                [
                  { id: "auto", labelKey: "clock.layoutAuto" },
                  { id: "horizontal", labelKey: "clock.layoutHorizontal" },
                  { id: "vertical", labelKey: "clock.layoutVertical" },
                ] as const
              ).map((opt) => {
                const disabled = isLayoutOptionDisabled(opt.id);
                const active = effectiveActiveLayout === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onUpdatePrefs({ layout: opt.id })}
                    className={`rounded-md py-1 text-[9px] font-semibold leading-none transition ${
                      disabled
                        ? "cursor-not-allowed text-zinc-500/50"
                        : active
                        ? "bg-[#323236] text-white shadow-xs cursor-pointer"
                        : "text-zinc-400 hover:text-zinc-100 cursor-pointer"
                    }`}
                  >
                    {t(opt.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dimensione */}
          <div className="space-y-0.5 px-2.5 py-1.5">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-medium text-zinc-100">
                {t("clock.sizeLabel")}
              </span>
              <span className="font-semibold tabular-nums text-zinc-400">
                {prefs.sizePct}%
              </span>
            </div>
            <input
              type="range"
              min={CLOCK_MIN_SIZE_PCT}
              max={CLOCK_MAX_SIZE_PCT}
              value={prefs.sizePct}
              aria-label={t("clock.sizeLabel")}
              onChange={(e) =>
                onUpdatePrefs({ sizePct: clampClockSizePct(Number(e.target.value)) })
              }
              style={{ accentColor: "var(--wdi-accent)" }}
              className="h-1 w-full cursor-pointer"
            />
          </div>

          {/* Raggio angoli */}
          <div className="space-y-0.5 px-2.5 py-1.5">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-medium text-zinc-100">
                {t("clock.radiusLabel")}
              </span>
              <span className="font-semibold tabular-nums text-zinc-400">
                {prefs.cornerRadiusPx}px
              </span>
            </div>
            <input
              type="range"
              min={CLOCK_MIN_RADIUS_PX}
              max={CLOCK_MAX_RADIUS_PX}
              value={prefs.cornerRadiusPx}
              aria-label={t("clock.radiusLabel")}
              onChange={(e) =>
                onUpdatePrefs({
                  cornerRadiusPx: clampClockRadiusPx(Number(e.target.value)),
                })
              }
              style={{ accentColor: "var(--wdi-accent)" }}
              className="h-1 w-full cursor-pointer"
            />
          </div>

          {/* Scala secondi (3x2) */}
          {rule.separateSecondsTile && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
              <span className="text-[10.5px] font-medium text-zinc-100">
                {t("clock.secondsScaleLabel")}
              </span>
              <div className="flex items-center gap-0.5 rounded-lg bg-[#141416] p-0.5">
                {CLOCK_SECONDS_SCALES.map((sc) => {
                  const active = prefs.secondsScalePct === sc;
                  return (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => onUpdatePrefs({ secondsScalePct: sc })}
                      style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                      className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold tabular-nums leading-none transition cursor-pointer ${
                        active ? "text-white" : "text-zinc-400 hover:text-zinc-100"
                      }`}
                    >
                      {sc}%
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Click meccanico (Web Audio) */}
          <button
            type="button"
            onClick={() => onUpdatePrefs({ soundEnabled: !prefs.soundEnabled })}
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("clock.soundLabel")}</span>
            <IosToggle checked={prefs.soundEnabled} />
          </button>
        </div>
      </div>
    </div>
  );

  const node = (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={t("clock.settingsHeader")}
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
        title={t("clock.dragPopoverTitle")}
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
            {t("clock.settingsHeader")}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {customPos !== null && (
            <button
              type="button"
              onClick={handleResetPosition}
              aria-label={t("clock.resetPopoverPosTitle")}
              title={t("clock.resetPopoverPosTitle")}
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
        {LeftColumn}
        {RightColumn}
      </div>
    </div>
  );

  if (typeof document === "undefined") {
    return node;
  }
  return createPortal(node, document.body);
};
