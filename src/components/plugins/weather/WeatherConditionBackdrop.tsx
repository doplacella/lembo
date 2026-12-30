import React from "react";
import { motion } from "motion/react";
import type { WeatherCondition } from "../../../types/plugins";
import { WeatherShaderCanvas } from "./WeatherShaderCanvas";

// Sfondo dinamico full-bleed in base alle condizioni meteo attuali
export const WeatherConditionBackdrop: React.FC<{
  condition: WeatherCondition;
  isDay: boolean;
  dynamicCanvasEffects?: boolean;
  animationsEnabled?: boolean;
  roundedClassName?: string;
}> = ({
  condition,
  isDay,
  dynamicCanvasEffects = true,
  animationsEnabled = true,
  roundedClassName = "rounded-[20px]",
}) => {
  if (dynamicCanvasEffects) {
    return (
      <WeatherShaderCanvas
        condition={condition}
        isDay={isDay}
        animationsEnabled={animationsEnabled}
        roundedClassName={roundedClassName}
      />
    );
  }

  if (condition === "clear" && isDay) {
    return (
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden ${roundedClassName} bg-linear-to-br from-sky-400/28 via-amber-300/22 to-orange-400/28 dark:from-sky-500/25 dark:via-amber-500/20 dark:to-orange-500/22`}
      >
        <motion.div
          animate={{ scale: [1, 1.16, 1], opacity: [0.55, 0.85, 0.55] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-6 -right-6 h-28 w-28 rounded-full bg-amber-400/35 blur-2xl"
        />
      </div>
    );
  }

  if (condition === "clear" && !isDay) {
    return (
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden ${roundedClassName} bg-linear-to-br from-indigo-950/82 via-slate-900/78 to-blue-950/82`}
      >
        {[
          { top: "18%", left: "16%", delay: 0 },
          { top: "28%", left: "66%", delay: 0.9 },
          { top: "22%", left: "82%", delay: 1.4 },
          { top: "58%", left: "74%", delay: 1.7 },
          { top: "70%", left: "28%", delay: 0.5 },
        ].map((st, idx) => (
          <motion.span
            key={idx}
            animate={{ opacity: [0.25, 0.95, 0.25] }}
            transition={{
              duration: 2.6,
              repeat: Infinity,
              delay: st.delay,
              ease: "easeInOut",
            }}
            style={{ top: st.top, left: st.left }}
            className="absolute h-1 w-1 rounded-full bg-white"
          />
        ))}
      </div>
    );
  }

  if (condition === "rain" || condition === "storm") {
    return (
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden ${roundedClassName} ${
          condition === "storm"
            ? "bg-linear-to-br from-slate-800/60 via-purple-950/50 to-slate-900/65"
            : "bg-linear-to-br from-slate-500/28 via-sky-700/25 to-blue-900/30"
        }`}
      >
        {[10, 26, 44, 62, 78, 90].map((leftPct, idx) => (
          <motion.span
            key={idx}
            animate={{ y: [-18, 190], opacity: [0, 0.72, 0] }}
            transition={{
              duration: 1.05 + (idx % 3) * 0.2,
              repeat: Infinity,
              delay: idx * 0.2,
              ease: "linear",
            }}
            style={{ left: `${leftPct}%`, top: 0 }}
            className="absolute h-3.5 w-[1.5px] -rotate-12 rounded-full bg-sky-300/75"
          />
        ))}
        {condition === "storm" && (
          <motion.div
            animate={{ opacity: [0, 0, 0.3, 0, 0.16, 0] }}
            transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
            className="absolute inset-0 bg-amber-200/25"
          />
        )}
      </div>
    );
  }

  if (condition === "snow") {
    return (
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden ${roundedClassName} bg-linear-to-br from-sky-300/30 via-cyan-200/22 to-indigo-300/28 dark:from-sky-900/45 dark:via-cyan-900/35 dark:to-indigo-950/45`}
      >
        {[12, 30, 50, 68, 86].map((leftPct, idx) => (
          <motion.span
            key={idx}
            animate={{
              y: [-10, 185],
              x: [0, idx % 2 === 0 ? 7 : -7, 0],
              opacity: [0, 0.9, 0],
            }}
            transition={{
              duration: 2.8 + idx * 0.35,
              repeat: Infinity,
              delay: idx * 0.4,
              ease: "easeInOut",
            }}
            style={{ left: `${leftPct}%`, top: 0 }}
            className="absolute h-1.5 w-1.5 rounded-full bg-white shadow-xs"
          />
        ))}
      </div>
    );
  }

  // Nuvoloso / Poco nuvoloso / Nebbia
  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${roundedClassName} ${
        condition === "partly-cloudy" && isDay
          ? "bg-linear-to-br from-sky-400/26 via-slate-300/20 to-amber-300/22 dark:from-sky-900/40 dark:via-slate-800/45 dark:to-amber-900/22"
          : "bg-linear-to-br from-slate-400/25 via-zinc-400/20 to-slate-500/28 dark:from-slate-800/55 dark:via-zinc-800/50 dark:to-slate-900/60"
      }`}
    >
      <motion.div
        animate={{ x: [-14, 18, -14] }}
        transition={{ duration: 7.5, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -top-4 left-6 h-16 w-44 rounded-full bg-white/25 blur-xl dark:bg-white/10"
      />
      <motion.div
        animate={{ x: [14, -14, 14] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        className="absolute bottom-2 right-8 h-14 w-36 rounded-full bg-white/20 blur-xl dark:bg-white/8"
      />
    </div>
  );
};
