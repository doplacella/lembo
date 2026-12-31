import type { WeatherIconStyle } from "../../../types/plugins";

export type WeatherCardStyleOverride = "theme" | WeatherIconStyle;

export const WEATHER_CARD_STYLE_STORAGE_KEY = "wdi_weather_card_style_v1";
export const WEATHER_POPOVER_POS_KEY = "wdi_weather_popover_pos_v1";
export const MAX_WEATHER_FAVORITES = 3;

export const WEATHER_ICON_STYLE_OPTIONS: readonly {
  id: WeatherIconStyle;
  labelKey:
    | "settings.weather.style.classic.label"
    | "settings.weather.style.meteocons.label"
    | "settings.weather.style.filled.label"
    | "settings.weather.style.duotone.label"
    | "settings.weather.style.minimal.label";
}[] = [
  { id: "classic", labelKey: "settings.weather.style.classic.label" },
  { id: "meteocons", labelKey: "settings.weather.style.meteocons.label" },
  { id: "filled", labelKey: "settings.weather.style.filled.label" },
  { id: "duotone", labelKey: "settings.weather.style.duotone.label" },
  { id: "minimal", labelKey: "settings.weather.style.minimal.label" },
];

export function isWeatherCardStyleOverride(
  raw: unknown
): raw is WeatherCardStyleOverride {
  return (
    raw === "theme" ||
    raw === "classic" ||
    raw === "meteocons" ||
    raw === "filled" ||
    raw === "duotone" ||
    raw === "minimal"
  );
}

export function loadWeatherCardIconOverride(): WeatherCardStyleOverride {
  if (typeof localStorage === "undefined") return "theme";
  try {
    const raw = localStorage.getItem(WEATHER_CARD_STYLE_STORAGE_KEY);
    return isWeatherCardStyleOverride(raw) ? raw : "theme";
  } catch {
    return "theme";
  }
}

export function saveWeatherCardIconOverride(
  next: WeatherCardStyleOverride
): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(WEATHER_CARD_STYLE_STORAGE_KEY, next);
  } catch {
    // Ignora errori quota/storage
  }
}

export function formatWeatherTemp(tempC: number, unit: "C" | "F"): number {
  return unit === "F" ? Math.round((tempC * 9) / 5 + 32) : Math.round(tempC);
}

export function formatWeatherUpdatedShort(updatedAt: string): string {
  const m = /(\d{1,2}:\d{2})/.exec(updatedAt);
  return m ? m[1] : "";
}

export function normalizeWeatherFavorites(
  raw: readonly string[] | undefined
): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= MAX_WEATHER_FAVORITES) break;
  }
  return out;
}
