import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { motion, useReducedMotion } from "motion/react";
import type {
  AppearancePreferences,
  DownloadsStatePayload,
  PomodoroState,
  WeatherPreferences,
} from "../../types/plugins";
import {
  buildDownloadPillFrames,
  buildDownloadPillTooltipDetail,
  summarizeActiveDownloads,
} from "../../utils/downloadsCore";
import {
  DEFAULT_ENERGY_SAVER_THRESHOLD,
  computeBatteryFillStyle,
  computeMarqueeTiming,
  normalizeEnergySaverThreshold,
} from "../../utils/pillVisualsCore";
import { WeatherConditionGraphic } from "../WeatherConditionGraphic";
import { useSmtcMedia } from "../../hooks/useSmtcMedia";
import { useWeather } from "../../hooks/useWeather";
import { useMeetings } from "../../hooks/useMeetings";
import { useWhatsApp } from "../../hooks/useWhatsApp";
import { useGoogleWorkspace } from "../../hooks/useGoogleWorkspace";
import { useBattery } from "../../hooks/useBattery";
import { useCoverAccent, useIsDarkSurface } from "../../hooks/useCoverAccent";
import type { UltraSlotRefFn } from "./constants";
import { useI18n } from "../../i18n";
import { CompactMiniWaveform } from "./CompactMiniWaveform";

// Sotto-pillole modulari in modalità Ultra-compatta: ogni hook si attiva SOLO se la relativa pillola è abilitata
export const UltraPrivacyPill: React.FC<{
  slotRef?: UltraSlotRefFn;
  slotStyle?: React.CSSProperties;
  onWakeToMeetings: () => void;
}> = ({ slotRef, slotStyle, onWakeToMeetings }) => {
  const { t } = useI18n();
  const { meetings, toggleMicMute } = useMeetings();
  if (!meetings.micInUse && !meetings.cameraInUse) return null;

  return (
    <button
      ref={slotRef}
      data-ultra-privacy-pill="true"
      style={slotStyle}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (e.shiftKey) {
          toggleMicMute();
          return;
        }
        onWakeToMeetings();
      }}
      title={`${
        meetings.cameraInUse
          ? t("pills.privacy.cameraActive", { apps: meetings.cameraApps.join(", ") })
          : ""
      }${
        meetings.micInUse
          ? t(
              meetings.micMuted
                ? "pills.privacy.micMuted"
                : "pills.privacy.micActive",
              { apps: meetings.micApps.join(", ") }
            )
          : ""
      }${t("pills.privacy.clickHint")}`}
      className="mx-[3px] flex h-4.5 shrink-0 items-center gap-1 rounded-full bg-black/8 px-1.5 transition hover:bg-black/15 dark:bg-white/10 dark:hover:bg-white/20 cursor-pointer"
    >
      {meetings.micInUse && (
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            meetings.micMuted ? "bg-rose-500" : "animate-pulse bg-amber-500"
          }`}
        />
      )}
      {meetings.cameraInUse && (
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
      )}
    </button>
  );
};

const PillMarqueeText: React.FC<{
  text: string;
  animationsEnabled: boolean;
}> = ({ text, animationsEnabled }) => {
  const prefersReducedMotion = useReducedMotion();
  const canAnimate = animationsEnabled && !prefersReducedMotion;
  const viewportRef = useRef<HTMLSpanElement | null>(null);
  const textRef = useRef<HTMLSpanElement | null>(null);
  const [overflowPx, setOverflowPx] = useState(0);

  useEffect(() => {
    if (!canAnimate) {
      setOverflowPx(0);
      return;
    }
    const viewportEl = viewportRef.current;
    const textEl = textRef.current;
    if (!viewportEl || !textEl) return;

    const measure = () => {
      const vpWidth = viewportEl.getBoundingClientRect().width;
      const txtWidth = Math.max(
        textEl.scrollWidth,
        textEl.getBoundingClientRect().width
      );
      const next = Math.ceil(txtWidth - vpWidth);
      const clamped = next > 1 ? next : 0;
      setOverflowPx((prev) => (prev === clamped ? prev : clamped));
    };

    measure();
    const rafId = window.requestAnimationFrame(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(viewportEl);
    ro.observe(textEl);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [text, canAnimate]);

  const timing = useMemo(
    () => (canAnimate ? computeMarqueeTiming(overflowPx) : null),
    [canAnimate, overflowPx]
  );

  if (!canAnimate) {
    return (
      <span className="min-w-0 flex-1 truncate font-semibold leading-[1.15]">
        {text}
      </span>
    );
  }

  return (
    <span
      ref={viewportRef}
      style={
        timing
          ? {
              maskImage:
                "linear-gradient(to right, black calc(100% - 8px), transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(to right, black calc(100% - 8px), transparent 100%)",
            }
          : undefined
      }
      className="relative min-w-0 flex-1 overflow-hidden whitespace-nowrap font-semibold leading-[1.15]"
    >
      <motion.span
        key={`${text}-${timing ? overflowPx : 0}`}
        ref={textRef}
        initial={false}
        animate={
          timing
            ? { x: [0, 0, -overflowPx, -overflowPx, 0] }
            : { x: 0 }
        }
        transition={
          timing
            ? {
                duration: timing.totalSec,
                times: timing.times,
                ease: ["linear", "linear", "linear", "easeInOut"],
                repeat: Infinity,
              }
            : { duration: 0 }
        }
        className={`inline-block whitespace-nowrap ${
          timing ? "will-change-transform" : ""
        }`}
      >
        {text}
      </motion.span>
    </span>
  );
};

export const UltraMediaPill: React.FC<{
  radioName: string | null;
  radioPlaying: boolean;
  localTitle?: string | null;
  localArtist?: string | null;
  localCoverUrl?: string | null;
  localPlaying?: boolean;
  animationsEnabled?: boolean;
  slotRef?: UltraSlotRefFn;
  slotStyle?: React.CSSProperties;
  onWakeToMedia: () => void;
}> = ({
  radioName,
  radioPlaying,
  localTitle = null,
  localArtist = null,
  localCoverUrl = null,
  localPlaying = false,
  animationsEnabled = true,
  slotRef,
  slotStyle,
  onWakeToMedia,
}) => {
  const { t } = useI18n();
  const { media } = useSmtcMedia({
    positionTickMs: 0,
    skipApps: true,
  });
  const [btnNode, setBtnNode] = useState<HTMLButtonElement | null>(null);
  const isDarkSurface = useIsDarkSurface(btnNode);
  const showLocal = Boolean(localPlaying && localTitle);
  const showRadio = !showLocal && Boolean(radioPlaying && radioName);
  const coverAccentPair = useCoverAccent(
    showLocal ? localCoverUrl : showRadio ? null : media?.thumbnail
  );
  const smtcBarColor = coverAccentPair
    ? isDarkSurface
      ? coverAccentPair.dark
      : coverAccentPair.light
    : "#10b981";
  const setCombinedRef = useCallback(
    (el: HTMLButtonElement | null) => {
      setBtnNode(el);
      if (typeof slotRef === "function") {
        slotRef(el);
      }
    },
    [slotRef]
  );

  if (showLocal && localTitle) {
    return (
      <button
        ref={setCombinedRef}
        data-ultra-pill-id="media"
        style={slotStyle}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onWakeToMedia();
        }}
        title={t("pills.media.openTrack", { title: localTitle, artist: localArtist ? ` · ${localArtist}` : "" })}
        className="mx-[3px] flex h-4.5 max-w-36 shrink-0 items-center gap-1 rounded-full bg-black/6 px-1.5 text-[10px] transition hover:bg-black/12 dark:bg-white/9 dark:hover:bg-white/15 cursor-pointer"
      >
        {localCoverUrl ? (
          <img
            src={localCoverUrl}
            alt=""
            className="h-3 w-3 shrink-0 rounded-sm object-cover ring-1 ring-black/10 dark:ring-white/15"
          />
        ) : (
          <span
            style={{ backgroundColor: smtcBarColor }}
            className="h-1.5 w-1.5 shrink-0 rounded-full"
          />
        )}
        <PillMarqueeText
          text={localTitle}
          animationsEnabled={animationsEnabled}
        />
        <CompactMiniWaveform
          color={smtcBarColor}
          animationsEnabled={animationsEnabled}
        />
      </button>
    );
  }

  if (showRadio && radioName) {
    return (
      <button
        ref={setCombinedRef}
        data-ultra-pill-id="media"
        style={slotStyle}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onWakeToMedia();
        }}
        title={t("pills.media.openRadio", { name: radioName })}
        className="mx-[3px] flex h-4.5 max-w-36 shrink-0 items-center gap-1 rounded-full bg-rose-500/15 px-1.5 text-[10px] text-rose-700 transition hover:bg-rose-500/25 dark:text-rose-300 cursor-pointer"
      >
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
        <PillMarqueeText
          text={radioName}
          animationsEnabled={animationsEnabled}
        />
        <CompactMiniWaveform
          color="#f43f5e"
          animationsEnabled={animationsEnabled}
        />
      </button>
    );
  }

  if (!media || !media.isPlaying) return null;
  const normMediaTitle = media.title.trim().toLowerCase();
  const normMediaArtist = media.artist.trim().toLowerCase();
  if (
    (normMediaTitle === "lembo" || normMediaTitle === "dynamic island") &&
    (!normMediaArtist ||
      normMediaArtist === "lembo" ||
      normMediaArtist.includes("win dynamic island"))
  ) {
    return null;
  }

  return (
    <button
      ref={setCombinedRef}
      data-ultra-pill-id="media"
      style={slotStyle}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onWakeToMedia();
      }}
      title={t("pills.media.openTrack", { title: media.title, artist: media.artist ? ` · ${media.artist}` : "" })}
      className="mx-[3px] flex h-4.5 max-w-34 shrink-0 items-center gap-1 rounded-full bg-black/6 px-1.5 text-[10px] transition hover:bg-black/12 dark:bg-white/9 dark:hover:bg-white/15 cursor-pointer"
    >
      {media.thumbnail ? (
        <img
          src={media.thumbnail}
          alt=""
          className="h-3 w-3 shrink-0 rounded-sm object-cover ring-1 ring-black/10 dark:ring-white/15"
        />
      ) : (
        <span
          style={{ backgroundColor: smtcBarColor }}
          className="h-1.5 w-1.5 shrink-0 rounded-full"
        />
      )}
      <PillMarqueeText
        text={media.title}
        animationsEnabled={animationsEnabled}
      />
      <CompactMiniWaveform
        color={smtcBarColor}
        animationsEnabled={animationsEnabled}
      />
    </button>
  );
};

export const UltraPomodoroPill: React.FC<{
  pomodoro: PomodoroState;
  slotRef?: UltraSlotRefFn;
  slotStyle?: React.CSSProperties;
  onWakeToPomodoro: () => void;
}> = ({ pomodoro, slotRef, slotStyle, onWakeToPomodoro }) => {
  const { t } = useI18n();
  if (!pomodoro.isRunning) return null;

  const ratio =
    pomodoro.totalSeconds > 0
      ? Math.max(0, Math.min(1, pomodoro.secondsLeft / pomodoro.totalSeconds))
      : 0;
  const ringR = 4.5;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC * (1 - ratio);

  return (
    <button
      ref={slotRef}
      data-ultra-pill-id="pomodoro"
      style={slotStyle}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onWakeToPomodoro();
      }}
      title={t("pills.pomodoro.title")}
      className="mx-[3px] flex h-4.5 shrink-0 items-center gap-1 rounded-full bg-rose-500/15 px-1.5 text-[10px] font-bold tabular-nums text-rose-600 transition hover:bg-rose-500/25 dark:text-rose-300 cursor-pointer"
    >
      <svg className="h-3 w-3 -rotate-90 shrink-0" viewBox="0 0 12 12">
        <circle
          cx="6"
          cy="6"
          r={ringR}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="1.8"
        />
        <circle
          cx="6"
          cy="6"
          r={ringR}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeDasharray={ringC}
          strokeDashoffset={ringOffset}
        />
      </svg>
      <span className="leading-none">
        {String(Math.floor(pomodoro.secondsLeft / 60)).padStart(2, "0")}:
        {String(pomodoro.secondsLeft % 60).padStart(2, "0")}
      </span>
    </button>
  );
};

export const UltraWeatherPill: React.FC<{
  weatherPrefs: WeatherPreferences;
  weatherIconStyle: AppearancePreferences["weatherIconStyle"];
  slotRef?: UltraSlotRefFn;
  slotStyle?: React.CSSProperties;
  onWakeToWeather: () => void;
}> = ({ weatherPrefs, weatherIconStyle, slotRef, slotStyle, onWakeToWeather }) => {
  const { t } = useI18n();
  const { weather } = useWeather(weatherPrefs.city);
  if (!weather) return null;

  const tempVal = Math.round(
    weatherPrefs.unit === "F" ? (weather.tempC * 9) / 5 + 32 : weather.tempC
  );

  return (
    <button
      ref={slotRef}
      data-ultra-pill-id="weather"
      style={slotStyle}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onWakeToWeather();
      }}
      title={t("pills.weather.title", { city: weather.city, condition: weather.conditionLabel })}
      className="mx-[3px] flex h-4.5 shrink-0 items-center gap-1 rounded-full bg-black/6 px-1.5 text-[10px] font-bold tabular-nums transition hover:bg-black/12 dark:bg-white/9 dark:hover:bg-white/15 cursor-pointer"
    >
      <WeatherConditionGraphic
        condition={weather.condition}
        isDay={weather.isDay}
        style={weatherIconStyle}
        animated={false}
        className="h-3 w-3 shrink-0"
      />
      <span className="leading-none">{tempVal}°</span>
    </button>
  );
};

export const UltraGooglePills: React.FC<{
  showUnreadMail: boolean;
  showCalendarEvent: boolean;
  mailSlotRef?: UltraSlotRefFn;
  mailSlotStyle?: React.CSSProperties;
  calendarSlotRef?: UltraSlotRefFn;
  calendarSlotStyle?: React.CSSProperties;
  onWakeToCalendar: () => void;
}> = ({
  showUnreadMail,
  showCalendarEvent,
  mailSlotRef,
  mailSlotStyle,
  calendarSlotRef,
  calendarSlotStyle,
  onWakeToCalendar,
}) => {
  const { t } = useI18n();
  const { google, openUrl } = useGoogleWorkspace();
  if (!google.authenticated) return null;

  const unreadCount = google.unreadMailCount ?? 0;
  const d = new Date();
  const todayIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
  const nextEvent = showCalendarEvent
    ? google.events.find((e) => !e.isPast && e.dateIso === todayIso) ?? null
    : null;

  const renderMail = showUnreadMail && google.hasGmailAccess && unreadCount > 0;
  if (!renderMail && !nextEvent) return null;

  return (
    <>
      {renderMail && (
        <button
          ref={mailSlotRef}
          data-ultra-pill-id="mail"
          style={mailSlotStyle}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openUrl("https://mail.google.com");
          }}
          title={t("pills.mail.title", { count: unreadCount })}
          className="mx-[3px] flex h-4.5 shrink-0 items-center gap-1 rounded-full bg-black/8 px-1.5 text-[10px] font-bold tabular-nums text-zinc-900 transition hover:bg-black/14 dark:bg-white/12 dark:text-zinc-100 dark:hover:bg-white/18 cursor-pointer"
        >
          <svg
            className="h-2.5 w-2.5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            viewBox="0 0 24 24"
          >
            <rect x="2" y="4" width="20" height="16" rx="2" />
            <path strokeLinecap="round" strokeLinejoin="round" d="m22 7-10 6L2 7" />
          </svg>
          <span className="leading-none">{unreadCount > 99 ? "99+" : unreadCount}</span>
        </button>
      )}
      {nextEvent && (
        <button
          ref={calendarSlotRef}
          data-ultra-pill-id="calendar"
          style={calendarSlotStyle}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onWakeToCalendar();
          }}
          title={t("pills.calendar.title", { title: nextEvent.title, range: nextEvent.timeRange })}
          className="wdi-accent-chip wdi-accent-chip-hover mx-[3px] flex h-4.5 max-w-35 shrink-0 items-center gap-1 rounded-full px-1.5 text-[10px] font-bold transition cursor-pointer"
        >
          <svg
            className="h-2.5 w-2.5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            viewBox="0 0 24 24"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path strokeLinecap="round" d="M16 2v4M8 2v4M3 10h18" />
          </svg>
          <span className="truncate leading-none">
            {nextEvent.isAllDay ? nextEvent.title : `${nextEvent.timeRange.split(" - ")[0]} ${nextEvent.title}`}
          </span>
        </button>
      )}
    </>
  );
};

export const UltraWhatsAppPill: React.FC<{
  slotRef?: UltraSlotRefFn;
  slotStyle?: React.CSSProperties;
  onWakeToWhatsApp: () => void;
}> = ({ slotRef, slotStyle, onWakeToWhatsApp }) => {
  const { t } = useI18n();
  const { whatsapp } = useWhatsApp();
  if (whatsapp.unreadCount <= 0) return null;

  return (
    <button
      ref={slotRef}
      data-ultra-pill-id="whatsapp"
      style={slotStyle}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onWakeToWhatsApp();
      }}
      title={t("pills.whatsapp.title", { count: whatsapp.unreadCount })}
      className="mx-[3px] flex h-4.5 shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-1.5 text-[10px] font-bold tabular-nums text-emerald-800 transition hover:bg-emerald-500/30 dark:text-emerald-200 cursor-pointer"
    >
      <svg
        className="h-2.5 w-2.5 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
        />
      </svg>
      <span className="leading-none">{whatsapp.unreadCount}</span>
    </button>
  );
};

interface EnergySaverThresholdPayload {
  thresholdPercent: number;
  fromOs: boolean;
}

const DOWNLOAD_PILL_CYCLE_MS = 2_600;
const ENERGY_SAVER_POLL_MS = 60_000;

export const UltraBatteryPill: React.FC<{
  slotRef?: UltraSlotRefFn;
  slotStyle?: React.CSSProperties;
  onWakeToBattery: () => void;
}> = ({ slotRef, slotStyle, onWakeToBattery }) => {
  const { t } = useI18n();
  const { battery } = useBattery();
  const [btnNode, setBtnNode] = useState<HTMLButtonElement | null>(null);
  const isDarkSurface = useIsDarkSurface(btnNode);
  const [energyThreshold, setEnergyThreshold] = useState<number>(
    DEFAULT_ENERGY_SAVER_THRESHOLD
  );

  const setCombinedRef = useCallback(
    (el: HTMLButtonElement | null) => {
      setBtnNode(el);
      if (typeof slotRef === "function") {
        slotRef(el);
      }
    },
    [slotRef]
  );

  useEffect(() => {
    let cancelled = false;
    const refreshThreshold = () => {
      invoke<EnergySaverThresholdPayload>("get_energy_saver_threshold")
        .then((res) => {
          if (!cancelled && res) {
            setEnergyThreshold(
              normalizeEnergySaverThreshold(res.thresholdPercent)
            );
          }
        })
        .catch(() => {});
    };

    refreshThreshold();
    const timer = window.setInterval(refreshThreshold, ENERGY_SAVER_POLL_MS);
    const onFocusOrVis = () => {
      if (document.visibilityState === "visible") {
        refreshThreshold();
      }
    };
    window.addEventListener("focus", onFocusOrVis);
    document.addEventListener("visibilitychange", onFocusOrVis);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocusOrVis);
      document.removeEventListener("visibilitychange", onFocusOrVis);
    };
  }, [battery?.batterySaverActive]);

  if (!battery || !battery.hasBattery) return null;

  const fill = computeBatteryFillStyle(
    battery.percent,
    energyThreshold,
    isDarkSurface
  );
  const hasMidEdge = fill.widthPercent > 0 && fill.widthPercent < 100;
  const titleText = t("pills.battery.title", {
    pct: battery.percent,
    charging: battery.isCharging ? t("pills.battery.chargingSuffix") : "",
  });

  return (
    <button
      ref={setCombinedRef}
      data-ultra-pill-id="battery"
      style={slotStyle}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onWakeToBattery();
      }}
      title={titleText}
      className="relative mx-[3px] flex h-4.5 shrink-0 items-center gap-1 overflow-hidden rounded-full bg-black/10 px-1.5 text-[10px] font-bold text-zinc-900 tabular-nums transition hover:opacity-85 dark:bg-white/12 dark:text-white cursor-pointer"
    >
      <span
        aria-hidden="true"
        style={{
          width: `${fill.widthPercent}%`,
          backgroundColor: fill.backgroundColor,
        }}
        className={`pointer-events-none absolute inset-y-0 left-0 transition-[width,background-color] duration-300 ease-out ${
          hasMidEdge ? "border-r border-black/12 dark:border-white/25" : ""
        }`}
      />
      <svg
        className="relative z-10 h-2.5 w-3 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
      >
        <rect x="2" y="7" width="18" height="10" rx="2" />
        <path strokeLinecap="round" d="M22 10v4" />
      </svg>
      <span className="relative z-10 leading-none">
        {battery.percent}%{battery.isCharging ? "⚡" : ""}
      </span>
    </button>
  );
};

export const UltraDownloadsPill: React.FC<{
  downloads: DownloadsStatePayload;
  slotRef?: UltraSlotRefFn;
  slotStyle?: React.CSSProperties;
  onWakeToDownloads: () => void;
}> = ({ downloads, slotRef, slotStyle, onWakeToDownloads }) => {
  const { t } = useI18n();
  const prefersReducedMotion = useReducedMotion();
  const [btnNode, setBtnNode] = useState<HTMLButtonElement | null>(null);
  const isDarkSurface = useIsDarkSurface(btnNode);
  const [cycleIndex, setCycleIndex] = useState(0);

  const setCombinedRef = useCallback(
    (el: HTMLButtonElement | null) => {
      setBtnNode(el);
      if (typeof slotRef === "function") {
        slotRef(el);
      }
    },
    [slotRef]
  );

  const summary = useMemo(
    () => summarizeActiveDownloads(downloads.active),
    [downloads.active]
  );
  const frames = useMemo(() => buildDownloadPillFrames(summary), [summary]);
  const frameCount = frames.length;

  useEffect(() => {
    if (frameCount <= 1) {
      setCycleIndex(0);
      return;
    }
    const timer = window.setInterval(() => {
      setCycleIndex((prev) => (prev + 1) % frameCount);
    }, DOWNLOAD_PILL_CYCLE_MS);
    return () => window.clearInterval(timer);
  }, [frameCount]);

  if (downloads.active.length === 0) return null;

  const activeIdx = cycleIndex % frameCount;
  const activeLabel = frames[activeIdx] ?? frames[0];
  const tooltipDetail = buildDownloadPillTooltipDetail(summary, t("downloads.ofWord"));
  const titleText = summary.allStalled
    ? t("pills.downloads.stalledTitle", {
        count: summary.count,
        size: tooltipDetail,
      })
    : t("pills.downloads.activeTitle", {
        count: summary.count,
        metric: tooltipDetail,
      });

  const pct = summary.percent;
  const hasMidEdge = pct !== null && pct > 0 && pct < 100;
  const accentFillOpacity = isDarkSurface ? 0.56 : 0.4;

  return (
    <button
      ref={setCombinedRef}
      data-ultra-pill-id="downloads"
      style={slotStyle}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onWakeToDownloads();
      }}
      title={titleText}
      className={`relative mx-[3px] flex h-4.5 shrink-0 items-center gap-1 overflow-hidden rounded-full bg-black/10 px-1.5 text-[10px] font-bold text-zinc-900 tabular-nums transition hover:opacity-85 dark:bg-white/12 dark:text-white cursor-pointer ${
        summary.allStalled ? "text-amber-900 dark:text-amber-100" : ""
      }`}
    >
      {pct !== null ? (
        <span
          aria-hidden="true"
          style={
            summary.allStalled
              ? { width: `${pct}%` }
              : {
                  width: `${pct}%`,
                  backgroundColor: "var(--wdi-accent)",
                  opacity: accentFillOpacity,
                }
          }
          className={`pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-300 ease-out ${
            summary.allStalled ? "bg-amber-500/45 dark:bg-amber-500/50" : ""
          } ${
            hasMidEdge ? "border-r border-black/15 dark:border-white/30" : ""
          }`}
        />
      ) : summary.allStalled ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-amber-500/25"
        />
      ) : prefersReducedMotion ? (
        <span
          aria-hidden="true"
          style={{
            backgroundColor: "var(--wdi-accent)",
            opacity: isDarkSurface ? 0.3 : 0.22,
          }}
          className="pointer-events-none absolute inset-0"
        />
      ) : (
        <motion.span
          aria-hidden="true"
          initial={{ x: "-100%" }}
          animate={{ x: "300%" }}
          transition={{
            duration: 1.35,
            ease: "easeInOut",
            repeat: Infinity,
          }}
          style={{
            backgroundColor: "var(--wdi-accent)",
            opacity: isDarkSurface ? 0.45 : 0.34,
          }}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3"
        />
      )}

      <svg
        className={`relative z-10 h-2.5 w-2.5 shrink-0 ${
          summary.allStalled ? "" : "animate-pulse"
        }`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        viewBox="0 0 24 24"
      >
        <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
      </svg>

      <span className="relative z-10 inline-flex items-center leading-none">
        {summary.count > 1 && <span>{summary.count} ·&nbsp;</span>}
        <span className="inline-grid items-center text-left">
          {frames.map((frame, idx) => (
            <span
              key={`${idx}-${frame}`}
              aria-hidden={idx !== activeIdx}
              className={`col-start-1 row-start-1 whitespace-nowrap ${
                idx === activeIdx ? "opacity-100" : "invisible"
              }`}
            >
              {idx === activeIdx ? activeLabel : frame}
            </span>
          ))}
        </span>
      </span>
    </button>
  );
};
