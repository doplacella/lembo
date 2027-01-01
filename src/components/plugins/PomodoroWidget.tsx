import React, { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n";
import {
  POMODORO_MAX_MINUTES,
  POMODORO_MIN_MINUTES,
  clampPomodoroMinutes,
} from "../../hooks/usePomodoro";
import type {
  CalendarEventItem,
  NoteItem,
  PomodoroFocusTarget,
  PomodoroPhase,
  PomodoroPreferences,
  PomodoroState,
} from "../../types/plugins";
import {
  CardGearButton,
  DEFAULT_POMODORO_CARD_PREFS,
  type PomodoroCardPrefs,
} from "./utility/utilityCardTypes";

function formatClock(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
}

const PRESET_MINUTES = [5, 10, 25] as const;
const PX_PER_MIN = 10;
const WHEEL_STEP_THRESHOLD = 24;
const MIN_TICK_INTERVAL_MS = 28;
const RULER_MINUTES: number[] = Array.from(
  { length: POMODORO_MAX_MINUTES - POMODORO_MIN_MINUTES + 1 },
  (_, idx) => POMODORO_MIN_MINUTES + idx
);

let sharedDialAudioCtx: AudioContext | null = null;
let lastDialTickMs = 0;

function playDialTactileClick(): void {
  const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (nowMs - lastDialTickMs < MIN_TICK_INTERVAL_MS) return;
  lastDialTickMs = nowMs;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedDialAudioCtx || sharedDialAudioCtx.state === "closed") {
      sharedDialAudioCtx = new AudioCtx();
    }
    const ctx = sharedDialAudioCtx;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1650, t0);
    osc.frequency.exponentialRampToValueAtTime(620, t0 + 0.014);
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.exponentialRampToValueAtTime(0.048, t0 + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.018);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.02);
  } catch {
    // Ignora se Web Audio non è disponibile
  }
}

export const PomodoroCompact: React.FC<{ pomodoro: PomodoroState }> = ({
  pomodoro,
}) => {
  const isDirty = pomodoro.isRunning || pomodoro.secondsLeft !== pomodoro.totalSeconds;
  if (!isDirty) {
    return null;
  }

  return (
    <div className="flex items-center gap-1 text-[11px] font-semibold tabular-nums">
      <span
        className={`inline-block h-1.5 w-1.5 rounded-full ${
          pomodoro.isRunning
            ? pomodoro.phase === "focus"
              ? "animate-pulse bg-[#f59e0b]"
              : "animate-pulse bg-emerald-400"
            : "bg-amber-400"
        }`}
      />
      <span>{formatClock(pomodoro.secondsLeft)}</span>
    </div>
  );
};

interface PomodoroExpandedCardProps {
  pomodoro: PomodoroState;
  prefs: PomodoroPreferences;
  activeTaskTitle?: string | null;
  noteItems?: NoteItem[];
  todayEvents?: CalendarEventItem[];
  googleAuthenticated?: boolean;
  focusTarget?: PomodoroFocusTarget;
  onSelectFocusTarget?: (target: PomodoroFocusTarget) => void;
  eyeBreakEnabled?: boolean;
  onToggleEyeBreak?: () => void;
  eyeBreakDue?: boolean;
  eyeBreakSecondsLeft?: number | null;
  onStartEyeBreak?: () => void;
  onDismissEyeBreak?: () => void;
  onToggleRunning: () => void;
  onReset: () => void;
  onSwitchPhase: (phase: PomodoroPhase) => void;
  onSetCustomMinutes?: (minutes: number) => void;
  onToggleSound?: () => void;
  colSpan?: number;
  rowSpan?: number;
  cardPrefs?: PomodoroCardPrefs;
  editMode?: boolean;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}

export const PomodoroExpandedCard: React.FC<PomodoroExpandedCardProps> = ({
  pomodoro,
  prefs,
  onToggleRunning,
  onReset,
  onSwitchPhase,
  onSetCustomMinutes,
  onToggleSound,
  colSpan = 2,
  rowSpan = 2,
  cardPrefs = DEFAULT_POMODORO_CARD_PREFS,
  editMode = false,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const dialRef = useRef<HTMLDivElement | null>(null);
  const wheelAccumRef = useRef<number>(0);
  const inertiaRafRef = useRef<number | null>(null);
  const lastCommittedMinRef = useRef<number>(
    clampPomodoroMinutes(pomodoro.secondsLeft / 60)
  );
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startMin: number;
    lastX: number;
    lastT: number;
    velocityMinPerMs: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startMin: 25,
    lastX: 0,
    lastT: 0,
    velocityMinPerMs: 0,
  });

  const [dragMin, setDragMin] = useState<number | null>(null);

  const dialClickEnabled = prefs.dialClickEnabled ?? true;
  const dialClickEnabledRef = useRef<boolean>(dialClickEnabled);
  dialClickEnabledRef.current = dialClickEnabled;
  const isRunningRef = useRef<boolean>(pomodoro.isRunning);
  isRunningRef.current = pomodoro.isRunning;
  const onSetCustomMinutesRef = useRef(onSetCustomMinutes);
  onSetCustomMinutesRef.current = onSetCustomMinutes;

  const stopInertia = useCallback(() => {
    if (inertiaRafRef.current !== null) {
      window.cancelAnimationFrame(inertiaRafRef.current);
      inertiaRafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopInertia();
    };
  }, [stopInertia]);

  useEffect(() => {
    if (pomodoro.isRunning) {
      stopInertia();
      dragStateRef.current.active = false;
      setDragMin(null);
    }
  }, [pomodoro.isRunning, stopInertia]);

  const baseDisplayMin = Math.max(
    POMODORO_MIN_MINUTES,
    Math.min(POMODORO_MAX_MINUTES, pomodoro.secondsLeft / 60)
  );
  const displayMin = dragMin ?? baseDisplayMin;
  const snappedMin = clampPomodoroMinutes(displayMin);
  const totalPresetMin = Math.round(pomodoro.totalSeconds / 60);
  const isFocusPhase = pomodoro.phase === "focus";

  if (!dragStateRef.current.active && inertiaRafRef.current === null) {
    lastCommittedMinRef.current = clampPomodoroMinutes(pomodoro.secondsLeft / 60);
  }

  const commitMinutesIfChanged = useCallback((rawMin: number, forceSound = false) => {
    const next = clampPomodoroMinutes(rawMin);
    const changed = next !== lastCommittedMinRef.current;
    if (changed) {
      lastCommittedMinRef.current = next;
      onSetCustomMinutesRef.current?.(next);
      if (dialClickEnabledRef.current) {
        playDialTactileClick();
      }
    } else if (forceSound && dialClickEnabledRef.current) {
      playDialTactileClick();
    }
  }, []);

  const stepMinutes = useCallback(
    (delta: number) => {
      if (isRunningRef.current || !onSetCustomMinutesRef.current) return;
      stopInertia();
      const target = clampPomodoroMinutes(lastCommittedMinRef.current + delta);
      setDragMin(null);
      commitMinutesIfChanged(target);
    },
    [commitMinutesIfChanged, stopInertia]
  );

  // Listener wheel non-passive per impedire lo scroll/chiusura della barra durante la regolazione ghiera
  useEffect(() => {
    const el = dialRef.current;
    if (!el) return;

    const handleNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (isRunningRef.current || !onSetCustomMinutesRef.current) return;

      const rawDelta =
        e.deltaMode === 1
          ? e.deltaY * 33
          : e.deltaMode === 2
          ? e.deltaY * 360
          : e.deltaY;
      if (rawDelta === 0) return;

      // Scroll rapido con rotellina discreta scatta subito; trackpad accumula fino a soglia
      if (Math.abs(rawDelta) >= 50) {
        wheelAccumRef.current = 0;
        const step = e.shiftKey ? 5 : 1;
        stepMinutes(rawDelta < 0 ? step : -step);
        return;
      }

      wheelAccumRef.current += rawDelta;
      if (Math.abs(wheelAccumRef.current) >= WHEEL_STEP_THRESHOLD) {
        const dir = wheelAccumRef.current < 0 ? 1 : -1;
        wheelAccumRef.current = 0;
        const step = e.shiftKey ? 5 : 1;
        stepMinutes(dir * step);
      }
    };

    el.addEventListener("wheel", handleNativeWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", handleNativeWheel);
    };
  }, [stepMinutes]);

  const handleDialPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || pomodoro.isRunning || !onSetCustomMinutes) return;
    e.stopPropagation();
    stopInertia();
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture(e.pointerId);

    const startMin = clampPomodoroMinutes(pomodoro.secondsLeft / 60);
    lastCommittedMinRef.current = startMin;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startMin,
      lastX: e.clientX,
      lastT: performance.now(),
      velocityMinPerMs: 0,
    };
    setDragMin(startMin);
  };

  const handleDialPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds.active || ds.pointerId !== e.pointerId) return;
    e.stopPropagation();

    const nowT = performance.now();
    const dt = Math.max(1, nowT - ds.lastT);
    const stepX = e.clientX - ds.lastX;
    // Trascinare a destra riduce i minuti (porta numeri minori al centro), a sinistra li aumenta
    const instantVel = -stepX / PX_PER_MIN / dt;
    ds.velocityMinPerMs = ds.velocityMinPerMs * 0.5 + instantVel * 0.5;
    ds.lastX = e.clientX;
    ds.lastT = nowT;

    const rawMin = ds.startMin - (e.clientX - ds.startX) / PX_PER_MIN;
    const clamped = Math.max(
      POMODORO_MIN_MINUTES,
      Math.min(POMODORO_MAX_MINUTES, rawMin)
    );
    setDragMin(clamped);
    commitMinutesIfChanged(clamped);
  };

  const finishDialDrag = (pointerEl?: HTMLDivElement, pointerId?: number) => {
    const ds = dragStateRef.current;
    if (!ds.active) return;
    ds.active = false;
    if (pointerEl && pointerId !== undefined && pointerEl.hasPointerCapture(pointerId)) {
      pointerEl.releasePointerCapture(pointerId);
    }

    const startPos = Math.max(
      POMODORO_MIN_MINUTES,
      Math.min(
        POMODORO_MAX_MINUTES,
        ds.startMin - (ds.lastX - ds.startX) / PX_PER_MIN
      )
    );
    let currentPos = startPos;
    let vel = ds.velocityMinPerMs;

    if (Math.abs(vel) < 0.008 || isRunningRef.current) {
      const snapped = clampPomodoroMinutes(currentPos);
      commitMinutesIfChanged(snapped);
      setDragMin(null);
      return;
    }

    let lastFrameT = performance.now();
    const tick = (frameT: number) => {
      if (isRunningRef.current) {
        inertiaRafRef.current = null;
        setDragMin(null);
        return;
      }
      const dt = Math.min(32, Math.max(1, frameT - lastFrameT));
      lastFrameT = frameT;
      currentPos = Math.max(
        POMODORO_MIN_MINUTES,
        Math.min(POMODORO_MAX_MINUTES, currentPos + vel * dt)
      );
      vel *= Math.pow(0.88, dt / 16.67);

      const hitEdge =
        currentPos <= POMODORO_MIN_MINUTES || currentPos >= POMODORO_MAX_MINUTES;
      setDragMin(currentPos);
      commitMinutesIfChanged(currentPos);

      if (hitEdge || Math.abs(vel) < 0.002) {
        inertiaRafRef.current = null;
        const snapped = clampPomodoroMinutes(currentPos);
        commitMinutesIfChanged(snapped);
        setDragMin(null);
        return;
      }
      inertiaRafRef.current = window.requestAnimationFrame(tick);
    };

    inertiaRafRef.current = window.requestAnimationFrame(tick);
  };

  const handleDialKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (pomodoro.isRunning || !onSetCustomMinutes) return;
    const step = e.shiftKey ? 5 : 1;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      e.stopPropagation();
      stepMinutes(-step);
    } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      stepMinutes(step);
    } else if (e.key === "Home") {
      e.preventDefault();
      e.stopPropagation();
      setDragMin(null);
      commitMinutesIfChanged(POMODORO_MIN_MINUTES);
    } else if (e.key === "End") {
      e.preventDefault();
      e.stopPropagation();
      setDragMin(null);
      commitMinutesIfChanged(POMODORO_MAX_MINUTES);
    }
  };

  const displayClockText =
    dragMin !== null
      ? formatClock(snappedMin * 60)
      : formatClock(pomodoro.secondsLeft);

  const phaseTitle = isFocusPhase
    ? "Focus"
    : pomodoro.phase === "longBreak"
    ? t("pomodoro.longBreak")
    : t("pomodoro.shortBreak");

  const breakTooltip =
    pomodoro.phase === "longBreak"
      ? t("pomodoro.skipPhaseTitle", {
          phase: t("pomodoro.longBreak"),
          mins: prefs.longBreakMinutes,
        })
      : t("pomodoro.skipPhaseTitle", {
          phase: t("pomodoro.shortBreak"),
          mins: prefs.shortBreakMinutes,
        });

  const gear = !editMode && onOpenSettings && (
    <CardGearButton
      title={t("pomodoroPopover.title")}
      hoverGroupClass="group-hover/pomodoro:opacity-100"
      onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
    />
  );

  // Vista compatta 2x1 (198x96 px): sx fasi+clock+bar | dx preset+controlli
  if (colSpan === 2 && rowSpan === 1) {
    const progressPct =
      pomodoro.totalSeconds > 0
        ? Math.max(
            0,
            Math.min(
              100,
              ((pomodoro.totalSeconds - pomodoro.secondsLeft) /
                pomodoro.totalSeconds) *
                100
            )
          )
        : 0;
    return (
      <div
        ref={rootRef}
        onClick={(e) => e.stopPropagation()}
        className="group/pomodoro relative flex h-full min-h-0 w-full items-stretch gap-2 p-2"
      >
        {gear}
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          {cardPrefs.showPhaseButtons && (
            <div role="group" aria-label={t("pomodoro.phasesAria")} className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => onSwitchPhase("focus")}
                className={`rounded-full py-0.5 text-[8.5px] font-bold transition cursor-pointer ${
                  isFocusPhase
                    ? "bg-[#b45309] text-white"
                    : "bg-black/8 text-zinc-700 dark:bg-white/12 dark:text-zinc-200"
                }`}
              >
                Focus
              </button>
              <button
                type="button"
                onClick={() => onSwitchPhase("shortBreak")}
                title={breakTooltip}
                className={`truncate rounded-full px-1 py-0.5 text-[8.5px] font-bold transition cursor-pointer ${
                  !isFocusPhase
                    ? "bg-[#b45309] text-white"
                    : "bg-black/8 text-zinc-700 dark:bg-white/12 dark:text-zinc-200"
                }`}
              >
                {t("pomodoro.break")}
              </button>
            </div>
          )}
          <span className="text-[24px] font-extrabold leading-none tracking-tight tabular-nums text-[#b45309] dark:text-[#f59e0b]">
            {displayClockText}
          </span>
          <div className="h-[5px] w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
            <div
              style={{ width: `${progressPct.toFixed(1)}%` }}
              className="h-full rounded-full bg-[#f59e0b] transition-[width] duration-300"
            />
          </div>
        </div>

        <div className={`flex w-[80px] shrink-0 flex-col justify-between ${onOpenSettings ? "pr-2" : ""}`}>
          {cardPrefs.showPresets && (
            <div className="flex items-center justify-end gap-0.5">
              {PRESET_MINUTES.map((mins) => {
                const isSelected = !pomodoro.isRunning && totalPresetMin === mins && dragMin === null;
                return (
                  <button
                    key={mins}
                    type="button"
                    disabled={pomodoro.isRunning || !onSetCustomMinutes}
                    onClick={() => {
                      stopInertia();
                      setDragMin(null);
                      lastCommittedMinRef.current = mins;
                      onSetCustomMinutesRef.current?.(mins);
                      if (dialClickEnabledRef.current) playDialTactileClick();
                    }}
                    title={t("pomodoro.presetMinTitle", { mins })}
                    className={`rounded-full px-1.5 py-0.5 text-[8.5px] font-bold tabular-nums transition disabled:opacity-45 cursor-pointer ${
                      isSelected
                        ? "bg-[#f59e0b]/22 text-[#92400e] ring-1 ring-inset ring-[#f59e0b]/50 dark:text-[#fbbf24]"
                        : "bg-black/6 text-zinc-600 dark:bg-white/10 dark:text-zinc-300"
                    }`}
                  >
                    {mins}
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={onToggleRunning}
              aria-label={pomodoro.isRunning ? t("pomodoro.pauseAria") : t("pomodoro.startAria")}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#b45309] text-white shadow-sm cursor-pointer"
            >
              {pomodoro.isRunning ? (
                <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg className="h-3 w-3 translate-x-px" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              disabled={!onToggleSound}
              aria-label={t("pomodoro.soundToggleAria")}
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full cursor-pointer disabled:opacity-45 ${
                prefs.soundEnabled
                  ? "bg-[#f59e0b]/25 text-[#b45309] dark:text-[#fbbf24]"
                  : "bg-black/8 text-zinc-700 dark:bg-white/12 dark:text-zinc-200"
              }`}
            >
              <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.1" viewBox="0 0 24 24">
                <path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor" stroke="none" />
                {prefs.soundEnabled ? (
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                ) : (
                  <path d="M22 9l-6 6M16 9l6 6" />
                )}
              </svg>
            </button>
            <button
              type="button"
              onClick={() => {
                stopInertia();
                setDragMin(null);
                onReset();
              }}
              aria-label={t("pomodoro.resetAria")}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/10 text-zinc-800 dark:bg-white/14 dark:text-white cursor-pointer"
            >
              <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.1" viewBox="0 0 24 24">
                <path strokeLinecap="round" d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path strokeLinecap="round" d="M3 3v5h5" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Vista compatta 1x1 (96x96 px)
  if (colSpan === 1 && rowSpan === 1) {
    const progressPct =
      pomodoro.totalSeconds > 0
        ? Math.max(
            0,
            Math.min(
              100,
              ((pomodoro.totalSeconds - pomodoro.secondsLeft) /
                pomodoro.totalSeconds) *
                100
            )
          )
        : 0;
    return (
      <div
        ref={rootRef}
        onClick={(e) => e.stopPropagation()}
        className="group/pomodoro relative flex h-full min-h-0 w-full min-w-0 flex-col items-center justify-between gap-1 p-1.5"
      >
        {gear}
        {cardPrefs.showPhaseButtons && (
          <div
            role="group"
            aria-label={t("pomodoro.phasesAria")}
            className={`grid w-full grid-cols-2 gap-0.5 transition-[padding] ${onOpenSettings ? "group-hover/pomodoro:pr-4" : ""}`}
          >
            <button
              type="button"
              onClick={() => onSwitchPhase("focus")}
              className={`rounded-full py-0.5 text-[7.5px] font-bold leading-tight transition cursor-pointer ${
                isFocusPhase
                  ? "bg-[#b45309] text-white"
                  : "bg-black/8 text-zinc-700 dark:bg-white/12 dark:text-zinc-200"
              }`}
            >
              Focus
            </button>
            <button
              type="button"
              onClick={() => onSwitchPhase("shortBreak")}
              title={breakTooltip}
              className={`truncate rounded-full px-1 py-0.5 text-[7.5px] font-bold leading-tight transition cursor-pointer ${
                !isFocusPhase
                  ? "bg-[#b45309] text-white"
                  : "bg-black/8 text-zinc-700 dark:bg-white/12 dark:text-zinc-200"
              }`}
            >
              {t("pomodoro.break")}
            </button>
          </div>
        )}

        <span className="text-[21px] font-extrabold leading-none tracking-tight tabular-nums text-[#b45309] dark:text-[#f59e0b]">
          {displayClockText}
        </span>

        {cardPrefs.showProgressOn1x1 && (
          <div className="h-1 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
            <div
              style={{ width: `${progressPct.toFixed(1)}%` }}
              className="h-full rounded-full bg-[#f59e0b] transition-[width] duration-300"
            />
          </div>
        )}

        <div className="flex w-full items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={onToggleRunning}
            aria-label={
              pomodoro.isRunning ? t("pomodoro.pauseAria") : t("pomodoro.startAria")
            }
            className="flex h-6 flex-1 items-center justify-center rounded-full bg-[#b45309] text-white shadow-xs transition hover:bg-[#c85e0a] active:scale-95 cursor-pointer"
          >
            {pomodoro.isRunning ? (
              <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg
                className="h-3 w-3 translate-x-px"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              stopInertia();
              setDragMin(null);
              onReset();
            }}
            aria-label={t("pomodoro.resetAria")}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/10 text-zinc-800 transition hover:bg-black/16 dark:bg-white/14 dark:text-white cursor-pointer"
          >
            <svg
              className="h-3 w-3"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 4v5h5M5.64 18.36A9 9 0 1 0 9 5.3L4 9"
              />
            </svg>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      onClick={(e) => e.stopPropagation()}
      className="group/pomodoro relative flex h-full min-h-0 w-full min-w-0 flex-col justify-between gap-1.5 p-2"
    >
      {gear}
      {/* Top bar: Focus | Preset 5 · 10 · 25 | Break */}
      <div
        role="group"
        aria-label={t("pomodoro.phasesAria")}
        className={`flex items-center justify-between gap-0.5 ${onOpenSettings ? "pr-4" : ""}`}
      >
        <button
          type="button"
          onClick={() => onSwitchPhase("focus")}
          title={t("pomodoro.resetFocusPreset", { mins: prefs.focusMinutes })}
          className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold tracking-tight transition active:scale-96 cursor-pointer ${
            isFocusPhase
              ? "bg-[#b45309] text-white shadow-sm"
              : "bg-black/8 text-zinc-700 hover:bg-black/14 dark:bg-white/14 dark:text-zinc-200 dark:hover:bg-white/20"
          }`}
        >
          Focus
        </button>

        {cardPrefs.showPresets && (
        <div className="flex items-center gap-0.5">
          {PRESET_MINUTES.map((mins) => {
            const isSelected = !pomodoro.isRunning && totalPresetMin === mins && dragMin === null;
            return (
              <button
                key={mins}
                type="button"
                disabled={pomodoro.isRunning || !onSetCustomMinutes}
                onClick={() => {
                  stopInertia();
                  setDragMin(null);
                  lastCommittedMinRef.current = mins;
                  onSetCustomMinutesRef.current?.(mins);
                  if (dialClickEnabledRef.current) {
                    playDialTactileClick();
                  }
                }}
                title={t("pomodoro.presetMinTitle", { mins })}
                className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold tabular-nums transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer ${
                  isSelected
                    ? "bg-[#f59e0b]/22 text-[#92400e] ring-1 ring-inset ring-[#f59e0b]/50 dark:bg-[#f59e0b]/22 dark:text-[#fbbf24]"
                    : "bg-black/6 text-zinc-600 hover:bg-black/12 hover:text-zinc-900 dark:bg-white/8 dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
                }`}
              >
                {mins}
              </button>
            );
          })}
        </div>
        )}

        <button
          type="button"
          onClick={() => onSwitchPhase("shortBreak")}
          title={breakTooltip}
          className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold tracking-tight transition active:scale-96 cursor-pointer ${
            !isFocusPhase
              ? "bg-[#b45309] text-white shadow-sm"
              : "bg-black/8 text-zinc-700 hover:bg-black/14 dark:bg-white/14 dark:text-zinc-200 dark:hover:bg-white/20"
          }`}
        >
          {t("pomodoro.break")}
        </button>
      </div>

      {/* Ghiera lineare interattiva 1–60 min (rotella mouse + drag orizzontale + frecce) */}
      <div className="flex flex-col items-center">
        <div
          ref={dialRef}
          role="slider"
          tabIndex={pomodoro.isRunning ? -1 : 0}
          aria-label={t("pomodoro.dialAria")}
          aria-valuemin={POMODORO_MIN_MINUTES}
          aria-valuemax={POMODORO_MAX_MINUTES}
          aria-valuenow={snappedMin}
          aria-valuetext={t("pomodoro.minutesValue", { mins: snappedMin })}
          aria-disabled={pomodoro.isRunning}
          title={
            pomodoro.isRunning
              ? t("pomodoro.dialPausedTitle")
              : t("pomodoro.dialDragTitle")
          }
          onPointerDown={handleDialPointerDown}
          onPointerMove={handleDialPointerMove}
          onPointerUp={(e) => finishDialDrag(e.currentTarget, e.pointerId)}
          onPointerCancel={(e) => finishDialDrag(e.currentTarget, e.pointerId)}
          onKeyDown={handleDialKeyDown}
          style={{
            maskImage:
              "linear-gradient(to right, transparent 0%, #000 16%, #000 84%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to right, transparent 0%, #000 16%, #000 84%, transparent 100%)",
          }}
          className={`relative h-[40px] w-full overflow-hidden rounded-lg select-none touch-none outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]/70 ${
            pomodoro.isRunning
              ? "cursor-default opacity-90"
              : dragMin !== null
              ? "cursor-grabbing"
              : "cursor-grab"
          }`}
        >
          <div
            style={{
              width: `${(POMODORO_MAX_MINUTES + 1) * PX_PER_MIN}px`,
              transform: `translate3d(${-displayMin * PX_PER_MIN}px, 0, 0)`,
            }}
            className="pointer-events-none absolute inset-y-0 left-1/2 will-change-transform"
          >
            {RULER_MINUTES.map((m) => {
              const isMajor = m % 5 === 0;
              const isCurrent = m === snappedMin;
              return (
                <div
                  key={m}
                  style={{ left: `${m * PX_PER_MIN}px` }}
                  className="absolute inset-y-0 flex -translate-x-1/2 flex-col items-center justify-end pb-0.5"
                >
                  {isMajor && (
                    <span
                      className={`mb-1 text-[10px] font-bold leading-none tabular-nums ${
                        isCurrent
                          ? "text-zinc-950 dark:text-white"
                          : "text-zinc-500 dark:text-zinc-300/85"
                      }`}
                    >
                      {m}
                    </span>
                  )}
                  <span
                    className={`block rounded-full ${
                      isCurrent
                        ? "h-[16px] w-[2.5px] bg-zinc-950 dark:bg-white"
                        : isMajor
                        ? "h-[14px] w-[1.8px] bg-zinc-900/45 dark:bg-white/48"
                        : "h-[11px] w-[1.5px] bg-zinc-900/22 dark:bg-white/28"
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Puntatore fisso centrale ambra */}
        <svg
          aria-hidden="true"
          width="12"
          height="8"
          viewBox="0 0 12 8"
          className="mt-1 shrink-0 text-[#d97706] dark:text-[#f59e0b]"
        >
          <path d="M6 0L11.2 8H0.8L6 0Z" fill="currentColor" />
        </svg>
      </div>

      {/* Vista alta 2x3: countdown centrato, barra progresso e 4 indicatori reali */}
      {rowSpan >= 3 && (() => {
        const completed = Math.max(0, Math.floor(pomodoro.completedSessions || 0));
        const cycleFilled = completed > 0 ? ((completed - 1) % 4) + 1 : 0;
        const totalMins = completed * prefs.focusMinutes;
        const summaryLabel = t("pomodoro.sessionsSummaryTitle", {
          count: completed,
          mins: totalMins,
        });
        return (
          <div className="flex flex-col items-center gap-2 py-1">
            <span className="text-[32px] font-extrabold leading-none tracking-tight tabular-nums text-[#b45309] dark:text-[#f59e0b]">
              {displayClockText}
            </span>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
              <div
                style={{
                  width: `${
                    pomodoro.totalSeconds > 0
                      ? Math.max(
                          0,
                          Math.min(
                            100,
                            ((pomodoro.totalSeconds - pomodoro.secondsLeft) / pomodoro.totalSeconds) * 100
                          )
                        ).toFixed(1)
                      : "0"
                  }%`,
                }}
                className="h-full rounded-full bg-[#f59e0b] transition-[width] duration-300"
              />
            </div>
            <div
              title={summaryLabel}
              aria-label={summaryLabel}
              className="flex items-center gap-2"
            >
              {[0, 1, 2, 3].map((dot) => (
                <span
                  key={dot}
                  className={`h-2.5 w-2.5 rounded-full transition-colors ${
                    dot < cycleFilled ? "bg-[#f59e0b]" : "bg-black/12 dark:bg-white/18"
                  }`}
                />
              ))}
            </div>
          </div>
        );
      })()}

      {/* Bottom row: Play/Pause · Audio · Reset  |  Countdown 25:00 */}
      <div className={`flex items-center gap-1.5 ${rowSpan >= 3 ? "justify-center" : "justify-between"}`}>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleRunning}
            aria-label={
              pomodoro.isRunning
                ? t("pomodoro.pauseAria")
                : t("pomodoro.startAria")
            }
            title={
              pomodoro.isRunning
                ? t("pomodoro.pausePhaseTitle", { phase: phaseTitle })
                : t("pomodoro.startPhaseTitle", { phase: phaseTitle })
            }
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#b45309] text-white shadow-sm transition hover:bg-[#c85e0a] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] cursor-pointer"
          >
            {pomodoro.isRunning ? (
              <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg
                className="h-3.5 w-3.5 translate-x-[1px]"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            disabled={!onToggleSound}
            aria-pressed={prefs.soundEnabled}
            aria-label={t("pomodoro.soundToggleAria")}
            title={
              prefs.soundEnabled
                ? t("pomodoro.soundOnTitle")
                : t("pomodoro.soundOffTitle")
            }
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] cursor-pointer ${
              prefs.soundEnabled
                ? "bg-[#b45309] text-white shadow-sm hover:bg-[#c85e0a]"
                : "bg-black/10 text-zinc-700 hover:bg-black/16 dark:bg-white/14 dark:text-zinc-200 dark:hover:bg-white/20"
            }`}
          >
            {prefs.soundEnabled ? (
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                viewBox="0 0 24 24"
              >
                <path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor" stroke="none" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M18.6 5.4a9.3 9.3 0 0 1 0 13.2" />
              </svg>
            ) : (
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                viewBox="0 0 24 24"
              >
                <path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor" stroke="none" />
                <path d="M22 9l-6 6" />
                <path d="M16 9l6 6" />
              </svg>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              stopInertia();
              setDragMin(null);
              onReset();
            }}
            aria-label={t("pomodoro.resetAria")}
            title={t("pomodoro.resetToMinTitle", { mins: totalPresetMin })}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/10 text-zinc-800 transition hover:bg-black/16 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] dark:bg-white/14 dark:text-white dark:hover:bg-white/22 cursor-pointer"
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
            >
              <circle cx="12" cy="13" r="7" fill="currentColor" stroke="none" />
              <path d="M10 3h4" />
              <path d="M12 3v3" />
              <path d="M12 13v-3.5" className="text-white dark:text-zinc-900" stroke="currentColor" strokeWidth="2.1" />
              <circle cx="12" cy="13" r="1.2" className="text-white dark:text-zinc-900" fill="currentColor" stroke="none" />
            </svg>
          </button>
        </div>

        {rowSpan < 3 && (
          <span className="text-[21px] font-extrabold leading-none tracking-tight tabular-nums text-[#b45309] dark:text-[#f59e0b]">
            {displayClockText}
          </span>
        )}
      </div>

      {/* Riga inferiore di riepilogo SOLO in modalita' 2x2 */}
      {colSpan === 2 && rowSpan === 2 && (() => {
        const completed = Math.max(0, Math.floor(pomodoro.completedSessions || 0));
        const cycleFilled = completed > 0 ? ((completed - 1) % 4) + 1 : 0;
        const totalMins = completed * prefs.focusMinutes;
        return (
          <div
            title={t("pomodoro.sessionsSummaryTitle", { count: completed, mins: totalMins })}
            className="flex items-center justify-between gap-1.5 border-t border-black/6 pt-1 text-[8.5px] font-semibold leading-none text-zinc-600 tabular-nums dark:border-white/8 dark:text-zinc-400"
          >
            <span className="truncate">
              {t("pomodoro.todaySummary", { count: completed, mins: totalMins })}
            </span>
            <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
              {[0, 1, 2, 3].map((dot) => (
                <span
                  key={dot}
                  className={`h-1.5 w-1.5 rounded-full ${
                    dot < cycleFilled ? "bg-[#f59e0b]" : "bg-black/14 dark:bg-white/20"
                  }`}
                />
              ))}
            </span>
          </div>
        );
      })()}
    </div>
  );
};
