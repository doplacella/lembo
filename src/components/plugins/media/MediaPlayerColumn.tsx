import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  LocalMediaRepeatMode,
  MediaPayload,
  WebRadioStation,
} from "../../../types/plugins";
import { useI18n } from "../../../i18n";
import { StationIcon } from "../../StationIcon";
import { useCoverAccent, useIsDarkSurface } from "../../../hooks/useCoverAccent";
import { hexToAccentGlow } from "../../../utils/mediaAccentCore";
import {
  computeFiniteAudioProgress,
  resolveFiniteSeekTargetSec,
} from "../../../utils/newsCore";
import { WavyProgressBar } from "./WavyProgressBar";
import { formatTime } from "./mediaUtils";

interface MediaPlayerColumnProps {
  media: MediaPayload | null;
  leftCardTitle: string;
  subtitleText: string;
  durationMs: number;
  elapsedSec: number;
  remainingSec: number;
  progressPct: number;
  animationsEnabled?: boolean;
  isRadioMode?: boolean;
  radioStation?: WebRadioStation | null;
  radioIsPlaying?: boolean;
  radioIsBuffering?: boolean;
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
  onTogglePlayPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeekMs: (positionMs: number) => void;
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
  animationsEnabled = true,
  isRadioMode = false,
  radioStation = null,
  radioIsPlaying = false,
  radioIsBuffering = false,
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
  accentColorOverride,
}) => {
  const { t } = useI18n();
  const repeatLabel = repeatMode === "all" ? t("media.repeat.all") : repeatMode === "one" ? t("media.repeat.one") : t("media.repeat.off");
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
  const activeArtSrc = isRadioMode
    ? radioStation?.iconUrl?.trim() || null
    : media?.thumbnail || null;
  const [heroFailed, setHeroFailed] = useState<boolean>(false);
  const [rootEl, setRootEl] = useState<HTMLDivElement | null>(null);
  const isDarkSurface = useIsDarkSurface(rootEl);
  const useExternalAccent = accentColorOverride !== undefined;
  const coverAccentPair = useCoverAccent(
    useExternalAccent ? null : activeArtSrc
  );
  const adaptiveCoverHex = useExternalAccent
    ? accentColorOverride
    : coverAccentPair
    ? isDarkSurface
      ? coverAccentPair.dark
      : coverAccentPair.light
    : null;
  const coverGlowHex = isRadioMode
    ? radioStation?.accentHex?.trim() || adaptiveCoverHex
    : adaptiveCoverHex;
  const trackAccentColor = !isRadioMode ? adaptiveCoverHex : null;

  useEffect(() => {
    setHeroFailed(false);
  }, [activeArtSrc]);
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
      className="relative flex h-full min-h-0 min-w-0 flex-col justify-between overflow-hidden py-2.5 pl-2.5 pr-1.5"
    >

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
              <span className="truncate">
                {radioIsPlaying && isFiniteBulletin
                  ? "GR"
                  : radioIsBuffering
                  ? t("media.connectingShort")
                  : t("media.paused")}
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
          </div>
        ) : (
          <div className="wdi-accent-chip flex h-[100px] w-[100px] shrink-0 items-center justify-center rounded-2xl shadow-sm">
            <svg className="h-10 w-10" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
            </svg>
          </div>
        )}
      </div>

      {/* Titolo e sottotitolo a tutta larghezza sotto la copertina (blur-crossfade su cambio brano) */}
      <div className="relative z-10 min-h-8.5 min-w-0 w-full overflow-hidden text-left">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${isRadioMode ? "r" : "m"}::${leftCardTitle}::${subtitleText}`}
            initial={
              animationsEnabled
                ? { opacity: 0, y: 3, filter: "blur(4px)" }
                : false
            }
            animate={
              animationsEnabled
                ? {
                    opacity: 1,
                    y: 0,
                    filter: "blur(0px)",
                    transitionEnd: { filter: "none", transform: "none" },
                  }
                : { opacity: 1, y: 0, filter: "none" }
            }
            exit={
              animationsEnabled
                ? { opacity: 0, y: -3, filter: "blur(4px)" }
                : { opacity: 0 }
            }
            transition={
              animationsEnabled
                ? { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
                : { duration: 0 }
            }
            className="min-w-0 w-full"
          >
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
          </motion.div>
        </AnimatePresence>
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
                durationSec={radioDurationMs > 0 ? radioDurationMs / 1000 : undefined}
                accentColor={
                  radioIsBuffering && radioDurationMs <= 0
                    ? "#fbbf24"
                    : coverGlowHex ?? "var(--wdi-accent)"
                }
                animationsEnabled={animationsEnabled}
                ariaLabel={t("media.bulletinProgressAria")}
                ariaValueMin={0}
                ariaValueMax={Math.round(radioDurationMs / 1000)}
                ariaValueNow={displayedFinite.elapsedSec}
                title={
                  canSeekFinite
                    ? t("media.bulletinSeekHint")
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
                    ? t("media.bufferingShort")
                    : radioIsPlaying
                    ? "GR"
                    : t("media.pauseShort")}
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
                  {radioIsBuffering ? t("media.bufferingShort") : radioIsPlaying ? "" : t("media.pauseShort")}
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
            durationSec={durationMs > 0 ? durationMs / 1000 : undefined}
            accentColor={trackAccentColor ?? "var(--wdi-accent)"}
            animationsEnabled={animationsEnabled}
            ariaLabel={t("media.trackProgressAria")}
            ariaValueMin={0}
            ariaValueMax={Math.round(durationMs / 1000)}
            ariaValueNow={displayedSmtcElapsedSec}
            title={
              durationMs > 0
                ? t("media.trackSeekHint")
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
                ? t("media.shuffleBulletinDisabled")
                : t("media.randomStation")
              : isShuffleOn
              ? t("media.shuffleDisable")
              : t("media.shuffleEnable")
          }
          aria-label={isRadioMode ? t("media.randomStation") : "Shuffle"}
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
              ? t("media.back10s")
              : isRadioMode
              ? t("media.prevStation")
              : t("media.prevTrackTitle")
          }
          aria-label={
            canSeekFinite
              ? t("media.back10s")
              : isRadioMode
              ? t("media.prevStation")
              : t("media.prevTrackAria")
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
                ? t("media.pauseRadio")
                : t("media.resumeRadio")
              : media?.isPlaying
              ? t("media.pauseShort")
              : t("media.play")
          }
          aria-label={
            isRadioMode
              ? radioLiveOrWait
                ? t("media.pauseRadioAria")
                : t("media.playRadioAria")
              : media?.isPlaying
              ? t("media.pauseShort")
              : t("media.play")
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
              ? t("media.fwd10s")
              : isRadioMode
              ? t("media.nextStation")
              : t("media.nextTrack")
          }
          aria-label={
            canSeekFinite
              ? t("media.fwd10s")
              : isRadioMode
              ? t("media.nextStation")
              : t("media.nextTrack")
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
                ? t("media.stopBulletin")
                : t("media.stopRadio")
              : t("media.stopPlayback")
          }
          aria-label={isRadioMode ? t("media.stopRadioAria") : "Stop"}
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
          aria-label={t("media.repeatAria", { mode: repeatLabel })}
          title={
            canRepeatControl
              ? t("media.repeatTitle", { mode: repeatLabel })
              : t("media.repeatLocalOnly")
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
