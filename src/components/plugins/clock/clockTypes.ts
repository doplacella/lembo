export type ClockTimezoneId = "local" | "rome" | "london" | "ny" | "tokyo";
export type ClockThemeId = "dark" | "light" | "midnight" | "sand";
export type ClockFlipStyleId = "simple" | "standard" | "professional";
export type ClockLayoutPref = "auto" | "horizontal" | "vertical";
export type ClockSecondsScalePct = 60 | 68 | 76;

export interface ClockModulePrefs {
  tzId: ClockTimezoneId;
  theme: ClockThemeId;
  flipStyle: ClockFlipStyleId;
  use24h: boolean;
  showSeconds: boolean;
  showDateAndDay: boolean;
  layout: ClockLayoutPref;
  sizePct: number;
  cornerRadiusPx: number;
  secondsScalePct: ClockSecondsScalePct;
  soundEnabled: boolean;
}

export interface ClockThemeTokens {
  id: ClockThemeId;
  labelKey:
    | "clock.themeDark"
    | "clock.themeLight"
    | "clock.themeMidnight"
    | "clock.themeSand";
  outerBg: string;
  outerBorder: string;
  tileTopBg: string;
  tileBotBg: string;
  tileBorder: string;
  digitColor: string;
  metaColor: string;
  hingeColor: string;
  notchBg: string;
  previewBg: string;
  previewTileBg: string;
  previewText: string;
  gearBg: string;
  gearColor: string;
}

export interface ClockTimezonePreset {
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

export interface ClockLayoutRule {
  lockedOrientation: "horizontal" | "vertical" | null;
  separateSecondsTile: boolean;
  ruleKind: "single-row" | "single-col" | "wide-multi-row" | "free";
}

export interface ClockTimeParts {
  hour24: number;
  minute: number;
  second: number;
  hhDisplay: string;
  mm: string;
  ss: string;
  meridiem: "AM" | "PM" | null;
  dateLabel: string;
  weekdayLabel: string;
}

export const DEFAULT_CLOCK_PREFS: ClockModulePrefs = {
  tzId: "local",
  theme: "dark",
  flipStyle: "standard",
  use24h: true,
  showSeconds: true,
  showDateAndDay: true,
  layout: "auto",
  sizePct: 88,
  cornerRadiusPx: 16,
  secondsScalePct: 68,
  soundEnabled: false,
};

export const CLOCK_MIN_SIZE_PCT = 50;
export const CLOCK_MAX_SIZE_PCT = 100;
export const CLOCK_MIN_RADIUS_PX = 4;
export const CLOCK_MAX_RADIUS_PX = 28;
export const CLOCK_SECONDS_SCALES: readonly ClockSecondsScalePct[] = [60, 68, 76];

export const CLOCK_THEMES: Record<ClockThemeId, ClockThemeTokens> = {
  dark: {
    id: "dark",
    labelKey: "clock.themeDark",
    outerBg: "#000000",
    outerBorder: "rgba(255, 255, 255, 0.08)",
    tileTopBg: "linear-gradient(180deg, #161618 0%, #101012 100%)",
    tileBotBg: "linear-gradient(180deg, #0c0c0e 0%, #111113 100%)",
    tileBorder: "rgba(255, 255, 255, 0.065)",
    digitColor: "#e6e6e8",
    metaColor: "rgba(230, 230, 232, 0.48)",
    hingeColor: "#000000",
    notchBg: "#000000",
    previewBg: "#000000",
    previewTileBg: "#151517",
    previewText: "#e6e6e8",
    gearBg: "rgba(255, 255, 255, 0.14)",
    gearColor: "#f4f4f5",
  },
  light: {
    id: "light",
    labelKey: "clock.themeLight",
    outerBg: "#f2f2f5",
    outerBorder: "rgba(0, 0, 0, 0.09)",
    tileTopBg: "linear-gradient(180deg, #ffffff 0%, #f5f5f7 100%)",
    tileBotBg: "linear-gradient(180deg, #ededf0 0%, #ffffff 100%)",
    tileBorder: "rgba(0, 0, 0, 0.09)",
    digitColor: "#18181b",
    metaColor: "rgba(24, 24, 27, 0.52)",
    hingeColor: "rgba(0, 0, 0, 0.16)",
    notchBg: "#e3e3e8",
    previewBg: "#f2f2f5",
    previewTileBg: "#ffffff",
    previewText: "#18181b",
    gearBg: "rgba(0, 0, 0, 0.09)",
    gearColor: "#18181b",
  },
  midnight: {
    id: "midnight",
    labelKey: "clock.themeMidnight",
    outerBg: "#050914",
    outerBorder: "rgba(148, 163, 184, 0.14)",
    tileTopBg: "linear-gradient(180deg, #16223b 0%, #10182b 100%)",
    tileBotBg: "linear-gradient(180deg, #0b1221 0%, #121b30 100%)",
    tileBorder: "rgba(148, 163, 184, 0.14)",
    digitColor: "#e2e8f0",
    metaColor: "rgba(203, 213, 225, 0.54)",
    hingeColor: "#040710",
    notchBg: "#050914",
    previewBg: "#080d1a",
    previewTileBg: "#121b30",
    previewText: "#e2e8f0",
    gearBg: "rgba(226, 232, 240, 0.16)",
    gearColor: "#e2e8f0",
  },
  sand: {
    id: "sand",
    labelKey: "clock.themeSand",
    outerBg: "#ede7da",
    outerBorder: "rgba(43, 38, 32, 0.12)",
    tileTopBg: "linear-gradient(180deg, #fdfaf4 0%, #f5efe3 100%)",
    tileBotBg: "linear-gradient(180deg, #ece5d6 0%, #faf6ee 100%)",
    tileBorder: "rgba(43, 38, 32, 0.12)",
    digitColor: "#2b2620",
    metaColor: "rgba(43, 38, 32, 0.54)",
    hingeColor: "rgba(43, 38, 32, 0.18)",
    notchBg: "#dfd8c8",
    previewBg: "#ede7da",
    previewTileBg: "#faf6ee",
    previewText: "#2b2620",
    gearBg: "rgba(43, 38, 32, 0.12)",
    gearColor: "#2b2620",
  },
};

export const CLOCK_THEME_ORDER: readonly ClockThemeId[] = [
  "dark",
  "light",
  "midnight",
  "sand",
];

export const CLOCK_FLIP_STYLE_OPTIONS: readonly {
  id: ClockFlipStyleId;
  labelKey:
    | "clock.flipSimple"
    | "clock.flipStandard"
    | "clock.flipProfessional";
}[] = [
  { id: "simple", labelKey: "clock.flipSimple" },
  { id: "standard", labelKey: "clock.flipStandard" },
  { id: "professional", labelKey: "clock.flipProfessional" },
];

export const TIMEZONE_PRESETS: readonly ClockTimezonePreset[] = [
  { id: "local", labelKey: "clock.tzLocal", shortCode: "LOC", iana: null },
  { id: "rome", labelKey: "clock.tzRome", shortCode: "ROM", iana: "Europe/Rome" },
  { id: "london", labelKey: "clock.tzLondon", shortCode: "LON", iana: "Europe/London" },
  { id: "ny", labelKey: "clock.tzNewYork", shortCode: "NYC", iana: "America/New_York" },
  { id: "tokyo", labelKey: "clock.tzTokyo", shortCode: "TYO", iana: "Asia/Tokyo" },
];

/**
 * Applica i vincoli di layout del Flip Clock in base alla dimensione (colSpan x rowSpan):
 * - 1x1, 2x1 (rowSpan === 1): solo orizzontale
 * - 1x2, 1x3 (colSpan === 1 && rowSpan >= 2): solo verticale
 * - 3x2, 4x2+ (colSpan >= 3 && rowSpan >= 2): solo orizzontale + 3a flip card per i secondi
 * - 2x2 e altri formati quadrati/larghi: sbloccato (Auto / Orizzontale / Verticale)
 */
export function resolveClockLayoutRule(
  colSpan: number,
  rowSpan: number
): ClockLayoutRule {
  if (colSpan >= 3 && rowSpan >= 2) {
    return {
      lockedOrientation: "horizontal",
      separateSecondsTile: true,
      ruleKind: "wide-multi-row",
    };
  }
  if (rowSpan <= 1) {
    return {
      lockedOrientation: "horizontal",
      separateSecondsTile: false,
      ruleKind: "single-row",
    };
  }
  if (colSpan <= 1 && rowSpan >= 2) {
    return {
      lockedOrientation: "vertical",
      separateSecondsTile: false,
      ruleKind: "single-col",
    };
  }
  return {
    lockedOrientation: null,
    separateSecondsTile: false,
    ruleKind: "free",
  };
}

export function resolveEffectiveOrientation(
  rule: ClockLayoutRule,
  pref: ClockLayoutPref,
  widthPx: number,
  heightPx: number
): "horizontal" | "vertical" {
  if (rule.lockedOrientation) {
    return rule.lockedOrientation;
  }
  if (pref === "horizontal" || pref === "vertical") {
    return pref;
  }
  return widthPx >= heightPx * 1.15 ? "horizontal" : "vertical";
}

function isValidTzId(raw: unknown): raw is ClockTimezoneId {
  return (
    raw === "local" ||
    raw === "rome" ||
    raw === "london" ||
    raw === "ny" ||
    raw === "tokyo"
  );
}

function isValidThemeId(raw: unknown): raw is ClockThemeId {
  return raw === "dark" || raw === "light" || raw === "midnight" || raw === "sand";
}

function isValidFlipStyle(raw: unknown): raw is ClockFlipStyleId {
  return raw === "simple" || raw === "standard" || raw === "professional";
}

function isValidLayoutPref(raw: unknown): raw is ClockLayoutPref {
  return raw === "auto" || raw === "horizontal" || raw === "vertical";
}

function isValidSecondsScale(raw: unknown): raw is ClockSecondsScalePct {
  return raw === 60 || raw === 68 || raw === 76;
}

export function clampClockSizePct(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return DEFAULT_CLOCK_PREFS.sizePct;
  }
  return Math.max(CLOCK_MIN_SIZE_PCT, Math.min(CLOCK_MAX_SIZE_PCT, Math.round(raw)));
}

export function clampClockRadiusPx(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return DEFAULT_CLOCK_PREFS.cornerRadiusPx;
  }
  return Math.max(CLOCK_MIN_RADIUS_PX, Math.min(CLOCK_MAX_RADIUS_PX, Math.round(raw)));
}

export function loadClockPrefs(instanceKey: string): ClockModulePrefs {
  try {
    const raw = localStorage.getItem(`wdi_clock_prefs_${instanceKey}_v1`);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return {
          tzId: isValidTzId(parsed.tzId) ? parsed.tzId : DEFAULT_CLOCK_PREFS.tzId,
          theme: isValidThemeId(parsed.theme)
            ? parsed.theme
            : DEFAULT_CLOCK_PREFS.theme,
          flipStyle: isValidFlipStyle(parsed.flipStyle)
            ? parsed.flipStyle
            : DEFAULT_CLOCK_PREFS.flipStyle,
          use24h:
            typeof parsed.use24h === "boolean"
              ? parsed.use24h
              : DEFAULT_CLOCK_PREFS.use24h,
          showSeconds:
            typeof parsed.showSeconds === "boolean"
              ? parsed.showSeconds
              : DEFAULT_CLOCK_PREFS.showSeconds,
          showDateAndDay:
            typeof parsed.showDateAndDay === "boolean"
              ? parsed.showDateAndDay
              : DEFAULT_CLOCK_PREFS.showDateAndDay,
          layout: isValidLayoutPref(parsed.layout)
            ? parsed.layout
            : DEFAULT_CLOCK_PREFS.layout,
          sizePct: clampClockSizePct(parsed.sizePct),
          cornerRadiusPx: clampClockRadiusPx(parsed.cornerRadiusPx),
          secondsScalePct: isValidSecondsScale(parsed.secondsScalePct)
            ? parsed.secondsScalePct
            : DEFAULT_CLOCK_PREFS.secondsScalePct,
          soundEnabled:
            typeof parsed.soundEnabled === "boolean"
              ? parsed.soundEnabled
              : DEFAULT_CLOCK_PREFS.soundEnabled,
        };
      }
    }
    const legacyTz = localStorage.getItem(`wdi_clock_tz_${instanceKey}_v1`);
    if (isValidTzId(legacyTz)) {
      return { ...DEFAULT_CLOCK_PREFS, tzId: legacyTz };
    }
  } catch {
    // Fallback ai predefiniti
  }
  return { ...DEFAULT_CLOCK_PREFS };
}

export function saveClockPrefs(instanceKey: string, prefs: ClockModulePrefs): void {
  try {
    localStorage.setItem(
      `wdi_clock_prefs_${instanceKey}_v1`,
      JSON.stringify(prefs)
    );
  } catch {
    // Ignora errori quota/storage
  }
}

export function extractClockTimeParts(
  now: Date,
  bcp47: string,
  timeZone: string | null,
  use24h: boolean
): ClockTimeParts {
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

    const dayNum = new Intl.DateTimeFormat(bcp47, { ...tzOpt, day: "numeric" }).format(now);
    const monthShort = new Intl.DateTimeFormat(bcp47, { ...tzOpt, month: "short" })
      .format(now)
      .replace(/\.$/, "");
    const monthCap = monthShort.charAt(0).toUpperCase() + monthShort.slice(1);
    const dateLabel = bcp47.startsWith("en") ? `${monthCap} ${dayNum}` : `${dayNum} ${monthShort}`;

    const rawWeekday = new Intl.DateTimeFormat(bcp47, {
      ...tzOpt,
      weekday: "long",
    }).format(now);
    const weekdayLabel = rawWeekday.charAt(0).toUpperCase() + rawWeekday.slice(1);

    return {
      hour24,
      minute,
      second,
      hhDisplay,
      mm,
      ss,
      meridiem,
      dateLabel,
      weekdayLabel,
    };
  } catch {
    const hour24 = now.getHours();
    const minute = now.getMinutes();
    const second = now.getSeconds();
    const hourShown = use24h ? hour24 : hour24 % 12 || 12;
    return {
      hour24,
      minute,
      second,
      hhDisplay: String(hourShown).padStart(2, "0"),
      mm: String(minute).padStart(2, "0"),
      ss: String(second).padStart(2, "0"),
      meridiem: use24h ? null : hour24 >= 12 ? "PM" : "AM",
      dateLabel: `${now.getDate()}/${now.getMonth() + 1}`,
      weekdayLabel: "---",
    };
  }
}

const STYLE_TAG_ID = "wdi-flip-clock-v3-styles";
const FLIP_CSS = `
@keyframes wdiFcV3TopSimple {
  0% { transform: rotateX(0deg); opacity: 1; }
  100% { transform: rotateX(-90deg); opacity: 0.35; }
}
@keyframes wdiFcV3BotSimple {
  0% { transform: rotateX(90deg); opacity: 0.35; }
  100% { transform: rotateX(0deg); opacity: 1; }
}
@keyframes wdiFcV3TopFall {
  0% { transform: rotateX(0deg); filter: brightness(1); }
  100% { transform: rotateX(-90deg); filter: brightness(0.68); }
}
@keyframes wdiFcV3BotRise {
  0% { transform: rotateX(90deg); filter: brightness(0.75); }
  100% { transform: rotateX(0deg); filter: brightness(1); }
}
@keyframes wdiFcV3TopPro {
  0% { transform: rotateX(0deg); filter: brightness(1.04); }
  100% { transform: rotateX(-90deg); filter: brightness(0.45); }
}
@keyframes wdiFcV3BotPro {
  0% { transform: rotateX(90deg); filter: brightness(0.55); }
  100% { transform: rotateX(0deg); filter: brightness(1); }
}
.wdi-fc3-top-simple {
  animation: wdiFcV3TopSimple 140ms ease-in forwards;
  transform-origin: center bottom;
  backface-visibility: hidden;
}
.wdi-fc3-bot-simple {
  animation: wdiFcV3BotSimple 150ms ease-out 130ms both;
  transform-origin: center top;
  backface-visibility: hidden;
}
.wdi-fc3-top-standard {
  animation: wdiFcV3TopFall 175ms ease-in forwards;
  transform-origin: center bottom;
  backface-visibility: hidden;
  will-change: transform;
}
.wdi-fc3-bot-standard {
  animation: wdiFcV3BotRise 185ms ease-out 165ms both;
  transform-origin: center top;
  backface-visibility: hidden;
  will-change: transform;
}
.wdi-fc3-top-professional {
  animation: wdiFcV3TopPro 205ms cubic-bezier(0.36, 0, 0.85, 0.45) forwards;
  transform-origin: center bottom;
  backface-visibility: hidden;
  will-change: transform;
}
.wdi-fc3-bot-professional {
  animation: wdiFcV3BotPro 215ms cubic-bezier(0.15, 0.55, 0.35, 1) 195ms both;
  transform-origin: center top;
  backface-visibility: hidden;
  will-change: transform;
}
@media (prefers-reduced-motion: reduce) {
  .wdi-fc3-top-simple, .wdi-fc3-bot-simple,
  .wdi-fc3-top-standard, .wdi-fc3-bot-standard,
  .wdi-fc3-top-professional, .wdi-fc3-bot-professional {
    animation: none !important;
  }
}
`;

export function ensureFlipClockStyles(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_TAG_ID)) return;
  const el = document.createElement("style");
  el.id = STYLE_TAG_ID;
  el.textContent = FLIP_CSS;
  document.head.appendChild(el);
}

let sharedClackCtx: AudioContext | null = null;
let lastClackMs = 0;

export function playFlipClack(): void {
  const nowMs =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  if (nowMs - lastClackMs < 65) return;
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
    gain.gain.exponentialRampToValueAtTime(0.028, t0 + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.02);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.022);
  } catch {
    // Ignora se Web Audio non e' disponibile
  }
}
