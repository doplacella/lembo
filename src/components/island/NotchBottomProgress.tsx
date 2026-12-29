import React from "react";

interface NotchBottomProgressProps {
  progressPct: number;
  accentColor?: string;
  insetX?: number;
  heightPx?: number;
  bottomOffsetPx?: number;
  animationsEnabled?: boolean;
  variant?: "default" | "ultra";
}

export const NotchBottomProgress: React.FC<NotchBottomProgressProps> = ({
  progressPct,
  accentColor = "var(--wdi-accent)",
  insetX = 14,
  heightPx = 2.5,
  bottomOffsetPx = 2,
  animationsEnabled = true,
  variant = "default",
}) => {
  if (!Number.isFinite(progressPct) || progressPct <= 0) {
    return null;
  }

  const ratio = Math.min(1, Math.max(0.015, progressPct / 100));
  const translatePct = ((ratio - 1) * 100).toFixed(3);
  const safeInset = Math.max(0, Math.round(insetX));
  const isUltra = variant === "ultra";
  const motionTransition = animationsEnabled
    ? "transform 280ms linear, background 220ms ease"
    : "none";

  return (
    <div
      aria-hidden="true"
      style={{
        left: `${safeInset}px`,
        right: `${safeInset}px`,
        bottom: `${bottomOffsetPx}px`,
        height: `${heightPx}px`,
      }}
      className="pointer-events-none absolute z-40"
    >
      {/* Alone luminoso morbido verso il vetro (gradiente + maschera verticale, zero blur GPU) */}
      <div
        style={{
          WebkitMaskImage:
            "linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.32) 48%, transparent 100%)",
          maskImage:
            "linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.32) 48%, transparent 100%)",
          opacity: isUltra ? 0.55 : 0.78,
        }}
        className={`pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden rounded-full ${
          isUltra ? "-top-[3px]" : "-top-[5px]"
        }`}
      >
        <div
          style={{
            transform: `translateX(${translatePct}%)`,
            background: `linear-gradient(90deg, transparent 0%, color-mix(in srgb, ${accentColor} 18%, transparent) 52%, color-mix(in srgb, ${accentColor} 62%, transparent) 92%, color-mix(in srgb, ${accentColor} 80%, white 20%) 100%)`,
            transition: motionTransition,
          }}
          className="h-full w-full will-change-transform"
        />
      </div>

      {/* Traccia incassata sottile + filamento luminoso a gradiente con punta speculare */}
      <div
        style={{
          boxShadow: "inset 0 0.5px 0 rgba(0, 0, 0, 0.08)",
        }}
        className="relative h-full w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.11]"
      >
        <div
          style={{
            transform: `translateX(${translatePct}%)`,
            background: `linear-gradient(90deg, color-mix(in srgb, ${accentColor} 42%, transparent) 0%, color-mix(in srgb, ${accentColor} 82%, transparent) 52%, ${accentColor} 86%, color-mix(in srgb, ${accentColor} 78%, white 22%) 100%)`,
            transition: motionTransition,
          }}
          className="relative h-full w-full rounded-full will-change-transform"
        >
          <span
            style={{
              background: `linear-gradient(90deg, transparent 0%, color-mix(in srgb, ${accentColor} 80%, white 20%) 48%, color-mix(in srgb, ${accentColor} 48%, white 52%) 100%)`,
              boxShadow: `0 0 ${isUltra ? 3 : 5}px color-mix(in srgb, ${accentColor} 75%, white 25%)`,
            }}
            className={`absolute inset-y-0 right-0 rounded-full ${
              isUltra ? "w-2" : "w-3.5"
            }`}
          />
        </div>
      </div>
    </div>
  );
};
