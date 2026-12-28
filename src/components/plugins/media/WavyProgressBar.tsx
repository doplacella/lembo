import React, { useCallback, useEffect, useRef, useState } from "react";
import { formatTime } from "./mediaUtils";

const SVG_HEIGHT = 20;
const CENTER_Y = SVG_HEIGHT / 2;
const TRACK_PAD_X = 3;
const STROKE_WIDTH = 3;
const THUMB_GAP_HALF = 5;
const THUMB_WIDTH_IDLE = 3.5;
const THUMB_WIDTH_ACTIVE = 4.5;
const THUMB_HEIGHT_IDLE = 14;
const THUMB_HEIGHT_ACTIVE = 17;
const END_DOT_RADIUS = 1.75;
const SAMPLE_STEP_PX = 3;
const WAVE_AMPLITUDE_DET = 2.6;
const WAVE_AMPLITUDE_LIVE = 2.4;
const WAVELENGTH_DET_PX = 26;
const WAVELENGTH_LIVE_PX = 30;
const PHASE_SPEED_DET = 3.2;
const PHASE_SPEED_LIVE = 2.6;
const AMP_EASE_RATE = 10;
const MAX_FRAME_DT_SEC = 0.08;
const MIN_FRAME_INTERVAL_MS = 32; // ~30 fps per ridurre carico WV2:GPU/Renderer su 60-240 Hz
const AMP_EPSILON = 0.03;
const SCRUB_NOTIFY_FALLBACK_MS = 50;

function clampUnitRatio(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function ratioFromRect(clientX: number, rect: DOMRect): number {
  const innerW = Math.max(1, rect.width - TRACK_PAD_X * 2);
  return clampUnitRatio((clientX - rect.left - TRACK_PAD_X) / innerW);
}

function buildSineWavePath(
  startX: number,
  endX: number,
  centerY: number,
  amplitude: number,
  wavelengthPx: number,
  phaseRad: number
): string {
  const span = endX - startX;
  if (span <= 0.4) return "";
  if (amplitude <= AMP_EPSILON) {
    return `M${startX.toFixed(1)} ${centerY.toFixed(1)}L${endX.toFixed(1)} ${centerY.toFixed(1)}`;
  }
  const cmds: string[] = [];
  let x = startX;
  let first = true;
  while (x < endX) {
    const y = centerY + amplitude * Math.sin((x / wavelengthPx) * Math.PI * 2 - phaseRad);
    cmds.push(`${first ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
    first = false;
    x += SAMPLE_STEP_PX;
  }
  const endY =
    centerY + amplitude * Math.sin((endX / wavelengthPx) * Math.PI * 2 - phaseRad);
  cmds.push(`L${endX.toFixed(1)} ${endY.toFixed(1)}`);
  return cmds.join("");
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    onChange();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return reduced;
}

export interface WavyProgressBarProps {
  progressPct: number;
  isPlaying: boolean;
  isBuffering?: boolean;
  isIndeterminate?: boolean;
  interactive?: boolean;
  durationSec?: number;
  accentColor: string;
  animationsEnabled?: boolean;
  ariaLabel?: string;
  ariaValueMin?: number;
  ariaValueMax?: number;
  ariaValueNow?: number;
  title?: string;
  onSeekRatio?: (ratio: number) => void;
  onScrubRatioChange?: (ratio: number | null) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
}

export const WavyProgressBar: React.FC<WavyProgressBarProps> = ({
  progressPct,
  isPlaying,
  isBuffering = false,
  isIndeterminate = false,
  interactive = false,
  durationSec,
  accentColor,
  animationsEnabled = true,
  ariaLabel,
  ariaValueMin,
  ariaValueMax,
  ariaValueNow,
  title,
  onSeekRatio,
  onScrubRatioChange,
  onKeyDown,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const inactiveLineRef = useRef<SVGLineElement | null>(null);
  const endDotRef = useRef<SVGCircleElement | null>(null);
  const thumbRectRef = useRef<SVGRectElement | null>(null);
  const hoverPillRef = useRef<HTMLDivElement | null>(null);
  const hoverLabelRef = useRef<HTMLSpanElement | null>(null);
  const hoverRatioRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);
  const phaseRef = useRef<number>(0);
  const ampRef = useRef<number>(0);

  const [width, setWidth] = useState<number>(0);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragRatioRef = useRef<number | null>(null);
  const dragRectRef = useRef<DOMRect | null>(null);
  const isDraggingRef = useRef<boolean>(false);
  const activePointerIdRef = useRef<number | null>(null);
  const lastNotifiedKeyRef = useRef<string | null>(null);
  const lastNotifyTsRef = useRef<number>(0);
  const prefersReducedMotion = usePrefersReducedMotion();

  const canInteract = Boolean(interactive && !isIndeterminate && onSeekRatio);
  const safeDurationSec =
    typeof durationSec === "number" && Number.isFinite(durationSec) && durationSec > 0
      ? durationSec
      : 0;
  const canPreviewTime = Boolean(canInteract && safeDurationSec > 0);
  const clampedProgressRatio = clampUnitRatio(progressPct / 100);
  const motionAllowed = animationsEnabled && !prefersReducedMotion;
  const wantWave = isPlaying && motionAllowed;
  const thumbW = isDragging || isHovered ? THUMB_WIDTH_ACTIVE : THUMB_WIDTH_IDLE;
  const thumbH = isDragging || isHovered ? THUMB_HEIGHT_ACTIVE : THUMB_HEIGHT_IDLE;

  const waveGeometryRef = useRef({
    width,
    clampedProgressRatio,
    canInteract,
    isIndeterminate,
    isPlaying,
    isBuffering,
    thumbW,
    safeDurationSec,
    canPreviewTime,
  });
  waveGeometryRef.current = {
    width,
    clampedProgressRatio,
    canInteract,
    isIndeterminate,
    isPlaying,
    isBuffering,
    thumbW,
    safeDurationSec,
    canPreviewTime,
  };

  // Aggiorna SVG direttamente via ref senza re-render React durante il trascinamento
  const paintGeometry = useCallback((amp: number, phase: number) => {
    const geom = waveGeometryRef.current;
    if (geom.width <= 0) return;

    const dragRatio = dragRatioRef.current;
    const effectiveRatio =
      dragRatio !== null && geom.canInteract ? dragRatio : geom.clampedProgressRatio;
    const usableW = Math.max(1, geom.width - TRACK_PAD_X * 2);
    const thumbX = TRACK_PAD_X + effectiveRatio * usableW;
    const activeStartX = geom.isIndeterminate ? 2 : TRACK_PAD_X;
    const activeEndX = geom.isIndeterminate
      ? Math.max(2, geom.width - 2)
      : geom.canInteract
      ? Math.max(TRACK_PAD_X, thumbX - THUMB_GAP_HALF)
      : thumbX;
    const inactiveStartX = geom.canInteract ? thumbX + THUMB_GAP_HALF : thumbX;
    const inactiveEndX = Math.max(TRACK_PAD_X, geom.width - TRACK_PAD_X);

    const pathEl = pathRef.current;
    if (pathEl) {
      const d = buildSineWavePath(
        activeStartX,
        activeEndX,
        CENTER_Y,
        amp,
        geom.isIndeterminate ? WAVELENGTH_LIVE_PX : WAVELENGTH_DET_PX,
        phase
      );
      pathEl.setAttribute("d", d);
      const activeOpacity = geom.isIndeterminate
        ? geom.isPlaying
          ? "0.95"
          : geom.isBuffering
          ? "0.85"
          : "0.45"
        : activeEndX - activeStartX > 0.5
        ? "1"
        : "0";
      pathEl.style.opacity = activeOpacity;
    }

    const lineEl = inactiveLineRef.current;
    if (lineEl) {
      const showLine = !geom.isIndeterminate && inactiveEndX - inactiveStartX > 1;
      if (showLine) {
        lineEl.setAttribute("x1", inactiveStartX.toFixed(1));
        lineEl.setAttribute("x2", inactiveEndX.toFixed(1));
        lineEl.style.opacity = "1";
      } else {
        lineEl.style.opacity = "0";
      }
    }

    const dotEl = endDotRef.current;
    if (dotEl) {
      const showDot =
        !geom.isIndeterminate && geom.canInteract && inactiveEndX - inactiveStartX > 4;
      if (showDot) {
        dotEl.setAttribute("cx", inactiveEndX.toFixed(1));
        dotEl.style.opacity = "0.78";
      } else {
        dotEl.style.opacity = "0";
      }
    }

    const thumbEl = thumbRectRef.current;
    if (thumbEl) {
      thumbEl.setAttribute("x", (thumbX - geom.thumbW / 2).toFixed(1));
    }
  }, []);

  const updateHoverPill = useCallback((ratio: number | null) => {
    const pillEl = hoverPillRef.current;
    const labelEl = hoverLabelRef.current;
    if (!pillEl || !labelEl) return;
    const geom = waveGeometryRef.current;
    if (!geom.canPreviewTime || ratio === null || geom.width <= 0) {
      pillEl.style.opacity = "0";
      return;
    }
    const clamped = clampUnitRatio(ratio);
    const usableW = Math.max(1, geom.width - TRACK_PAD_X * 2);
    const rawX = TRACK_PAD_X + clamped * usableW;
    const clampedX = Math.max(20, Math.min(Math.max(20, geom.width - 20), rawX));
    labelEl.textContent = formatTime(clamped * geom.safeDurationSec);
    pillEl.style.left = `${clampedX.toFixed(1)}px`;
    pillEl.style.opacity = "1";
  }, []);

  const cancelDragRaf = useCallback(() => {
    if (dragRafRef.current !== null) {
      window.cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
  }, []);

  const scheduleDragPaint = useCallback(() => {
    // Se il loop wave rAF è già attivo, aggiornerà anche thumb/line al prossimo frame
    if (rafRef.current !== null || dragRafRef.current !== null) return;
    dragRafRef.current = window.requestAnimationFrame(() => {
      dragRafRef.current = null;
      paintGeometry(ampRef.current, phaseRef.current);
    });
  }, [paintGeometry]);

  const notifyScrub = useCallback(
    (ratio: number, force: boolean) => {
      if (!onScrubRatioChange) return;
      const totalSec =
        typeof ariaValueMax === "number" && ariaValueMax > 0 ? ariaValueMax : 0;
      if (totalSec > 0) {
        const key = `${Math.floor(ratio * totalSec)}:${Math.ceil(
          (1 - ratio) * totalSec
        )}`;
        if (!force && lastNotifiedKeyRef.current === key) return;
        lastNotifiedKeyRef.current = key;
        lastNotifyTsRef.current = performance.now();
        onScrubRatioChange(ratio);
        return;
      }
      const now = performance.now();
      if (!force && now - lastNotifyTsRef.current < SCRUB_NOTIFY_FALLBACK_MS) {
        return;
      }
      lastNotifyTsRef.current = now;
      onScrubRatioChange(ratio);
    },
    [onScrubRatioChange, ariaValueMax]
  );

  useEffect(() => cancelDragRaf, [cancelDragRaf]);

  useEffect(() => {
    if (!canInteract && isDraggingRef.current) {
      cancelDragRaf();
      isDraggingRef.current = false;
      dragRatioRef.current = null;
      dragRectRef.current = null;
      activePointerIdRef.current = null;
      lastNotifiedKeyRef.current = null;
      setIsDragging(false);
      onScrubRatioChange?.(null);
    }
    if (!canPreviewTime) {
      hoverRatioRef.current = null;
      updateHoverPill(null);
    }
  }, [canInteract, canPreviewTime, cancelDragRaf, onScrubRatioChange, updateHoverPill]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (isDraggingRef.current) {
        dragRectRef.current = rect;
      }
      const next = Math.max(0, Math.round(rect.width));
      setWidth((prev) => (prev === next ? prev : next));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Sincronizza immediatamente la geometria SVG su cambio progresso, larghezza o hover
  useEffect(() => {
    if (!motionAllowed && ampRef.current !== 0) {
      ampRef.current = 0;
    }
    paintGeometry(ampRef.current, phaseRef.current);
  }, [
    width,
    clampedProgressRatio,
    canInteract,
    isIndeterminate,
    isPlaying,
    isBuffering,
    isDragging,
    thumbW,
    motionAllowed,
    paintGeometry,
  ]);

  // Loop rAF senza re-render React: si ferma completamente quando in pausa e appiattito
  useEffect(() => {
    if (width <= 0) return;
    const targetAmp = wantWave
      ? isIndeterminate
        ? WAVE_AMPLITUDE_LIVE
        : WAVE_AMPLITUDE_DET
      : 0;

    if (!motionAllowed) {
      ampRef.current = 0;
      paintGeometry(0, phaseRef.current);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    if (targetAmp === 0 && ampRef.current <= AMP_EPSILON) {
      ampRef.current = 0;
      paintGeometry(0, phaseRef.current);
      return;
    }

    lastTsRef.current = 0;
    const speed = isIndeterminate ? PHASE_SPEED_LIVE : PHASE_SPEED_DET;

    const tick = (nowTs: number) => {
      if (
        lastTsRef.current > 0 &&
        nowTs - lastTsRef.current < MIN_FRAME_INTERVAL_MS &&
        targetAmp > 0
      ) {
        rafRef.current = window.requestAnimationFrame(tick);
        return;
      }
      const prevTs = lastTsRef.current || nowTs;
      lastTsRef.current = nowTs;
      const dt = Math.min(MAX_FRAME_DT_SEC, Math.max(0, (nowTs - prevTs) / 1000));

      const nextAmp =
        ampRef.current + (targetAmp - ampRef.current) * Math.min(1, dt * AMP_EASE_RATE);
      ampRef.current = Math.abs(targetAmp - nextAmp) < AMP_EPSILON ? targetAmp : nextAmp;

      if (ampRef.current > AMP_EPSILON) {
        phaseRef.current = (phaseRef.current + dt * speed) % (Math.PI * 2);
      }

      paintGeometry(ampRef.current, phaseRef.current);

      if (targetAmp === 0 && ampRef.current === 0) {
        rafRef.current = null;
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [width, wantWave, isIndeterminate, motionAllowed, paintGeometry]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canInteract || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Alcuni contesti sintetici non espongono capture pointer
    }
    const rect = e.currentTarget.getBoundingClientRect();
    dragRectRef.current = rect;
    activePointerIdRef.current = e.pointerId;
    isDraggingRef.current = true;
    const ratio = ratioFromRect(e.clientX, rect);
    dragRatioRef.current = ratio;
    lastNotifiedKeyRef.current = null;
    setIsDragging(true);
    paintGeometry(ampRef.current, phaseRef.current);
    updateHoverPill(ratio);
    notifyScrub(ratio, true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) {
      if (canPreviewTime && e.pointerType !== "touch") {
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width > 0) {
          const hoverRatio = ratioFromRect(e.clientX, rect);
          hoverRatioRef.current = hoverRatio;
          updateHoverPill(hoverRatio);
        }
      }
      return;
    }
    if (!canInteract) return;
    let rect = dragRectRef.current;
    if (!rect || rect.width <= 0) {
      rect = e.currentTarget.getBoundingClientRect();
      dragRectRef.current = rect;
    }
    const ratio = ratioFromRect(e.clientX, rect);
    dragRatioRef.current = ratio;
    scheduleDragPaint();
    updateHoverPill(ratio);
    notifyScrub(ratio, false);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>, commit: boolean) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    cancelDragRaf();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignora release non valido
    }

    let finalRatio = dragRatioRef.current;
    const rect = dragRectRef.current;
    if (commit && Number.isFinite(e.clientX) && rect && rect.width > 0) {
      finalRatio = ratioFromRect(e.clientX, rect);
    }
    dragRectRef.current = null;
    isDraggingRef.current = false;
    lastNotifiedKeyRef.current = null;

    if (commit && finalRatio !== null && onSeekRatio) {
      onSeekRatio(finalRatio);
    }
    dragRatioRef.current = null;
    setIsDragging(false);
    onScrubRatioChange?.(null);
    updateHoverPill(hoverRatioRef.current);
  };

  return (
    <div
      ref={containerRef}
      role={canInteract ? "slider" : undefined}
      tabIndex={canInteract ? 0 : undefined}
      aria-label={canInteract ? ariaLabel : undefined}
      aria-valuemin={canInteract ? ariaValueMin : undefined}
      aria-valuemax={canInteract ? ariaValueMax : undefined}
      aria-valuenow={canInteract ? ariaValueNow : undefined}
      title={title}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishDrag(e, true)}
      onPointerCancel={(e) => finishDrag(e, false)}
      onLostPointerCapture={(e) => finishDrag(e, false)}
      onMouseEnter={(e) => {
        setIsHovered(true);
        if (canPreviewTime) {
          const rect = e.currentTarget.getBoundingClientRect();
          if (rect.width > 0) {
            const hoverRatio = ratioFromRect(e.clientX, rect);
            hoverRatioRef.current = hoverRatio;
            updateHoverPill(hoverRatio);
          }
        }
      }}
      onMouseLeave={() => {
        setIsHovered(false);
        hoverRatioRef.current = null;
        if (!isDraggingRef.current) {
          updateHoverPill(null);
        }
      }}
      onKeyDown={onKeyDown}
      style={{ contain: "layout style" }}
      className={`relative flex h-5 w-full select-none items-center outline-none touch-none ${
        canInteract ? "cursor-pointer" : ""
      } ${isBuffering && isIndeterminate ? "animate-pulse" : ""}`}
    >
      {canPreviewTime && width > 0 && (
        <div
          ref={hoverPillRef}
          aria-hidden="true"
          style={{
            bottom: "calc(100% + 2px)",
            left: "20px",
            opacity: 0,
            borderColor: `color-mix(in srgb, ${accentColor} 45%, rgba(255, 255, 255, 0.16))`,
            transition: motionAllowed ? "opacity 120ms ease" : "none",
          }}
          className="pointer-events-none absolute z-30 -translate-x-1/2 rounded-full border bg-zinc-900/92 px-1.5 py-0.5 text-[9px] font-bold leading-none tabular-nums text-white shadow-sm backdrop-blur-xs dark:bg-zinc-950/92 dark:text-zinc-50"
        >
          <span ref={hoverLabelRef}>0:00</span>
        </div>
      )}
      {width > 0 && (
        <svg
          aria-hidden="true"
          width={width}
          height={SVG_HEIGHT}
          viewBox={`0 0 ${width} ${SVG_HEIGHT}`}
          style={{ transform: "translateZ(0)" }}
          className="h-5 w-full overflow-visible"
        >
          {/* Traccia inattiva lineare (destra) */}
          {!isIndeterminate && (
            <line
              ref={inactiveLineRef}
              y1={CENTER_Y}
              y2={CENTER_Y}
              strokeWidth={STROKE_WIDTH}
              strokeLinecap="round"
              style={{ opacity: 0 }}
              className="stroke-black/14 dark:stroke-white/18"
            />
          )}

          {/* Indicatore di fine traccia (firma Material 3 Expressive) */}
          {!isIndeterminate && canInteract && (
            <circle
              ref={endDotRef}
              cy={CENTER_Y}
              r={END_DOT_RADIUS}
              style={{ fill: accentColor, opacity: 0 }}
            />
          )}

          {/* Segmento attivo sinusoidale (appiattito morbidamente in pausa) */}
          <path
            ref={pathRef}
            fill="none"
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              stroke: accentColor,
              opacity: 0,
              transition: "stroke 200ms ease, opacity 180ms ease",
            }}
          />

          {/* Thumb verticale a pillola (Material 3 Expressive) */}
          {canInteract && (
            <rect
              ref={thumbRectRef}
              y={CENTER_Y - thumbH / 2}
              width={thumbW}
              height={thumbH}
              rx={thumbW / 2}
              style={{
                fill: accentColor,
                transition: isDragging
                  ? "fill 200ms ease"
                  : "width 140ms ease, height 140ms ease, y 140ms ease, fill 200ms ease",
              }}
              strokeWidth={0.75}
              className="stroke-white/85 dark:stroke-zinc-950/80"
            />
          )}
        </svg>
      )}
    </div>
  );
};
