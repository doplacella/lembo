import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import type { PluginId } from "../types/plugins";
import {
  DEFAULT_LOCALE_PREFERENCE,
  LOCALE_CHANGE_EVENT,
  LOCALE_PREFS_KEY,
  interpolate,
  normalizeLocalePreference,
  resolveLocale,
  translateFromDict,
} from "./i18nCore";
import type { TranslationKey } from "./messages/it";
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

type MessageDict = Record<TranslationKey, string>;

const LOADERS: Record<ResolvedLocale, () => Promise<MessageDict>> = {
  it: () => import("./messages/it").then((m) => m.IT_MESSAGES),
  en: () => import("./messages/en").then((m) => m.EN_MESSAGES),
};

const loadedDicts: Partial<Record<ResolvedLocale, MessageDict>> = {};
const inflightLoads: Partial<Record<ResolvedLocale, Promise<MessageDict>>> = {};
let lastLoadedLocale: ResolvedLocale | null = null;
let dictVersion = 0;
const dictListeners = new Set<() => void>();

function notifyDictListeners(): void {
  dictVersion += 1;
  for (const listener of dictListeners) {
    listener();
  }
}

function subscribeDict(listener: () => void): () => void {
  dictListeners.add(listener);
  return () => {
    dictListeners.delete(listener);
  };
}

function getDictVersion(): number {
  return dictVersion;
}

export function isLocaleLoaded(locale: ResolvedLocale): boolean {
  return Boolean(loadedDicts[locale]);
}

export function ensureLocaleLoaded(locale: ResolvedLocale): Promise<MessageDict> {
  const cached = loadedDicts[locale];
  if (cached) {
    return Promise.resolve(cached);
  }
  const existing = inflightLoads[locale];
  if (existing) {
    return existing;
  }
  const promise = LOADERS[locale]()
    .then((dict) => {
      loadedDicts[locale] = dict;
      lastLoadedLocale = locale;
      delete inflightLoads[locale];
      notifyDictListeners();
      return dict;
    })
    .catch((err) => {
      // Consente un nuovo tentativo successivo se il caricamento del chunk fallisce
      delete inflightLoads[locale];
      console.error(`[i18n] Impossibile caricare il dizionario '${locale}':`, err);
      throw err;
    });
  inflightLoads[locale] = promise;
  return promise;
}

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
  const resolved = resolveLocale(safe, getSystemLanguage());
  applyDocumentLang(resolved);
  if (typeof window !== "undefined") {
    void ensureLocaleLoaded(resolved).catch(() => {});
    window.dispatchEvent(new Event(LOCALE_CHANGE_EVENT));
  }
  void emit("settings:prefs-updated", { key: LOCALE_PREFS_KEY }).catch(() => {});
}

export function getCurrentLocale(): ResolvedLocale {
  return resolveLocale(loadLocalePreference(), getSystemLanguage());
}

function getActiveAndFallbackDicts(
  locale: ResolvedLocale
): { active: MessageDict; fallback: MessageDict } | null {
  const active =
    loadedDicts[locale] ??
    (lastLoadedLocale ? loadedDicts[lastLoadedLocale] : undefined);
  if (!active) {
    return null;
  }
  return {
    active,
    fallback: loadedDicts.it ?? active,
  };
}

export function translate(
  key: TranslationKey,
  params?: TranslationParams,
  localeOverride?: ResolvedLocale
): string {
  const locale = localeOverride ?? getCurrentLocale();
  const dicts = getActiveAndFallbackDicts(locale);
  if (!dicts) {
    return interpolate(String(key), params);
  }
  return translateFromDict(dicts.active, dicts.fallback, key, params);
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
  pomodoro: "plugins.pomodoro",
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

// Avvia il preload del solo dizionario attivo gia' al caricamento del modulo
if (typeof window !== "undefined") {
  void ensureLocaleLoaded(getCurrentLocale()).catch(() => {});
}

export function useI18n() {
  const [localePref, setLocalePrefState] = useState<LocalePreference>(
    loadLocalePreference
  );
  const loadedVersion = useSyncExternalStore(
    subscribeDict,
    getDictVersion,
    getDictVersion
  );
  const locale = resolveLocale(localePref, getSystemLanguage());

  useEffect(() => {
    applyDocumentLang(locale);
    void ensureLocaleLoaded(locale).catch(() => {});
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

  const isReady = Boolean(
    loadedDicts[locale] ??
      (lastLoadedLocale ? loadedDicts[lastLoadedLocale] : undefined)
  );

  const t = useCallback<TranslateFn>(
    (key, params) => {
      void loadedVersion;
      const dicts = getActiveAndFallbackDicts(locale);
      if (!dicts) {
        return interpolate(String(key), params);
      }
      return translateFromDict(dicts.active, dicts.fallback, key, params);
    },
    [locale, loadedVersion]
  );

  return { localePref, locale, setLocalePref, t, isReady };
}
