import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  LocalMediaAddResult,
  LocalMediaRepeatMode,
  LocalMediaStatePayload,
  LocalMediaStreamInfo,
  LocalMediaTrack,
  LyricsPayload,
  MediaPayload,
} from "../types/plugins";
import {
  buildLocalCoverUrl,
  buildLocalStreamUrl,
  computeReorderIds,
  cycleRepeatMode,
  normalizeRepeatMode,
  pickNextTrackIndex,
  resolveLocalPrevAction,
} from "../utils/localMediaCore";

const EMPTY_LOCAL_MEDIA_STATE: LocalMediaStatePayload = {
  items: [],
  activeId: null,
  lastPositionMs: 0,
  shuffle: false,
  repeatMode: "off",
  volumePercent: 100,
};

const POSITION_PERSIST_INTERVAL_MS = 5000;

const EMPTY_LOCAL_LYRICS: LyricsPayload = {
  trackKey: "",
  status: "idle",
  instrumental: false,
  sourceTitle: null,
  sourceArtist: null,
  lines: [],
};

function applyTrackOrder(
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

function buildLocalLyricsTrackKey(
  trackId: string,
  title: string,
  artist: string
): string {
  return `local::${trackId}::${title.trim().toLowerCase()}::${artist
    .trim()
    .toLowerCase()}`;
}

export function useLocalMedia(options?: {
  onBeforeStartPlayback?: () => void;
}) {
  const onBeforeStartRef = useRef(options?.onBeforeStartPlayback);
  onBeforeStartRef.current = options?.onBeforeStartPlayback;

  const [state, setState] = useState<LocalMediaStatePayload>(
    EMPTY_LOCAL_MEDIA_STATE
  );
  const [streamInfo, setStreamInfo] = useState<LocalMediaStreamInfo | null>(
    null
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [positionMs, setPositionMs] = useState<number>(0);
  const [durationMs, setDurationMs] = useState<number>(0);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [unsupportedPath, setUnsupportedPath] = useState<string | null>(null);
  const [tickActive, setTickActive] = useState<boolean>(false);
  const [lyrics, setLyrics] = useState<LyricsPayload>(EMPTY_LOCAL_LYRICS);
  const [lyricsEnabled, setLyricsEnabled] = useState<boolean>(false);
  const [loadedTrackId, setLoadedTrackId] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stateRef = useRef<LocalMediaStatePayload>(EMPTY_LOCAL_MEDIA_STATE);
  stateRef.current = state;
  const streamInfoRef = useRef<LocalMediaStreamInfo | null>(null);
  streamInfoRef.current = streamInfo;
  const loadedTrackIdRef = useRef<string | null>(null);
  const pendingSeekMsRef = useRef<number | null>(null);
  const pendingAutoplayRef = useRef<boolean>(false);
  const lastPersistAtRef = useRef<number>(0);
  const positionMsRef = useRef<number>(0);
  positionMsRef.current = positionMs;
  const isPlayingRef = useRef<boolean>(false);
  isPlayingRef.current = isPlaying;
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

  const persistPrefs = useCallback(
    (patch: {
      activeId?: string;
      lastPositionMs?: number;
      shuffle?: boolean;
      repeatMode?: LocalMediaRepeatMode;
      volumePercent?: number;
    }) => {
      invoke<LocalMediaStatePayload>("set_local_media_prefs", { patch })
        .then((next) => {
          if (
            patch.shuffle !== undefined ||
            patch.repeatMode !== undefined ||
            patch.volumePercent !== undefined
          ) {
            setState(next);
          }
        })
        .catch(() => {});
    },
    []
  );

  const ensureStreamInfo = useCallback(async (): Promise<LocalMediaStreamInfo | null> => {
    if (streamInfoRef.current) return streamInfoRef.current;
    try {
      const info = await invoke<LocalMediaStreamInfo>(
        "get_local_media_stream_info"
      );
      streamInfoRef.current = info;
      setStreamInfo(info);
      return info;
    } catch (err) {
      setErrorMsg(String(err));
      return null;
    }
  }, []);

  const loadTrackIntoAudio = useCallback(
    async (
      track: LocalMediaTrack,
      opts: { autoplay: boolean; startPosMs: number }
    ) => {
      const audio = audioRef.current;
      if (!audio) return;
      const info = await ensureStreamInfo();
      if (!info) return;

      const url = buildLocalStreamUrl(info.baseUrl, info.token, track.id);
      const safeStartMs = Math.max(0, Math.round(opts.startPosMs));
      setErrorMsg(null);

      // Se cambia sorgente, lascia che loadedmetadata applichi seek + play() senza AbortError
      if (loadedTrackIdRef.current !== track.id || audio.src !== url) {
        loadedTrackIdRef.current = track.id;
        setLoadedTrackId(track.id);
        pendingSeekMsRef.current = safeStartMs > 0 ? safeStartMs : null;
        pendingAutoplayRef.current = opts.autoplay;
        setDurationMs(0);
        setPositionMs(safeStartMs);
        if (opts.autoplay) {
          onBeforeStartRef.current?.();
        }
        audio.src = url;
        audio.load();
        return;
      }

      if (audio.readyState >= 1) {
        const maxSec =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : 0;
        const targetSec =
          maxSec > 0 ? Math.min(maxSec, safeStartMs / 1000) : safeStartMs / 1000;
        audio.currentTime = targetSec;
        pendingSeekMsRef.current = null;
      } else {
        pendingSeekMsRef.current = safeStartMs > 0 ? safeStartMs : null;
      }
      setPositionMs(safeStartMs);

      if (opts.autoplay) {
        if (audio.readyState >= 1) {
          pendingAutoplayRef.current = false;
          onBeforeStartRef.current?.();
          audio.play().catch((err) => {
            setIsPlaying(false);
            setErrorMsg(
              `Riproduzione non avviata (${err instanceof Error ? err.message : String(err)})`
            );
          });
        } else {
          pendingAutoplayRef.current = true;
          onBeforeStartRef.current?.();
        }
      } else {
        pendingAutoplayRef.current = false;
      }
    },
    [ensureStreamInfo]
  );

  const playTrackById = useCallback(
    (trackId: string, startPosMs = 0) => {
      const track = stateRef.current.items.find((it) => it.id === trackId);
      if (!track) return;
      setState((prev) => ({
        ...prev,
        activeId: trackId,
        lastPositionMs: startPosMs,
      }));
      persistPrefs({ activeId: trackId, lastPositionMs: startPosMs });
      void loadTrackIntoAudio(track, { autoplay: true, startPosMs });
    },
    [loadTrackIntoAudio, persistPrefs]
  );

  const handleAddResult = useCallback(
    (res: LocalMediaAddResult, autoplayFirstAdded: boolean) => {
      setState(res.state);
      if (res.skippedCount > 0) {
        setUnsupportedPath(res.firstUnsupportedPath);
        setNoticeMsg(
          res.firstUnsupportedPath
            ? `${res.skippedCount} file non supportato dal player interno (es. video/WMA).`
            : `${res.skippedCount} elemento non supportato saltato.`
        );
      } else if (res.addedIds.length > 0) {
        setNoticeMsg(null);
        setUnsupportedPath(null);
      }

      if (autoplayFirstAdded && res.addedIds.length > 0) {
        const targetId = res.addedIds[0];
        const track = res.state.items.find((it) => it.id === targetId);
        if (track) {
          setState((prev) => ({
            ...prev,
            activeId: targetId,
            lastPositionMs: 0,
          }));
          persistPrefs({ activeId: targetId, lastPositionMs: 0 });
          void loadTrackIntoAudio(track, { autoplay: true, startPosMs: 0 });
        }
      }
    },
    [loadTrackIntoAudio, persistPrefs]
  );

  const playNextInternal = useCallback(
    (fromEnded: boolean) => {
      const cur = stateRef.current;
      if (cur.items.length === 0) return;
      const curIdx = cur.activeId
        ? cur.items.findIndex((it) => it.id === cur.activeId)
        : 0;

      if (fromEnded && cur.repeatMode === "one" && curIdx >= 0) {
        const track = cur.items[curIdx];
        void loadTrackIntoAudio(track, { autoplay: true, startPosMs: 0 });
        return;
      }

      const nextIdx = pickNextTrackIndex(
        cur.items.length,
        curIdx,
        cur.shuffle,
        normalizeRepeatMode(cur.repeatMode)
      );
      if (nextIdx === null) {
        const audio = audioRef.current;
        if (audio) {
          audio.pause();
          audio.currentTime = 0;
        }
        pendingAutoplayRef.current = false;
        setIsPlaying(false);
        setPositionMs(0);
        persistPrefs({ lastPositionMs: 0 });
        return;
      }
      playTrackById(cur.items[nextIdx].id, 0);
    },
    [loadTrackIntoAudio, persistPrefs, playTrackById]
  );

  const playNextRef = useRef(playNextInternal);
  playNextRef.current = playNextInternal;

  // Inizializzazione singolo elemento <audio> dedicato
  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audio.volume = 1;
    audioRef.current = audio;

    const handleLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDurationMs(Math.round(audio.duration * 1000));
      }
      if (pendingSeekMsRef.current !== null) {
        const wantSec = pendingSeekMsRef.current / 1000;
        pendingSeekMsRef.current = null;
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          audio.currentTime = Math.min(audio.duration, Math.max(0, wantSec));
        } else {
          audio.currentTime = Math.max(0, wantSec);
        }
        setPositionMs(Math.round(audio.currentTime * 1000));
      }
      if (pendingAutoplayRef.current) {
        pendingAutoplayRef.current = false;
        onBeforeStartRef.current?.();
        audio.play().catch((err) => {
          setIsPlaying(false);
          setErrorMsg(
            `Riproduzione non avviata (${err instanceof Error ? err.message : String(err)})`
          );
        });
      }
    };

    const handlePlay = () => {
      pendingAutoplayRef.current = false;
      setIsPlaying(true);
    };

    const handlePause = () => {
      setIsPlaying(false);
      const pos = Math.round((audio.currentTime || 0) * 1000);
      setPositionMs(pos);
      if (loadedTrackIdRef.current) {
        persistPrefs({ lastPositionMs: pos });
      }
    };

    const handleTimeUpdate = () => {
      const pos = Math.round((audio.currentTime || 0) * 1000);
      setPositionMs(pos);
      const now = Date.now();
      if (
        !audio.paused &&
        loadedTrackIdRef.current &&
        now - lastPersistAtRef.current >= POSITION_PERSIST_INTERVAL_MS
      ) {
        lastPersistAtRef.current = now;
        persistPrefs({ lastPositionMs: pos });
      }
    };

    const handleSeeked = () => {
      const pos = Math.round((audio.currentTime || 0) * 1000);
      setPositionMs(pos);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      playNextRef.current(true);
    };

    const handleError = () => {
      if (!audio.src) return;
      pendingAutoplayRef.current = false;
      setIsPlaying(false);
      setErrorMsg(
        "Formato audio non riproducibile da WebView2. Usa Apri con app esterna."
      );
    };

    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("seeked", handleSeeked);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);

    const handleBeforeUnload = () => {
      if (loadedTrackIdRef.current) {
        const pos = Math.round((audio.currentTime || 0) * 1000);
        void invoke("set_local_media_prefs", {
          patch: { lastPositionMs: pos },
        }).catch(() => {});
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("seeked", handleSeeked);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
      audio.pause();
      audio.src = "";
      audioRef.current = null;
    };
  }, [persistPrefs]);

  // Ripristino silenzioso della playlist persistita + listener eventi backend
  useEffect(() => {
    let unlistenUpdate: (() => void) | undefined;
    let unlistenDrag: (() => void) | undefined;
    let unlistenDropped: (() => void) | undefined;

    invoke<LocalMediaStatePayload>("get_local_media_state")
      .then((loaded) => {
        setState(loaded);
        if (audioRef.current) {
          audioRef.current.volume = Math.min(
            1,
            Math.max(0, (loaded.volumePercent ?? 100) / 100)
          );
        }
        if (loaded.items.length > 0) {
          void ensureStreamInfo();
          const active =
            loaded.items.find((it) => it.id === loaded.activeId) ??
            loaded.items[0];
          if (active) {
            setPositionMs(loaded.lastPositionMs || 0);
          }
        }
      })
      .catch(console.error);

    listen<LocalMediaStatePayload>("localmedia:update", (event) => {
      const next = event.payload;
      setState(next);
      const curLoaded = loadedTrackIdRef.current;
      if (curLoaded && !next.items.some((it) => it.id === curLoaded)) {
        const audio = audioRef.current;
        if (audio) {
          audio.pause();
          audio.src = "";
        }
        loadedTrackIdRef.current = null;
        setLoadedTrackId(null);
        pendingAutoplayRef.current = false;
        setIsPlaying(false);
        setPositionMs(0);
        setDurationMs(0);
      }
    }).then((fn) => {
      unlistenUpdate = fn;
    });

    listen<boolean>("localmedia:drag-over", (event) => {
      setIsDragOver(Boolean(event.payload));
    }).then((fn) => {
      unlistenDrag = fn;
    });

    listen<LocalMediaAddResult>("localmedia:dropped", (event) => {
      handleAddResult(event.payload, true);
    }).then((fn) => {
      unlistenDropped = fn;
    });

    return () => {
      if (unlistenUpdate) unlistenUpdate();
      if (unlistenDrag) unlistenDrag();
      if (unlistenDropped) unlistenDropped();
    };
  }, [ensureStreamInfo, handleAddResult]);

  // Campionamento fluido della barra solo quando pannello Media e' aperto e riproduzione attiva
  useEffect(() => {
    if (!tickActive || !isPlaying) return;
    const timer = window.setInterval(() => {
      const audio = audioRef.current;
      if (audio && !audio.paused) {
        setPositionMs(Math.round((audio.currentTime || 0) * 1000));
      }
    }, 120);
    return () => window.clearInterval(timer);
  }, [tickActive, isPlaying]);

  const activeTrack = useMemo(() => {
    if (state.items.length === 0) return null;
    return (
      state.items.find((it) => it.id === state.activeId) ?? state.items[0]
    );
  }, [state.items, state.activeId]);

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

  const syntheticMediaPayload = useMemo<MediaPayload | null>(() => {
    if (!activeTrack) return null;
    const thumb =
      activeTrack.hasCover && streamInfo
        ? buildLocalCoverUrl(streamInfo.baseUrl, streamInfo.token, activeTrack.id)
        : null;
    const posMs = Math.max(0, Math.round(positionMs));
    const durMs = Math.max(0, Math.round(durationMs));
    return {
      appId: "lembo-local",
      appName: "Locale",
      title: activeTrack.title || activeTrack.fileName,
      artist: activeTrack.artist,
      album: activeTrack.album,
      isPlaying,
      positionSec: Math.floor(posMs / 1000),
      durationSec: Math.floor(durMs / 1000),
      positionMs: posMs,
      durationMs: durMs,
      thumbnail: thumb,
    };
  }, [activeTrack, streamInfo, positionMs, durationMs, isPlaying]);

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    const track = activeTrack;
    if (!audio || !track) return;
    if (isPlayingRef.current) {
      audio.pause();
      return;
    }
    if (loadedTrackIdRef.current !== track.id || !audio.src) {
      void loadTrackIntoAudio(track, {
        autoplay: true,
        startPosMs: positionMsRef.current || stateRef.current.lastPositionMs || 0,
      });
      return;
    }
    onBeforeStartRef.current?.();
    setErrorMsg(null);
    audio.play().catch((err) => {
      setIsPlaying(false);
      setErrorMsg(
        `Riproduzione non avviata (${err instanceof Error ? err.message : String(err)})`
      );
    });
  }, [activeTrack, loadTrackIntoAudio]);

  const pauseForOtherSource = useCallback(() => {
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
    }
    pendingAutoplayRef.current = false;
  }, []);

  const stopPlayback = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      if (audio.readyState >= 1) {
        audio.currentTime = 0;
      }
    }
    pendingAutoplayRef.current = false;
    setIsPlaying(false);
    setPositionMs(0);
    persistPrefs({ lastPositionMs: 0 });
  }, [persistPrefs]);

  const nextTrack = useCallback(() => {
    playNextInternal(false);
  }, [playNextInternal]);

  const prevTrack = useCallback(() => {
    const cur = stateRef.current;
    if (cur.items.length === 0) return;
    const curIdx = cur.activeId
      ? cur.items.findIndex((it) => it.id === cur.activeId)
      : 0;
    const action = resolveLocalPrevAction(
      positionMsRef.current,
      cur.items.length,
      curIdx,
      normalizeRepeatMode(cur.repeatMode)
    );
    if (action.type === "restart") {
      const audio = audioRef.current;
      if (audio && audio.readyState >= 1) {
        audio.currentTime = 0;
      }
      setPositionMs(0);
      persistPrefs({ lastPositionMs: 0 });
    } else if (action.type === "track") {
      playTrackById(cur.items[action.index].id, 0);
    }
  }, [persistPrefs, playTrackById]);

  const seekToMs = useCallback(
    (targetMs: number) => {
      const audio = audioRef.current;
      const clamped = Math.max(0, Math.round(targetMs));
      const maxMs = durationMs > 0 ? Math.min(durationMs, clamped) : clamped;
      setPositionMs(maxMs);
      if (audio && audio.readyState >= 1) {
        audio.currentTime = maxMs / 1000;
      } else {
        pendingSeekMsRef.current = maxMs;
      }
      persistPrefs({ lastPositionMs: maxMs });
    },
    [durationMs, persistPrefs]
  );

  const toggleShuffle = useCallback(() => {
    const next = !stateRef.current.shuffle;
    setState((prev) => ({ ...prev, shuffle: next }));
    persistPrefs({ shuffle: next });
  }, [persistPrefs]);

  const cycleRepeat = useCallback(() => {
    const next = cycleRepeatMode(
      normalizeRepeatMode(stateRef.current.repeatMode)
    );
    setState((prev) => ({ ...prev, repeatMode: next }));
    persistPrefs({ repeatMode: next });
  }, [persistPrefs]);

  const pickFiles = useCallback(async () => {
    try {
      const res = await invoke<LocalMediaAddResult>("pick_local_media_files");
      handleAddResult(res, true);
    } catch (err) {
      setErrorMsg(String(err));
    }
  }, [handleAddResult]);

  const pickFolder = useCallback(async () => {
    try {
      const res = await invoke<LocalMediaAddResult>("pick_local_media_folder");
      handleAddResult(res, true);
    } catch (err) {
      setErrorMsg(String(err));
    }
  }, [handleAddResult]);

  const removeTrack = useCallback((id: string) => {
    delete manualLyricsRef.current[id];
    invoke<LocalMediaStatePayload>("remove_local_media_item", { id })
      .then(setState)
      .catch(console.error);
  }, []);

  const clearPlaylist = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = "";
    }
    loadedTrackIdRef.current = null;
    setLoadedTrackId(null);
    lyricsReqIdRef.current += 1;
    lyricsLookupMetaRef.current = null;
    manualLyricsRef.current = {};
    setLyrics(EMPTY_LOCAL_LYRICS);
    pendingAutoplayRef.current = false;
    setIsPlaying(false);
    setPositionMs(0);
    setDurationMs(0);
    setErrorMsg(null);
    setNoticeMsg(null);
    setUnsupportedPath(null);
    invoke<LocalMediaStatePayload>("clear_local_media_playlist")
      .then(setState)
      .catch(console.error);
  }, []);

  const reorderPlaylist = useCallback((orderedIds: string[]) => {
    const currentItems = stateRef.current.items;
    if (orderedIds.length === 0 || currentItems.length <= 1) return;
    const nextItems = applyTrackOrder(currentItems, orderedIds);
    setState((prev) => ({ ...prev, items: nextItems }));
    invoke<LocalMediaStatePayload>("reorder_local_media_playlist", {
      orderedIds,
    })
      .then(setState)
      .catch((err) => {
        console.error(err);
        setState((prev) => ({ ...prev, items: currentItems }));
      });
  }, []);

  const moveTrack = useCallback((id: string, direction: -1 | 1) => {
    const ids = stateRef.current.items.map((it) => it.id);
    const orderedIds = computeReorderIds(ids, id, direction);
    if (orderedIds === ids) return;
    reorderPlaylist(orderedIds);
  }, [reorderPlaylist]);

  const openExternal = useCallback(
    (filePath?: string | null) => {
      const target = filePath ?? activeTrack?.filePath ?? unsupportedPath;
      if (!target) return;
      invoke("open_local_media_external", { filePath: target }).catch(
        console.error
      );
    },
    [activeTrack, unsupportedPath]
  );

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

  const dismissNotice = useCallback(() => {
    setNoticeMsg(null);
    setErrorMsg(null);
    setUnsupportedPath(null);
  }, []);

  const getCoverUrl = useCallback(
    (track: LocalMediaTrack): string | null => {
      if (!track.hasCover || !streamInfo) return null;
      return buildLocalCoverUrl(streamInfo.baseUrl, streamInfo.token, track.id);
    },
    [streamInfo]
  );

  return {
    items: state.items,
    activeTrack,
    activeId: state.activeId,
    shuffle: state.shuffle,
    repeatMode: normalizeRepeatMode(state.repeatMode),
    isPlaying,
    positionMs,
    durationMs,
    isDragOver,
    errorMsg,
    noticeMsg,
    unsupportedPath,
    lyrics,
    syntheticMediaPayload,
    setTickActive,
    setLyricsEnabled,
    retryLyrics,
    playTrackById,
    togglePlayPause,
    pauseForOtherSource,
    stopPlayback,
    nextTrack,
    prevTrack,
    seekToMs,
    toggleShuffle,
    cycleRepeat,
    pickFiles,
    pickFolder,
    removeTrack,
    clearPlaylist,
    reorderPlaylist,
    moveTrack,
    openExternal,
    dismissNotice,
    getCoverUrl,
  };
}

export type LocalMediaController = ReturnType<typeof useLocalMedia>;
