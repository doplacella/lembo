export type LocalRepeatMode = "off" | "all" | "one";

export const SUPPORTED_LOCAL_AUDIO_EXTS = [
  "mp3",
  "wav",
  "m4a",
  "aac",
  "ogg",
  "opus",
  "flac",
  "webm",
] as const;

export function getFileExtensionLower(filePath: string): string {
  const clean = filePath.trim().replace(/[?#].*$/, "");
  const slashIdx = Math.max(clean.lastIndexOf("/"), clean.lastIndexOf("\\"));
  const base = slashIdx >= 0 ? clean.slice(slashIdx + 1) : clean;
  const dotIdx = base.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === base.length - 1) return "";
  return base.slice(dotIdx + 1).toLowerCase();
}

export function isSupportedLocalAudioPath(filePath: string): boolean {
  const ext = getFileExtensionLower(filePath);
  return (SUPPORTED_LOCAL_AUDIO_EXTS as readonly string[]).includes(ext);
}

export function normalizeRepeatMode(raw: unknown): LocalRepeatMode {
  if (raw === "all" || raw === "one") return raw;
  return "off";
}

export function cycleRepeatMode(current: LocalRepeatMode): LocalRepeatMode {
  if (current === "off") return "all";
  if (current === "all") return "one";
  return "off";
}

export function formatRepeatModeLabel(mode: LocalRepeatMode): string {
  if (mode === "all") return "Tutte";
  if (mode === "one") return "Singola";
  return "Off";
}

export function parseTrackFromFilename(fileName: string): {
  title: string;
  artist: string;
} {
  const slashIdx = Math.max(
    fileName.lastIndexOf("/"),
    fileName.lastIndexOf("\\")
  );
  const base = (slashIdx >= 0 ? fileName.slice(slashIdx + 1) : fileName).trim();
  const dotIdx = base.lastIndexOf(".");
  const stem = dotIdx > 0 ? base.slice(0, dotIdx).trim() : base;
  for (const sep of [" - ", " – ", " — "]) {
    const idx = stem.indexOf(sep);
    if (idx > 0) {
      const artist = stem.slice(0, idx).trim();
      const title = stem.slice(idx + sep.length).trim();
      if (artist && title) {
        return { title, artist };
      }
    }
  }
  return { title: stem || base || "Brano locale", artist: "" };
}

export function pickNextTrackIndex(
  count: number,
  currentIdx: number,
  shuffle: boolean,
  repeatMode: LocalRepeatMode,
  rngVal = Math.random()
): number | null {
  if (count <= 0) return null;
  const safeIdx = currentIdx >= 0 && currentIdx < count ? currentIdx : 0;

  if (shuffle && count > 1) {
    const safeRng = Number.isFinite(rngVal)
      ? Math.min(0.999999, Math.max(0, rngVal))
      : 0;
    const offset = 1 + Math.floor(safeRng * (count - 1));
    return (safeIdx + offset) % count;
  }

  if (safeIdx + 1 < count) {
    return safeIdx + 1;
  }
  return repeatMode === "all" ? 0 : null;
}

export type LocalPrevAction =
  | { type: "restart" }
  | { type: "track"; index: number }
  | { type: "none" };

export function resolveLocalPrevAction(
  currentPosMs: number,
  count: number,
  currentIdx: number,
  repeatMode: LocalRepeatMode
): LocalPrevAction {
  if (count <= 0) return { type: "none" };
  if (Number.isFinite(currentPosMs) && currentPosMs > 3000) {
    return { type: "restart" };
  }
  const safeIdx = currentIdx >= 0 && currentIdx < count ? currentIdx : 0;
  if (safeIdx > 0) {
    return { type: "track", index: safeIdx - 1 };
  }
  if (repeatMode === "all" && count > 1) {
    return { type: "track", index: count - 1 };
  }
  return { type: "restart" };
}

export function computeReorderIds(
  ids: string[],
  targetId: string,
  direction: -1 | 1
): string[] {
  const idx = ids.indexOf(targetId);
  if (idx === -1) return ids;
  const nextIdx = idx + direction;
  if (nextIdx < 0 || nextIdx >= ids.length) return ids;
  const copy = [...ids];
  const [moved] = copy.splice(idx, 1);
  copy.splice(nextIdx, 0, moved);
  return copy;
}

export function computeDragReorderIds(
  ids: string[],
  draggedId: string,
  targetId: string
): string[] {
  const fromIdx = ids.indexOf(draggedId);
  const toIdx = ids.indexOf(targetId);
  if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return ids;
  const copy = [...ids];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy;
}

export function buildLocalStreamUrl(
  baseUrl: string,
  token: string,
  trackId: string
): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return `${cleanBase}/stream/${encodeURIComponent(trackId)}?tok=${encodeURIComponent(token)}`;
}

export function buildLocalCoverUrl(
  baseUrl: string,
  token: string,
  trackId: string
): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return `${cleanBase}/cover/${encodeURIComponent(trackId)}?tok=${encodeURIComponent(token)}`;
}

export function formatFileSizeCompact(sizeBytes: number): string {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return "";
  const mb = sizeBytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(mb >= 10 ? 0 : 1)} MB`;
  const kb = Math.max(1, Math.round(sizeBytes / 1024));
  return `${kb} KB`;
}
