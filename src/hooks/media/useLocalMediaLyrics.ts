import { type MutableRefObject, useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { LocalMediaTrack, LyricsPayload } from "../../types/plugins";
import {
  EMPTY_LOCAL_LYRICS,
  buildLocalLyricsTrackKey,
} from "./localMediaHelpers";

interface UseLocalMediaLyricsOptions {
  activeTrack: LocalMediaTrack | null;
  loadedTrackId: string | null;
  loadedTrackIdRef: MutableRefObject<string | null>;
  pendingAutoplayRef: MutableRefObject<boolean>;
  durationMs: number;
  isPlaying: boolean;
  tickActive: boolean;
}

export function useLocalMediaLyrics({
  activeTrack,
  loadedTrackId,
  loadedTrackIdRef,
  pendingAutoplayRef,
  durationMs,
  isPlaying,
  tickActive,
}: UseLocalMediaLyricsOptions) {
  const [lyrics, setLyrics] = useState<LyricsPayload>(EMPTY_LOCAL_LYRICS);
  const [lyricsEnabled, setLyricsEnabled] = useState<boolean>(false);
  const lyricsReqIdRef = useRef<number>(0);
  const manualLyricsRef = useRef<
    Record<string, { title: string; artist: string }>
  >({});
  const lyricsLookupMetaRef = useRef<{
    trackId: string;
    trackKey: string;
    status: LyricsPayload["status"];
    hasDuration: boolean;
  } | null>(null);

  const fetchLyricsForTrack = useCallback(
    async (
      track: LocalMediaTrack,
      opts: {
        title: string;
        artist: string;
        album: string | null;
        durationSec: number | null;
        forceRefresh: boolean;
      }
    ) => {
      const cleanTitle = opts.title.trim();
      const cleanArtist = opts.artist.trim();
      const reqId = ++lyricsReqIdRef.current;

      if (!cleanTitle && !cleanArtist) {
        lyricsLookupMetaRef.current = null;
        setLyrics(EMPTY_LOCAL_LYRICS);
        return;
      }

      const trackKey = buildLocalLyricsTrackKey(
        track.id,
        cleanTitle,
        cleanArtist
      );
      const safeDur =
        typeof opts.durationSec === "number" &&
        Number.isFinite(opts.durationSec) &&
        opts.durationSec > 0
          ? Math.round(opts.durationSec)
          : null;

      lyricsLookupMetaRef.current = {
        trackId: track.id,
        trackKey,
        status: "loading",
        hasDuration: safeDur !== null,
      };
      setLyrics({
        trackKey,
        status: "loading",
        instrumental: false,
        sourceTitle: null,
        sourceArtist: null,
        lines: [],
      });

      try {
        const fetched = await invoke<LyricsPayload>("fetch_radio_lyrics", {
          trackKey,
          title: cleanTitle,
          artist: cleanArtist,
          forceRefresh: opts.forceRefresh,
          album: opts.album?.trim() || null,
          durationSec: safeDur,
        });
        if (lyricsReqIdRef.current === reqId) {
          lyricsLookupMetaRef.current = {
            trackId: track.id,
            trackKey,
            status: fetched.status,
            hasDuration: safeDur !== null,
          };
          setLyrics(fetched);
        }
      } catch {
        if (lyricsReqIdRef.current === reqId) {
          lyricsLookupMetaRef.current = {
            trackId: track.id,
            trackKey,
            status: "not_found",
            hasDuration: safeDur !== null,
          };
          setLyrics({
            trackKey,
            status: "not_found",
            instrumental: false,
            sourceTitle: null,
            sourceArtist: null,
            lines: [],
          });
        }
      }
    },
    []
  );

  // Ricerca automatica testi LRCLIB (riusa fetch_radio_lyrics + cache backend)
  useEffect(() => {
    if (!activeTrack) {
      lyricsReqIdRef.current += 1;
      lyricsLookupMetaRef.current = null;
      setLyrics(EMPTY_LOCAL_LYRICS);
      return;
    }
    if (!lyricsEnabled || !tickActive) {
      return;
    }

    const manual = manualLyricsRef.current[activeTrack.id];
    const cleanTitle = (manual?.title ?? activeTrack.title ?? "").trim();
    const cleanArtist = (manual?.artist ?? activeTrack.artist ?? "").trim();
    if (!cleanTitle && !cleanArtist) {
      lyricsReqIdRef.current += 1;
      lyricsLookupMetaRef.current = null;
      setLyrics(EMPTY_LOCAL_LYRICS);
      return;
    }

    const trackKey = buildLocalLyricsTrackKey(
      activeTrack.id,
      cleanTitle,
      cleanArtist
    );
    const hasLoadedDur = loadedTrackId === activeTrack.id && durationMs > 0;
    const prev = lyricsLookupMetaRef.current;

    if (prev && prev.trackId === activeTrack.id && prev.trackKey === trackKey) {
      if (
        prev.status === "loading" ||
        prev.status === "synced" ||
        prev.status === "plain" ||
        prev.hasDuration ||
        !hasLoadedDur
      ) {
        return;
      }
    }

    const retryWithDuration = Boolean(
      prev &&
        prev.trackId === activeTrack.id &&
        prev.trackKey === trackKey &&
        prev.status === "not_found" &&
        !prev.hasDuration &&
        hasLoadedDur
    );

    if (!retryWithDuration && (!prev || prev.trackKey !== trackKey)) {
      lyricsReqIdRef.current += 1;
      lyricsLookupMetaRef.current = null;
      setLyrics({
        trackKey,
        status: "loading",
        instrumental: false,
        sourceTitle: null,
        sourceArtist: null,
        lines: [],
      });
    }

    const waitingForMeta =
      !manual &&
      !hasLoadedDur &&
      (isPlaying ||
        pendingAutoplayRef.current ||
        loadedTrackId === activeTrack.id);

    const runLookup = () => {
      void fetchLyricsForTrack(activeTrack, {
        title: cleanTitle,
        artist: cleanArtist,
        album: manual ? null : activeTrack.album || null,
        durationSec: hasLoadedDur ? Math.round(durationMs / 1000) : null,
        forceRefresh: retryWithDuration,
      });
    };

    if (waitingForMeta) {
      const timer = window.setTimeout(runLookup, 650);
      return () => window.clearTimeout(timer);
    }

    runLookup();
  }, [
    activeTrack,
    lyricsEnabled,
    tickActive,
    loadedTrackId,
    durationMs,
    isPlaying,
    fetchLyricsForTrack,
  ]);

  const retryLyrics = useCallback(
    (customTitle?: string, customArtist?: string) => {
      const track = activeTrack;
      if (!track) return;
      const isCustom = customTitle !== undefined || customArtist !== undefined;
      const nextTitle = (
        customTitle ??
        manualLyricsRef.current[track.id]?.title ??
        track.title ??
        ""
      ).trim();
      const nextArtist = (
        customArtist ??
        manualLyricsRef.current[track.id]?.artist ??
        track.artist ??
        ""
      ).trim();
      if (!nextTitle && !nextArtist) return;

      if (isCustom) {
        manualLyricsRef.current[track.id] = {
          title: nextTitle,
          artist: nextArtist,
        };
      }
      const hasLoadedDur =
        loadedTrackIdRef.current === track.id && durationMs > 0;
      const durSec =
        isCustom || !hasLoadedDur ? null : Math.round(durationMs / 1000);

      void fetchLyricsForTrack(track, {
        title: nextTitle,
        artist: nextArtist,
        album: isCustom ? null : track.album || null,
        durationSec: durSec,
        forceRefresh: true,
      });
    },
    [activeTrack, durationMs, fetchLyricsForTrack]
  );

  const forgetManualLyrics = useCallback((id: string) => {
    delete manualLyricsRef.current[id];
  }, []);

  const resetLyrics = useCallback(() => {
    lyricsReqIdRef.current += 1;
    lyricsLookupMetaRef.current = null;
    manualLyricsRef.current = {};
    setLyrics(EMPTY_LOCAL_LYRICS);
  }, []);

  return {
    lyrics,
    setLyricsEnabled,
    retryLyrics,
    forgetManualLyrics,
    resetLyrics,
  };
}
