import type { useWebRadio } from "../../../hooks/useWebRadio";

export type WebRadioController = ReturnType<typeof useWebRadio>;

export interface WebRadioCardPrefs {
  showAmbientBackdrop: boolean;
  showStationGrid: boolean;
  showLiveLyrics: boolean;
}

export const WEBRADIO_CARD_PREFS_STORAGE_KEY = "wdi_webradio_card_prefs_v1";
export const WEBRADIO_POPOVER_POS_KEY = "wdi_webradio_popover_pos_v1";

export const DEFAULT_WEBRADIO_CARD_PREFS: WebRadioCardPrefs = {
  showAmbientBackdrop: true,
  showStationGrid: true,
  showLiveLyrics: true,
};

export function loadWebRadioCardPrefs(): WebRadioCardPrefs {
  if (typeof localStorage === "undefined") {
    return { ...DEFAULT_WEBRADIO_CARD_PREFS };
  }
  try {
    const raw = localStorage.getItem(WEBRADIO_CARD_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_WEBRADIO_CARD_PREFS };
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ...DEFAULT_WEBRADIO_CARD_PREFS };
    }
    const rec = parsed as Record<string, unknown>;
    return {
      showAmbientBackdrop:
        typeof rec.showAmbientBackdrop === "boolean"
          ? rec.showAmbientBackdrop
          : DEFAULT_WEBRADIO_CARD_PREFS.showAmbientBackdrop,
      showStationGrid:
        typeof rec.showStationGrid === "boolean"
          ? rec.showStationGrid
          : DEFAULT_WEBRADIO_CARD_PREFS.showStationGrid,
      showLiveLyrics:
        typeof rec.showLiveLyrics === "boolean"
          ? rec.showLiveLyrics
          : DEFAULT_WEBRADIO_CARD_PREFS.showLiveLyrics,
    };
  } catch {
    return { ...DEFAULT_WEBRADIO_CARD_PREFS };
  }
}

export function saveWebRadioCardPrefs(next: WebRadioCardPrefs): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(WEBRADIO_CARD_PREFS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignora errori quota/storage
  }
}

export function getStationInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "FM";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
}
