import React, { useCallback, useEffect, useState } from "react";
import {
  LocalMediaRepeatMode,
  MediaPayload,
  RadioNowPlayingPayload,
  WebRadioStation,
} from "../../../types/plugins";
import { formatRepeatModeLabel } from "../../../utils/localMediaCore";
import { StationIcon } from "../../StationIcon";
import { useCoverAccent, useIsDarkSurface } from "../../../hooks/useCoverAccent";
import { hexToAccentGlow } from "../../../utils/mediaAccentCore";
import {
  computeFiniteAudioProgress,
  resolveFiniteSeekTargetSec,
} from "../../../utils/newsCore";
import { WavyProgressBar } from "./WavyProgressBar";
import { formatTime } from "./mediaUtils";

interface MediaAmbientBackdropProps {
  dynamicMediaBackground: boolean;
  isRadioMode: boolean;
  radioAccentHex?: string | null;
  prevArtSrc: string | null;
  curArtSrc: string | null;
  activeArtSrc: string | null;
  artFadeIn: boolean;
  ambientFailed: boolean;
  isPlayingLive: boolean;
  animationsEnabled: boolean;
  onAmbientError: () => void;
}

const MediaAmbientBackdrop: React.FC<MediaAmbientBackdropProps> = React.memo(
  ({
    dynamicMediaBackground,
    isRadioMode,
    radioAccentHex,
    prevArtSrc,
    curArtSrc,
    activeArtSrc,
    artFadeIn,
    ambientFailed,
    isPlayingLive,
    animationsEnabled,
    onAmbientError,
  }) => {
    if (dynamicMediaBackground) {
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
        >
          {isRadioMode && radioAccentHex && (
            <div
              style={{
                background: `radial-gradient(circle at 20% 20%, ${radioAccentHex}38, transparent 62%)`,
              }}
              className="absolute inset-0"
            />
          )}
          {prevArtSrc && (
            <img
              src={prevArtSrc}
              alt=""
              referrerPolicy="no-referrer"
              className={`absolute inset-0 h-full w-full scale-125 object-cover blur-2xl saturate-150 transition-opacity duration-700 ${
                artFadeIn ? "opacity-0" : "opacity-55 dark:opacity-50"
              }`}
            />
          )}
          {curArtSrc && !ambientFailed && (
            <img
              src={curArtSrc}
              alt=""
              referrerPolicy="no-referrer"
              onError={onAmbientError}
              className={`absolute inset-0 h-full w-full object-cover blur-2xl saturate-150 transition-opacity duration-700 ${
                artFadeIn ? "opacity-60 dark:opacity-55" : "opacity-0"
              } ${
                isPlayingLive && animationsEnabled
                  ? "wdi-cover-breathe"
                  : "scale-124"
              }`}
            />
          )}
          <div className="absolute inset-0 bg-linear-to-b from-white/74 via-white/58 to-white/80 dark:from-zinc-950/70 dark:via-zinc-950/54 dark:to-zinc-950/78" />
        </div>
      );
    }

    if (activeArtSrc && !ambientFailed) {
      return (
        <img
          src={activeArtSrc}
          alt=""
          aria-hidden="true"
          onError={onAmbientError}
          className="pointer-events-none absolute -right-5 -top-6 h-32 w-32 rounded-full object-cover opacity-15 blur-2xl dark:opacity-20"
        />
      );
    }

    return null;
  }
);

MediaAmbientBackdrop.displayName = "MediaAmbientBackdrop";

interface MediaPlayerColumnProps {
  media: MediaPayload | null;
  leftCardTitle: string;
  subtitleText: string;
  durationMs: number;
  elapsedSec: number;
  remainingSec: number;
  progressPct: number;
  showLyrics?: boolean;
  dynamicMediaBackground?: boolean;
  animationsEnabled?: boolean;
  isRadioMode?: boolean;
  radioStation?: WebRadioStation | null;
  radioIsPlaying?: boolean;
  radioIsBuffering?: boolean;
  radioNowPlaying?: RadioNowPlayingPayload | null;
  radioError?: string | null;
  radioIsFinite?: boolean;
  radioPositionMs?: number;
  radioDurationMs?: number;
  radioCanSeek?: boolean;
  isShuffleActive?: boolean | null;
  canShuffleRadio?: boolean;
  onToggleShuffle?: () => void;
  onShuffleRadio?: () => void;
  repeatMode?: LocalMediaRepeatMode;
  onCycleRepeat?: () => void;
  onStop?: () => void;
  onSeekRadioMs?: (positionMs: number) => void;
  onStopRadio?: () => void;
  onToggleLyrics?: () => void;
  onTogglePlayPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeekMs: (positionMs: number) => void;
  hideAmbientBackdrop?: boolean;
  transparentSurface?: boolean;
  accentColorOverride?: string | null;
}

export const MediaPlayerColumn: React.FC<MediaPlayerColumnProps> = ({
  media,
  leftCardTitle,
  subtitleText,
  durationMs,
  elapsedSec,
  remainingSec,
  progressPct,
  dynamicMediaBackground = true,
  animationsEnabled = true,
  isRadioMode = false,
  radioStation = null,
  radioIsPlaying = false,
  radioIsBuffering = false,
  radioNowPlaying = null,
  radioError = null,
  radioIsFinite = false,
  radioPositionMs = 0,
  radioDurationMs = 0,
  radioCanSeek = false,
  isShuffleActive = null,
  canShuffleRadio = false,
  onToggleShuffle,
  onShuffleRadio,
  repeatMode = "off",
  onCycleRepeat,
  onStop,
  onSeekRadioMs,
  onStopRadio,
  onTogglePlayPause,
  onNext,
  onPrev,
  onSeekMs,
  hideAmbientBackdrop = false,
  transparentSurface = false,
  accentColorOverride,
}) => {
  const isFiniteBulletin = Boolean(isRadioMode && radioStation && radioIsFinite);
  const finiteProgress = computeFiniteAudioProgress(
    radioPositionMs,
    radioDurationMs
  );
  const canSeekFinite = Boolean(
    isFiniteBulletin && radioCanSeek && onSeekRadioMs && radioDurationMs > 0
  );

  const [scrubRatio, setScrubRatio] = useState<number | null>(null);

  const trackKey = isRadioMode
    ? `radio:${radioStation?.id ?? ""}:${isFiniteBulletin ? "gr" : "live"}`
    : `smtc:${media?.appId ?? ""}:${media?.title ?? ""}:${media?.artist ?? ""}:${media?.album ?? ""}`;

  useEffect(() => {
    setScrubRatio(null);
  }, [trackKey]);

  const handleTimelineSeekRatio = (ratio: number) => {
    if (isRadioMode || !media || durationMs <= 0) return;
    const clamped = Math.min(1, Math.max(0, ratio));
    onSeekMs(clamped * durationMs);
  };

  const handleTimelineKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isRadioMode || !media || durationMs <= 0) return;
    const exactMs =
      progressPct > 0 ? (progressPct / 100) * durationMs : elapsedSec * 1000;
    const currentMs = Math.min(durationMs, Math.max(0, exactMs));
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onSeekMs(Math.max(0, currentMs - 5_000));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onSeekMs(Math.min(durationMs, currentMs + 5_000));
    } else if (e.key === "Home") {
      e.preventDefault();
      onSeekMs(0);
    } else if (e.key === "End") {
      e.preventDefault();
      onSeekMs(durationMs);
    }
  };

  const handleFiniteTimelineSeekRatio = (ratio: number) => {
    if (!canSeekFinite || !onSeekRadioMs || radioDurationMs <= 0) return;
    const targetSec = resolveFiniteSeekTargetSec(ratio, radioDurationMs / 1000);
    if (targetSec !== null) {
      onSeekRadioMs(targetSec * 1000);
    }
  };

  const handleFiniteTimelineKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>
  ) => {
    if (!canSeekFinite || !onSeekRadioMs || radioDurationMs <= 0) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onSeekRadioMs(Math.max(0, finiteProgress.clampedPosMs - 10_000));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onSeekRadioMs(
        Math.min(radioDurationMs, finiteProgress.clampedPosMs + 10_000)
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      onSeekRadioMs(0);
    } else if (e.key === "End") {
      e.preventDefault();
      onSeekRadioMs(radioDurationMs);
    }
  };

  const displayedFinitePosMs =
    scrubRatio !== null && canSeekFinite && radioDurationMs > 0
      ? scrubRatio * radioDurationMs
      : radioPositionMs;
  const displayedFinite = computeFiniteAudioProgress(
    displayedFinitePosMs,
    radioDurationMs
  );
  const displayedSmtcElapsedSec =
    scrubRatio !== null && !isRadioMode && durationMs > 0
      ? Math.floor((scrubRatio * durationMs) / 1000)
      : elapsedSec;
  const displayedSmtcRemainingSec =
    scrubRatio !== null && !isRadioMode && durationMs > 0
      ? Math.max(0, Math.ceil(((1 - scrubRatio) * durationMs) / 1000))
      : remainingSec;
  const displayedSmtcProgressPct =
    scrubRatio !== null && !isRadioMode && durationMs > 0
      ? Math.min(100, Math.max(0, scrubRatio * 100))
      : progressPct;
  const handleAmbientError = useCallback(() => setAmbientFailed(true), []);

  const activeArtSrc = isRadioMode
    ? radioStation?.iconUrl?.trim() || null
    : media?.thumbnail || null;
  const [prevArtSrc, setPrevArtSrc] = useState<string | null>(null);
  const [curArtSrc, setCurArtSrc] = useState<string | null>(activeArtSrc);
  const [artFadeIn, setArtFadeIn] = useState<boolean>(true);
  const [ambientFailed, setAmbientFailed] = useState<boolean>(false);
  const [heroFailed, setHeroFailed] = useState<boolean>(false);
  const [rootEl, setRootEl] = useState<HTMLDivElement | null>(null);
  const isDarkSurface = useIsDarkSurface(rootEl);
  const useExternalAccent = accentColorOverride !== undefined;
  const coverAccentPair = useCoverAccent(
    ambientFailed || useExternalAccent ? null : activeArtSrc
  );
  const adaptiveCoverHex = useExternalAccent
    ? accentColorOverride
    : coverAccentPair
    ? isDarkSurface
      ? coverAccentPair.dark
      : coverAccentPair.light
    : null;
  const trackAccentColor = !isRadioMode ? adaptiveCoverHex : null;
  const coverGlowHex = isRadioMode
    ? radioStation?.accentHex?.trim() || adaptiveCoverHex
    : adaptiveCoverHex;

  useEffect(() => {
    setAmbientFailed(false);
    setHeroFailed(false);
    if (activeArtSrc === curArtSrc) return;
    setPrevArtSrc(curArtSrc);
    setCurArtSrc(activeArtSrc);
    setArtFadeIn(false);
    const raf = window.requestAnimationFrame(() => setArtFadeIn(true));
    const timer = window.setTimeout(() => setPrevArtSrc(null), 700);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [activeArtSrc, curArtSrc]);

  const isPlayingLive = isRadioMode ? radioIsPlaying : Boolean(media?.isPlaying);
  const canControl = isRadioMode ? Boolean(radioStation) : Boolean(media);
  const radioLiveOrWait = radioIsPlaying || radioIsBuffering;
  const canShuffleControl = isRadioMode
    ? !isFiniteBulletin && Boolean(onShuffleRadio) && canShuffleRadio
    : canControl && Boolean(onToggleShuffle);
  const canStopControl = isRadioMode
    ? canControl && Boolean(onStopRadio)
    : canControl && Boolean(onStop);
  const isShuffleOn = !isRadioMode && Boolean(isShuffleActive);
  const canRepeatControl = !isRadioMode && canControl && Boolean(onCycleRepeat);
  const isRepeatOn = canRepeatControl && repeatMode !== "off";

  return (
    <div
      ref={setRootEl}
      className={`relative flex h-full min-h-0 min-w-0 flex-col justify-between overflow-hidden py-2.5 pl-2.5 pr-1.5 ${
        transparentSurface ? "" : "wdi-accent-card rounded-2xl"
      }`}
    >
      {!hideAmbientBackdrop && (
        <MediaAmbientBackdrop
          dynamicMediaBackground={dynamicMediaBackground}
          isRadioMode={isRadioMode}
          radioAccentHex={radioStation?.accentHex}
          prevArtSrc={prevArtSrc}
          curArtSrc={curArtSrc}
          activeArtSrc={activeArtSrc}
          artFadeIn={artFadeIn}
          ambientFailed={ambientFailed}
          isPlayingLive={isPlayingLive}
          animationsEnabled={animationsEnabled}
          onAmbientError={handleAmbientError}
        />
      )}

      {/* Stato radio discreto in overlay agli angoli superiori (non sposta la copertina) */}
      {isRadioMode &&
        radioStation &&
        (isFiniteBulletin || radioIsBuffering || !radioIsPlaying) && (
          <div className="pointer-events-none absolute inset-x-2 top-2 z-20 flex items-center justify-between gap-1">
            <span
              className={`flex max-w-22 shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider backdrop-blur-xs ${
                radioIsPlaying && isFiniteBulletin
                  ? "wdi-accent-chip"
                  : radioIsBuffering
                  ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                  : "bg-black/8 opacity-80 dark:bg-white/12"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  radioIsPlaying && isFiniteBulletin
                    ? "animate-pulse wdi-accent-bg"
                    : radioIsBuffering
                    ? "animate-pulse bg-amber-500"
                    : "bg-zinc-400"
                }`}
              />
              <span className="truncate">
                {radioIsPlaying && isFiniteBulletin
                  ? "GR"
                  : radioIsBuffering
                  ? "Connessione…"
                  : "In pausa"}
              </span>
            </span>
            {isFiniteBulletin && (
              <span className="max-w-16 truncate rounded bg-black/8 px-1.5 py-0.5 text-[9px] font-semibold opacity-75 backdrop-blur-xs dark:bg-white/12">
                News
              </span>
            )}
          </div>
        )}

      {/* Copertina hero centrata in alto */}
      <div className="relative z-10 flex w-full shrink-0 items-center justify-center">
        {isRadioMode && radioStation ? (
          <div
            style={
              radioIsPlaying && coverGlowHex
                ? {
                    boxShadow: `0 10px 24px -8px ${hexToAccentGlow(
                      coverGlowHex,
                      isDarkSurface ? 0.52 : 0.36
                    )}`,
                  }
                : undefined
            }
            className="relative shrink-0 rounded-2xl transition-shadow duration-300"
          >
            <StationIcon
              station={radioStation}
              sizeClass="h-[100px] w-[100px]"
              roundedClass="rounded-2xl"
              fit="cover"
              textClass="text-2xl"
            />
            {radioIsPlaying && isFiniteBulletin && (
              <span
                style={coverGlowHex ? { backgroundColor: coverGlowHex } : undefined}
                className="wdi-accent-bg absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white dark:ring-zinc-950"
              />
            )}
          </div>
        ) : media?.thumbnail && !heroFailed ? (
          <div className="relative shrink-0">
            <img
              src={media.thumbnail}
              alt={media.album || media.title}
              onError={() => setHeroFailed(true)}
              style={
                media.isPlaying && coverGlowHex
                  ? {
                      boxShadow: `0 10px 24px -8px ${hexToAccentGlow(
                        coverGlowHex,
                        isDarkSurface ? 0.58 : 0.4
                      )}`,
                    }
                  : undefined
              }
              className={`h-[100px] w-[100px] rounded-2xl object-cover shadow-md ring-1 ring-black/10 transition-all duration-300 dark:ring-white/15 ${
                media.isPlaying ? "scale-100" : "scale-95 opacity-85"
              }`}
            />
            {media.isPlaying && (
              <span
                style={{
                  backgroundColor: trackAccentColor ?? "var(--wdi-accent)",
                }}
                className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white dark:ring-zinc-950"
              />
            )}
          </div>
        ) : (
          <div className="wdi-accent-chip flex h-[100px] w-[100px] shrink-0 items-center justify-center rounded-2xl shadow-sm">
            <svg className="h-10 w-10" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
            </svg>
          </div>
        )}
      </div>

      {/* Titolo e sottotitolo a tutta larghezza sotto la copertina */}
      <div className="relative z-10 min-w-0 w-full text-left">
        <div
          title={leftCardTitle}
          className="truncate text-[13.5px] font-bold leading-tight text-zinc-950 dark:text-white"
        >
          {leftCardTitle}
        </div>
        <div
          title={subtitleText}
          className="mt-0.5 truncate text-[10.5px] font-medium leading-snug text-zinc-600 dark:text-zinc-400"
        >
          {subtitleText}
        </div>
      </div>

      {/* Barra di avanzamento sinusoidale Material 3 Expressive (SMTC, GR, LIVE) */}
      {isRadioMode && radioStation ? (
        <div className="relative z-10 w-full">
          {radioError ? (
            <div
              title={radioError}
              className="line-clamp-2 wrap-break-word rounded-md bg-rose-500/14 px-2 py-0.5 text-[10px] font-semibold leading-snug text-rose-700 dark:text-rose-300"
            >
              {radioError}
            </div>
          ) : isFiniteBulletin ? (
            <>
              <WavyProgressBar
                progressPct={
                  radioDurationMs > 0
                    ? scrubRatio !== null && canSeekFinite
                      ? Math.min(100, Math.max(0, scrubRatio * 100))
                      : finiteProgress.progressPct
                    : radioIsPlaying || radioIsBuffering
                    ? 100
                    : 0
                }
                isPlaying={radioIsPlaying}
                isBuffering={radioIsBuffering}
                isIndeterminate={radioDurationMs <= 0}
                interactive={canSeekFinite}
                accentColor={
                  radioIsBuffering && radioDurationMs <= 0
                    ? "#fbbf24"
                    : coverGlowHex ?? "var(--wdi-accent)"
                }
                animationsEnabled={animationsEnabled}
                ariaLabel="Avanzamento notiziario"
                ariaValueMin={0}
                ariaValueMax={Math.round(radioDurationMs / 1000)}
                ariaValueNow={displayedFinite.elapsedSec}
                title={
                  canSeekFinite
                    ? "Clicca, trascina o usa ←/→ (±10s) per spostarti nel notiziario"
                    : undefined
                }
                onSeekRatio={handleFiniteTimelineSeekRatio}
                onScrubRatioChange={setScrubRatio}
                onKeyDown={handleFiniteTimelineKeyDown}
              />
              <div className="mt-0.5 flex items-center justify-between text-[10px] font-medium tabular-nums text-zinc-600 dark:text-zinc-300">
                <span>{formatTime(displayedFinite.elapsedSec)}</span>
                <span className="truncate pl-2 opacity-75">
                  {radioDurationMs > 0
                    ? `-${formatTime(displayedFinite.remainingSec)}`
                    : radioIsBuffering
                    ? "Buffer…"
                    : radioIsPlaying
                    ? "GR"
                    : "Pausa"}
                </span>
              </div>
            </>
          ) : (
            <>
              <WavyProgressBar
                progressPct={100}
                isPlaying={radioIsPlaying}
                isBuffering={radioIsBuffering}
                isIndeterminate
                interactive={false}
                accentColor={
                  radioIsPlaying
                    ? "#f43f5e"
                    : radioIsBuffering
                    ? "#fbbf24"
                    : "#a1a1aa"
                }
                animationsEnabled={animationsEnabled}
              />
              <div
                aria-hidden={!radioIsBuffering && radioIsPlaying}
                className="mt-0.5 flex h-3.5 items-center justify-between text-[10px] font-medium tabular-nums text-zinc-600 dark:text-zinc-300"
              >
                <span>
                  {radioIsBuffering ? "Buffer…" : radioIsPlaying ? "" : "Pausa"}
                </span>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="relative z-10 w-full">
          <WavyProgressBar
            progressPct={displayedSmtcProgressPct}
            isPlaying={Boolean(media?.isPlaying)}
            interactive={Boolean(media && durationMs > 0)}
            accentColor={trackAccentColor ?? "var(--wdi-accent)"}
            animationsEnabled={animationsEnabled}
            ariaLabel="Avanzamento brano"
            ariaValueMin={0}
            ariaValueMax={Math.round(durationMs / 1000)}
            ariaValueNow={displayedSmtcElapsedSec}
            title={
              durationMs > 0
                ? "Clicca, trascina o usa ←/→ (±5s) per spostarti nel brano"
                : undefined
            }
            onSeekRatio={handleTimelineSeekRatio}
            onScrubRatioChange={setScrubRatio}
            onKeyDown={handleTimelineKeyDown}
          />

          <div className="mt-0.5 flex items-center justify-between text-[10px] font-medium tabular-nums text-zinc-600 dark:text-zinc-300">
            <span>{media ? formatTime(displayedSmtcElapsedSec) : "0:00"}</span>
            <span>
              {media && durationMs > 0
                ? `-${formatTime(displayedSmtcRemainingSec)}`
                : "-0:00"}
            </span>
          </div>
        </div>
      )}

      {/* Comandi riproduzione (Shuffle · Prev · Play/Pause · Next · Stop · Repeat) */}
      <div className="relative z-10 flex w-full items-center justify-between gap-1">
        <button
          type="button"
          disabled={!canShuffleControl}
          onClick={isRadioMode ? onShuffleRadio : onToggleShuffle}
          aria-pressed={isRadioMode ? undefined : isShuffleOn}
          title={
            isRadioMode
              ? isFiniteBulletin
                ? "Riproduzione casuale non disponibile per i notiziari"
                : "Stazione casuale"
              : isShuffleOn
              ? "Disattiva riproduzione casuale"
              : "Attiva riproduzione casuale"
          }
          aria-label={isRadioMode ? "Stazione casuale" : "Shuffle"}
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition hover:scale-105 disabled:opacity-30 disabled:hover:scale-100 cursor-pointer ${
            isShuffleOn
              ? "wdi-accent-chip wdi-accent-ring"
              : "bg-black/5 text-zinc-700 hover:bg-black/12 dark:bg-white/8 dark:text-zinc-200 dark:hover:bg-white/16"
          }`}
        >
          <svg
            className="h-3.5 w-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
          >
            <path d="M16 3h5v5" />
            <path d="M4 20 21 3" />
            <path d="M21 16v5h-5" />
            <path d="m15 15 6 6" />
            <path d="M4 4l5 5" />
          </svg>
        </button>

        <button
          type="button"
          disabled={!canControl}
          onClick={onPrev}
          title={
            canSeekFinite
              ? "Indietro 10 secondi"
              : isRadioMode
              ? "Stazione precedente"
              : "Inizio brano / Precedente"
          }
          aria-label={
            canSeekFinite
              ? "Indietro 10 secondi"
              : isRadioMode
              ? "Stazione precedente"
              : "Torna all'inizio o traccia precedente"
          }
          className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-black/6 text-zinc-800 transition hover:scale-105 hover:bg-black/12 disabled:opacity-30 disabled:hover:scale-100 dark:bg-white/9 dark:text-zinc-100 dark:hover:bg-white/16 cursor-pointer"
        >
          <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M11 18V6l-8.5 6 8.5 6zm.5-6 8.5 6V6l-8.5 6z" />
          </svg>
        </button>

        <button
          type="button"
          disabled={!canControl}
          onClick={onTogglePlayPause}
          title={
            isRadioMode
              ? radioLiveOrWait
                ? "Metti in pausa radio"
                : "Riprendi radio"
              : media?.isPlaying
              ? "Pausa"
              : "Riproduci"
          }
          aria-label={
            isRadioMode
              ? radioLiveOrWait
                ? "Pausa radio"
                : "Riproduci radio"
              : media?.isPlaying
              ? "Pausa"
              : "Riproduci"
          }
          className="wdi-accent-solid flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full shadow-md transition hover:scale-105 disabled:opacity-30 disabled:hover:scale-100 cursor-pointer"
        >
          {(isRadioMode ? radioLiveOrWait : media?.isPlaying) ? (
            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
            </svg>
          ) : (
            <svg
              className="h-5 w-5 translate-x-px"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>

        <button
          type="button"
          disabled={!canControl}
          onClick={onNext}
          title={
            canSeekFinite
              ? "Avanti 10 secondi"
              : isRadioMode
              ? "Stazione successiva"
              : "Brano successivo"
          }
          aria-label={
            canSeekFinite
              ? "Avanti 10 secondi"
              : isRadioMode
              ? "Stazione successiva"
              : "Brano successivo"
          }
          className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-black/6 text-zinc-800 transition hover:scale-105 hover:bg-black/12 disabled:opacity-30 disabled:hover:scale-100 dark:bg-white/9 dark:text-zinc-100 dark:hover:bg-white/16 cursor-pointer"
        >
          <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z" />
          </svg>
        </button>

        <button
          type="button"
          disabled={!canStopControl}
          onClick={isRadioMode ? onStopRadio : onStop}
          title={
            isRadioMode
              ? isFiniteBulletin
                ? "Ferma e chiudi notiziario"
                : "Ferma e chiudi Web Radio"
              : "Ferma riproduzione"
          }
          aria-label={isRadioMode ? "Ferma Web Radio" : "Stop"}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/5 text-zinc-700 transition hover:scale-105 hover:bg-rose-500/18 hover:text-rose-600 disabled:opacity-30 disabled:hover:scale-100 dark:bg-white/8 dark:text-zinc-200 dark:hover:text-rose-300 cursor-pointer"
        >
          <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
            <rect x="6" y="6" width="12" height="12" rx="2" />
          </svg>
        </button>

        <button
          type="button"
          disabled={!canRepeatControl}
          onClick={onCycleRepeat}
          aria-pressed={canRepeatControl ? isRepeatOn : undefined}
          aria-label={`Ripetizione: ${formatRepeatModeLabel(repeatMode)}`}
          title={
            canRepeatControl
              ? `Ripetizione: ${formatRepeatModeLabel(repeatMode)} (clicca per cambiare)`
              : "Ripetizione disponibile solo per file audio locali"
          }
          className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition hover:scale-105 disabled:opacity-30 disabled:hover:scale-100 cursor-pointer ${
            isRepeatOn
              ? "wdi-accent-chip wdi-accent-ring"
              : "bg-black/5 text-zinc-700 hover:bg-black/12 dark:bg-white/8 dark:text-zinc-200 dark:hover:bg-white/16"
          }`}
        >
          <svg
            className="h-3.5 w-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
          >
            <path d="M17 1l4 4-4 4" />
            <path d="M3 11V9a4 4 0 0 1 4-4h14" />
            <path d="M7 23l-4-4 4-4" />
            <path d="M21 13v2a4 4 0 0 1-4 4H3" />
          </svg>
          {canRepeatControl && repeatMode === "one" && (
            <span className="absolute right-0.5 bottom-0 text-[7px] font-black leading-none">
              1
            </span>
          )}
        </button>
      </div>
    </div>
  );
};
