import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../../i18n";
import type {
  KaraokeFontSize,
  KaraokeHighlightMode,
  LyricsPayload,
} from "../../../types/plugins";
import {
  formatOffsetShort,
  getActiveLyricIndex,
} from "../media/mediaCardTypes";

const KARAOKE_POPOVER_RECT_KEY = "wdi_karaoke_popover_rect_v1";
const MIN_W = 280;
const MAX_W = 760;
const MIN_H = 180;
const MAX_H = 540;
const DRAG_ACTIVATION_PX = 3;

interface PopoverRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function clampRect(rect: PopoverRect): PopoverRect {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1360;
  const vh = typeof window !== "undefined" ? window.innerHeight : 760;
  const width = Math.max(MIN_W, Math.min(MAX_W, vw - 16, Math.round(rect.width)));
  const height = Math.max(MIN_H, Math.min(MAX_H, vh - 16, Math.round(rect.height)));
  const left = Math.max(8, Math.min(vw - width - 8, Math.round(rect.left)));
  const top = Math.max(8, Math.min(vh - height - 8, Math.round(rect.top)));
  return { left, top, width, height };
}

function computeDefaultRect(anchorRect: DOMRect | null): PopoverRect {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1360;
  const defaultW = 420;
  const defaultH = 260;
  return clampRect({
    left: anchorRect ? anchorRect.left + (anchorRect.width - defaultW) / 2 : (vw - defaultW) / 2,
    top: anchorRect ? Math.min(anchorRect.bottom + 12, 220) : 140,
    width: defaultW,
    height: defaultH,
  });
}

function loadSavedRect(anchorRect: DOMRect | null): PopoverRect {
  const fallback = computeDefaultRect(anchorRect);
  if (typeof localStorage === "undefined") {
    return fallback;
  }
  try {
    const raw = localStorage.getItem(KARAOKE_POPOVER_RECT_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PopoverRect>;
    if (
      typeof parsed.left === "number" &&
      Number.isFinite(parsed.left) &&
      typeof parsed.top === "number" &&
      Number.isFinite(parsed.top) &&
      typeof parsed.width === "number" &&
      Number.isFinite(parsed.width) &&
      typeof parsed.height === "number" &&
      Number.isFinite(parsed.height)
    ) {
      return clampRect({
        left: parsed.left,
        top: parsed.top,
        width: parsed.width,
        height: parsed.height,
      });
    }
  } catch {
    // Ignore storage errors
  }
  return fallback;
}

function persistRect(rect: PopoverRect): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(KARAOKE_POPOVER_RECT_KEY, JSON.stringify(rect));
  } catch {
    // Ignore storage errors
  }
}

export interface KaraokePopoverProps {
  title: string;
  artist: string;
  sourceLabel: string;
  isPlaying: boolean;
  lyrics: LyricsPayload;
  positionMs: number;
  offsetMs: number;
  highlightMode: KaraokeHighlightMode;
  fontSize: KaraokeFontSize;
  accentHex?: string | null;
  anchorRect: DOMRect | null;
  onTogglePlayPause: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onChangeMode: (mode: KaraokeHighlightMode) => void;
  onChangeFontSize: (size: KaraokeFontSize) => void;
  onAdjustOffset: (deltaMs: number) => void;
  reassertBoundsKey?: boolean | number | string | null;
  onResetOffset: () => void;
  onClose: () => void;
}

export const KaraokePopover: React.FC<KaraokePopoverProps> = ({
  title,
  artist,
  sourceLabel,
  isPlaying,
  lyrics,
  positionMs,
  offsetMs,
  highlightMode,
  fontSize,
  accentHex,
  anchorRect,
  onTogglePlayPause,
  onPrev,
  onNext,
  onChangeMode,
  onChangeFontSize,
  onAdjustOffset,
  reassertBoundsKey,
  onResetOffset,
  onClose,
}) => {
  const { t } = useI18n();
  const [rect, setRect] = useState<PopoverRect>(() => loadSavedRect(anchorRect));
  const [isInteracting, setIsInteracting] = useState<boolean>(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const sizeLabelRef = useRef<HTMLSpanElement | null>(null);
  const rectRef = useRef<PopoverRect>(rect);
  rectRef.current = rect;
  const interactingRef = useRef<boolean>(false);
  const rafRef = useRef<number | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef<boolean>(true);
  const activeLineRef = useRef<HTMLDivElement | null>(null);
  const lastSentBoundsRef = useRef<string>("");
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const effectivePosMs = Math.max(0, positionMs + offsetMs);
  const activeIdx = useMemo(
    () => (lyrics.status === "synced" ? getActiveLyricIndex(lyrics, effectivePosMs) : -1),
    [lyrics, effectivePosMs]
  );

  const reportBounds = useCallback((next: PopoverRect, force = false) => {
    const domRect = dialogRef.current?.getBoundingClientRect();
    const effective =
      domRect && domRect.width > 0 && domRect.height > 0
        ? {
            left: Math.round(domRect.left),
            top: Math.round(domRect.top),
            width: Math.round(domRect.width),
            height: Math.round(domRect.height),
          }
        : next;
    const key = `${effective.left},${effective.top},${effective.width},${effective.height}`;
    if (!force && lastSentBoundsRef.current === key) return;
    lastSentBoundsRef.current = key;
    invoke("update_popover_interactive_bounds", {
      rect: {
        x: effective.left,
        y: effective.top,
        width: effective.width,
        height: effective.height,
        earWidth: 0,
      },
    }).catch(() => {});
  }, []);

  const expandBoundsToCanvas = useCallback(() => {
    lastSentBoundsRef.current = "canvas";
    invoke("update_popover_interactive_bounds", {
      rect: {
        x: 0,
        y: 0,
        width: Math.max(300, Math.round(window.innerWidth)),
        height: Math.max(240, Math.round(window.innerHeight)),
        earWidth: 0,
      },
    }).catch(() => {});
  }, []);

  useLayoutEffect(() => {
    if (!interactingRef.current) {
      reportBounds(rect, false);
    }
  }, [rect, reportBounds]);

  useEffect(() => {
    mountedRef.current = true;
    lastSentBoundsRef.current = "";
    reportBounds(rectRef.current, true);
    const reassertRaf = window.requestAnimationFrame(() => {
      if (mountedRef.current && !interactingRef.current) {
        reportBounds(rectRef.current, true);
      }
    });

    const onResize = () => {
      setRect((prev) => {
        const next = clampRect(prev);
        rectRef.current = next;
        return next;
      });
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      mountedRef.current = false;
      window.cancelAnimationFrame(reassertRaf);
      cleanupRef.current?.();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKeyDown, true);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastSentBoundsRef.current = "";
      invoke("update_popover_interactive_bounds", { rect: null }).catch(() => {});
    };
  }, [reportBounds]);

  // Ripristina i bounds interattivi dopo la chiusura di eventuali popover impostazioni fratelli
  useEffect(() => {
    if (reassertBoundsKey) return;
    const rafId = window.requestAnimationFrame(() => {
      if (mountedRef.current && !interactingRef.current) {
        reportBounds(rectRef.current, true);
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [reassertBoundsKey, reportBounds]);

  useEffect(() => {
    if (!interactingRef.current && activeIdx >= 0 && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [activeIdx]);

  const beginInteraction = (
    e: React.PointerEvent<HTMLDivElement>,
    mode: "drag" | "resize"
  ) => {
    if (e.button !== 0) return;
    if (mode === "drag" && (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    e.stopPropagation();

    cleanupRef.current?.();

    const handleEl = e.currentTarget;
    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    const origin = { ...rectRef.current };
    let cur = { ...origin };
    let moved = false;

    try {
      handleEl.setPointerCapture?.(pointerId);
    } catch {
      // Fallback ai listener su window
    }

    const applyFrame = () => {
      rafRef.current = null;
      const el = dialogRef.current;
      if (!el) return;
      el.style.left = `${cur.left}px`;
      el.style.top = `${cur.top}px`;
      el.style.width = `${cur.width}px`;
      el.style.height = `${cur.height}px`;
      if (sizeLabelRef.current) {
        sizeLabelRef.current.textContent = `${cur.width} × ${cur.height} px`;
      }
    };

    const detach = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      window.removeEventListener("blur", onBlur);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      try {
        if (handleEl.hasPointerCapture?.(pointerId)) {
          handleEl.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignora se gia' rilasciato
      }
      cleanupRef.current = null;
    };

    const finish = (commit: boolean) => {
      detach();
      interactingRef.current = false;
      if (!mountedRef.current) return;
      if (moved) {
        setIsInteracting(false);
        const finalRect = commit ? cur : origin;
        if (dialogRef.current) {
          dialogRef.current.style.left = `${finalRect.left}px`;
          dialogRef.current.style.top = `${finalRect.top}px`;
          dialogRef.current.style.width = `${finalRect.width}px`;
          dialogRef.current.style.height = `${finalRect.height}px`;
        }
        rectRef.current = finalRect;
        setRect(finalRect);
        if (commit) persistRect(finalRect);
        lastSentBoundsRef.current = "";
        reportBounds(finalRect, true);
      }
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (ev.buttons === 0) {
        finish(true);
        return;
      }
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved) {
        if (Math.hypot(dx, dy) < DRAG_ACTIVATION_PX) return;
        moved = true;
        interactingRef.current = true;
        setIsInteracting(true);
        // Espande il box interattivo all'intero canvas Win32 per evitare click-through
        // durante spostamenti o ridimensionamenti rapidi (resta escluso dai drag OLE esterni).
        expandBoundsToCanvas();
      }
      cur =
        mode === "drag"
          ? clampRect({
              ...origin,
              left: origin.left + dx,
              top: origin.top + dy,
            })
          : clampRect({
              ...origin,
              width: origin.width + dx,
              height: origin.height + dy,
            });
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(applyFrame);
      }
    };

    const onEnd = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      finish(ev.type === "pointerup");
    };

    const onBlur = () => {
      finish(true);
    };

    cleanupRef.current = () => {
      detach();
      interactingRef.current = false;
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    window.addEventListener("blur", onBlur);
  };

  const resetPosition = () => {
    const next = computeDefaultRect(anchorRect);
    rectRef.current = next;
    setRect(next);
    persistRect(next);
    lastSentBoundsRef.current = "";
    reportBounds(next, true);
  };

  const activeFontCls =
    fontSize === "lg"
      ? "text-[19px]"
      : fontSize === "sm"
      ? "text-[13px]"
      : "text-[16px]";
  const inactiveFontCls =
    fontSize === "lg"
      ? "text-[14px]"
      : fontSize === "sm"
      ? "text-[11px]"
      : "text-[12.5px]";
  const accent = accentHex?.trim() || "var(--wdi-accent)";

  const content = (
    <div
      ref={dialogRef}
      role="dialog"
      aria-label={t("modGrid.karaokeTitle")}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      }}
      className={`pointer-events-auto fixed z-[9000] flex flex-col overflow-hidden rounded-2xl border border-black/15 bg-white/95 text-zinc-900 shadow-2xl backdrop-blur-xl dark:border-white/15 dark:bg-zinc-950/95 dark:text-zinc-100 ${
        isInteracting ? "select-none ring-1 ring-[var(--wdi-accent)]/60" : ""
      }`}
    >
      {/* Header trascinabile (doppio clic per ripristinare la posizione) */}
      <div
        onPointerDown={(e) => beginInteraction(e, "drag")}
        onDoubleClick={resetPosition}
        className="flex shrink-0 cursor-grab items-center justify-between gap-2 border-b border-black/8 px-3 py-2 active:cursor-grabbing dark:border-white/10 touch-none"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            style={{ color: accent }}
            className="shrink-0 rounded-full bg-black/6 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide dark:bg-white/10"
          >
            {sourceLabel}
          </span>
          <div className="min-w-0">
            <div className="truncate text-[11.5px] font-bold leading-tight">{title}</div>
            <div className="truncate text-[9.5px] opacity-60 leading-tight">{artist}</div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={resetPosition}
            title={t("karaoke.resetPosTitle")}
            aria-label={t("karaoke.resetPosTitle")}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/6 text-[11px] font-bold opacity-75 transition hover:bg-black/14 hover:opacity-100 dark:bg-white/10 cursor-pointer"
          >
            ↺
          </button>
          <button
            type="button"
            onClick={onClose}
            title={t("karaoke.closePopover")}
            aria-label={t("karaoke.closePopover")}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/6 text-[13px] font-bold transition hover:bg-rose-500 hover:text-white dark:bg-white/10 cursor-pointer"
          >
            ×
          </button>
        </div>
      </div>

      {/* Controlli Fill/Glow, S/M/L, Sync offset */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-black/6 px-3 py-1.5 text-[9.5px] dark:border-white/8">
        <div className="flex items-center gap-1 rounded-full bg-black/5 p-0.5 dark:bg-white/8">
          {(["fill", "glow"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeMode(m)}
              className={`rounded-full px-2 py-0.5 font-bold transition cursor-pointer ${
                highlightMode === m
                  ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-white"
                  : "opacity-65 hover:opacity-100"
              }`}
            >
              {m === "fill"
                ? t("media.settings.karaokeHighlightFill")
                : t("media.settings.karaokeHighlightGlow")}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-0.5 rounded-full bg-black/5 p-0.5 dark:bg-white/8">
          {(
            [
              { id: "sm", label: "S", title: t("media.settings.karaokeSizeSm") },
              { id: "md", label: "M", title: t("media.settings.karaokeSizeMd") },
              { id: "lg", label: "L", title: t("media.settings.karaokeSizeLg") },
            ] as const
          ).map((sz) => (
            <button
              key={sz.id}
              type="button"
              title={sz.title}
              onClick={() => onChangeFontSize(sz.id)}
              className={`rounded-full px-2 py-0.5 font-bold transition cursor-pointer ${
                fontSize === sz.id
                  ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-white"
                  : "opacity-65 hover:opacity-100"
              }`}
            >
              {sz.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-0.5 font-mono tabular-nums">
          <button
            type="button"
            onClick={() => onAdjustOffset(-250)}
            title={t("karaoke.offsetDelay")}
            className="rounded bg-black/6 px-1.5 py-0.5 font-bold hover:bg-black/12 dark:bg-white/10 dark:hover:bg-white/18 cursor-pointer"
          >
            -0.25s
          </button>
          <button
            type="button"
            onClick={onResetOffset}
            title={t("karaoke.offsetReset")}
            className="min-w-[40px] rounded px-1 py-0.5 text-center font-bold opacity-75 hover:opacity-100 cursor-pointer"
          >
            {formatOffsetShort(offsetMs)}
          </button>
          <button
            type="button"
            onClick={() => onAdjustOffset(250)}
            title={t("karaoke.offsetAdvance")}
            className="rounded bg-black/6 px-1.5 py-0.5 font-bold hover:bg-black/12 dark:bg-white/10 dark:hover:bg-white/18 cursor-pointer"
          >
            +0.25s
          </button>
        </div>
      </div>

      {/* Corpo testi scrollabile */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 text-center">
        {lyrics.status === "loading" ? (
          <div className="flex h-full items-center justify-center text-[12px] opacity-65">
            {t("karaoke.syncing")}
          </div>
        ) : lyrics.instrumental ? (
          <div className="flex h-full items-center justify-center text-[13px] font-semibold opacity-75">
            ♪ {t("karaoke.instrumentalLabel")} ♪
          </div>
        ) : lyrics.lines.length === 0 ? (
          <div className="flex h-full items-center justify-center text-[12px] opacity-60">
            {lyrics.status === "not_found"
              ? t("karaoke.notFound")
              : t("karaoke.idlePrompt")}
          </div>
        ) : (
          <div className="space-y-2 py-4">
            {lyrics.status === "plain" && (
              <div className="mb-2 inline-block rounded-full bg-black/8 px-2 py-0.5 text-[8.5px] font-bold uppercase opacity-65 dark:bg-white/12">
                {t("karaoke.plainBadge")}
              </div>
            )}
            {lyrics.lines.map((line, i) => {
              const isActive = lyrics.status === "synced" && i === activeIdx;
              const isPast = lyrics.status === "synced" && activeIdx >= 0 && i < activeIdx;
              return (
                <div
                  key={`${line.timeMs}-${i}`}
                  ref={isActive ? activeLineRef : undefined}
                  style={
                    isActive
                      ? highlightMode === "glow"
                        ? {
                            color: accent,
                            textShadow: `0 0 18px ${accent}`,
                          }
                        : {
                            backgroundImage: `linear-gradient(90deg, ${accent}, #f4f4f6)`,
                            WebkitBackgroundClip: "text",
                            color: "transparent",
                          }
                      : undefined
                  }
                  className={`leading-snug transition-all duration-200 ${
                    isActive
                      ? `${activeFontCls} scale-[1.03] font-extrabold`
                      : isPast
                      ? `${inactiveFontCls} font-semibold opacity-40`
                      : `${inactiveFontCls} font-medium opacity-70`
                  }`}
                >
                  {line.text || "♪"}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer playback + maniglia resize */}
      <div className="relative flex shrink-0 items-center justify-between border-t border-black/8 px-3 py-1.5 dark:border-white/10">
        <span ref={sizeLabelRef} className="font-mono text-[9px] tabular-nums opacity-55">
          {rect.width} × {rect.height} px
        </span>

        <div className="flex items-center gap-1.5">
          {onPrev && (
            <button
              type="button"
              onClick={onPrev}
              aria-label={t("media.prevTrackTitle")}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-black/6 hover:bg-black/12 dark:bg-white/10 dark:hover:bg-white/18 cursor-pointer"
            >
              <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
              </svg>
            </button>
          )}
          <button
            type="button"
            onClick={onTogglePlayPause}
            aria-label={isPlaying ? t("media.pauseShort") : t("media.play")}
            style={{ backgroundColor: accent }}
            className="flex h-8 w-8 items-center justify-center rounded-full text-white shadow-sm transition hover:opacity-92 active:scale-95 cursor-pointer"
          >
            {isPlaying ? (
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg className="h-4 w-4 translate-x-px" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>
          {onNext && (
            <button
              type="button"
              onClick={onNext}
              aria-label={t("media.nextTrack")}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-black/6 hover:bg-black/12 dark:bg-white/10 dark:hover:bg-white/18 cursor-pointer"
            >
              <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
              </svg>
            </button>
          )}
        </div>

        <div
          role="presentation"
          title={t("karaoke.resizeHint")}
          onPointerDown={(e) => beginInteraction(e, "resize")}
          className="flex h-6 w-6 cursor-nwse-resize items-end justify-end rounded p-0.5 text-[11px] leading-none opacity-60 hover:opacity-100 select-none touch-none"
        >
          ⤢
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : null;
};
