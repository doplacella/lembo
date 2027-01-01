import type { LyricsPayload, MediaPayload } from "../../../types/plugins";

export type MediaCardSourcePref = "auto" | "smtc" | "local";
export type MediaCardSecondaryView = "auto" | "lyrics" | "queue";

export interface MediaCardPrefs {
  sourcePref: MediaCardSourcePref;
  showCoverBackdrop: boolean;
  secondaryView: MediaCardSecondaryView;
}

export const MEDIA_CARD_PREFS_STORAGE_KEY = "wdi_media_card_prefs_v1";
export const MEDIA_POPOVER_POS_KEY = "wdi_media_popover_pos_v1";

export const DEFAULT_MEDIA_CARD_PREFS: MediaCardPrefs = {
  sourcePref: "auto",
  showCoverBackdrop: true,
  secondaryView: "auto",
};

export function loadMediaCardPrefs(): MediaCardPrefs {
  if (typeof localStorage === "undefined") {
    return { ...DEFAULT_MEDIA_CARD_PREFS };
  }
  try {
    const raw = localStorage.getItem(MEDIA_CARD_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MEDIA_CARD_PREFS };
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ...DEFAULT_MEDIA_CARD_PREFS };
    }
    const rec = parsed as Record<string, unknown>;
    const sourcePref: MediaCardSourcePref =
      rec.sourcePref === "smtc" || rec.sourcePref === "local"
        ? rec.sourcePref
        : "auto";
    const secondaryView: MediaCardSecondaryView =
      rec.secondaryView === "lyrics" || rec.secondaryView === "queue"
        ? rec.secondaryView
        : "auto";
    return {
      sourcePref,
      showCoverBackdrop:
        typeof rec.showCoverBackdrop === "boolean"
          ? rec.showCoverBackdrop
          : DEFAULT_MEDIA_CARD_PREFS.showCoverBackdrop,
      secondaryView,
    };
  } catch {
    return { ...DEFAULT_MEDIA_CARD_PREFS };
  }
}

export function saveMediaCardPrefs(next: MediaCardPrefs): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(MEDIA_CARD_PREFS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignora errori quota/storage
  }
}

export function formatMediaTime(sec: number): string {
  const safe = Number.isFinite(sec) && sec > 0 ? Math.floor(sec) : 0;
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatOffsetShort(offsetMs: number): string {
  const sec = offsetMs / 1000;
  if (Math.abs(sec) < 0.01) return "0.0s";
  return `${sec > 0 ? "+" : ""}${sec.toFixed(2).replace(/0$/, "")}s`;
}

export function parseHexRgb(hex: string | null | undefined): [number, number, number] | null {
  if (!hex) return null;
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

export function resolveModularMediaSource(params: {
  sourcePref: MediaCardSourcePref;
  lastActiveSource: "local" | "radio" | "smtc" | null | undefined;
  smtcMedia: MediaPayload | null;
  hasLocalTrack: boolean;
  isLocalPlaying: boolean;
}): "local" | "smtc" | "idle" {
  const {
    sourcePref,
    lastActiveSource,
    smtcMedia,
    hasLocalTrack,
    isLocalPlaying,
  } = params;
  const isSmtcPlaying = Boolean(smtcMedia?.isPlaying);

  if (sourcePref === "local" && hasLocalTrack) return "local";
  if (sourcePref === "smtc" && smtcMedia) return "smtc";

  if (lastActiveSource === "local" && isLocalPlaying) return "local";
  if (lastActiveSource === "smtc" && isSmtcPlaying) return "smtc";
  if (isLocalPlaying) return "local";
  if (isSmtcPlaying) return "smtc";
  if (lastActiveSource === "local" && hasLocalTrack) return "local";
  if (lastActiveSource === "smtc" && smtcMedia) return "smtc";
  if (hasLocalTrack) return "local";
  if (smtcMedia) return "smtc";
  return "idle";
}

export function getActiveLyricIndex(
  lyrics: LyricsPayload | null | undefined,
  effectivePosMs: number
): number {
  if (!lyrics || !lyrics.lines || lyrics.lines.length === 0) return -1;
  let idx = 0;
  for (let i = 0; i < lyrics.lines.length; i++) {
    if (effectivePosMs + 140 >= lyrics.lines[i].timeMs) {
      idx = i;
    } else {
      break;
    }
  }
  return idx;
}
