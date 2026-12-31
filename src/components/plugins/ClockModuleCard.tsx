import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "../../i18n";
import type { ModuleShape } from "../../utils/panelLayoutCore";

type ClockTimezoneId = "local" | "rome" | "london" | "ny" | "tokyo";
type ClockTileStyle = "oled" | "graphite" | "glass";
type ClockTileDensity = "ultra" | "compact" | "classic";
type ClockAccentId =
  | "theme"
  | "sky"
  | "amber"
  | "emerald"
  | "indigo"
  | "rose"
  | "graphite";
type MiniSettingsTab = "tz" | "style" | "more";

interface ClockModulePrefs {
  tzId: ClockTimezoneId;
  tileStyle: ClockTileStyle;
  density: ClockTileDensity;
  accent: ClockAccentId;
  use24h: boolean;
  showHinge: boolean;
  soundEnabled: boolean;
}

interface TimezonePreset {
  id: ClockTimezoneId;
  labelKey:
    | "clock.tzLocal"
    | "clock.tzRome"
    | "clock.tzLondon"
    | "clock.tzNewYork"
    | "clock.tzTokyo";
  shortCode: string;
  iana: string | null;
}

interface AccentOption {
  id: ClockAccentId;
  labelKey:
    | "clock.accentTheme"
    | "clock.accentSky"
    | "clock.accentAmber"
    | "clock.accentEmerald"
    | "clock.accentIndigo"
    | "clock.accentRose"
    | "clock.accentGraphite";
  cssColor: string;
  swatchBg: string;
}

interface TileMetrics {
  fontPx: number;
  heightPx: number;
  padXPx: number;
  minWidthPx: number;
  borderPx: number;
  radiusPx: number;
}

const DEFAULT_CLOCK_PREFS: ClockModulePrefs = {
  tzId: "local",
  tileStyle: "oled",
  density: "compact",
  accent: "theme",
  use24h: true,
  showHinge: true,
  soundEnabled: false,
};

const TIMEZONE_PRESETS: readonly TimezonePreset[] = [
  { id: "local", labelKey: "clock.tzLocal", shortCode: "LOC", iana: null },
  { id: "rome", labelKey: "clock.tzRome", shortCode: "ROM", iana: "Europe/Rome" },
  { id: "london", labelKey: "clock.tzLondon", shortCode: "LON", iana: "Europe/London" },
  { id: "ny", labelKey: "clock.tzNewYork", shortCode: "NYC", iana: "America/New_York" },
  { id: "tokyo", labelKey: "clock.tzTokyo", shortCode: "TYO", iana: "Asia/Tokyo" },
];

const ACCENT_OPTIONS: readonly AccentOption[] = [
  { id: "theme", labelKey: "clock.accentTheme", cssColor: "var(--wdi-accent)", swatchBg: "var(--wdi-accent)" },
  { id: "sky", labelKey: "clock.accentSky", cssColor: "#0ea5e9", swatchBg: "#0ea5e9" },
  { id: "amber", labelKey: "clock.accentAmber", cssColor: "#f59e0b", swatchBg: "#f59e0b" },
  { id: "emerald", labelKey: "clock.accentEmerald", cssColor: "#10b981", swatchBg: "#10b981" },
  { id: "indigo", labelKey: "clock.accentIndigo", cssColor: "#6366f1", swatchBg: "#6366f1" },
  { id: "rose", labelKey: "clock.accentRose", cssColor: "#f43f5e", swatchBg: "#f43f5e" },
  { id: "graphite", labelKey: "clock.accentGraphite", cssColor: "#64748b", swatchBg: "#64748b" },
];

const STYLE_OPTIONS: readonly {
  id: ClockTileStyle;
  labelKey: "clock.styleOled" | "clock.styleGraphite" | "clock.styleGlass";
  shortKey: "clock.styleOledShort" | "clock.styleGraphiteShort" | "clock.styleGlassShort";
}[] = [
  { id: "oled", labelKey: "clock.styleOled", shortKey: "clock.styleOledShort" },
  { id: "graphite", labelKey: "clock.styleGraphite", shortKey: "clock.styleGraphiteShort" },
  { id: "glass", labelKey: "clock.styleGlass", shortKey: "clock.styleGlassShort" },
];

const DENSITY_OPTIONS: readonly {
  id: ClockTileDensity;
  labelKey: "clock.densityUltra" | "clock.densityCompact" | "clock.densityClassic";
  shortKey: "clock.densityUltraShort" | "clock.densityCompactShort" | "clock.densityClassicShort";
}[] = [
  { id: "ultra", labelKey: "clock.densityUltra", shortKey: "clock.densityUltraShort" },
  { id: "compact", labelKey: "clock.densityCompact", shortKey: "clock.densityCompactShort" },
  { id: "classic", labelKey: "clock.densityClassic", shortKey: "clock.densityClassicShort" },
];

const TIME_METRICS: Record<
  ClockTileDensity,
  {
    s1: TileMetrics;
    s2Main: TileMetrics;
    s2Sec: TileMetrics;
    s4Main: TileMetrics;
    s4Sec: TileMetrics;
    s4Date: TileMetrics;
  }
> = {
  ultra: {
    s1: { fontPx: 25, heightPx: 40, padXPx: 3, minWidthPx: 37, borderPx: 0, radiusPx: 7 },
    s2Main: { fontPx: 29, heightPx: 44, padXPx: 4, minWidthPx: 43, borderPx: 0, radiusPx: 8 },
    s2Sec: { fontPx: 22, heightPx: 36, padXPx: 3, minWidthPx: 33, borderPx: 0, radiusPx: 7 },
    s4Main: { fontPx: 38, heightPx: 54, padXPx: 4, minWidthPx: 55, borderPx: 0, radiusPx: 9 },
    s4Sec: { fontPx: 25, heightPx: 42, padXPx: 3, minWidthPx: 38, borderPx: 0, radiusPx: 8 },
    s4Date: { fontPx: 12, heightPx: 28, padXPx: 5, minWidthPx: 30, borderPx: 0, radiusPx: 6 },
  },
  compact: {
    s1: { fontPx: 26, heightPx: 42, padXPx: 5, minWidthPx: 42, borderPx: 1, radiusPx: 8 },
    s2Main: { fontPx: 30, heightPx: 46, padXPx: 5, minWidthPx: 49, borderPx: 1, radiusPx: 8 },
    s2Sec: { fontPx: 23, heightPx: 38, padXPx: 4, minWidthPx: 38, borderPx: 1, radiusPx: 7 },
    s4Main: { fontPx: 38, heightPx: 56, padXPx: 6, minWidthPx: 62, borderPx: 1, radiusPx: 10 },
    s4Sec: { fontPx: 25, heightPx: 44, padXPx: 5, minWidthPx: 44, borderPx: 1, radiusPx: 8 },
    s4Date: { fontPx: 12.5, heightPx: 30, padXPx: 6, minWidthPx: 34, borderPx: 1, radiusPx: 7 },
  },
  classic: {
    s1: { fontPx: 26, heightPx: 44, padXPx: 8, minWidthPx: 50, borderPx: 1, radiusPx: 9 },
    s2Main: { fontPx: 30, heightPx: 46, padXPx: 8, minWidthPx: 58, borderPx: 1, radiusPx: 9 },
    s2Sec: { fontPx: 23, heightPx: 40, padXPx: 7, minWidthPx: 46, borderPx: 1, radiusPx: 8 },
    s4Main: { fontPx: 38, heightPx: 56, padXPx: 10, minWidthPx: 72, borderPx: 1, radiusPx: 10 },
    s4Sec: { fontPx: 25, heightPx: 44, padXPx: 8, minWidthPx: 52, borderPx: 1, radiusPx: 9 },
    s4Date: { fontPx: 12.5, heightPx: 32, padXPx: 9, minWidthPx: 40, borderPx: 1, radiusPx: 8 },
  },
};

const STYLE_TAG_ID = "wdi-flip-clock-styles";
const FLIP_CSS = `
@keyframes wdiFlipTopFall {
  0% { transform: rotateX(0deg); }
  100% { transform: rotateX(-90deg); }
}
@keyframes wdiFlipBottomRise {
  0% { transform: rotateX(90deg); }
  100% { transform: rotateX(0deg); }
}
.wdi-fc-top-anim {
  animation: wdiFlipTopFall 175ms ease-in forwards;
  transform-origin: center bottom;
  backface-visibility: hidden;
  will-change: transform;
}
.wdi-fc-bottom-anim {
  animation: wdiFlipBottomRise 185ms ease-out 165ms both;
  transform-origin: center top;
  backface-visibility: hidden;
  will-change: transform;
}
.wdi-fc-tile-oled {
  background: linear-gradient(180deg, #1b1b22 0%, #101014 50%, #09090c 100%);
  border-color: rgba(255, 255, 255, 0.14);
  color: #f4f4f5;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.36);
}
.wdi-fc-tile-graphite {
  background: linear-gradient(180deg, #323642 0%, #262a34 50%, #1d2028 100%);
  border-color: rgba(255, 255, 255, 0.16);
  color: #f8fafc;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.28);
}
.wdi-fc-tile-glass {
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.08) 0%, rgba(15, 23, 42, 0.13) 100%);
  border-color: rgba(15, 23, 42, 0.14);
  color: #18181b;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45);
}
html.dark .wdi-fc-tile-glass {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0.07) 100%);
  border-color: rgba(255, 255, 255, 0.16);
  color: #f4f4f5;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
}
.wdi-fc-half-oled-top { background: linear-gradient(180deg, #1d1d24 0%, #14141a 100%); }
.wdi-fc-half-oled-bot { background: linear-gradient(180deg, #0d0d11 0%, #070709 100%); }
.wdi-fc-half-graphite-top { background: linear-gradient(180deg, #353946 0%, #2a2e39 100%); }
.wdi-fc-half-graphite-bot { background: linear-gradient(180deg, #21252f 0%, #191c24 100%); }
.wdi-fc-half-glass-top { background: rgba(15, 23, 42, 0.09); }
.wdi-fc-half-glass-bot { background: rgba(15, 23, 42, 0.14); }
html.dark .wdi-fc-half-glass-top { background: rgba(39, 39, 46, 0.92); }
html.dark .wdi-fc-half-glass-bot { background: rgba(28, 28, 34, 0.94); }
@media (prefers-reduced-motion: reduce) {
  .wdi-fc-top-anim, .wdi-fc-bottom-anim {
    animation: none !important;
  }
}
`;

function ensureFlipClockStyles(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_TAG_ID)) return;
  const el = document.createElement("style");
  el.id = STYLE_TAG_ID;
  el.textContent = FLIP_CSS;
  document.head.appendChild(el);
}

const TILE_SURFACE_CLASS: Record<ClockTileStyle, string> = {
  oled: "wdi-fc-tile-oled",
  graphite: "wdi-fc-tile-graphite",
  glass: "wdi-fc-tile-glass",
};

const HALF_TOP_CLASS: Record<ClockTileStyle, string> = {
  oled: "wdi-fc-half-oled-top",
  graphite: "wdi-fc-half-graphite-top",
  glass: "wdi-fc-half-glass-top",
};

const HALF_BOT_CLASS: Record<ClockTileStyle, string> = {
  oled: "wdi-fc-half-oled-bot",
  graphite: "wdi-fc-half-graphite-bot",
  glass: "wdi-fc-half-glass-bot",
};

let sharedClackCtx: AudioContext | null = null;
let lastClackMs = 0;

function playFlipClack(): void {
  const nowMs =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  if (nowMs - lastClackMs < 60) return;
  lastClackMs = nowMs;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedClackCtx || sharedClackCtx.state === "closed") {
      sharedClackCtx = new AudioCtx();
    }
    const ctx = sharedClackCtx;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(920, t0);
    osc.frequency.exponentialRampToValueAtTime(210, t0 + 0.016);
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.exponentialRampToValueAtTime(0.032, t0 + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.02);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.022);
  } catch {
    // Ignora se Web Audio non e' disponibile
  }
}

function isValidTzId(raw: unknown): raw is ClockTimezoneId {
  return raw === "local" || raw === "rome" || raw === "london" || raw === "ny" || raw === "tokyo";
}

function isValidTileStyle(raw: unknown): raw is ClockTileStyle {
  return raw === "oled" || raw === "graphite" || raw === "glass";
}

function isValidDensity(raw: unknown): raw is ClockTileDensity {
  return raw === "ultra" || raw === "compact" || raw === "classic";
}

function isValidAccent(raw: unknown): raw is ClockAccentId {
  return (
    raw === "theme" ||
    raw === "sky" ||
    raw === "amber" ||
    raw === "emerald" ||
    raw === "indigo" ||
    raw === "rose" ||
    raw === "graphite"
  );
}

function loadClockPrefs(instanceKey: string): ClockModulePrefs {
  try {
    const raw = localStorage.getItem(`wdi_clock_prefs_${instanceKey}_v1`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<keyof ClockModulePrefs, unknown>>;
      if (parsed && typeof parsed === "object") {
        return {
          tzId: isValidTzId(parsed.tzId) ? parsed.tzId : DEFAULT_CLOCK_PREFS.tzId,
          tileStyle: isValidTileStyle(parsed.tileStyle)
            ? parsed.tileStyle
            : DEFAULT_CLOCK_PREFS.tileStyle,
          density: isValidDensity(parsed.density)
            ? parsed.density
            : DEFAULT_CLOCK_PREFS.density,
          accent: isValidAccent(parsed.accent)
            ? parsed.accent
            : DEFAULT_CLOCK_PREFS.accent,
          use24h:
            typeof parsed.use24h === "boolean"
              ? parsed.use24h
              : DEFAULT_CLOCK_PREFS.use24h,
          showHinge:
            typeof parsed.showHinge === "boolean"
              ? parsed.showHinge
              : DEFAULT_CLOCK_PREFS.showHinge,
          soundEnabled:
            typeof parsed.soundEnabled === "boolean"
              ? parsed.soundEnabled
              : DEFAULT_CLOCK_PREFS.soundEnabled,
        };
      }
    }
    // Retrocompatibilita' con il fuso orario singolo di Patch 0.98
    const legacyTz = localStorage.getItem(`wdi_clock_tz_${instanceKey}_v1`);
    if (isValidTzId(legacyTz)) {
      return { ...DEFAULT_CLOCK_PREFS, tzId: legacyTz };
    }
  } catch {
    // Fallback ai predefiniti
  }
  return { ...DEFAULT_CLOCK_PREFS };
}

function saveClockPrefs(instanceKey: string, prefs: ClockModulePrefs): void {
  try {
    localStorage.setItem(
      `wdi_clock_prefs_${instanceKey}_v1`,
      JSON.stringify(prefs)
    );
  } catch {
    // Ignora errori quota/storage
  }
}

interface TimeParts {
  hour24: number;
  minute: number;
  second: number;
  hhDisplay: string;
  mm: string;
  ss: string;
  meridiem: "AM" | "PM" | null;
  weekdayShort: string;
  dayStr: string;
  monthShort: string;
  yearStr: string;
  dateCompact: string;
}

function extractTimeParts(
  now: Date,
  bcp47: string,
  timeZone: string | null,
  use24h: boolean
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
    const hour24 = getNum("hour") % 24;
    const minute = getNum("minute") % 60;
    const second = getNum("second") % 60;
    const hourShown = use24h ? hour24 : hour24 % 12 || 12;
    const hhDisplay = String(hourShown).padStart(2, "0");
    const mm = String(minute).padStart(2, "0");
    const ss = String(second).padStart(2, "0");
    const meridiem: "AM" | "PM" | null = use24h ? null : hour24 >= 12 ? "PM" : "AM";
    const weekdayShort = new Intl.DateTimeFormat(bcp47, {
      ...tzOpt,
      weekday: "short",
    })
      .format(now)
      .replace(/\.$/, "")
      .toUpperCase();
    const dayStr = new Intl.DateTimeFormat(bcp47, {
      ...tzOpt,
      day: "2-digit",
    }).format(now);
    const monthShort = new Intl.DateTimeFormat(bcp47, {
      ...tzOpt,
      month: "short",
    })
      .format(now)
      .replace(/\.$/, "")
      .toUpperCase();
    const yearStr = new Intl.DateTimeFormat(bcp47, {
      ...tzOpt,
      year: "numeric",
    }).format(now);
    return {
      hour24,
      minute,
      second,
      hhDisplay,
      mm,
      ss,
      meridiem,
      weekdayShort,
      dayStr,
      monthShort,
      yearStr,
      dateCompact: `${weekdayShort} ${Number(dayStr)} ${monthShort}`,
    };
  } catch {
    const hour24 = now.getHours();
    const minute = now.getMinutes();
    const second = now.getSeconds();
    const hourShown = use24h ? hour24 : hour24 % 12 || 12;
    const dayStr = String(now.getDate()).padStart(2, "0");
    const monthStr = String(now.getMonth() + 1).padStart(2, "0");
    return {
      hour24,
      minute,
      second,
      hhDisplay: String(hourShown).padStart(2, "0"),
      mm: String(minute).padStart(2, "0"),
      ss: String(second).padStart(2, "0"),
      meridiem: use24h ? null : hour24 >= 12 ? "PM" : "AM",
      weekdayShort: "---",
      dayStr,
      monthShort: monthStr,
      yearStr: String(now.getFullYear()),
      dateCompact: `${now.getDate()}/${now.getMonth() + 1}`,
    };
  }
}

function getIsoWeekNumber(date: Date): number {
  const target = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  );
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

interface FlipTileProps {
  value: string;
  tileStyle: ClockTileStyle;
  metrics: TileMetrics;
  showHinge: boolean;
  accentColor?: string;
  uppercase?: boolean;
  onFlip?: () => void;
}

const FlipTile: React.FC<FlipTileProps> = ({
  value,
  tileStyle,
  metrics,
  showHinge,
  accentColor,
  uppercase = false,
  onFlip,
}) => {
  const [shown, setShown] = useState<string>(value);
  const [prev, setPrev] = useState<string>(value);
  const [flipSeq, setFlipSeq] = useState<number>(0);
  const [isFlipping, setIsFlipping] = useState<boolean>(false);

  const shownRef = useRef<string>(value);
  const timerRef = useRef<number | null>(null);
  const onFlipRef = useRef(onFlip);
  onFlipRef.current = onFlip;

  useEffect(() => {
    if (value === shownRef.current) return;
    const oldVal = shownRef.current;
    shownRef.current = value;

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion) {
      setPrev(value);
      setShown(value);
      setIsFlipping(false);
      return;
    }

    setPrev(oldVal);
    setShown(value);
    setFlipSeq((n) => n + 1);
    setIsFlipping(true);
    onFlipRef.current?.();

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setPrev(value);
      setIsFlipping(false);
    }, 380);
  }, [value]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const containerStyle: React.CSSProperties = {
    height: `${metrics.heightPx}px`,
    minWidth: `${metrics.minWidthPx}px`,
    paddingLeft: `${metrics.padXPx}px`,
    paddingRight: `${metrics.padXPx}px`,
    borderWidth: `${metrics.borderPx}px`,
    borderStyle: metrics.borderPx > 0 ? "solid" : "none",
    borderRadius: `${metrics.radiusPx}px`,
    fontSize: `${metrics.fontPx}px`,
    lineHeight: 1,
    perspective: "260px",
    ...(accentColor ? { color: accentColor } : undefined),
  };

  const glyphBaseClass = `pointer-events-none flex items-center justify-center font-extrabold leading-none tracking-tight tabular-nums whitespace-nowrap ${
    uppercase ? "uppercase" : ""
  }`;

  const topStaticClass = HALF_TOP_CLASS[tileStyle];
  const botStaticClass = HALF_BOT_CLASS[tileStyle];

  return (
    <div
      style={containerStyle}
      className={`relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden ${TILE_SURFACE_CLASS[tileStyle]}`}
    >
      {/* Spacer invisibile per adattare in modo compatto la larghezza reale al testo */}
      <span
        aria-hidden="true"
        className={`${glyphBaseClass} opacity-0`}
      >
        {shown}
      </span>

      {/* Metà superiore statica (mostra il nuovo valore) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-1/2 overflow-hidden ${topStaticClass}`}
      >
        <span
          className={`${glyphBaseClass} absolute inset-x-0 top-0 h-[200%]`}
        >
          {shown}
        </span>
      </span>

      {/* Metà inferiore statica (mostra il vecchio finché la pala non atterra) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-1/2 overflow-hidden ${botStaticClass}`}
      >
        <span
          className={`${glyphBaseClass} absolute inset-x-0 -top-full h-[200%]`}
        >
          {isFlipping ? prev : shown}
        </span>
      </span>

      {/* Pale 3D animate (attive solo per ~360 ms durante il cambio cifra) */}
      {isFlipping && (
        <>
          <span
            key={`${flipSeq}-t`}
            aria-hidden="true"
            className={`wdi-fc-top-anim pointer-events-none absolute inset-x-0 top-0 z-20 h-1/2 overflow-hidden ${topStaticClass}`}
          >
            <span
              className={`${glyphBaseClass} absolute inset-x-0 top-0 h-[200%]`}
            >
              {prev}
            </span>
          </span>
          <span
            key={`${flipSeq}-b`}
            aria-hidden="true"
            className={`wdi-fc-bottom-anim pointer-events-none absolute inset-x-0 bottom-0 z-20 h-1/2 overflow-hidden ${botStaticClass}`}
          >
            <span
              className={`${glyphBaseClass} absolute inset-x-0 -top-full h-[200%]`}
            >
              {shown}
            </span>
          </span>
        </>
      )}

      {/* Cerniera centrale meccanica */}
      {showHinge && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 z-30 h-px -translate-y-1/2 bg-black/55 dark:bg-black/70"
        />
      )}

      <span className="sr-only">{shown}</span>
    </div>
  );
};

export const ClockModuleCard: React.FC<{
  shape?: ModuleShape;
  colSpan?: number;
  rowSpan?: number;
  instanceKey: string;
  editMode?: boolean;
}> = ({ shape: shapeProp, colSpan, rowSpan, instanceKey, editMode = false }) => {
  const shape: ModuleShape =
    shapeProp ??
    (colSpan !== undefined && rowSpan !== undefined
      ? colSpan <= 1
        ? "1x1"
        : rowSpan <= 1
        ? "2x1"
        : "2x2"
      : "1x1");
  const { locale, t } = useI18n();
  const [now, setNow] = useState<Date>(() => new Date());
  const [prefs, setPrefs] = useState<ClockModulePrefs>(() =>
    loadClockPrefs(instanceKey)
  );
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [miniTab, setMiniTab] = useState<MiniSettingsTab>("tz");

  useEffect(() => {
    ensureFlipClockStyles();
  }, []);

  useEffect(() => {
    setPrefs(loadClockPrefs(instanceKey));
  }, [instanceKey]);

  useEffect(() => {
    if (editMode) {
      setSettingsOpen(false);
    }
  }, [editMode]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setSettingsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [settingsOpen]);

  const needsSeconds = shape !== "1x1";

  useEffect(() => {
    let timerId: number | null = null;
    const scheduleNext = () => {
      const nowMs = Date.now();
      const period = needsSeconds ? 1000 : 60000;
      const delay = period - (nowMs % period) + 12;
      timerId = window.setTimeout(() => {
        setNow(new Date());
        scheduleNext();
      }, delay);
    };
    setNow(new Date());
    scheduleNext();
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [needsSeconds]);

  const updatePrefs = useCallback(
    (patch: Partial<ClockModulePrefs>) => {
      setPrefs((prev) => {
        const next: ClockModulePrefs = { ...prev, ...patch };
        saveClockPrefs(instanceKey, next);
        return next;
      });
    },
    [instanceKey]
  );

  const bcp47 = locale === "en" ? "en-US" : "it-IT";
  const activeTz =
    TIMEZONE_PRESETS.find((p) => p.id === prefs.tzId) ?? TIMEZONE_PRESETS[0];
  const activeAccent =
    ACCENT_OPTIONS.find((a) => a.id === prefs.accent) ?? ACCENT_OPTIONS[0];
  const metrics = TIME_METRICS[prefs.density];

  const mainParts = useMemo(
    () => extractTimeParts(now, bcp47, activeTz.iana, prefs.use24h),
    [now, bcp47, activeTz.iana, prefs.use24h]
  );

  const handleFlipSound = useCallback(() => {
    if (prefs.soundEnabled) {
      playFlipClack();
    }
  }, [prefs.soundEnabled]);

  const dayPct =
    ((mainParts.hour24 * 3600 + mainParts.minute * 60 + mainParts.second) /
      86400) *
    100;
  const weekNum = getIsoWeekNumber(now);
  const worldPresets = useMemo(
    () =>
      TIMEZONE_PRESETS.filter(
        (p) => p.id !== activeTz.id && p.id !== "local"
      ).slice(0, 2),
    [activeTz.id]
  );

  const cycleTimezone = () => {
    const idx = TIMEZONE_PRESETS.findIndex((p) => p.id === activeTz.id);
    const next = TIMEZONE_PRESETS[(idx + 1) % TIMEZONE_PRESETS.length];
    updatePrefs({ tzId: next.id });
  };

  const GearButton = (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setSettingsOpen((v) => !v);
      }}
      title={t("clock.settingsTitle")}
      aria-label={t("clock.settingsTitle")}
      className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-black/6 text-zinc-600 transition hover:bg-black/14 hover:text-zinc-900 dark:bg-white/10 dark:text-zinc-300 dark:hover:bg-white/18 dark:hover:text-white cursor-pointer"
    >
      <svg
        className="h-2.5 w-2.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        viewBox="0 0 24 24"
      >
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    </button>
  );

  const renderInlineSettings = () => {
    if (!settingsOpen) return null;

    if (shape === "1x1") {
      return (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 z-40 flex flex-col justify-between rounded-2xl bg-white/95 p-1.5 backdrop-blur-md dark:bg-zinc-950/94"
        >
          <div className="flex items-center justify-between gap-0.5">
            <div className="flex items-center gap-0.5">
              {(
                [
                  { id: "tz", label: t("clock.tabTz") },
                  { id: "style", label: t("clock.tabStyle") },
                  { id: "more", label: t("clock.tabMore") },
                ] as const
              ).map((tb) => {
                const active = miniTab === tb.id;
                return (
                  <button
                    key={tb.id}
                    type="button"
                    onClick={() => setMiniTab(tb.id)}
                    style={
                      active
                        ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                        : undefined
                    }
                    className={`rounded-md px-1 py-0.5 text-[8px] font-bold leading-none transition cursor-pointer ${
                      active
                        ? ""
                        : "bg-black/6 opacity-70 hover:opacity-100 dark:bg-white/10"
                    }`}
                  >
                    {tb.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              aria-label={t("common.close")}
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-black/8 text-[10px] font-bold leading-none opacity-80 hover:bg-black/16 hover:opacity-100 dark:bg-white/12 cursor-pointer"
            >
              ×
            </button>
          </div>

          {miniTab === "tz" && (
            <div className="grid grid-cols-3 gap-1">
              {TIMEZONE_PRESETS.map((tz) => {
                const active = prefs.tzId === tz.id;
                return (
                  <button
                    key={tz.id}
                    type="button"
                    onClick={() => updatePrefs({ tzId: tz.id })}
                    style={
                      active
                        ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                        : undefined
                    }
                    className={`rounded-md py-1 text-[8.5px] font-bold leading-none transition cursor-pointer ${
                      active
                        ? ""
                        : "bg-black/6 opacity-80 hover:opacity-100 dark:bg-white/10"
                    }`}
                  >
                    {tz.shortCode}
                  </button>
                );
              })}
            </div>
          )}

          {miniTab === "style" && (
            <div className="space-y-1">
              <div className="grid grid-cols-3 gap-0.5">
                {STYLE_OPTIONS.map((st) => {
                  const active = prefs.tileStyle === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => updatePrefs({ tileStyle: st.id })}
                      style={
                        active
                          ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                          : undefined
                      }
                      className={`rounded-md py-0.5 text-[8px] font-bold leading-none transition cursor-pointer ${
                        active
                          ? ""
                          : "bg-black/6 opacity-80 hover:opacity-100 dark:bg-white/10"
                      }`}
                    >
                      {t(st.shortKey)}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-3 gap-0.5">
                {DENSITY_OPTIONS.map((dn) => {
                  const active = prefs.density === dn.id;
                  return (
                    <button
                      key={dn.id}
                      type="button"
                      onClick={() => updatePrefs({ density: dn.id })}
                      style={
                        active
                          ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                          : undefined
                      }
                      className={`rounded-md py-0.5 text-[8px] font-bold leading-none transition cursor-pointer ${
                        active
                          ? ""
                          : "bg-black/6 opacity-80 hover:opacity-100 dark:bg-white/10"
                      }`}
                    >
                      {t(dn.shortKey)}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-center gap-1 pt-0.5">
                {ACCENT_OPTIONS.map((acc) => {
                  const active = prefs.accent === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => updatePrefs({ accent: acc.id })}
                      title={t(acc.labelKey)}
                      aria-label={t(acc.labelKey)}
                      style={{ backgroundColor: acc.swatchBg }}
                      className={`h-2.5 w-2.5 rounded-full transition cursor-pointer ${
                        active
                          ? "ring-2 ring-zinc-900 ring-offset-1 ring-offset-white dark:ring-white dark:ring-offset-zinc-950"
                          : "opacity-75 hover:opacity-100"
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {miniTab === "more" && (
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => updatePrefs({ use24h: !prefs.use24h })}
                style={
                  prefs.use24h
                    ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                    : undefined
                }
                className={`rounded-md py-1.5 text-[8px] font-bold leading-none cursor-pointer ${
                  prefs.use24h ? "" : "bg-black/6 opacity-80 dark:bg-white/10"
                }`}
              >
                {prefs.use24h ? "24h" : "12h"}
              </button>
              <button
                type="button"
                onClick={() => updatePrefs({ showHinge: !prefs.showHinge })}
                style={
                  prefs.showHinge
                    ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                    : undefined
                }
                className={`rounded-md py-1.5 text-[8px] font-bold leading-none cursor-pointer ${
                  prefs.showHinge ? "" : "bg-black/6 opacity-80 dark:bg-white/10"
                }`}
              >
                {t("clock.hingeShort")}
              </button>
              <button
                type="button"
                onClick={() => updatePrefs({ soundEnabled: !prefs.soundEnabled })}
                style={
                  prefs.soundEnabled
                    ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                    : undefined
                }
                className={`rounded-md py-1.5 text-[8px] font-bold leading-none cursor-pointer ${
                  prefs.soundEnabled ? "" : "bg-black/6 opacity-80 dark:bg-white/10"
                }`}
              >
                {t("clock.clickShort")}
              </button>
            </div>
          )}
        </div>
      );
    }

    if (shape === "2x1") {
      return (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 z-40 flex flex-col justify-between rounded-2xl bg-white/95 px-2.5 py-1.5 backdrop-blur-md dark:bg-zinc-950/94"
        >
          {/* Riga 1: Fuso orario + 24h/12h + chiudi */}
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              {TIMEZONE_PRESETS.map((tz) => {
                const active = prefs.tzId === tz.id;
                return (
                  <button
                    key={tz.id}
                    type="button"
                    onClick={() => updatePrefs({ tzId: tz.id })}
                    style={
                      active
                        ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                        : undefined
                    }
                    className={`rounded-md px-1.5 py-0.5 text-[8.5px] font-bold leading-none transition cursor-pointer ${
                      active
                        ? ""
                        : "bg-black/6 opacity-75 hover:opacity-100 dark:bg-white/10"
                    }`}
                  >
                    {tz.shortCode}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => updatePrefs({ use24h: !prefs.use24h })}
                className="rounded-md bg-black/6 px-1.5 py-0.5 text-[8.5px] font-bold leading-none hover:bg-black/14 dark:bg-white/10 dark:hover:bg-white/18 cursor-pointer"
              >
                {prefs.use24h ? "24h" : "12h"}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label={t("common.close")}
                className="flex h-4 w-4 items-center justify-center rounded-full bg-black/8 text-[10px] font-bold leading-none hover:bg-black/16 dark:bg-white/12 cursor-pointer"
              >
                ×
              </button>
            </div>
          </div>

          {/* Riga 2: Stile tile + Densità */}
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              {STYLE_OPTIONS.map((st) => {
                const active = prefs.tileStyle === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => updatePrefs({ tileStyle: st.id })}
                    style={
                      active
                        ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                        : undefined
                    }
                    className={`rounded-md px-1.5 py-0.5 text-[8.5px] font-bold leading-none cursor-pointer ${
                      active
                        ? ""
                        : "bg-black/6 opacity-75 hover:opacity-100 dark:bg-white/10"
                    }`}
                  >
                    {t(st.shortKey)}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1">
              {DENSITY_OPTIONS.map((dn) => {
                const active = prefs.density === dn.id;
                return (
                  <button
                    key={dn.id}
                    type="button"
                    onClick={() => updatePrefs({ density: dn.id })}
                    style={
                      active
                        ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                        : undefined
                    }
                    className={`rounded-md px-1.5 py-0.5 text-[8.5px] font-bold leading-none cursor-pointer ${
                      active
                        ? ""
                        : "bg-black/6 opacity-75 hover:opacity-100 dark:bg-white/10"
                    }`}
                  >
                    {t(dn.shortKey)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Riga 3: Accenti + Cerniera / Click */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {ACCENT_OPTIONS.map((acc) => {
                const active = prefs.accent === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => updatePrefs({ accent: acc.id })}
                    title={t(acc.labelKey)}
                    aria-label={t(acc.labelKey)}
                    style={{ backgroundColor: acc.swatchBg }}
                    className={`h-3 w-3 rounded-full transition cursor-pointer ${
                      active
                        ? "ring-2 ring-zinc-900 ring-offset-1 ring-offset-white dark:ring-white dark:ring-offset-zinc-950"
                        : "opacity-75 hover:opacity-100"
                    }`}
                  />
                );
              })}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => updatePrefs({ showHinge: !prefs.showHinge })}
                style={
                  prefs.showHinge
                    ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                    : undefined
                }
                className={`rounded-md px-1.5 py-0.5 text-[8.5px] font-bold leading-none cursor-pointer ${
                  prefs.showHinge ? "" : "bg-black/6 opacity-75 dark:bg-white/10"
                }`}
              >
                {t("clock.hingeShort")}
              </button>
              <button
                type="button"
                onClick={() => updatePrefs({ soundEnabled: !prefs.soundEnabled })}
                style={
                  prefs.soundEnabled
                    ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                    : undefined
                }
                className={`rounded-md px-1.5 py-0.5 text-[8.5px] font-bold leading-none cursor-pointer ${
                  prefs.soundEnabled ? "" : "bg-black/6 opacity-75 dark:bg-white/10"
                }`}
              >
                {t("clock.clickShort")}
              </button>
            </div>
          </div>
        </div>
      );
    }

    // 2x2 pannello impostazioni inline completo
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute inset-0 z-40 flex flex-col justify-between rounded-2xl bg-white/95 p-2.5 backdrop-blur-md dark:bg-zinc-950/94"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-bold uppercase tracking-wider opacity-75">
            {t("clock.settingsTitle")}
          </span>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            aria-label={t("common.close")}
            className="flex h-5 w-5 items-center justify-center rounded-full bg-black/8 text-[11px] font-bold leading-none hover:bg-black/16 dark:bg-white/12 cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="space-y-1">
          <div className="text-[9px] font-bold uppercase tracking-wider opacity-55">
            {t("clock.timezoneLabel")}
          </div>
          <div className="grid grid-cols-5 gap-1">
            {TIMEZONE_PRESETS.map((tz) => {
              const active = prefs.tzId === tz.id;
              return (
                <button
                  key={tz.id}
                  type="button"
                  onClick={() => updatePrefs({ tzId: tz.id })}
                  style={
                    active
                      ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                      : undefined
                  }
                  className={`rounded-lg py-1 text-[9.5px] font-bold leading-none transition cursor-pointer ${
                    active
                      ? "shadow-xs"
                      : "bg-black/6 opacity-80 hover:opacity-100 dark:bg-white/10"
                  }`}
                >
                  {tz.shortCode}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <div className="text-[9px] font-bold uppercase tracking-wider opacity-55">
              {t("clock.styleLabel")}
            </div>
            <div className="grid grid-cols-3 gap-0.5">
              {STYLE_OPTIONS.map((st) => {
                const active = prefs.tileStyle === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => updatePrefs({ tileStyle: st.id })}
                    style={
                      active
                        ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                        : undefined
                    }
                    className={`rounded-md py-1 text-[8.5px] font-bold leading-none cursor-pointer ${
                      active ? "" : "bg-black/6 opacity-80 dark:bg-white/10"
                    }`}
                  >
                    {t(st.shortKey)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[9px] font-bold uppercase tracking-wider opacity-55">
              {t("clock.densityLabel")}
            </div>
            <div className="grid grid-cols-3 gap-0.5">
              {DENSITY_OPTIONS.map((dn) => {
                const active = prefs.density === dn.id;
                return (
                  <button
                    key={dn.id}
                    type="button"
                    onClick={() => updatePrefs({ density: dn.id })}
                    style={
                      active
                        ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                        : undefined
                    }
                    className={`rounded-md py-1 text-[8.5px] font-bold leading-none cursor-pointer ${
                      active ? "" : "bg-black/6 opacity-80 dark:bg-white/10"
                    }`}
                  >
                    {t(dn.shortKey)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {ACCENT_OPTIONS.map((acc) => {
              const active = prefs.accent === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => updatePrefs({ accent: acc.id })}
                  title={t(acc.labelKey)}
                  aria-label={t(acc.labelKey)}
                  style={{ backgroundColor: acc.swatchBg }}
                  className={`h-3.5 w-3.5 rounded-full transition cursor-pointer ${
                    active
                      ? "ring-2 ring-zinc-900 ring-offset-1 ring-offset-white dark:ring-white dark:ring-offset-zinc-950"
                      : "opacity-75 hover:opacity-100"
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => updatePrefs({ use24h: !prefs.use24h })}
              style={
                prefs.use24h
                  ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                  : undefined
              }
              className={`rounded-md px-1.5 py-1 text-[8.5px] font-bold leading-none cursor-pointer ${
                prefs.use24h ? "" : "bg-black/6 opacity-80 dark:bg-white/10"
              }`}
            >
              {prefs.use24h ? "24h" : "12h"}
            </button>
            <button
              type="button"
              onClick={() => updatePrefs({ showHinge: !prefs.showHinge })}
              style={
                prefs.showHinge
                  ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                  : undefined
              }
              className={`rounded-md px-1.5 py-1 text-[8.5px] font-bold leading-none cursor-pointer ${
                prefs.showHinge ? "" : "bg-black/6 opacity-80 dark:bg-white/10"
              }`}
            >
              {t("clock.hingeShort")}
            </button>
            <button
              type="button"
              onClick={() => updatePrefs({ soundEnabled: !prefs.soundEnabled })}
              style={
                prefs.soundEnabled
                  ? { backgroundColor: activeAccent.cssColor, color: "#fff" }
                  : undefined
              }
              className={`rounded-md px-1.5 py-1 text-[8.5px] font-bold leading-none cursor-pointer ${
                prefs.soundEnabled ? "" : "bg-black/6 opacity-80 dark:bg-white/10"
              }`}
            >
              {t("clock.clickShort")}
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (shape === "1x1") {
    return (
      <div className="relative flex h-full min-h-0 w-full min-w-0 flex-col justify-between p-1.5">
        <div className="flex items-center justify-between gap-1">
          <button
            type="button"
            onClick={cycleTimezone}
            title={t("clock.cycleTzTitle", { tz: t(activeTz.labelKey) })}
            style={{ color: activeAccent.cssColor }}
            className="shrink-0 rounded-full bg-black/6 px-1.5 py-px text-[8px] font-extrabold leading-tight dark:bg-white/10 cursor-pointer transition hover:opacity-85"
          >
            {activeTz.shortCode}
          </button>
          {GearButton}
        </div>

        <div className="flex items-center justify-center gap-1">
          <FlipTile
            value={mainParts.hhDisplay}
            tileStyle={prefs.tileStyle}
            metrics={metrics.s1}
            showHinge={prefs.showHinge}
            onFlip={handleFlipSound}
          />
          <span
            style={{ color: activeAccent.cssColor }}
            className="text-[18px] font-extrabold leading-none"
          >
            :
          </span>
          <FlipTile
            value={mainParts.mm}
            tileStyle={prefs.tileStyle}
            metrics={metrics.s1}
            showHinge={prefs.showHinge}
            onFlip={handleFlipSound}
          />
        </div>

        <div className="flex items-center justify-center gap-1 text-[8.5px] font-semibold leading-none opacity-60 tabular-nums">
          <span className="truncate">{mainParts.dateCompact}</span>
          {mainParts.meridiem && (
            <span
              style={{ color: activeAccent.cssColor }}
              className="font-extrabold opacity-100"
            >
              {mainParts.meridiem}
            </span>
          )}
        </div>

        {renderInlineSettings()}
      </div>
    );
  }

  if (shape === "2x1") {
    return (
      <div className="relative flex h-full min-h-0 w-full min-w-0 flex-col justify-between px-2.5 py-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[9.5px] font-bold uppercase tracking-wider opacity-65 tabular-nums">
            {mainParts.dateCompact}
          </span>
          <div className="flex items-center gap-1">
            {mainParts.meridiem && (
              <span
                style={{ color: activeAccent.cssColor }}
                className="text-[8.5px] font-extrabold"
              >
                {mainParts.meridiem}
              </span>
            )}
            <button
              type="button"
              onClick={cycleTimezone}
              title={t("clock.cycleTzTitle", { tz: t(activeTz.labelKey) })}
              style={{ color: activeAccent.cssColor }}
              className="shrink-0 rounded-full bg-black/6 px-1.5 py-px text-[8.5px] font-extrabold leading-tight dark:bg-white/10 cursor-pointer transition hover:opacity-85"
            >
              {t(activeTz.labelKey)}
            </button>
            {GearButton}
          </div>
        </div>

        <div className="flex items-end justify-center gap-1.5">
          <FlipTile
            value={mainParts.hhDisplay}
            tileStyle={prefs.tileStyle}
            metrics={metrics.s2Main}
            showHinge={prefs.showHinge}
            onFlip={handleFlipSound}
          />
          <span
            style={{ color: activeAccent.cssColor }}
            className="mb-3 text-[20px] font-extrabold leading-none"
          >
            :
          </span>
          <FlipTile
            value={mainParts.mm}
            tileStyle={prefs.tileStyle}
            metrics={metrics.s2Main}
            showHinge={prefs.showHinge}
            onFlip={handleFlipSound}
          />
          <span
            style={{ color: activeAccent.cssColor }}
            className="mb-2.5 text-[14px] font-extrabold leading-none opacity-80"
          >
            :
          </span>
          <FlipTile
            value={mainParts.ss}
            tileStyle={prefs.tileStyle}
            metrics={metrics.s2Sec}
            showHinge={prefs.showHinge}
            accentColor={activeAccent.cssColor}
            onFlip={handleFlipSound}
          />
        </div>

        <div className="h-[3px] w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
          <div
            style={{
              width: `${dayPct.toFixed(1)}%`,
              backgroundColor: activeAccent.cssColor,
            }}
            className="h-full rounded-full transition-[width] duration-700"
          />
        </div>

        {renderInlineSettings()}
      </div>
    );
  }

  // 2x2 completo: HH : MM : SS flip + data completa flip (GIO · 31 · DIC · 2026) + fusi rapidi
  return (
    <div className="relative flex h-full min-h-0 w-full min-w-0 flex-col justify-between p-2.5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={cycleTimezone}
          title={t("clock.cycleTzTitle", { tz: t(activeTz.labelKey) })}
          style={{ color: activeAccent.cssColor }}
          className="rounded-full bg-black/6 px-2 py-0.5 text-[9px] font-extrabold leading-none dark:bg-white/10 cursor-pointer transition hover:opacity-85"
        >
          {t(activeTz.labelKey)}
        </button>

        <div className="flex items-center gap-1.5">
          {mainParts.meridiem && (
            <span
              style={{ color: activeAccent.cssColor }}
              className="text-[9px] font-extrabold"
            >
              {mainParts.meridiem}
            </span>
          )}
          <span className="text-[9px] font-semibold tabular-nums opacity-60">
            {t("clock.weekShort", { n: weekNum })}
          </span>
          {GearButton}
        </div>
      </div>

      {/* Orologio flip principale HH : MM : SS */}
      <div className="flex items-end justify-center gap-1.5">
        <FlipTile
          value={mainParts.hhDisplay}
          tileStyle={prefs.tileStyle}
          metrics={metrics.s4Main}
          showHinge={prefs.showHinge}
          onFlip={handleFlipSound}
        />
        <span
          style={{ color: activeAccent.cssColor }}
          className="mb-3.5 text-[24px] font-extrabold leading-none"
        >
          :
        </span>
        <FlipTile
          value={mainParts.mm}
          tileStyle={prefs.tileStyle}
          metrics={metrics.s4Main}
          showHinge={prefs.showHinge}
          onFlip={handleFlipSound}
        />
        <span
          style={{ color: activeAccent.cssColor }}
          className="mb-2.5 text-[16px] font-extrabold leading-none opacity-80"
        >
          :
        </span>
        <FlipTile
          value={mainParts.ss}
          tileStyle={prefs.tileStyle}
          metrics={metrics.s4Sec}
          showHinge={prefs.showHinge}
          accentColor={activeAccent.cssColor}
          onFlip={handleFlipSound}
        />
      </div>

      {/* Data completa in Flip Tiles */}
      <div className="flex items-center justify-center gap-1.5">
        <FlipTile
          value={mainParts.weekdayShort}
          tileStyle={prefs.tileStyle}
          metrics={metrics.s4Date}
          showHinge={prefs.showHinge}
          uppercase
        />
        <FlipTile
          value={mainParts.dayStr}
          tileStyle={prefs.tileStyle}
          metrics={metrics.s4Date}
          showHinge={prefs.showHinge}
          accentColor={activeAccent.cssColor}
        />
        <FlipTile
          value={mainParts.monthShort}
          tileStyle={prefs.tileStyle}
          metrics={metrics.s4Date}
          showHinge={prefs.showHinge}
          uppercase
        />
        <FlipTile
          value={mainParts.yearStr}
          tileStyle={prefs.tileStyle}
          metrics={metrics.s4Date}
          showHinge={prefs.showHinge}
        />
      </div>

      {/* Fusi orari mondiali rapidi + progresso giornata */}
      <div className="space-y-1">
        <div className="grid grid-cols-2 gap-1.5">
          {worldPresets.map((wp) => {
            const wpParts = extractTimeParts(now, bcp47, wp.iana, prefs.use24h);
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => updatePrefs({ tzId: wp.id })}
                title={t("clock.switchTzTitle", { tz: t(wp.labelKey) })}
                className="flex items-center justify-between gap-1 rounded-xl bg-black/5 px-2 py-1 text-[9.5px] transition hover:bg-black/10 dark:bg-white/6 dark:hover:bg-white/12 cursor-pointer"
              >
                <span className="truncate font-bold opacity-65">
                  {wp.shortCode}
                </span>
                <span className="shrink-0 font-bold tabular-nums">
                  {wpParts.hhDisplay}:{wpParts.mm}
                </span>
              </button>
            );
          })}
        </div>
        <div className="h-[2px] w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
          <div
            style={{
              width: `${dayPct.toFixed(1)}%`,
              backgroundColor: activeAccent.cssColor,
            }}
            className="h-full rounded-full transition-[width] duration-700"
          />
        </div>
      </div>

      {renderInlineSettings()}
    </div>
  );
};
