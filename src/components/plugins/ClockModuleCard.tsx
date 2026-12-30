import React, { useEffect, useMemo, useState } from "react";
import { useI18n } from "../../i18n";
import type { ModuleShape } from "../../utils/panelLayoutCore";

interface TimezonePreset {
  id: string;
  labelKey:
    | "clock.tzLocal"
    | "clock.tzRome"
    | "clock.tzLondon"
    | "clock.tzNewYork"
    | "clock.tzTokyo";
  shortCode: string;
  iana: string | null;
}

const TIMEZONE_PRESETS: readonly TimezonePreset[] = [
  { id: "local", labelKey: "clock.tzLocal", shortCode: "LOC", iana: null },
  { id: "rome", labelKey: "clock.tzRome", shortCode: "ROM", iana: "Europe/Rome" },
  { id: "london", labelKey: "clock.tzLondon", shortCode: "LON", iana: "Europe/London" },
  { id: "ny", labelKey: "clock.tzNewYork", shortCode: "NYC", iana: "America/New_York" },
  { id: "tokyo", labelKey: "clock.tzTokyo", shortCode: "TYO", iana: "Asia/Tokyo" },
];

function loadSavedTimezoneId(instanceKey: string): string {
  try {
    const raw = localStorage.getItem(`wdi_clock_tz_${instanceKey}_v1`);
    if (raw && TIMEZONE_PRESETS.some((tz) => tz.id === raw)) {
      return raw;
    }
  } catch {
    // Fallback
  }
  return "local";
}

function saveTimezoneId(instanceKey: string, tzId: string): void {
  try {
    localStorage.setItem(`wdi_clock_tz_${instanceKey}_v1`, tzId);
  } catch {
    // Ignore
  }
}

interface TimeParts {
  hour: number;
  minute: number;
  second: number;
  hh: string;
  mm: string;
  ss: string;
  weekdayShort: string;
  dateShort: string;
  dateLong: string;
}

function extractTimeParts(
  now: Date,
  bcp47: string,
  timeZone: string | null
): TimeParts {
  const tzOpt = timeZone ? { timeZone } : {};
  try {
    const numFmt = new Intl.DateTimeFormat(bcp47, {
      ...tzOpt,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const parts = numFmt.formatToParts(now);
    const getNum = (type: string) => {
      const val = Number(parts.find((p) => p.type === type)?.value ?? "0");
      return Number.isFinite(val) ? val : 0;
    };
    const hour = getNum("hour") % 24;
    const minute = getNum("minute") % 60;
    const second = getNum("second") % 60;
    const hh = String(hour).padStart(2, "0");
    const mm = String(minute).padStart(2, "0");
    const ss = String(second).padStart(2, "0");
    const weekdayShort = new Intl.DateTimeFormat(bcp47, {
      ...tzOpt,
      weekday: "short",
    })
      .format(now)
      .replace(/\.$/, "")
      .toUpperCase();
    const dateShort = new Intl.DateTimeFormat(bcp47, {
      ...tzOpt,
      day: "numeric",
      month: "short",
    }).format(now);
    const dateLong = new Intl.DateTimeFormat(bcp47, {
      ...tzOpt,
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(now);
    return { hour, minute, second, hh, mm, ss, weekdayShort, dateShort, dateLong };
  } catch {
    const hour = now.getHours();
    const minute = now.getMinutes();
    const second = now.getSeconds();
    return {
      hour,
      minute,
      second,
      hh: String(hour).padStart(2, "0"),
      mm: String(minute).padStart(2, "0"),
      ss: String(second).padStart(2, "0"),
      weekdayShort: "---",
      dateShort: `${now.getDate()}/${now.getMonth() + 1}`,
      dateLong: `${now.getDate()}/${now.getMonth() + 1}`,
    };
  }
}

function getIsoWeekNumber(date: Date): number {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil((((target.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

const ANALOG_TICKS = Array.from({ length: 12 }, (_, idx) => {
  const angle = (idx / 12) * Math.PI * 2 - Math.PI / 2;
  const rOut = 35;
  const rIn = idx % 3 === 0 ? 29.5 : 32;
  return {
    x1: Number((40 + Math.cos(angle) * rIn).toFixed(2)),
    y1: Number((40 + Math.sin(angle) * rIn).toFixed(2)),
    x2: Number((40 + Math.cos(angle) * rOut).toFixed(2)),
    y2: Number((40 + Math.sin(angle) * rOut).toFixed(2)),
    major: idx % 3 === 0,
  };
});

export const ClockModuleCard: React.FC<{
  shape: ModuleShape;
  instanceKey: string;
}> = ({ shape, instanceKey }) => {
  const { locale, t } = useI18n();
  const [now, setNow] = useState<Date>(() => new Date());
  const [tzId, setTzId] = useState<string>(() => loadSavedTimezoneId(instanceKey));

  useEffect(() => {
    setTzId(loadSavedTimezoneId(instanceKey));
  }, [instanceKey]);

  useEffect(() => {
    let timerId: number | null = null;
    const scheduleNext = () => {
      const ms = 1000 - (Date.now() % 1000) + 8;
      timerId = window.setTimeout(() => {
        setNow(new Date());
        scheduleNext();
      }, ms);
    };
    scheduleNext();
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, []);

  const bcp47 = locale === "en" ? "en-US" : "it-IT";
  const activePreset =
    TIMEZONE_PRESETS.find((p) => p.id === tzId) ?? TIMEZONE_PRESETS[0];

  const mainParts = useMemo(
    () => extractTimeParts(now, bcp47, activePreset.iana),
    [now, bcp47, activePreset.iana]
  );

  const cycleTimezone = () => {
    const idx = TIMEZONE_PRESETS.findIndex((p) => p.id === activePreset.id);
    const next = TIMEZONE_PRESETS[(idx + 1) % TIMEZONE_PRESETS.length];
    setTzId(next.id);
    saveTimezoneId(instanceKey, next.id);
  };

  const dayPct =
    ((mainParts.hour * 3600 + mainParts.minute * 60 + mainParts.second) / 86400) *
    100;

  if (shape === "1x1") {
    return (
      <div className="flex h-full min-h-0 w-full min-w-0 flex-col justify-between">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-[9.5px] font-bold uppercase tracking-wider opacity-60">
            {mainParts.weekdayShort}
          </span>
          <button
            type="button"
            onClick={cycleTimezone}
            title={t("clock.cycleTzTitle", { tz: t(activePreset.labelKey) })}
            className="shrink-0 rounded-full wdi-accent-chip px-1.5 py-px text-[8.5px] font-extrabold leading-tight cursor-pointer transition hover:opacity-90"
          >
            {activePreset.shortCode}
          </button>
        </div>

        <div className="flex items-baseline justify-center gap-0.5 tabular-nums">
          <span className="text-[27px] font-extrabold leading-none tracking-tight">
            {mainParts.hh}:{mainParts.mm}
          </span>
        </div>

        <div className="flex items-center justify-between gap-1 text-[9.5px] leading-none tabular-nums">
          <span className="truncate opacity-60">{mainParts.dateShort}</span>
          <span className="shrink-0 font-bold wdi-accent-text">:{mainParts.ss}</span>
        </div>
      </div>
    );
  }

  if (shape === "2x1") {
    return (
      <div className="flex h-full min-h-0 w-full min-w-0 flex-col justify-between gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1 tabular-nums">
            <span className="text-[28px] font-extrabold leading-none tracking-tight">
              {mainParts.hh}:{mainParts.mm}
            </span>
            <span className="text-[13px] font-bold leading-none wdi-accent-text">
              :{mainParts.ss}
            </span>
          </div>

          <div className="flex min-w-0 flex-col items-end gap-1">
            <button
              type="button"
              onClick={cycleTimezone}
              title={t("clock.cycleTzTitle", { tz: t(activePreset.labelKey) })}
              className="shrink-0 rounded-full wdi-accent-chip px-2 py-0.5 text-[9.5px] font-bold leading-none cursor-pointer transition hover:opacity-90"
            >
              {t(activePreset.labelKey)}
            </button>
            <span className="truncate text-[10.5px] font-semibold capitalize opacity-75">
              {mainParts.dateLong}
            </span>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[9px] font-semibold opacity-55 tabular-nums">
            <span>{t("clock.dayProgress")}</span>
            <span>{Math.round(dayPct)}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
            <div
              style={{ width: `${dayPct.toFixed(1)}%` }}
              className="h-full rounded-full wdi-accent-bg transition-[width] duration-700"
            />
          </div>
        </div>
      </div>
    );
  }

  // 2x2 full clock (analog SVG + digital + ISO week + 2 world clocks)
  const secDeg = mainParts.second * 6;
  const minDeg = mainParts.minute * 6 + mainParts.second * 0.1;
  const hourDeg = (mainParts.hour % 12) * 30 + mainParts.minute * 0.5;
  const weekNum = getIsoWeekNumber(now);
  const worldPresets = TIMEZONE_PRESETS.filter(
    (p) => p.id !== activePreset.id && p.id !== "local"
  ).slice(0, 2);

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={cycleTimezone}
          title={t("clock.cycleTzTitle", { tz: t(activePreset.labelKey) })}
          className="rounded-full wdi-accent-chip px-2 py-0.5 text-[9.5px] font-bold leading-none cursor-pointer transition hover:opacity-90"
        >
          {t(activePreset.labelKey)}
        </button>
        <span className="text-[9.5px] font-semibold tabular-nums opacity-60">
          {t("clock.weekShort", { n: weekNum })}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <svg
          width="80"
          height="80"
          viewBox="0 0 80 80"
          aria-hidden="true"
          className="shrink-0"
        >
          <circle
            cx="40"
            cy="40"
            r="37.5"
            className="fill-black/5 stroke-black/15 dark:fill-white/5 dark:stroke-white/15"
            strokeWidth="1.5"
          />
          {ANALOG_TICKS.map((tk, i) => (
            <line
              key={i}
              x1={tk.x1}
              y1={tk.y1}
              x2={tk.x2}
              y2={tk.y2}
              className={
                tk.major
                  ? "stroke-zinc-800/75 dark:stroke-white/75"
                  : "stroke-zinc-500/45 dark:stroke-white/35"
              }
              strokeWidth={tk.major ? 1.8 : 1.1}
              strokeLinecap="round"
            />
          ))}
          <line
            x1="40"
            y1="40"
            x2="40"
            y2="21"
            transform={`rotate(${hourDeg} 40 40)`}
            className="stroke-zinc-900 dark:stroke-white"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <line
            x1="40"
            y1="40"
            x2="40"
            y2="13"
            transform={`rotate(${minDeg} 40 40)`}
            className="stroke-zinc-700 dark:stroke-zinc-200"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="40"
            y1="45"
            x2="40"
            y2="10"
            transform={`rotate(${secDeg} 40 40)`}
            stroke="var(--wdi-accent)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <circle cx="40" cy="40" r="2.6" fill="var(--wdi-accent)" />
        </svg>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-baseline gap-0.5 tabular-nums">
            <span className="text-[28px] font-extrabold leading-none tracking-tight">
              {mainParts.hh}:{mainParts.mm}
            </span>
            <span className="text-[12px] font-bold leading-none wdi-accent-text">
              :{mainParts.ss}
            </span>
          </div>
          <div className="truncate text-[11px] font-semibold capitalize opacity-75">
            {mainParts.dateLong}
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
            <div
              style={{ width: `${dayPct.toFixed(1)}%` }}
              className="h-full rounded-full wdi-accent-bg"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {worldPresets.map((wp) => {
          const wParts = extractTimeParts(now, bcp47, wp.iana);
          return (
            <button
              key={wp.id}
              type="button"
              onClick={() => {
                setTzId(wp.id);
                saveTimezoneId(instanceKey, wp.id);
              }}
              title={t("clock.switchTzTitle", { tz: t(wp.labelKey) })}
              className="flex items-center justify-between gap-1 rounded-xl bg-black/5 px-2 py-1 text-[10px] transition hover:bg-black/10 dark:bg-white/6 dark:hover:bg-white/12 cursor-pointer"
            >
              <span className="truncate font-bold opacity-65">
                {wp.shortCode}
              </span>
              <span className="shrink-0 font-bold tabular-nums">
                {wParts.hh}:{wParts.mm}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
