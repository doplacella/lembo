import { emit } from "@tauri-apps/api/event";
import type { PluginConfig } from "../types/plugins";
import {
  BAR_BEHAVIOR_PREFS_KEY,
  DEFAULT_PLUGINS,
  PLUGIN_STORAGE_KEY,
  applyQuickMaxVisibleLimit,
  getPluginPlacement,
  hasExplicitPluginPlacements,
  mergeSavedJson,
  mergeSavedPlugins,
} from "./preferencesCore";

export {
  DEFAULT_PLUGINS,
  PLUGIN_STORAGE_KEY,
  BAR_BEHAVIOR_PREFS_KEY,
  COMPACT_INDICATORS_PREFS_KEY,
  APPEARANCE_PREFS_KEY,
  LIVE_ACTIVITY_PREFS_KEY,
  MEDIA_PREFS_KEY,
  WEATHER_PREFS_KEY,
  CALENDAR_PREFS_KEY,
  DRIVE_PREFS_KEY,
  DROPSHELF_PREFS_KEY,
  FILETOOLS_PREFS_KEY,
  RECENT_FILES_PREFS_KEY,
  SCREENSHOT_PREFS_KEY,
  CLIPBOARD_PREFS_KEY,
  NETWORK_PREFS_KEY,
  BATTERY_PREFS_KEY,
  NOTES_PREFS_KEY,
  SYSMON_PREFS_KEY,
  VOLUME_PREFS_KEY,
  POMODORO_PREFS_KEY,
  WHATSAPP_PREFS_KEY,
  CONTACTS_PREFS_KEY,
  DASHBOARD_PREFS_KEY,
  QUICKACTIONS_PREFS_KEY,
  TRANSLATOR_PREFS_KEY,
  NEWS_PREFS_KEY,
  DEFAULT_BAR_BEHAVIOR_PREFS,
  DEFAULT_COMPACT_INDICATORS_PREFS,
  DEFAULT_LIVE_ACTIVITY_PREFS,
  DEFAULT_APPEARANCE_PREFS,
  DEFAULT_MEDIA_PREFS,
  DEFAULT_WEATHER_PREFS,
  DEFAULT_CALENDAR_PREFS,
  DEFAULT_RECENT_FILES_PREFS,
  DEFAULT_DROPSHELF_PREFS,
  DEFAULT_FILETOOLS_PREFS,
  DEFAULT_DRIVE_PREFS,
  DEFAULT_SCREENSHOT_PREFS,
  DEFAULT_CLIPBOARD_PREFS,
  DEFAULT_NETWORK_PREFS,
  DEFAULT_BATTERY_PREFS,
  DEFAULT_QUICKACTIONS_PREFS,
  DEFAULT_NOTES_PREFS,
  DEFAULT_SYSMON_PREFS,
  DEFAULT_VOLUME_PREFS,
  DEFAULT_WHATSAPP_PREFS,
  DEFAULT_CONTACTS_PREFS,
  DEFAULT_DASHBOARD_PREFS,
  DEFAULT_POMODORO_PREFS,
  DEFAULT_TRANSLATOR_PREFS,
  DEFAULT_NEWS_PREFS,
  applyQuickMaxVisibleLimit,
  getPluginPlacement,
  hasExplicitPluginPlacements,
  insertPluginInZoneAtIndex,
  mapLegacyPluginId,
  mergeSavedJson,
  mergeSavedPlugins,
  movePluginToPlacement,
  normalizePluginPlacement,
  partitionPluginsByPlacement,
} from "./preferencesCore";
export type { SavedPluginEntry } from "./preferencesCore";

export function loadSavedPlugins(): PluginConfig[] {
  try {
    const raw = localStorage.getItem(PLUGIN_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_PLUGINS.map((def) => ({ ...def }));
    }
    const parsed: unknown = JSON.parse(raw);
    const merged = mergeSavedPlugins(parsed);
    // Migrazione one-shot dal vecchio limite `maxVisibleBarIcons` finché non esistono `placement` espliciti
    if (!hasExplicitPluginPlacements(parsed)) {
      const barRaw = localStorage.getItem(BAR_BEHAVIOR_PREFS_KEY);
      if (barRaw) {
        const barParsed: unknown = JSON.parse(barRaw);
        if (
          barParsed &&
          typeof barParsed === "object" &&
          !Array.isArray(barParsed) &&
          typeof (barParsed as { maxVisibleBarIcons?: unknown }).maxVisibleBarIcons === "number"
        ) {
          const legacyMax = (barParsed as { maxVisibleBarIcons: number }).maxVisibleBarIcons;
          if (legacyMax > 0) {
            return applyQuickMaxVisibleLimit(merged, legacyMax);
          }
        }
      }
    }
    return merged;
  } catch {
    return DEFAULT_PLUGINS.map((def) => ({ ...def }));
  }
}

export function savePluginsList(next: PluginConfig[]): void {
  localStorage.setItem(
    PLUGIN_STORAGE_KEY,
    JSON.stringify(
      next.map((p) => ({
        id: p.id,
        enabled: p.enabled,
        placement: getPluginPlacement(p),
      }))
    )
  );
  emit("settings:prefs-updated", { key: PLUGIN_STORAGE_KEY }).catch(() => {});
}

export function loadSavedJson<T extends object>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return mergeSavedJson(parsed, fallback);
  } catch {
    return fallback;
  }
}

export function savePrefJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
  emit("settings:prefs-updated", { key }).catch(() => {});
}
