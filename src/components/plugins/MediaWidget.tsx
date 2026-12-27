import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  KaraokeFontSize,
  KaraokeHighlightMode,
  LyricsPayload,
  MediaPayload,
  RadioNowPlayingPayload,
  WebRadioStation,
} from "../../types/plugins";
import type { LocalMediaController } from "../../hooks/useLocalMedia";
import { formatRepeatModeLabel } from "../../utils/localMediaCore";
import { normalizeWheelDeltaY } from "../island/constants";
import { MediaPlayerColumn } from "./media/MediaPlayerColumn";
import { KaraokeStageColumn } from "./media/KaraokeStageColumn";
import { WebRadioColumn } from "./media/WebRadioColumn";
import { LocalQueueColumn } from "./media/LocalQueueColumn";

type MediaViewMode = "player" | "queue" | "radio";
type ActiveSourceMode = "local" | "radio" | "smtc" | "idle";
const VIEW_ORDER: readonly MediaViewMode[] = ["player", "queue", "radio"];
const LAST_MEDIA_VIEW_KEY = "wdi_media_last_view_v1";
const MEDIA_VIEW_WHEEL_THRESHOLD = 20;
const MEDIA_VIEW_WHEEL_COOLDOWN_MS = 300;

const EMPTY_LOCAL_LYRICS: LyricsPayload = {
  trackKey: "",
  status: "idle",
  instrumental: false,
  sourceTitle: null,
  sourceArtist: null,
  lines: [],
};

interface MediaCompactProps {
  media: MediaPayload | null;
}

export const MediaCompact: React.FC<MediaCompactProps> = ({ media }) => {
  if (!media) {
    return (
      <div className="flex items-center gap-1.5 opacity-65">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
        <span className="max-w-[95px] truncate">Idle</span>
      </div>
    );
  }

  return (
    <div className="flex max-w-[145px] min-w-0 items-center gap-1.5">
      {media.thumbnail ? (
        <img
          src={media.thumbnail}
          alt=""
          className="wdi-accent-ring h-3.5 w-3.5 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
      )}

      <span className="truncate font-medium">{media.title}</span>

      <div className="flex h-2.5 shrink-0 items-end gap-[1.5px]">
        {[0.4, 0.9, 0.6].map((base, idx) => (
          <motion.span
            key={idx}
            animate={
              media.isPlaying
                ? { scaleY: [base, 1, 0.35, base] }
                : { scaleY: 0.3 }
            }
            transition={
              media.isPlaying
                ? {
                    repeat: Infinity,
                    duration: 0.8 + idx * 0.15,
                    ease: "easeInOut",
                  }
                : { duration: 0.2 }
            }
            style={{ originY: 1 }}
            className="wdi-accent-bg h-2.5 w-0.5 rounded-full"
          />
        ))}
      </div>
    </div>
  );
};

interface MediaExpandedCardProps {
  media: MediaPayload | null;
  lyrics: LyricsPayload;
  livePositionMs: number;
  showLyrics: boolean;
  karaokeHighlightMode?: KaraokeHighlightMode;
  karaokeFontSize?: KaraokeFontSize;
  lyricsOffsetMs?: number;
  dynamicMediaBackground?: boolean;
  animationsEnabled?: boolean;
  onToggleLyrics: () => void;
  isShuffleActive?: boolean | null;
  onToggleShuffle?: () => void;
  onStopMedia?: () => void;
  onTogglePlayPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeekMs: (positionMs: number) => void;
  onChangeOffsetMs?: (nextOffsetMs: number) => void;
  onRetryLyrics?: (customTitle?: string, customArtist?: string) => void;
  radioStations: WebRadioStation[];
  radioActiveStation: WebRadioStation | null;
  radioIsPlaying: boolean;
  radioIsBuffering: boolean;
  radioError: string | null;
  radioNowPlaying?: RadioNowPlayingPayload | null;
  radioLyrics?: LyricsPayload | null;
  radioLivePositionMs?: number;
  radioIsFinite?: boolean;
  radioPositionMs?: number;
  radioDurationMs?: number;
  radioCanSeek?: boolean;
  onSeekRadioMs?: (positionMs: number) => void;
  onSelectRadioStation: (station: WebRadioStation) => void;
  onTogglePlayPauseRadio?: () => void;
  onSkipRadioStation?: (delta: -1 | 1) => void;
  onShuffleRadioStation?: () => void;
  onSeekRadioLyricsMs?: (positionMs: number) => void;
  onRetryRadioLyrics?: (customTitle?: string, customArtist?: string) => void;
  onStopRadio: () => void;
  localMedia?: LocalMediaController;
}

export const MediaExpandedCard: React.FC<MediaExpandedCardProps> = ({
  media,
  lyrics,
  livePositionMs,
  showLyrics,
  karaokeHighlightMode = "fill",
  karaokeFontSize = "md",
  lyricsOffsetMs = 0,
  dynamicMediaBackground = true,
  animationsEnabled = true,
  onToggleLyrics,
  isShuffleActive = null,
  onToggleShuffle,
  onStopMedia,
  onTogglePlayPause,
  onNext,
  onPrev,
  onSeekMs,
  onChangeOffsetMs,
  onRetryLyrics,
  radioStations,
  radioActiveStation,
  radioIsPlaying,
  radioIsBuffering,
  radioError,
  radioNowPlaying = null,
  radioLyrics = null,
  radioLivePositionMs = 0,
  radioIsFinite = false,
  radioPositionMs = 0,
  radioDurationMs = 0,
  radioCanSeek = false,
  onSeekRadioMs,
  onSelectRadioStation,
  onTogglePlayPauseRadio,
  onSkipRadioStation,
  onShuffleRadioStation,
  onSeekRadioLyricsMs,
  onRetryRadioLyrics,
  onStopRadio,
  localMedia,
}) => {
  const isLocalLive = Boolean(localMedia?.isPlaying);
  const isRadioLive = radioIsPlaying || radioIsBuffering;
  const isMediaLive = Boolean(media?.isPlaying);
  const hasLocalTrack = Boolean(localMedia?.activeTrack);

  const [preferredSource, setPreferredSource] = useState<
    "local" | "radio" | "smtc" | null
  >(null);
  const [sourceMenuOpen, setSourceMenuOpen] = useState<boolean>(false);
  const sourceMenuRef = useRef<HTMLDivElement | null>(null);

  const [activeView, setActiveView] = useState<MediaViewMode>(() => {
    if (isLocalLive || isRadioLive || isMediaLive) return "player";
    try {
      const saved = localStorage.getItem(LAST_MEDIA_VIEW_KEY);
      if (saved === "radio" || saved === "queue") return saved;
      return "player";
    } catch {
      return "player";
    }
  });

  // Quando parte una sorgente esterna o locale torna alla vista Player (con pausa reciproca)
  const prevMediaLiveRef = useRef(isMediaLive);
  const prevLocalLiveRef = useRef(isLocalLive);
  useEffect(() => {
    const wasMedia = prevMediaLiveRef.current;
    prevMediaLiveRef.current = isMediaLive;
    if (!wasMedia && isMediaLive) {
      localMedia?.pauseForOtherSource();
      setPreferredSource("smtc");
      setActiveView("player");
    }
  }, [isMediaLive, localMedia]);

  useEffect(() => {
    const wasLocal = prevLocalLiveRef.current;
    prevLocalLiveRef.current = isLocalLive;
    if (!wasLocal && isLocalLive) {
      setPreferredSource("local");
      setActiveView("player");
    }
  }, [isLocalLive]);

  // Chiude il menu Sorgente cliccando fuori o premendo Esc
  useEffect(() => {
    if (!sourceMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        sourceMenuRef.current &&
        !sourceMenuRef.current.contains(e.target as Node)
      ) {
        setSourceMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSourceMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [sourceMenuOpen]);

  const activeSource: ActiveSourceMode = useMemo(() => {
    if (isLocalLive) return "local";
    if (isRadioLive) return "radio";
    if (isMediaLive) return "smtc";
    if (preferredSource === "local" && hasLocalTrack) return "local";
    if (preferredSource === "radio" && radioActiveStation) return "radio";
    if (preferredSource === "smtc" && media) return "smtc";
    if (hasLocalTrack) return "local";
    if (radioActiveStation) return "radio";
    if (media) return "smtc";
    return "idle";
  }, [
    isLocalLive,
    isRadioLive,
    isMediaLive,
    preferredSource,
    hasLocalTrack,
    radioActiveStation,
    media,
  ]);

  const showLocalInPlayer = activeSource === "local" && Boolean(localMedia);
  const showRadioInPlayer = activeSource === "radio" && Boolean(radioActiveStation);

  const wheelAccumRef = useRef<number>(0);
  const wheelCooldownUntilRef = useRef<number>(0);
  const wheelResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
    };
  }, []);

  const switchView = (next: MediaViewMode) => {
    setActiveView(next);
    setSourceMenuOpen(false);
    try {
      localStorage.setItem(LAST_MEDIA_VIEW_KEY, next);
    } catch {
      // Ignora errori storage in ambienti ristretti
    }
  };

  const handlePillWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const scale = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 360 : 1;
    const dx = e.deltaX * scale;
    const dy = normalizeWheelDeltaY(e);
    const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    if (delta === 0) return;

    e.stopPropagation();

    const nowMs = Date.now();
    if (nowMs < wheelCooldownUntilRef.current) {
      return;
    }

    if (
      (wheelAccumRef.current > 0 && delta < 0) ||
      (wheelAccumRef.current < 0 && delta > 0)
    ) {
      wheelAccumRef.current = 0;
    }

    wheelAccumRef.current += delta;
    if (wheelResetTimerRef.current !== null) {
      window.clearTimeout(wheelResetTimerRef.current);
    }
    wheelResetTimerRef.current = window.setTimeout(() => {
      wheelAccumRef.current = 0;
      wheelResetTimerRef.current = null;
    }, 160);

    if (Math.abs(wheelAccumRef.current) >= MEDIA_VIEW_WHEEL_THRESHOLD) {
      const dir = wheelAccumRef.current > 0 ? 1 : -1;
      wheelAccumRef.current = 0;
      wheelCooldownUntilRef.current = nowMs + MEDIA_VIEW_WHEEL_COOLDOWN_MS;
      const idx = VIEW_ORDER.indexOf(activeView);
      const nextIdx = (idx + dir + VIEW_ORDER.length) % VIEW_ORDER.length;
      switchView(VIEW_ORDER[nextIdx]);
    }
  };

  const activeMediaForColumn = showLocalInPlayer
    ? localMedia?.syntheticMediaPayload ?? null
    : media;
  const activePositionMsForColumn = showLocalInPlayer
    ? localMedia?.positionMs ?? 0
    : livePositionMs;

  const durationMs = activeMediaForColumn
    ? activeMediaForColumn.durationMs > 0
      ? activeMediaForColumn.durationMs
      : activeMediaForColumn.durationSec * 1000
    : 0;

  const clampedPosMs =
    durationMs > 0
      ? Math.min(durationMs, Math.max(0, activePositionMsForColumn))
      : Math.max(0, activePositionMsForColumn);

  const effectivePosMs = Math.max(0, clampedPosMs + lyricsOffsetMs);
  const elapsedSec = Math.floor(clampedPosMs / 1000);
  const remainingSec =
    durationMs > 0
      ? Math.max(0, Math.ceil((durationMs - clampedPosMs) / 1000))
      : 0;
  const progressPct =
    durationMs > 0 ? Math.min(100, (clampedPosMs / durationMs) * 100) : 0;

  const leftCardTitle =
    showRadioInPlayer && radioActiveStation
      ? radioNowPlaying?.title?.trim() || radioActiveStation.name
      : activeMediaForColumn
      ? activeMediaForColumn.title
      : "Nessun brano";

  const subtitleText = useMemo(() => {
    if (showRadioInPlayer && radioActiveStation) {
      if (radioNowPlaying?.title?.trim()) {
        const artistPart = (radioNowPlaying.artist ?? "").trim();
        return artistPart
          ? `${artistPart} · ${radioActiveStation.name}`
          : radioActiveStation.name;
      }
      if (radioIsBuffering) return "Connessione allo stream…";
      if (radioNowPlaying?.icyName?.trim()) return radioNowPlaying.icyName.trim();
      if (radioIsFinite) return radioIsPlaying ? "Notiziario on-demand" : "In pausa";
      return radioIsPlaying ? "" : "In pausa";
    }
    if (!activeMediaForColumn) {
      return "Trascina file audio o scegli una sorgente";
    }
    const parts = [activeMediaForColumn.artist, activeMediaForColumn.album]
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts.join(" · ");
    return activeMediaForColumn.appName || "Sconosciuto";
  }, [
    showRadioInPlayer,
    radioActiveStation,
    radioNowPlaying,
    radioIsBuffering,
    radioIsFinite,
    radioIsPlaying,
    activeMediaForColumn,
  ]);

  const sourceChipLabel =
    activeSource === "local"
      ? "Locale"
      : activeSource === "radio"
      ? "Radio"
      : activeSource === "smtc"
      ? media?.appName || "SMTC"
      : "Sorgente";

  const hasLocalAlert = Boolean(localMedia?.errorMsg || localMedia?.noticeMsg);

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="relative flex flex-col gap-1.5"
    >
      <div className="relative h-54 min-h-0 w-full">
        {activeView === "radio" ? (
          <WebRadioColumn
            radioStations={radioStations}
            radioActiveStation={radioActiveStation}
            radioIsPlaying={radioIsPlaying}
            radioIsBuffering={radioIsBuffering}
            radioError={radioError}
            radioNowPlaying={radioNowPlaying}
            onSelectRadioStation={(station) => {
              setPreferredSource("radio");
              onSelectRadioStation(station);
            }}
            onStopRadio={onStopRadio}
          />
        ) : activeView === "queue" && localMedia ? (
          <LocalQueueColumn
            items={localMedia.items}
            activeTrackId={localMedia.activeTrack?.id ?? null}
            isPlaying={localMedia.isPlaying}
            shuffle={localMedia.shuffle}
            repeatMode={localMedia.repeatMode}
            errorMsg={localMedia.errorMsg}
            noticeMsg={localMedia.noticeMsg}
            unsupportedPath={localMedia.unsupportedPath}
            getCoverUrl={localMedia.getCoverUrl}
            onPlayTrack={(id) => {
              setPreferredSource("local");
              localMedia.playTrackById(id, 0);
            }}
            onPickFiles={() => {
              setPreferredSource("local");
              void localMedia.pickFiles();
            }}
            onPickFolder={() => {
              setPreferredSource("local");
              void localMedia.pickFolder();
            }}
            onToggleShuffle={localMedia.toggleShuffle}
            onCycleRepeat={localMedia.cycleRepeat}
            onMoveTrack={localMedia.moveTrack}
            onRemoveTrack={localMedia.removeTrack}
            onClearPlaylist={localMedia.clearPlaylist}
            onOpenExternal={localMedia.openExternal}
            onDismissNotice={localMedia.dismissNotice}
          />
        ) : (
          <div
            className={`grid h-full min-h-0 items-stretch gap-2.5 ${
              showLyrics ? "grid-cols-2" : "grid-cols-1"
            }`}
          >
            <MediaPlayerColumn
              media={activeMediaForColumn}
              leftCardTitle={leftCardTitle}
              subtitleText={subtitleText}
              durationMs={durationMs}
              elapsedSec={elapsedSec}
              remainingSec={remainingSec}
              progressPct={progressPct}
              showLyrics={showLyrics}
              dynamicMediaBackground={dynamicMediaBackground}
              animationsEnabled={animationsEnabled}
              isRadioMode={showRadioInPlayer}
              radioStation={showRadioInPlayer ? radioActiveStation : null}
              radioIsPlaying={radioIsPlaying}
              radioIsBuffering={radioIsBuffering}
              radioNowPlaying={radioNowPlaying}
              radioError={radioError}
              radioIsFinite={showRadioInPlayer && radioIsFinite}
              radioPositionMs={radioPositionMs}
              radioDurationMs={radioDurationMs}
              radioCanSeek={showRadioInPlayer && radioCanSeek}
              onSeekRadioMs={onSeekRadioMs}
              isShuffleActive={
                showLocalInPlayer ? localMedia?.shuffle ?? false : isShuffleActive
              }
              canShuffleRadio={radioStations.length >= 2}
              onToggleShuffle={
                showLocalInPlayer ? localMedia?.toggleShuffle : onToggleShuffle
              }
              onShuffleRadio={onShuffleRadioStation}
              onStop={showLocalInPlayer ? localMedia?.stopPlayback : onStopMedia}
              onStopRadio={onStopRadio}
              onToggleLyrics={onToggleLyrics}
              onTogglePlayPause={
                showLocalInPlayer && localMedia
                  ? localMedia.togglePlayPause
                  : showRadioInPlayer && onTogglePlayPauseRadio
                  ? () => {
                      if (!isRadioLive) localMedia?.pauseForOtherSource();
                      onTogglePlayPauseRadio();
                    }
                  : () => {
                      if (!isMediaLive) localMedia?.pauseForOtherSource();
                      onTogglePlayPause();
                    }
              }
              onNext={
                showLocalInPlayer && localMedia
                  ? localMedia.nextTrack
                  : showRadioInPlayer &&
                    radioIsFinite &&
                    radioCanSeek &&
                    onSeekRadioMs
                  ? () =>
                      onSeekRadioMs(
                        radioDurationMs > 0
                          ? Math.min(radioDurationMs, radioPositionMs + 10_000)
                          : radioPositionMs + 10_000
                      )
                  : showRadioInPlayer && onSkipRadioStation
                  ? () => onSkipRadioStation(1)
                  : onNext
              }
              onPrev={
                showLocalInPlayer && localMedia
                  ? localMedia.prevTrack
                  : showRadioInPlayer &&
                    radioIsFinite &&
                    radioCanSeek &&
                    onSeekRadioMs
                  ? () => onSeekRadioMs(Math.max(0, radioPositionMs - 10_000))
                  : showRadioInPlayer && onSkipRadioStation
                  ? () => onSkipRadioStation(-1)
                  : onPrev
              }
              onSeekMs={
                showLocalInPlayer && localMedia ? localMedia.seekToMs : onSeekMs
              }
            />

            {showLyrics && (
              <KaraokeStageColumn
                media={showLocalInPlayer ? null : media}
                showingRadioInLeftCard={showRadioInPlayer}
                activeLyrics={
                  showLocalInPlayer
                    ? EMPTY_LOCAL_LYRICS
                    : showRadioInPlayer && radioLyrics
                    ? radioLyrics
                    : lyrics
                }
                effectivePosMs={
                  showLocalInPlayer
                    ? 0
                    : showRadioInPlayer
                    ? radioLivePositionMs
                    : effectivePosMs
                }
                durationMs={
                  showLocalInPlayer || showRadioInPlayer ? 0 : durationMs
                }
                lyricsOffsetMs={lyricsOffsetMs}
                karaokeHighlightMode={karaokeHighlightMode}
                karaokeFontSize={karaokeFontSize}
                dynamicMediaBackground={dynamicMediaBackground}
                hasKaraokeTarget={
                  showLocalInPlayer
                    ? false
                    : showRadioInPlayer
                    ? Boolean(radioActiveStation)
                    : Boolean(media)
                }
                canSeekKaraokeLine={
                  !showLocalInPlayer && !showRadioInPlayer && durationMs > 0
                }
                radioActiveStation={showRadioInPlayer ? radioActiveStation : null}
                radioIsPlaying={showRadioInPlayer && radioIsPlaying}
                radioIsBuffering={showRadioInPlayer && radioIsBuffering}
                radioNowPlaying={showRadioInPlayer ? radioNowPlaying : null}
                radioLivePositionMs={showRadioInPlayer ? radioLivePositionMs : 0}
                onSeekMs={onSeekMs}
                onChangeOffsetMs={onChangeOffsetMs}
                onSeekRadioLyricsMs={
                  showRadioInPlayer ? onSeekRadioLyricsMs : undefined
                }
                activeRetryHandler={
                  showLocalInPlayer
                    ? undefined
                    : showRadioInPlayer
                    ? onRetryRadioLyrics
                    : onRetryLyrics
                }
              />
            )}
          </div>
        )}

        {/* Overlay visivo Drag & Drop file o cartelle audio */}
        {localMedia?.isDragOver && (
          <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-sky-500/75 bg-white/82 backdrop-blur-xs dark:bg-zinc-950/82">
            <div className="text-xs font-bold text-sky-700 dark:text-sky-300">
              Rilascia file o cartelle audio
            </div>
            <div className="text-[10px] opacity-70">
              Verranno aggiunti alla coda locale e avviati nel player
            </div>
          </div>
        )}
      </div>

      {/* Barra inferiore: menu Sorgente · pill-and-dot (Player | Coda | Web Radio) · azione rapida */}
      <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-0.5">
        <div ref={sourceMenuRef} className="relative flex items-center justify-start">
          {localMedia && (
            <>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={sourceMenuOpen}
                onClick={() => setSourceMenuOpen((prev) => !prev)}
                title="Scegli sorgente o apri media locali"
                className="flex h-4.5 max-w-30 items-center gap-1 rounded-full bg-black/5 px-2 text-[9.5px] font-semibold opacity-75 transition hover:bg-black/10 hover:opacity-100 dark:bg-white/8 dark:hover:bg-white/14 cursor-pointer"
              >
                <span className="truncate">{sourceChipLabel}</span>
                <span aria-hidden="true" className="text-[8px] opacity-75">
                  ▾
                </span>
              </button>

              {sourceMenuOpen && (
                <div
                  role="menu"
                  className="absolute bottom-6 left-0 z-40 w-48 space-y-0.5 rounded-xl border border-black/10 bg-white/95 p-1 shadow-xl backdrop-blur-md dark:border-white/12 dark:bg-zinc-900/95"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSourceMenuOpen(false);
                      setPreferredSource("local");
                      void localMedia.pickFiles();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-[10.5px] font-medium hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <span>Apri file audio…</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSourceMenuOpen(false);
                      setPreferredSource("local");
                      void localMedia.pickFolder();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-[10.5px] font-medium hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <span>Apri cartella…</span>
                  </button>

                  <div className="my-0.5 h-px bg-black/8 dark:bg-white/10" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => switchView("queue")}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-[10.5px] font-medium hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <span>Coda locale</span>
                    <span className="text-[9.5px] tabular-nums opacity-60">
                      {localMedia.items.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => switchView("radio")}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-[10.5px] font-medium hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <span>Web Radio</span>
                    <span className="text-[9.5px] tabular-nums opacity-60">
                      {radioStations.length}
                    </span>
                  </button>

                  {localMedia.items.length > 0 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        localMedia.cycleRepeat();
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-[10.5px] font-medium hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <span>Ripetizione</span>
                      <span className="text-[9.5px] opacity-65">
                        {formatRepeatModeLabel(localMedia.repeatMode)}
                      </span>
                    </button>
                  )}

                  {(localMedia.activeTrack || localMedia.unsupportedPath) && (
                    <>
                      <div className="my-0.5 h-px bg-black/8 dark:bg-white/10" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSourceMenuOpen(false);
                          localMedia.openExternal(
                            localMedia.unsupportedPath ??
                              localMedia.activeTrack?.filePath
                          );
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-[10.5px] font-medium hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <span>Apri con app esterna</span>
                        <span className="text-[9.5px] opacity-60">↗</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Indicatori pill-and-dot inferiori: Player | Coda | Web Radio (clic o rotellina mouse) */}
        <div
          role="tablist"
          aria-label="Modalità Media Player"
          title="Scorri con la rotellina o clicca per cambiare sezione (Player / Coda / Web Radio)"
          onWheel={handlePillWheel}
          className="flex w-fit items-center justify-center gap-1 px-2"
        >
          {(localMedia ? VIEW_ORDER : (["player", "radio"] as const)).map(
            (view) => {
              const isActive = activeView === view;
              const isRadioDotLive =
                view === "radio" && isRadioLive && !isActive;
              const isLocalDotLive =
                view === "queue" && isLocalLive && !isActive;
              const label =
                view === "player"
                  ? "Player"
                  : view === "queue"
                  ? "Coda locale"
                  : "Web Radio";
              return (
                <button
                  key={view}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={label}
                  title={label}
                  onClick={() => switchView(view)}
                  className="flex h-4 items-center justify-center px-0.5 cursor-pointer"
                >
                  <span
                    className={`block h-1.5 rounded-full ${
                      animationsEnabled
                        ? "transition-all duration-200 ease-out"
                        : ""
                    } ${
                      isActive
                        ? "w-6 wdi-accent-bg"
                        : isRadioDotLive
                        ? "w-1.5 animate-pulse bg-rose-500"
                        : isLocalDotLive
                        ? "w-1.5 animate-pulse bg-emerald-500"
                        : "w-1.5 bg-black/22 hover:bg-black/40 dark:bg-white/28 dark:hover:bg-white/50"
                    }`}
                  />
                </button>
              );
            }
          )}
        </div>

        <div className="flex items-center justify-end gap-1">
          {localMedia && hasLocalAlert && (
            <button
              type="button"
              onClick={() => switchView("queue")}
              title={localMedia.errorMsg || localMedia.noticeMsg || "Avviso coda locale"}
              aria-label="Mostra avviso coda locale"
              className={`h-2 w-2 rounded-full cursor-pointer ${
                localMedia.errorMsg ? "bg-rose-500" : "bg-amber-500"
              }`}
            />
          )}
          {localMedia && (
            <button
              type="button"
              onClick={() => {
                setPreferredSource("local");
                void localMedia.pickFiles();
              }}
              title="Apri file audio locali"
              aria-label="Apri file audio locali"
              className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-black/5 text-[11px] font-bold leading-none opacity-70 transition hover:bg-black/10 hover:opacity-100 dark:bg-white/8 dark:hover:bg-white/14 cursor-pointer"
            >
              +
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
