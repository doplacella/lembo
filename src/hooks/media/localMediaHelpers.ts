import {
  LocalMediaStatePayload,
  LocalMediaTrack,
  LyricsPayload,
} from "../../types/plugins";

export const EMPTY_LOCAL_MEDIA_STATE: LocalMediaStatePayload = {
  items: [],
  activeId: null,
  lastPositionMs: 0,
  shuffle: false,
  repeatMode: "off",
  volumePercent: 100,
};

export const POSITION_PERSIST_INTERVAL_MS = 5000;

export const EMPTY_LOCAL_LYRICS: LyricsPayload = {
  trackKey: "",
  status: "idle",
  instrumental: false,
  sourceTitle: null,
  sourceArtist: null,
  lines: [],
};

export function applyTrackOrder(
  items: LocalMediaTrack[],
  orderedIds: string[]
): LocalMediaTrack[] {
  const byId = new Map(items.map((it) => [it.id, it]));
  const next: LocalMediaTrack[] = [];
  for (const id of orderedIds) {
    const found = byId.get(id);
    if (found) {
      next.push(found);
      byId.delete(id);
    }
  }
  for (const rest of byId.values()) {
    next.push(rest);
  }
  return next;
}

export function buildLocalLyricsTrackKey(
  trackId: string,
  title: string,
  artist: string
): string {
  return `local::${trackId}::${title.trim().toLowerCase()}::${artist
    .trim()
    .toLowerCase()}`;
}
