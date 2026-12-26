import { useEffect, useState, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { DetectedMediaApp, LyricsPayload, MediaPayload } from "../types/plugins";

function buildMediaTrackKey(payload: MediaPayload): string {
  return `${payload.appId}::${payload.title}::${payload.artist}::${payload.album}`;
}

const EMPTY_LYRICS: LyricsPayload = {
  trackKey: "",
  status: "idle",
  instrumental: false,
  sourceTitle: null,
  sourceArtist: null,
  lines: [],
};

export function useSmtcMedia(options?: {
  positionTickMs?: number;
  skipApps?: boolean;
  skipLyrics?: boolean;
}) {
  const positionTickMs = options?.positionTickMs ?? 0;
  const skipApps = options?.skipApps ?? false;
  const skipLyrics = options?.skipLyrics ?? false;
  const [media, setMedia] = useState<MediaPayload | null>(null);
  const [lyrics, setLyrics] = useState<LyricsPayload>(EMPTY_LYRICS);
  const [detectedApps, setDetectedApps] = useState<DetectedMediaApp[]>([]);
  const [livePositionMs, setLivePositionMs] = useState<number>(0);

  const anchorRef = useRef<{
    baseMs: number;
    anchorTime: number;
    isPlaying: boolean;
    durationMs: number;
  }>({
    baseMs: 0,
    anchorTime: performance.now(),
    isPlaying: false,
    durationMs: 0,
  });
  const latestMediaRef = useRef<MediaPayload | null>(null);
  const pendingSeekRef = useRef<{
    trackKey: string;
    targetMs: number;
    requestedAt: number;
    untilMs: number;
  } | null>(null);

  const syncAnchor = useCallback((payload: MediaPayload | null) => {
    latestMediaRef.current = payload;
    if (!payload) {
      pendingSeekRef.current = null;
      anchorRef.current = {
        baseMs: 0,
        anchorTime: performance.now(),
        isPlaying: false,
        durationMs: 0,
      };
      setLivePositionMs(0);
      return;
    }

    let reportedMs =
      payload.positionMs > 0 ? payload.positionMs : payload.positionSec * 1000;
    const durMs =
      payload.durationMs > 0 ? payload.durationMs : payload.durationSec * 1000;
    const now = performance.now();
    const ps = pendingSeekRef.current;

    if (ps) {
      const trackKey = buildMediaTrackKey(payload);
      if (ps.trackKey !== trackKey || now >= ps.untilMs) {
        pendingSeekRef.current = null;
      } else {
        const elapsed = payload.isPlaying ? Math.max(0, now - ps.requestedAt) : 0;
        const expectedMs =
          durMs > 0
            ? Math.min(durMs, ps.targetMs + elapsed)
            : ps.targetMs + elapsed;
        const diff = Math.abs(reportedMs - expectedMs);
        if (diff <= 800 || (now - ps.requestedAt >= 200 && diff <= 2000)) {
          pendingSeekRef.current = null;
        } else {
          reportedMs = expectedMs;
        }
      }
    }

    anchorRef.current = {
      baseMs: reportedMs,
      anchorTime: now,
      isPlaying: payload.isPlaying,
      durationMs: durMs,
    };
    setLivePositionMs(reportedMs);
  }, []);

  const refreshDetectedApps = useCallback(() => {
    invoke<DetectedMediaApp[]>("scan_media_apps")
      .then(setDetectedApps)
      .catch(console.error);
  }, []);

  useEffect(() => {
    let unlistenMedia: (() => void) | undefined;
    let unlistenLyrics: (() => void) | undefined;
    let unlistenApps: (() => void) | undefined;

    invoke<MediaPayload | null>("get_media_state")
      .then((m) => {
        setMedia(m);
        syncAnchor(m);
      })
      .catch(console.error);

    if (!skipLyrics) {
      invoke<LyricsPayload>("get_media_lyrics")
        .then(setLyrics)
        .catch(console.error);
    }

    if (!skipApps) {
      invoke<DetectedMediaApp[]>("get_detected_media_apps")
        .then(setDetectedApps)
        .catch(console.error);
    }

    listen<MediaPayload | null>("smtc:update", (event) => {
      setMedia(event.payload);
      syncAnchor(event.payload);
    }).then((fn) => {
      unlistenMedia = fn;
    });

    if (!skipLyrics) {
      listen<LyricsPayload>("smtc:lyrics", (event) => {
        setLyrics(event.payload);
      }).then((fn) => {
        unlistenLyrics = fn;
      });
    }

    if (!skipApps) {
      listen<DetectedMediaApp[]>("smtc:apps", (event) => {
        setDetectedApps(event.payload);
      }).then((fn) => {
        unlistenApps = fn;
      });
    }

    return () => {
      if (unlistenMedia) unlistenMedia();
      if (unlistenLyrics) unlistenLyrics();
      if (unlistenApps) unlistenApps();
    };
  }, [syncAnchor, skipApps, skipLyrics]);

  // Avanzamento fluido solo durante riproduzione attiva e solo quando il pannello/pillola lo richiede
  useEffect(() => {
    if (positionTickMs <= 0) return;

    const syncNow = () => {
      const { baseMs, anchorTime, isPlaying, durationMs } = anchorRef.current;
      const elapsed = isPlaying ? performance.now() - anchorTime : 0;
      const next = baseMs + elapsed;
      setLivePositionMs(durationMs > 0 ? Math.min(durationMs, next) : next);
    };

    syncNow();
    if (!media?.isPlaying) return;

    const timer = window.setInterval(syncNow, positionTickMs);
    return () => window.clearInterval(timer);
  }, [media?.isPlaying, media?.title, media?.artist, positionTickMs]);

  const toggleAppAllowed = useCallback((appId: string, enabled: boolean) => {
    invoke<DetectedMediaApp[]>("set_media_app_enabled", { appId, enabled })
      .then(setDetectedApps)
      .catch(console.error);
  }, []);

  const togglePlayPause = useCallback(() => {
    invoke("media_toggle_play_pause").catch(console.error);
  }, []);

  const nextTrack = useCallback(() => {
    invoke("media_next_track").catch(console.error);
  }, []);

  const prevTrack = useCallback(() => {
    const cur = latestMediaRef.current;
    if (cur) {
      const now = performance.now();
      const { baseMs, anchorTime, isPlaying, durationMs } = anchorRef.current;
      const elapsed = isPlaying ? Math.max(0, now - anchorTime) : 0;
      const currentMs =
        durationMs > 0
          ? Math.min(durationMs, baseMs + elapsed)
          : baseMs + elapsed;
      if (currentMs > 3000) {
        pendingSeekRef.current = {
          trackKey: buildMediaTrackKey(cur),
          targetMs: 0,
          requestedAt: now,
          untilMs: now + 1600,
        };
        anchorRef.current.baseMs = 0;
        anchorRef.current.anchorTime = now;
        setLivePositionMs(0);
      }
    }
    invoke("media_prev_track").catch(console.error);
  }, []);

  const stopPlayback = useCallback(() => {
    pendingSeekRef.current = null;
    invoke("media_stop").catch(console.error);
  }, []);

  const toggleShuffle = useCallback(() => {
    invoke("media_toggle_shuffle").catch(console.error);
  }, []);

  const isShuffleActive =
    (media as (MediaPayload & { isShuffle?: boolean | null }) | null)
      ?.isShuffle ?? null;

  const seekToMs = useCallback((positionMs: number) => {
    const durMs = anchorRef.current.durationMs;
    const raw = Math.max(0, Math.round(positionMs));
    const clamped = durMs > 0 ? Math.min(durMs, raw) : raw;
    const now = performance.now();
    const cur = latestMediaRef.current;
    if (cur) {
      pendingSeekRef.current = {
        trackKey: buildMediaTrackKey(cur),
        targetMs: clamped,
        requestedAt: now,
        untilMs: now + 1600,
      };
    }
    anchorRef.current.baseMs = clamped;
    anchorRef.current.anchorTime = now;
    setLivePositionMs(clamped);
    invoke("media_seek_ms", { positionMs: clamped }).catch(console.error);
  }, []);

  const retryLyrics = useCallback(
    (customTitle?: string, customArtist?: string) => {
      invoke("retry_media_lyrics", {
        customTitle: customTitle?.trim() || null,
        customArtist: customArtist?.trim() || null,
      }).catch(console.error);
    },
    []
  );

  return {
    media,
    lyrics,
    livePositionMs,
    detectedApps,
    refreshDetectedApps,
    toggleAppAllowed,
    togglePlayPause,
    nextTrack,
    prevTrack,
    stopPlayback,
    toggleShuffle,
    isShuffleActive,
    seekToMs,
    retryLyrics,
  };
}
