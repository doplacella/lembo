import React from "react";

interface CompactMiniWaveformProps {
  color: string;
  animationsEnabled?: boolean;
  className?: string;
}

const BARS: { x: number; cls: string; delay: string; idleScale: number }[] = [
  { x: 0.6, cls: "wdi-mini-wave-a", delay: "0s", idleScale: 0.42 },
  { x: 3.4, cls: "wdi-mini-wave-b", delay: "0.18s", idleScale: 0.78 },
  { x: 6.2, cls: "wdi-mini-wave-a", delay: "0.36s", idleScale: 1.0 },
  { x: 9.0, cls: "wdi-mini-wave-b", delay: "0.24s", idleScale: 0.68 },
  { x: 11.8, cls: "wdi-mini-wave-a", delay: "0.48s", idleScale: 0.48 },
];

export const CompactMiniWaveform: React.FC<CompactMiniWaveformProps> = ({
  color,
  animationsEnabled = true,
  className = "h-2.5 w-3.5 shrink-0",
}) => (
  <svg
    aria-hidden="true"
    width="14"
    height="10"
    viewBox="0 0 14 10"
    className={className}
  >
    {BARS.map((bar) => (
      <rect
        key={bar.x}
        x={bar.x}
        y={1}
        width={1.6}
        height={8}
        rx={0.8}
        fill={color}
        style={
          animationsEnabled
            ? { animationDelay: bar.delay }
            : { transform: `scaleY(${bar.idleScale})` }
        }
        className={`wdi-mini-wave-bar${animationsEnabled ? ` ${bar.cls}` : ""}`}
      />
    ))}
  </svg>
);
