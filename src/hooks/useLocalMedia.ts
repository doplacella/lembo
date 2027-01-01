import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  LocalMediaAddResult,
  LocalMediaRepeatMode,
  LocalMediaStatePayload,
  LocalMediaStreamInfo,
  LocalMediaTrack,
  MediaPayload,
} from "../types/plugins";
import {
  buildLocalCoverUrl,
  buildLocalStreamUrl,
  cycleRepeatMode,
  normalizeRepeatMode,
  pickNextTrackIndex,
  resolveLocalPrevAction,
} from "../utils/localMediaCore";
import {
  EMPTY_LOCAL_MEDIA_STATE,
  POSITION_PERSIST_INTERVAL_MS,
  applyTrackOrder,
} from "./media/localMediaHelpers";
import { useLocalMediaLyrics } from "./media/useLocalMediaLyrics";

export function useLocalMedia(options?: {
  onBeforeStartPlayback?: () => void;
  enabled?: boolean;
}) {
  const enabled = options?.enabled ?? true;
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
  const [tickActive, setTickActive] = useState<boolean>(false);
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
            if (
              !loadedTrackIdRef.current ||
              (err instanceof DOMException && err.name === "AbortError")
            ) {
              return;
            }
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
        setNoticeMsg(
          res.firstUnsupportedPath
            ? `${res.skippedCount} file non supportato dal player interno (es. video/WMA).`
            : `${res.skippedCount} elemento non supportato saltato.`
        );
      } else if (res.addedIds.length > 0) {
        setNoticeMsg(null);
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

  // Inizializzazione singolo elemento <audio> dedicato (solo se modulo abilitato)
  useEffect(() => {
    if (!enabled) {
      setIsPlaying(false);
      return;
    }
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
          if (
            !loadedTrackIdRef.current ||
            (err instanceof DOMException && err.name === "AbortError")
          ) {
            return;
          }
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
      if (
        !loadedTrackIdRef.current ||
        !audio.getAttribute("src") ||
        !audio.error ||
        audio.error.code === MediaError.MEDIA_ERR_ABORTED
      ) {
        return;
      }
      pendingAutoplayRef.current = false;
      setIsPlaying(false);
      setErrorMsg("Formato audio non supportato dal player interno.");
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
      loadedTrackIdRef.current = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
    };
  }, [enabled, persistPrefs]);

  // Ripristino silenzioso della playlist persistita + listener eventi backend (solo se modulo abilitato)
  useEffect(() => {
    if (!enabled) return;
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
        loadedTrackIdRef.current = null;
        const audio = audioRef.current;
        if (audio) {
          audio.pause();
          audio.removeAttribute("src");
          audio.load();
        }
        setLoadedTrackId(null);
        pendingSeekMsRef.current = null;
        pendingAutoplayRef.current = false;
        setIsPlaying(false);
        setPositionMs(0);
        setDurationMs(0);
        setErrorMsg(null);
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
  }, [enabled, ensureStreamInfo, handleAddResult]);

  // Campionamento fluido della barra solo quando pannello Media e' aperto e riproduzione attiva
  useEffect(() => {
    if (!tickActive || !isPlaying) return;
    const timer = window.setInterval(() => {
      const audio = audioRef.current;
      if (audio && !audio.paused) {
        setPositionMs(Math.round((audio.currentTime || 0) * 1000));
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [tickActive, isPlaying]);

  const activeTrack = useMemo(() => {
    if (state.items.length === 0) return null;
    return (
      state.items.find((it) => it.id === state.activeId) ?? state.items[0]
    );
  }, [state.items, state.activeId]);

  const {
    lyrics,
    setLyricsEnabled,
    retryLyrics,
    forgetManualLyrics,
    resetLyrics,
  } = useLocalMediaLyrics({
    activeTrack,
    loadedTrackId,
    loadedTrackIdRef,
    pendingAutoplayRef,
    durationMs,
    isPlaying,
    tickActive,
  });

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
    if (loadedTrackIdRef.current !== track.id || !audio.getAttribute("src")) {
      void loadTrackIntoAudio(track, {
        autoplay: true,
        startPosMs: positionMsRef.current || stateRef.current.lastPositionMs || 0,
      });
      return;
    }
    onBeforeStartRef.current?.();
    setErrorMsg(null);
    audio.play().catch((err) => {
      if (
        !loadedTrackIdRef.current ||
        (err instanceof DOMException && err.name === "AbortError")
      ) {
        return;
      }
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
    forgetManualLyrics(id);
    invoke<LocalMediaStatePayload>("remove_local_media_item", { id })
      .then(setState)
      .catch(console.error);
  }, [forgetManualLyrics]);

  const clearPlaylist = useCallback(() => {
    loadedTrackIdRef.current = null;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    setLoadedTrackId(null);
    pendingSeekMsRef.current = null;
    resetLyrics();
    pendingAutoplayRef.current = false;
    setIsPlaying(false);
    setPositionMs(0);
    setDurationMs(0);
    setErrorMsg(null);
    setNoticeMsg(null);
    invoke<LocalMediaStatePayload>("clear_local_media_playlist")
      .then(setState)
      .catch(console.error);
  }, [resetLyrics]);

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


  const dismissNotice = useCallback(() => {
    setNoticeMsg(null);
    setErrorMsg(null);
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
    dismissNotice,
    getCoverUrl,
  };
}

export type LocalMediaController = ReturnType<typeof useLocalMedia>;
