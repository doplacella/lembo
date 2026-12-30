import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  buildWavySegmentPath,
  computeWavyBarGeometry,
} from "../../utils/wavyPathCore";

export interface WavyGradientStop {
  offset: string;
  color: string;
}

export interface WavyLinearProgressProps {
  progressPct: number;
  startPct?: number;
  heightPx?: number;
  strokeWidth?: number;
  amplitudePx?: number;
  wavelengthPx?: number;
  defaultWidthPx?: number;
  color?: string;
  gradientStops?: readonly WavyGradientStop[];
  trackClassName?: string;
  animate?: boolean;
  indeterminate?: boolean;
  phaseRad?: number;
  flat?: boolean;
  animationsEnabled?: boolean;
  ariaLabel?: string;
  ariaValueNow?: number;
  role?: "progressbar";
  className?: string;
}

const FRAME_INTERVAL_MS = 32; // ~30 fps per contenere CPU/GPU sui pannelli animati

export const WavyLinearProgress: React.FC<WavyLinearProgressProps> = ({
  progressPct,
  startPct = 0,
  heightPx = 8,
  strokeWidth = 2.4,
  amplitudePx = 1.35,
  wavelengthPx = 18,
  defaultWidthPx = 0,
  color = "var(--wdi-accent)",
  gradientStops,
  trackClassName = "stroke-black/12 dark:stroke-white/16",
  animate = false,
  indeterminate = false,
  phaseRad = 0,
  flat = false,
  animationsEnabled = true,
  ariaLabel,
  ariaValueNow,
  role,
  className = "",
}) => {
  const prefersReducedMotion = useReducedMotion();
  const gradIdRaw = useId();
  const gradId = useMemo(
    () => `wdi-wavy-${gradIdRaw.replace(/[^a-zA-Z0-9_-]/g, "")}`,
    [gradIdRaw]
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number>(defaultWidthPx);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) {
        setMeasuredWidth((prev) => (prev === next ? prev : next));
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const width = measuredWidth > 0 ? measuredWidth : defaultWidthPx;
  const geom = useMemo(
    () => computeWavyBarGeometry(width, heightPx, strokeWidth, progressPct, startPct),
    [width, heightPx, strokeWidth, progressPct, startPct]
  );

  const shouldLoop =
    (animate || indeterminate) && !flat && animationsEnabled && !prefersReducedMotion;
  const effectiveAmp = flat ? 0 : amplitudePx;

  useEffect(() => {
    if (!shouldLoop || width <= 0) return;

    let rafId = 0;
    let lastDrawTs = 0;
    let phase = 0;
    let travel = 0;
    const usable = Math.max(1, geom.trackEndX - geom.trackStartX);

    const paint = (nowTs: number) => {
      if (nowTs - lastDrawTs >= FRAME_INTERVAL_MS) {
        const dtSec = lastDrawTs === 0 ? 0.032 : Math.min(0.08, (nowTs - lastDrawTs) / 1000);
        lastDrawTs = nowTs;
        phase += dtSec * 4.1;

        const el = pathRef.current;
        if (el) {
          if (indeterminate) {
            travel = (travel + dtSec * 0.72) % 1;
            const segW = Math.max(14, usable * 0.34);
            const rawStart = geom.trackStartX - segW + (usable + segW) * travel;
            const sX = Math.max(geom.trackStartX, rawStart);
            const eX = Math.min(geom.trackEndX, rawStart + segW);
            el.setAttribute(
              "d",
              buildWavySegmentPath(sX, eX, geom.centerY, effectiveAmp, wavelengthPx, phase)
            );
          } else {
            el.setAttribute(
              "d",
              buildWavySegmentPath(
                geom.activeStartX,
                geom.activeEndX,
                geom.centerY,
                effectiveAmp,
                wavelengthPx,
                phase
              )
            );
          }
        }
      }
      rafId = window.requestAnimationFrame(paint);
    };

    rafId = window.requestAnimationFrame(paint);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    shouldLoop,
    width,
    indeterminate,
    effectiveAmp,
    wavelengthPx,
    geom.trackStartX,
    geom.trackEndX,
    geom.activeStartX,
    geom.activeEndX,
    geom.centerY,
  ]);

  const staticPath = useMemo(() => {
    if (width <= 0) return "";
    if (indeterminate) {
      const segW = Math.max(14, (geom.trackEndX - geom.trackStartX) * 0.42);
      const midStart = geom.trackStartX + Math.max(0, (geom.trackEndX - geom.trackStartX - segW) / 2);
      return buildWavySegmentPath(
        midStart,
        Math.min(geom.trackEndX, midStart + segW),
        geom.centerY,
        effectiveAmp,
        wavelengthPx,
        phaseRad
      );
    }
    return buildWavySegmentPath(
      geom.activeStartX,
      geom.activeEndX,
      geom.centerY,
      effectiveAmp,
      wavelengthPx,
      phaseRad
    );
  }, [width, indeterminate, geom, effectiveAmp, wavelengthPx, phaseRad]);

  const strokePaint = gradientStops && gradientStops.length > 0 ? `url(#${gradId})` : color;

  return (
    <div
      ref={containerRef}
      role={role}
      aria-label={ariaLabel}
      aria-valuemin={role === "progressbar" && !indeterminate ? 0 : undefined}
      aria-valuemax={role === "progressbar" && !indeterminate ? 100 : undefined}
      aria-valuenow={role === "progressbar" && !indeterminate ? ariaValueNow : undefined}
      style={{ height: `${heightPx}px` }}
      className={`relative flex w-full items-center ${className}`}
    >
      {width > 0 && (
        <svg
          aria-hidden="true"
          width={width}
          height={heightPx}
          viewBox={`0 0 ${width} ${heightPx}`}
          className="h-full w-full overflow-visible"
        >
          {gradientStops && gradientStops.length > 0 && (
            <defs>
              <linearGradient
                id={gradId}
                gradientUnits="userSpaceOnUse"
                x1={geom.trackStartX}
                y1={0}
                x2={geom.trackEndX}
                y2={0}
              >
                {gradientStops.map((stop, idx) => (
                  <stop key={`${idx}-${stop.offset}`} offset={stop.offset} stopColor={stop.color} />
                ))}
              </linearGradient>
            </defs>
          )}
          <line
            x1={geom.trackStartX}
            y1={geom.centerY}
            x2={geom.trackEndX}
            y2={geom.centerY}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            className={trackClassName}
          />
          <path
            ref={pathRef}
            d={staticPath}
            fill="none"
            stroke={strokePaint}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
};
