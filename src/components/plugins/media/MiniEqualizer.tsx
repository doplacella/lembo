import React from "react";

export interface MiniEqualizerProps {
  playing: boolean;
  color?: string | null;
  size?: "sm" | "md";
  className?: string;
}

const BAR_SPECS = [
  { activeH: "55%", delay: "0ms" },
  { activeH: "100%", delay: "160ms" },
  { activeH: "42%", delay: "320ms" },
  { activeH: "82%", delay: "80ms" },
] as const;

/**
 * Mini equalizzatore CSS leggero (4 barre, zero timer/hook JS).
 * Rispetta automaticamente `prefers-reduced-motion` globale.
 */
export const MiniEqualizer: React.FC<MiniEqualizerProps> = ({
  playing,
  color,
  size = "sm",
  className = "",
}) => {
  const heightCls = size === "md" ? "h-3.5" : "h-3";
  const barWidthCls = size === "md" ? "w-[3px]" : "w-[2.5px]";
  const fill = color?.trim() || "var(--wdi-accent)";

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-end gap-[2px] ${heightCls} ${className}`}
    >
      {BAR_SPECS.map((bar, idx) => (
        <span
          key={idx}
          style={{
            height: playing ? bar.activeH : "26%",
            backgroundColor: fill,
            animationDelay: playing ? bar.delay : undefined,
          }}
          className={`${barWidthCls} rounded-full transition-[height,opacity] duration-200 ${
            playing ? "animate-pulse opacity-95" : "opacity-35"
          }`}
        />
      ))}
    </span>
  );
};
