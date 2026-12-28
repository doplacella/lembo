import type {
  LocalePreference,
  ResolvedLocale,
  TranslationParams,
} from "./types";

export const LOCALE_PREFS_KEY = "wdi_locale_v1";
export const DEFAULT_LOCALE_PREFERENCE: LocalePreference = "auto";
export const LOCALE_CHANGE_EVENT = "wdi:locale-changed";

export function normalizeLocalePreference(raw: unknown): LocalePreference {
  if (raw === "it" || raw === "en" || raw === "auto") {
    return raw;
  }
  if (typeof raw === "string") {
    const clean = raw.trim().toLowerCase();
    if (clean === "it" || clean === "en" || clean === "auto") {
      return clean;
    }
  }
  return DEFAULT_LOCALE_PREFERENCE;
}

export function detectSystemLocale(language?: string): ResolvedLocale {
  const clean = (language ?? "").trim().toLowerCase();
  if (clean === "it" || clean.startsWith("it-")) {
    return "it";
  }
  return "en";
}

export function resolveLocale(
  pref: LocalePreference,
  systemLanguage?: string
): ResolvedLocale {
  if (pref === "it" || pref === "en") {
    return pref;
  }
  return detectSystemLocale(systemLanguage);
}

export function interpolate(
  template: string,
  params?: TranslationParams
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    if (Object.prototype.hasOwnProperty.call(params, key)) {
      return String(params[key]);
    }
    return `{${key}}`;
  });
}

export function translateFromDict<K extends string>(
  dict: Record<K, string>,
  fallback: Record<K, string>,
  key: K,
  params?: TranslationParams
): string {
  const raw = dict[key] ?? fallback[key] ?? String(key);
  return interpolate(raw, params);
}
