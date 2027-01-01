import React from "react";
import type { NoteTag, QuickActionTileId } from "../../../types/plugins";

export const BATTERY_CARD_PREFS_KEY = "wdi_battery_card_prefs_v1";
export const BATTERY_POPOVER_POS_KEY = "wdi_battery_popover_pos_v1";
export const SYSMON_CARD_PREFS_KEY = "wdi_sysmon_card_prefs_v1";
export const SYSMON_POPOVER_POS_KEY = "wdi_sysmon_popover_pos_v1";
export const VOLUME_CARD_PREFS_KEY = "wdi_volume_card_prefs_v1";
export const VOLUME_POPOVER_POS_KEY = "wdi_volume_popover_pos_v1";
export const QUICKTOGGLES_CARD_PREFS_KEY = "wdi_quicktoggles_card_prefs_v1";
export const QUICKTOGGLES_POPOVER_POS_KEY = "wdi_quicktoggles_popover_pos_v1";
export const NOTES_CARD_PREFS_KEY = "wdi_notes_card_prefs_v1";
export const NOTES_POPOVER_POS_KEY = "wdi_notes_popover_pos_v1";
export const POMODORO_CARD_PREFS_KEY = "wdi_pomodoro_card_prefs_v1";
export const POMODORO_POPOVER_POS_KEY = "wdi_pomodoro_popover_pos_v1";
export const COLORPICKER_CARD_PREFS_KEY = "wdi_colorpicker_card_prefs_v1";
export const COLORPICKER_POPOVER_POS_KEY = "wdi_colorpicker_popover_pos_v1";
export const KARAOKE_CARD_PREFS_KEY = "wdi_karaoke_card_prefs_v1";
export const KARAOKE_SETTINGS_POPOVER_POS_KEY = "wdi_karaoke_settings_popover_pos_v1";
export const LAUNCHER_CARD_PREFS_KEY = "wdi_launcher_card_prefs_v1";
export const LAUNCHER_POPOVER_POS_KEY = "wdi_launcher_popover_pos_v1";

export interface BatteryCardPrefs {
  showRemaining: boolean;
  showProfileBadge: boolean;
  showBtDevices: boolean;
}

export interface SysMonCardPrefs {
  warnThresholdPct: 70 | 80 | 85 | 90;
}

export interface VolumeCardPrefs {
  showDeviceName: boolean;
  showAppMixer: boolean;
  showSpectrum: boolean;
}

export interface QuickTogglesCardPrefs {
  showTerminalShortcut: boolean;
  showReadingModeToggle: boolean;
  showThemeToggle: boolean;
  compactLabels: boolean;
}

export interface NotesCardPrefs {
  showTagFilter: boolean;
  showTimestamps: boolean;
  defaultTag: NoteTag;
}

export interface PomodoroCardPrefs {
  showPresets: boolean;
  showPhaseButtons: boolean;
  showProgressOn1x1: boolean;
}

export interface ColorPickerCardPrefs {
  showWcagBadge: boolean;
  showRecentRow: boolean;
}

export interface KaraokeCardPrefs {
  showSourceBadge: boolean;
  showMiniCover: boolean;
  showSyncFooter: boolean;
}

export interface LauncherCardPrefs {
  showActiveLabel: boolean;
  showSuggestedFallback: boolean;
  enableScrollTick: boolean;
}

export const DEFAULT_BATTERY_CARD_PREFS: BatteryCardPrefs = {
  showRemaining: true,
  showProfileBadge: true,
  showBtDevices: true,
};

export const DEFAULT_SYSMON_CARD_PREFS: SysMonCardPrefs = {
  warnThresholdPct: 85,
};

export const DEFAULT_VOLUME_CARD_PREFS: VolumeCardPrefs = {
  showDeviceName: true,
  showAppMixer: true,
  showSpectrum: true,
};

export const DEFAULT_QUICKTOGGLES_CARD_PREFS: QuickTogglesCardPrefs = {
  showTerminalShortcut: true,
  showReadingModeToggle: true,
  showThemeToggle: true,
  compactLabels: false,
};

export const DEFAULT_NOTES_CARD_PREFS: NotesCardPrefs = {
  showTagFilter: true,
  showTimestamps: true,
  defaultTag: "none",
};

export const DEFAULT_POMODORO_CARD_PREFS: PomodoroCardPrefs = {
  showPresets: true,
  showPhaseButtons: true,
  showProgressOn1x1: true,
};

export const DEFAULT_COLORPICKER_CARD_PREFS: ColorPickerCardPrefs = {
  showWcagBadge: true,
  showRecentRow: true,
};

export const DEFAULT_KARAOKE_CARD_PREFS: KaraokeCardPrefs = {
  showSourceBadge: true,
  showMiniCover: true,
  showSyncFooter: true,
};

export const DEFAULT_LAUNCHER_CARD_PREFS: LauncherCardPrefs = {
  showActiveLabel: true,
  showSuggestedFallback: true,
  enableScrollTick: true,
};

export const ALL_QUICK_ACTION_IDS: readonly QuickActionTileId[] = [
  "wifi",
  "bluetooth",
  "airplane",
  "display_off",
  "lock",
  "recycle",
  "sleep",
  "restart",
  "settings_sound",
  "settings_focus",
];

function readJsonRecord(key: string): Record<string, unknown> | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function writeJsonRecord<T extends object>(key: string, value: T): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignora errori quota/storage
  }
}

function readBool(
  rec: Record<string, unknown> | null,
  field: string,
  fallback: boolean
): boolean {
  return rec && typeof rec[field] === "boolean" ? (rec[field] as boolean) : fallback;
}

export function loadBatteryCardPrefs(): BatteryCardPrefs {
  const r = readJsonRecord(BATTERY_CARD_PREFS_KEY);
  return {
    showRemaining: readBool(r, "showRemaining", DEFAULT_BATTERY_CARD_PREFS.showRemaining),
    showProfileBadge: readBool(r, "showProfileBadge", DEFAULT_BATTERY_CARD_PREFS.showProfileBadge),
    showBtDevices: readBool(r, "showBtDevices", DEFAULT_BATTERY_CARD_PREFS.showBtDevices),
  };
}

export function saveBatteryCardPrefs(next: BatteryCardPrefs): void {
  writeJsonRecord(BATTERY_CARD_PREFS_KEY, next);
}

export function loadSysMonCardPrefs(): SysMonCardPrefs {
  const r = readJsonRecord(SYSMON_CARD_PREFS_KEY);
  const v = r?.warnThresholdPct;
  const warnThresholdPct: 70 | 80 | 85 | 90 =
    v === 70 || v === 80 || v === 85 || v === 90 ? v : DEFAULT_SYSMON_CARD_PREFS.warnThresholdPct;
  return { warnThresholdPct };
}

export function saveSysMonCardPrefs(next: SysMonCardPrefs): void {
  writeJsonRecord(SYSMON_CARD_PREFS_KEY, next);
}

export function loadVolumeCardPrefs(): VolumeCardPrefs {
  const r = readJsonRecord(VOLUME_CARD_PREFS_KEY);
  return {
    showDeviceName: readBool(r, "showDeviceName", DEFAULT_VOLUME_CARD_PREFS.showDeviceName),
    showAppMixer: readBool(r, "showAppMixer", DEFAULT_VOLUME_CARD_PREFS.showAppMixer),
    showSpectrum: readBool(r, "showSpectrum", DEFAULT_VOLUME_CARD_PREFS.showSpectrum),
  };
}

export function saveVolumeCardPrefs(next: VolumeCardPrefs): void {
  writeJsonRecord(VOLUME_CARD_PREFS_KEY, next);
}

export function loadQuickTogglesCardPrefs(): QuickTogglesCardPrefs {
  const r = readJsonRecord(QUICKTOGGLES_CARD_PREFS_KEY);
  return {
    showTerminalShortcut: readBool(
      r,
      "showTerminalShortcut",
      DEFAULT_QUICKTOGGLES_CARD_PREFS.showTerminalShortcut
    ),
    showReadingModeToggle: readBool(
      r,
      "showReadingModeToggle",
      DEFAULT_QUICKTOGGLES_CARD_PREFS.showReadingModeToggle
    ),
    showThemeToggle: readBool(
      r,
      "showThemeToggle",
      DEFAULT_QUICKTOGGLES_CARD_PREFS.showThemeToggle
    ),
    compactLabels: readBool(
      r,
      "compactLabels",
      DEFAULT_QUICKTOGGLES_CARD_PREFS.compactLabels
    ),
  };
}

export function saveQuickTogglesCardPrefs(next: QuickTogglesCardPrefs): void {
  writeJsonRecord(QUICKTOGGLES_CARD_PREFS_KEY, next);
}

export function loadNotesCardPrefs(): NotesCardPrefs {
  const r = readJsonRecord(NOTES_CARD_PREFS_KEY);
  const tagRaw = r?.defaultTag;
  const defaultTag: NoteTag =
    tagRaw === "lavoro" || tagRaw === "personale" || tagRaw === "urgente"
      ? tagRaw
      : "none";
  return {
    showTagFilter: readBool(r, "showTagFilter", DEFAULT_NOTES_CARD_PREFS.showTagFilter),
    showTimestamps: readBool(r, "showTimestamps", DEFAULT_NOTES_CARD_PREFS.showTimestamps),
    defaultTag,
  };
}

export function saveNotesCardPrefs(next: NotesCardPrefs): void {
  writeJsonRecord(NOTES_CARD_PREFS_KEY, next);
}

export function loadPomodoroCardPrefs(): PomodoroCardPrefs {
  const r = readJsonRecord(POMODORO_CARD_PREFS_KEY);
  return {
    showPresets: readBool(r, "showPresets", DEFAULT_POMODORO_CARD_PREFS.showPresets),
    showPhaseButtons: readBool(r, "showPhaseButtons", DEFAULT_POMODORO_CARD_PREFS.showPhaseButtons),
    showProgressOn1x1: readBool(
      r,
      "showProgressOn1x1",
      DEFAULT_POMODORO_CARD_PREFS.showProgressOn1x1
    ),
  };
}

export function savePomodoroCardPrefs(next: PomodoroCardPrefs): void {
  writeJsonRecord(POMODORO_CARD_PREFS_KEY, next);
}

export function loadColorPickerCardPrefs(): ColorPickerCardPrefs {
  const r = readJsonRecord(COLORPICKER_CARD_PREFS_KEY);
  return {
    showWcagBadge: readBool(r, "showWcagBadge", DEFAULT_COLORPICKER_CARD_PREFS.showWcagBadge),
    showRecentRow: readBool(r, "showRecentRow", DEFAULT_COLORPICKER_CARD_PREFS.showRecentRow),
  };
}

export function saveColorPickerCardPrefs(next: ColorPickerCardPrefs): void {
  writeJsonRecord(COLORPICKER_CARD_PREFS_KEY, next);
}

export function loadKaraokeCardPrefs(): KaraokeCardPrefs {
  const r = readJsonRecord(KARAOKE_CARD_PREFS_KEY);
  return {
    showSourceBadge: readBool(r, "showSourceBadge", DEFAULT_KARAOKE_CARD_PREFS.showSourceBadge),
    showMiniCover: readBool(r, "showMiniCover", DEFAULT_KARAOKE_CARD_PREFS.showMiniCover),
    showSyncFooter: readBool(r, "showSyncFooter", DEFAULT_KARAOKE_CARD_PREFS.showSyncFooter),
  };
}

export function saveKaraokeCardPrefs(next: KaraokeCardPrefs): void {
  writeJsonRecord(KARAOKE_CARD_PREFS_KEY, next);
}

export function loadLauncherCardPrefs(): LauncherCardPrefs {
  const r = readJsonRecord(LAUNCHER_CARD_PREFS_KEY);
  return {
    showActiveLabel: readBool(r, "showActiveLabel", DEFAULT_LAUNCHER_CARD_PREFS.showActiveLabel),
    showSuggestedFallback: readBool(
      r,
      "showSuggestedFallback",
      DEFAULT_LAUNCHER_CARD_PREFS.showSuggestedFallback
    ),
    enableScrollTick: readBool(
      r,
      "enableScrollTick",
      DEFAULT_LAUNCHER_CARD_PREFS.enableScrollTick
    ),
  };
}

export function saveLauncherCardPrefs(next: LauncherCardPrefs): void {
  writeJsonRecord(LAUNCHER_CARD_PREFS_KEY, next);
}

export const CardGearButton: React.FC<{
  title: string;
  hoverGroupClass: string;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
}> = ({ title, hoverGroupClass, onClick }) => (
  <button
    type="button"
    data-widget-settings-trigger="true"
    onClick={(e) => {
      e.stopPropagation();
      onClick(e);
    }}
    title={title}
    aria-label={title}
    className={`absolute right-1 top-1 z-30 flex h-5 w-5 items-center justify-center rounded-full bg-white/80 text-zinc-700 opacity-0 shadow-xs backdrop-blur-md transition-opacity duration-150 ${hoverGroupClass} focus-visible:opacity-100 hover:bg-white hover:text-zinc-950 dark:bg-zinc-900/80 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer`}
  >
    <svg
      className="h-3 w-3"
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
