import React from "react";

interface NotchBottomProgressProps {
  progressPct: number;
  accentColor?: string;
  insetX?: number;
  heightPx?: number;
  bottomOffsetPx?: number;
  animationsEnabled?: boolean;
}

export const NotchBottomProgress: React.FC<NotchBottomProgressProps> = ({
  progressPct,
  accentColor = "var(--wdi-accent)",
  insetX = 10,
  heightPx = 2,
  bottomOffsetPx = 0.5,
  animationsEnabled = true,
}) => {
  if (!Number.isFinite(progressPct) || progressPct <= 0) {
    return null;
  }

  const ratio = Math.min(1, Math.max(0.01, progressPct / 100));
  const safeInset = Math.max(0, Math.round(insetX));

  return (
    <div
      aria-hidden="true"
      style={{
        left: `${safeInset}px`,
        right: `${safeInset}px`,
        bottom: `${bottomOffsetPx}px`,
        height: `${heightPx}px`,
      }}
      className="pointer-events-none absolute z-40 overflow-hidden rounded-full bg-black/10 dark:bg-white/12"
    >
      <div
        style={{
          transform: `scaleX(${ratio.toFixed(4)})`,
          transformOrigin: "left center",
          backgroundColor: accentColor,
          boxShadow: `0 0 6px color-mix(in srgb, ${accentColor} 55%, transparent)`,
          transition: animationsEnabled
            ? "transform 280ms linear, background-color 220ms ease"
            : "none",
        }}
        className="h-full w-full rounded-full will-change-transform"
      />
    </div>
  );
};
