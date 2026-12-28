import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import type { PluginId } from "../types/plugins";
import {
  DEFAULT_LOCALE_PREFERENCE,
  LOCALE_CHANGE_EVENT,
  LOCALE_PREFS_KEY,
  normalizeLocalePreference,
  resolveLocale,
  translateFromDict,
} from "./i18nCore";
import { EN_MESSAGES } from "./messages/en";
import { IT_MESSAGES, type TranslationKey } from "./messages/it";
import type {
  LocalePreference,
  ResolvedLocale,
  TranslationParams,
} from "./types";

export type {
  LocalePreference,
  ResolvedLocale,
  TranslationKey,
  TranslationParams,
};
export { LOCALE_PREFS_KEY, resolveLocale };

const DICTS: Record<ResolvedLocale, Record<TranslationKey, string>> = {
  it: IT_MESSAGES,
  en: EN_MESSAGES,
};

function getSystemLanguage(): string {
  if (typeof navigator === "undefined") return "it";
  return navigator.language || "it";
}

export function loadLocalePreference(): LocalePreference {
  if (typeof localStorage === "undefined") return DEFAULT_LOCALE_PREFERENCE;
  try {
    const raw = localStorage.getItem(LOCALE_PREFS_KEY);
    if (!raw) return DEFAULT_LOCALE_PREFERENCE;
    // Supporta sia stringa diretta ("en") sia JSON (""en"")
    if (raw.startsWith('"')) {
      return normalizeLocalePreference(JSON.parse(raw));
    }
    return normalizeLocalePreference(raw);
  } catch {
    return DEFAULT_LOCALE_PREFERENCE;
  }
}

let lastSyncedTrayLocale: ResolvedLocale | null = null;

export function syncTrayLocale(locale: ResolvedLocale): void {
  if (
    typeof window === "undefined" ||
    !("__TAURI_INTERNALS__" in window) ||
    lastSyncedTrayLocale === locale
  ) {
    return;
  }
  lastSyncedTrayLocale = locale;
  void invoke("set_tray_locale", { locale }).catch(() => {
    if (lastSyncedTrayLocale === locale) {
      lastSyncedTrayLocale = null;
    }
  });
}

export function applyDocumentLang(locale: ResolvedLocale): void {
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.lang = locale;
  }
  syncTrayLocale(locale);
}

export function saveLocalePreference(next: LocalePreference): void {
  const safe = normalizeLocalePreference(next);
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(LOCALE_PREFS_KEY, safe);
    } catch {
      // Ignora errori storage in contesti protetti
    }
  }
  applyDocumentLang(resolveLocale(safe, getSystemLanguage()));
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(LOCALE_CHANGE_EVENT));
  }
  void emit("settings:prefs-updated", { key: LOCALE_PREFS_KEY }).catch(() => {});
}

export function getCurrentLocale(): ResolvedLocale {
  return resolveLocale(loadLocalePreference(), getSystemLanguage());
}

export function translate(
  key: TranslationKey,
  params?: TranslationParams,
  localeOverride?: ResolvedLocale
): string {
  const locale = localeOverride ?? getCurrentLocale();
  return translateFromDict(DICTS[locale], IT_MESSAGES, key, params);
}

export type TranslateFn = (
  key: TranslationKey,
  params?: TranslationParams
) => string;

const GROUP_TITLE_KEYS: Record<string, TranslationKey> = {
  Panoramica: "settings.groups.overview",
  Multimedia: "settings.groups.multimedia",
  "Produttività": "settings.groups.productivity",
  "Utilità": "settings.groups.utilities",
  Sistema: "settings.groups.system",
};

const PLUGIN_LABEL_KEYS: Record<PluginId, TranslationKey> = {
  dashboard: "plugins.dashboard",
  spotlight: "plugins.spotlight",
  translator: "plugins.translator",
  news: "plugins.news",
  media: "plugins.media",
  volume: "plugins.volume",
  meetings: "plugins.meetings",
  calendar: "plugins.calendar",
  drive: "plugins.drive",
  clipboard: "plugins.clipboard",
  filetools: "plugins.filetools",
  whatsapp: "plugins.whatsapp",
  screenshot: "plugins.screenshot",
  notes: "plugins.notes",
  weather: "plugins.weather",
  quickactions: "plugins.quickactions",
  sysmon: "plugins.sysmon",
  support: "plugins.support",
};

export function translateGroupTitle(rawTitle: string, t: TranslateFn): string {
  const key = GROUP_TITLE_KEYS[rawTitle];
  return key ? t(key) : rawTitle;
}

export function translatePluginLabel(
  id: PluginId,
  fallbackLabel: string,
  t: TranslateFn
): string {
  const key = PLUGIN_LABEL_KEYS[id];
  return key ? t(key) : fallbackLabel;
}

export function useI18n() {
  const [localePref, setLocalePrefState] = useState<LocalePreference>(
    loadLocalePreference
  );
  const locale = resolveLocale(localePref, getSystemLanguage());

  useEffect(() => {
    applyDocumentLang(locale);
  }, [locale]);

  useEffect(() => {
    const reload = () => {
      setLocalePrefState(loadLocalePreference());
    };
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === LOCALE_PREFS_KEY) {
        reload();
      }
    };

    let unlisten: (() => void) | undefined;
    let disposed = false;
    listen<{ key?: string }>("settings:prefs-updated", (event) => {
      if (!event.payload?.key || event.payload.key === LOCALE_PREFS_KEY) {
        reload();
      }
    })
      .then((fn) => {
        if (disposed) {
          fn();
        } else {
          unlisten = fn;
        }
      })
      .catch(() => {});

    window.addEventListener("storage", onStorage);
    window.addEventListener(LOCALE_CHANGE_EVENT, reload);
    return () => {
      disposed = true;
      if (unlisten) unlisten();
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(LOCALE_CHANGE_EVENT, reload);
    };
  }, []);

  const setLocalePref = useCallback((next: LocalePreference) => {
    const safe = normalizeLocalePreference(next);
    setLocalePrefState(safe);
    saveLocalePreference(safe);
  }, []);

  const t = useCallback<TranslateFn>(
    (key, params) => translateFromDict(DICTS[locale], IT_MESSAGES, key, params),
    [locale]
  );

  return { localePref, locale, setLocalePref, t };
}
