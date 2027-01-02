import React, { useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "../../../i18n";
import { useCoverAccent, useIsDarkSurface } from "../../../hooks/useCoverAccent";
import type { LocalMediaController } from "../../../hooks/useLocalMedia";
import type { LyricsPayload, MediaPayload } from "../../../types/plugins";
import {
  type MediaCardPrefs,
  formatMediaTime,
  getActiveLyricIndex,
  parseHexRgb,
  resolveModularMediaSource,
} from "./mediaCardTypes";
import { MiniEqualizer } from "./MiniEqualizer";

export interface MediaModuleCardProps {
  colSpan: number;
  rowSpan: number;
  media: MediaPayload | null;
  lyrics: LyricsPayload;
  livePositionMs: number;
  lyricsOffsetMs?: number;
  isShuffleActive?: boolean | null;
  lastActiveSource?: "local" | "radio" | "smtc" | null;
  localMedia?: LocalMediaController;
  cardPrefs: MediaCardPrefs;
  editMode?: boolean;
  onTogglePlayPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeekMs: (positionMs: number) => void;
  onToggleShuffle?: () => void;
  onStopMedia?: () => void;
  onSelectSource?: (source: "local" | "radio" | "smtc") => void;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}

const CoverThumb: React.FC<{
  src: string | null;
  alt: string;
  sizeClass: string;
  roundedClass?: string;
  accentHex?: string | null;
}> = ({ src, alt, sizeClass, roundedClass = "rounded-xl", accentHex }) => {
  const [failed, setFailed] = useState<boolean>(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} shrink-0 ${roundedClass} object-cover shadow-md ring-1 ring-black/10 dark:ring-white/12`}
      />
    );
  }

  return (
    <div
      style={
        accentHex
          ? { backgroundColor: `${accentHex}24`, color: accentHex }
          : undefined
      }
      className={`${sizeClass} flex shrink-0 items-center justify-center ${roundedClass} bg-black/8 text-zinc-500 ring-1 ring-black/8 dark:bg-white/10 dark:text-zinc-300 dark:ring-white/10`}
    >
      <svg
        aria-hidden="true"
        className="h-[46%] w-[46%]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        viewBox="0 0 24 24"
      >
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
    </div>
  );
};

export const MediaModuleCard: React.FC<MediaModuleCardProps> = ({
  colSpan,
  rowSpan,
  media,
  lyrics,
  livePositionMs,
  lyricsOffsetMs = 0,
  isShuffleActive = null,
  lastActiveSource = null,
  localMedia,
  cardPrefs,
  editMode = false,
  onTogglePlayPause,
  onNext,
  onPrev,
  onSeekMs,
  onToggleShuffle,
  onStopMedia,
  onSelectSource,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [rootEl, setRootEl] = useState<HTMLDivElement | null>(null);
  const [bgFailed, setBgFailed] = useState<boolean>(false);

  const source = resolveModularMediaSource({
    sourcePref: cardPrefs.sourcePref,
    lastActiveSource,
    smtcMedia: media,
    hasLocalTrack: Boolean(localMedia?.activeTrack),
    isLocalPlaying: Boolean(localMedia?.isPlaying),
  });

  const isLocal = source === "local" && Boolean(localMedia);
  const activePayload: MediaPayload | null = isLocal
    ? localMedia?.syntheticMediaPayload ?? null
    : source === "smtc"
    ? media
    : null;

  const activePosMs = isLocal ? localMedia?.positionMs ?? 0 : livePositionMs;
  const durationMs = activePayload
    ? activePayload.durationMs > 0
      ? activePayload.durationMs
      : activePayload.durationSec * 1000
    : 0;
  const clampedPosMs =
    durationMs > 0
      ? Math.min(durationMs, Math.max(0, activePosMs))
      : Math.max(0, activePosMs);
  const progressPct =
    durationMs > 0 ? Math.min(100, (clampedPosMs / durationMs) * 100) : 0;
  const elapsedSec = Math.floor(clampedPosMs / 1000);
  const remainingSec =
    durationMs > 0 ? Math.max(0, Math.ceil((durationMs - clampedPosMs) / 1000)) : 0;

  const isPlaying = Boolean(activePayload?.isPlaying);
  const artSrc = activePayload?.thumbnail ?? null;

  useEffect(() => {
    setBgFailed(false);
  }, [artSrc]);

  const isDarkSurface = useIsDarkSurface(rootEl);
  const coverAccentPair = useCoverAccent(bgFailed ? null : artSrc);
  const accentHex = coverAccentPair
    ? isDarkSurface
      ? coverAccentPair.dark
      : coverAccentPair.light
    : null;
  const accentRgb = useMemo(() => parseHexRgb(accentHex), [accentHex]);

  const handlePlayPause = () => {
    if (isLocal && localMedia) {
      onSelectSource?.("local");
      localMedia.togglePlayPause();
      return;
    }
    if (activePayload) {
      onSelectSource?.("smtc");
      onTogglePlayPause();
      return;
    }
    if (localMedia) {
      onSelectSource?.("local");
      void localMedia.pickFiles();
    }
  };

  const handlePrev = () => {
    if (isLocal && localMedia) {
      localMedia.prevTrack();
    } else {
      onPrev();
    }
  };

  const handleNext = () => {
    if (isLocal && localMedia) {
      localMedia.nextTrack();
    } else {
      onNext();
    }
  };

  const handleSeekBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (durationMs <= 0) return;
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const targetMs = Math.round(ratio * durationMs);
    if (isLocal && localMedia) {
      localMedia.seekToMs(targetMs);
    } else {
      onSeekMs(targetMs);
    }
  };

  const activeLyrics: LyricsPayload =
    isLocal && localMedia ? localMedia.lyrics : lyrics;
  const effectivePosMs = Math.max(0, clampedPosMs + lyricsOffsetMs);
  const lyricIdx = useMemo(
    () => getActiveLyricIndex(activeLyrics, effectivePosMs),
    [activeLyrics, effectivePosMs]
  );

  const sourceLabel = isLocal
    ? t("mediaCard.sourceLocalShort")
    : source === "smtc"
    ? activePayload?.appName?.trim().slice(0, 10) || t("mediaCard.sourceSmtcShort")
    : t("mediaCard.idleLabel");

  const titleText = activePayload?.title?.trim() || t("media.noTrack");
  const artistText =
    activePayload?.artist?.trim() ||
    activePayload?.album?.trim() ||
    activePayload?.appName?.trim() ||
    t("media.unknownSource");

  const hoverGear = !editMode && onOpenSettings && (
    <button
      type="button"
      data-widget-settings-trigger="true"
      onClick={(e) => {
        e.stopPropagation();
        onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null);
      }}
      title={t("mediaPopover.title")}
      aria-label={t("mediaPopover.title")}
      className="absolute right-1.5 top-1.5 z-30 flex h-5 w-5 items-center justify-center rounded-full bg-white/80 text-zinc-700 opacity-0 shadow-xs backdrop-blur-md transition-opacity duration-150 group-hover/media:opacity-100 focus-visible:opacity-100 hover:bg-white hover:text-zinc-950 dark:bg-zinc-900/80 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
    >
      <svg
        className="h-3 w-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        viewBox="0 0 24 24"
      >
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    </button>
  );

  const backdropNode = cardPrefs.showCoverBackdrop && (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
    >
      {accentRgb && (
        <div
          style={{
            background: `radial-gradient(ellipse 95% 95% at 22% 25%, rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, ${
              isDarkSurface ? 0.34 : 0.2
            }) 0%, transparent 72%)`,
          }}
          className="absolute inset-0"
        />
      )}
      {artSrc && !bgFailed && (
        <img
          src={artSrc}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="h-full w-full scale-125 object-cover opacity-28 blur-lg saturate-125 dark:opacity-30"
        />
      )}
      <div className="absolute inset-0 bg-linear-to-b from-white/62 via-white/56 to-white/82 dark:from-zinc-950/60 dark:via-zinc-950/55 dark:to-zinc-950/86" />
    </div>
  );

  const dragOverlay = localMedia?.isDragOver && (
    <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--wdi-accent)] bg-white/85 px-2 text-center backdrop-blur-xs dark:bg-zinc-950/85">
      <span className="text-[10px] font-bold text-[var(--wdi-accent)]">
        {t("media.dropAudioTitle")}
      </span>
    </div>
  );

  const shuffleActive = isLocal ? Boolean(localMedia?.shuffle) : Boolean(isShuffleActive);
  const handleToggleShuffleClick = isLocal
    ? localMedia?.toggleShuffle
    : onToggleShuffle;
  const handleStopClick = isLocal ? localMedia?.stopPlayback : onStopMedia;

  const setRootRef = (el: HTMLDivElement | null) => {
    rootRef.current = el;
    setRootEl(el);
  };

  // ---------------------------------------------------------------------------
  // LAYOUT 1: 1x1 (96x96 px) — Cover full-bleed + Play/Pause centrale + titolo
  // ---------------------------------------------------------------------------
  if (colSpan === 1 && rowSpan === 1) {
    return (
      <div
        ref={setRootRef}
        className="group/media relative flex h-full min-h-0 w-full flex-col items-center justify-between overflow-hidden rounded-2xl bg-zinc-900"
      >
        {artSrc && !bgFailed ? (
          <img
            src={artSrc}
            alt={titleText}
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover/media:scale-[1.03]"
          />
        ) : (
          <div
            style={
              accentHex
                ? {
                    background: `radial-gradient(circle at 30% 25%, ${accentHex}44 0%, #141418 70%)`,
                  }
                : undefined
            }
            className="absolute inset-0 bg-gradient-to-br from-zinc-800 via-zinc-900 to-black"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/38 via-black/18 to-black/82"
        />

        {hoverGear}

        <div className="relative z-10 flex w-full items-center justify-between px-1.5 pt-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/52 px-1 py-0.5 text-[7px] font-bold uppercase tracking-wide text-white/90 backdrop-blur-sm">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isLocal
                  ? "bg-emerald-400"
                  : isPlaying
                  ? "bg-sky-400"
                  : "bg-zinc-400"
              }`}
            />
            {isLocal ? "LOC" : source === "smtc" ? "SYS" : "—"}
          </span>
        </div>

        <button
          type="button"
          onClick={handlePlayPause}
          aria-label={isPlaying ? t("media.pauseShort") : t("media.play")}
          style={
            isPlaying && accentHex
              ? { backgroundColor: accentHex }
              : undefined
          }
          className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-white shadow-lg backdrop-blur-md transition duration-150 cursor-pointer ${
            isPlaying
              ? "bg-black/62 opacity-0 group-hover/media:opacity-100 focus-visible:opacity-100"
              : "bg-black/68 opacity-95 hover:scale-105"
          }`}
        >
          {isPlaying ? (
            <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg
              className="h-4 w-4 translate-x-px"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>

        <div className="relative z-10 w-full px-1.5 pb-1">
          <div className="truncate text-center text-[8.5px] font-bold leading-tight text-white drop-shadow-xs">
            {titleText}
          </div>
          {activePayload && (
            <div className="truncate text-center text-[7px] leading-tight text-white/70">
              {artistText}
            </div>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 z-20 h-[2.5px] bg-white/15">
          <div
            style={{
              width: `${progressPct.toFixed(1)}%`,
              backgroundColor: accentHex ?? "var(--wdi-accent)",
            }}
            className="h-full transition-[width] duration-200"
          />
        </div>

        {dragOverlay}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // LAYOUT 2A: 2C+ x 1R orizzontale (198x96 / 300x96 px)
  // ---------------------------------------------------------------------------
  if (colSpan === 2 && rowSpan === 1) {
    return (
      <div
        ref={setRootRef}
        className="group/media relative flex h-full min-h-0 w-full flex-col justify-between overflow-hidden rounded-2xl px-2 py-1.5"
      >
        {backdropNode}
        {hoverGear}

        {/* Parte superiore: cover 56px | titolo + EQ + artista + seek (tempi sopra) */}
        <div className="relative z-10 flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={handlePlayPause}
            aria-label={isPlaying ? t("media.pauseShort") : t("media.play")}
            className="shrink-0 rounded-xl transition hover:opacity-92 active:scale-96 cursor-pointer"
          >
            <CoverThumb
              src={artSrc}
              alt={titleText}
              sizeClass="h-[54px] w-[54px]"
              accentHex={accentHex}
            />
          </button>

          <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch py-0.5">
            <div className="min-w-0 pr-5">
              <div className="flex items-center justify-between gap-1">
                <span className="min-w-0 truncate text-[10.5px] font-bold leading-tight">
                  {titleText}
                </span>
                <MiniEqualizer
                  playing={isPlaying}
                  color={accentHex ?? "var(--wdi-accent)"}
                />
              </div>
              <div className="truncate text-[8px] leading-tight opacity-65">
                {artistText}
              </div>
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[7px] font-semibold leading-none tabular-nums opacity-60">
                <span>{formatMediaTime(elapsedSec)}</span>
                <span>{durationMs > 0 ? `-${formatMediaTime(remainingSec)}` : "--:--"}</span>
              </div>
              <div
                data-no-panel-swipe="true"
                onClick={handleSeekBarClick}
                className={`h-1 w-full overflow-hidden rounded-full bg-black/12 dark:bg-white/14 ${
                  durationMs > 0 ? "cursor-pointer" : ""
                }`}
              >
                <div
                  style={{
                    width: `${progressPct.toFixed(1)}%`,
                    backgroundColor: accentHex ?? "var(--wdi-accent)",
                  }}
                  className="h-full rounded-full transition-[width] duration-200"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Riga inferiore: 5 controlli compatti | badge Sorgente */}
        <div className="relative z-10 flex items-center justify-between gap-1">
          <div className="flex items-center gap-0.5">
            {handleToggleShuffleClick && (
              <button
                type="button"
                disabled={!activePayload}
                onClick={handleToggleShuffleClick}
                aria-pressed={shuffleActive}
                title={t("mediaCard.shuffleShort")}
                aria-label={t("mediaCard.shuffleShort")}
                className={`flex h-5 w-5 items-center justify-center rounded-full transition disabled:opacity-35 cursor-pointer ${
                  shuffleActive
                    ? "bg-[var(--wdi-accent)]/20 text-[var(--wdi-accent)]"
                    : "hover:bg-black/10 opacity-75 hover:opacity-100 dark:hover:bg-white/12"
                }`}
              >
                <svg className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="2.1" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
                </svg>
              </button>
            )}
            <button
              type="button"
              disabled={!activePayload}
              onClick={handlePrev}
              title={t("media.prevTrackTitle")}
              aria-label={t("media.prevTrackTitle")}
              className="flex h-5 w-5 items-center justify-center rounded-full transition hover:bg-black/10 disabled:opacity-35 dark:hover:bg-white/12 cursor-pointer"
            >
              <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={handlePlayPause}
              aria-label={isPlaying ? t("media.pauseShort") : t("media.play")}
              style={accentHex ? { backgroundColor: accentHex } : undefined}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--wdi-accent)] text-white shadow-xs transition hover:opacity-92 active:scale-95 cursor-pointer"
            >
              {isPlaying ? (
                <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg className="h-3 w-3 translate-x-px" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>
            <button
              type="button"
              disabled={!activePayload}
              onClick={handleNext}
              title={t("media.nextTrack")}
              aria-label={t("media.nextTrack")}
              className="flex h-5 w-5 items-center justify-center rounded-full transition hover:bg-black/10 disabled:opacity-35 dark:hover:bg-white/12 cursor-pointer"
            >
              <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
              </svg>
            </button>
            {isLocal && localMedia ? (
              <button
                type="button"
                onClick={localMedia.cycleRepeat}
                title={t("mediaCard.repeatShort")}
                aria-label={t("mediaCard.repeatShort")}
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[8px] font-bold transition cursor-pointer ${
                  localMedia.repeatMode !== "off"
                    ? "bg-[var(--wdi-accent)]/20 text-[var(--wdi-accent)]"
                    : "opacity-75 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/12"
                }`}
              >
                {localMedia.repeatMode === "one"
                  ? "1"
                  : localMedia.repeatMode === "all"
                  ? "∞"
                  : "↻"}
              </button>
            ) : handleStopClick ? (
              <button
                type="button"
                disabled={!activePayload}
                onClick={handleStopClick}
                title={t("media.stopPlayback")}
                aria-label={t("media.stopPlayback")}
                className="flex h-5 w-5 items-center justify-center rounded-full opacity-75 transition hover:bg-rose-500/20 hover:text-rose-500 hover:opacity-100 disabled:opacity-35 cursor-pointer"
              >
                <svg className="h-2.5 w-2.5" fill="currentColor" viewBox="0 0 24 24">
                  <rect x="6" y="6" width="12" height="12" rx="1.5" />
                </svg>
              </button>
            ) : null}
          </div>

          <span className="max-w-[58px] shrink-0 truncate rounded-full bg-black/8 px-1.5 py-px text-[6.5px] font-bold uppercase opacity-75 dark:bg-white/12">
            {sourceLabel}
          </span>
        </div>

        {dragOverlay}
      </div>
    );
  }

  if (colSpan >= 3 && rowSpan === 1) {
    return (
      <div
        ref={setRootRef}
        className="group/media relative flex h-full min-h-0 w-full items-center gap-2 overflow-hidden rounded-2xl px-2 py-1.5"
      >
        {backdropNode}
        {hoverGear}

        <button
          type="button"
          onClick={handlePlayPause}
          aria-label={isPlaying ? t("media.pauseShort") : t("media.play")}
          className="relative z-10 shrink-0 rounded-xl transition hover:opacity-92 active:scale-96 cursor-pointer"
        >
          <CoverThumb
            src={artSrc}
            alt={titleText}
            sizeClass="h-[72px] w-[72px]"
            accentHex={accentHex}
          />
        </button>

        <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-between self-stretch py-0.5">
          <div className="min-w-0 pr-6">
            <div className="flex items-center justify-between gap-1.5">
              <span className="min-w-0 truncate text-[11px] font-bold leading-tight">
                {titleText}
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                <MiniEqualizer
                  playing={isPlaying}
                  color={accentHex ?? "var(--wdi-accent)"}
                />
                <span className="rounded bg-black/8 px-1 py-px text-[7px] font-bold uppercase opacity-75 dark:bg-white/12">
                  {sourceLabel}
                </span>
              </span>
            </div>
            <div className="truncate text-[8.5px] leading-tight opacity-65">
              {artistText}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!activePayload}
                onClick={handlePrev}
                title={t("media.prevTrackTitle")}
                aria-label={t("media.prevTrackTitle")}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-black/6 transition hover:bg-black/14 disabled:opacity-35 dark:bg-white/10 dark:hover:bg-white/20 cursor-pointer"
              >
                <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
                </svg>
              </button>
              <button
                type="button"
                onClick={handlePlayPause}
                aria-label={isPlaying ? t("media.pauseShort") : t("media.play")}
                style={accentHex ? { backgroundColor: accentHex } : undefined}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--wdi-accent)] text-white shadow-sm transition hover:opacity-92 active:scale-95 cursor-pointer"
              >
                {isPlaying ? (
                  <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
                    <rect x="6" y="5" width="4" height="14" rx="1" />
                    <rect x="14" y="5" width="4" height="14" rx="1" />
                  </svg>
                ) : (
                  <svg
                    className="h-3.5 w-3.5 translate-x-px"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M8 5v14l11-7z" />
                  </svg>
                )}
              </button>
              <button
                type="button"
                disabled={!activePayload}
                onClick={handleNext}
                title={t("media.nextTrack")}
                aria-label={t("media.nextTrack")}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-black/6 transition hover:bg-black/14 disabled:opacity-35 dark:bg-white/10 dark:hover:bg-white/20 cursor-pointer"
              >
                <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
                </svg>
              </button>
            </div>

            {durationMs > 0 && (
              <span className="shrink-0 text-[7.5px] font-semibold tabular-nums opacity-60">
                {formatMediaTime(elapsedSec)} / -{formatMediaTime(remainingSec)}
              </span>
            )}
          </div>

          <div
            data-no-panel-swipe="true"
            onClick={handleSeekBarClick}
            className={`h-1.5 w-full overflow-hidden rounded-full bg-black/12 dark:bg-white/14 ${
              durationMs > 0 ? "cursor-pointer" : ""
            }`}
          >
            <div
              style={{
                width: `${progressPct.toFixed(1)}%`,
                backgroundColor: accentHex ?? "var(--wdi-accent)",
              }}
              className="h-full rounded-full transition-[width] duration-200"
            />
          </div>
        </div>

        {dragOverlay}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // LAYOUT 2B: 1C x 2R+ verticale (96x198 / 96x300 px)
  // ---------------------------------------------------------------------------
  if (colSpan === 1 && rowSpan >= 2) {
    const queueVert =
      isLocal && localMedia && rowSpan >= 3
        ? localMedia.items.slice(0, 3)
        : [];
    return (
      <div
        ref={setRootRef}
        className="group/media relative flex h-full min-h-0 w-full flex-col items-center justify-between gap-1.5 overflow-hidden rounded-2xl px-1.5 py-2 text-center"
      >
        {backdropNode}
        {hoverGear}

        <span className="relative z-10 rounded-full bg-black/8 px-2 py-0.5 text-[7.5px] font-bold uppercase tracking-wide opacity-75 dark:bg-white/12">
          {sourceLabel}
        </span>

        <button
          type="button"
          onClick={handlePlayPause}
          aria-label={isPlaying ? t("media.pauseShort") : t("media.play")}
          className="relative z-10 rounded-2xl transition active:scale-96 cursor-pointer"
        >
          <CoverThumb
            src={artSrc}
            alt={titleText}
            sizeClass="h-[62px] w-[62px]"
            roundedClass="rounded-2xl"
            accentHex={accentHex}
          />
        </button>

        <div className="relative z-10 w-full min-w-0">
          <div className="truncate text-[10.5px] font-bold leading-tight">
            {titleText}
          </div>
          <div className="mt-0.5 truncate text-[8.5px] leading-tight opacity-65">
            {artistText}
          </div>
        </div>

        <div className="relative z-10 w-full space-y-1">
          <div
            data-no-panel-swipe="true"
            onClick={handleSeekBarClick}
            className={`h-1.5 w-full overflow-hidden rounded-full bg-black/12 dark:bg-white/14 ${
              durationMs > 0 ? "cursor-pointer" : ""
            }`}
          >
            <div
              style={{
                width: `${progressPct.toFixed(1)}%`,
                backgroundColor: accentHex ?? "var(--wdi-accent)",
              }}
              className="h-full rounded-full transition-[width] duration-200"
            />
          </div>
          {durationMs > 0 && (
            <div className="flex items-center justify-between text-[7.5px] font-semibold tabular-nums opacity-55">
              <span>{formatMediaTime(elapsedSec)}</span>
              <span>-{formatMediaTime(remainingSec)}</span>
            </div>
          )}
        </div>

        <div className="relative z-10 flex items-center justify-center gap-1.5">
          <button
            type="button"
            disabled={!activePayload}
            onClick={handlePrev}
            aria-label={t("media.prevTrackTitle")}
            className="flex h-6 w-6 items-center justify-center rounded-full bg-black/8 transition hover:bg-black/14 disabled:opacity-35 dark:bg-white/12 cursor-pointer"
          >
            <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
            </svg>
          </button>
          <button
            type="button"
            onClick={handlePlayPause}
            aria-label={isPlaying ? t("media.pauseShort") : t("media.play")}
            style={accentHex ? { backgroundColor: accentHex } : undefined}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--wdi-accent)] text-white shadow-md transition active:scale-95 cursor-pointer"
          >
            {isPlaying ? (
              <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg
                className="h-3.5 w-3.5 translate-x-px"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>
          <button
            type="button"
            disabled={!activePayload}
            onClick={handleNext}
            aria-label={t("media.nextTrack")}
            className="flex h-6 w-6 items-center justify-center rounded-full bg-black/8 transition hover:bg-black/14 disabled:opacity-35 dark:bg-white/12 cursor-pointer"
          >
            <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
            </svg>
          </button>
        </div>

        {queueVert.length > 0 && localMedia && (
          <div className="relative z-10 w-full space-y-0.5 border-t border-black/8 pt-1.5 text-left dark:border-white/8">
            {queueVert.map((tr) => {
              const active = tr.id === localMedia.activeTrack?.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => localMedia.playTrackById(tr.id, 0)}
                  className={`w-full truncate rounded-md px-1.5 py-0.5 text-[8px] font-medium transition cursor-pointer ${
                    active
                      ? "bg-[var(--wdi-accent)]/20 text-[var(--wdi-accent)] font-bold"
                      : "opacity-70 hover:bg-black/6 dark:hover:bg-white/10"
                  }`}
                >
                  {tr.title || tr.fileName}
                </button>
              );
            })}
          </div>
        )}

        {dragOverlay}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // LAYOUT 3: 2x2+ (198x198 / 300x198 / 402x198 / 2x3) — Console completa
  // ---------------------------------------------------------------------------
  const effectiveSecondary: "lyrics" | "queue" =
    cardPrefs.secondaryView === "queue" && localMedia
      ? "queue"
      : cardPrefs.secondaryView === "lyrics"
      ? "lyrics"
      : isLocal && localMedia && localMedia.items.length > 0 && activeLyrics.lines.length === 0
      ? "queue"
      : "lyrics";

  const isWideConsole = colSpan >= 3;
  const maxQueueItems = isWideConsole ? 8 : 2;
  const activeLyricLine =
    lyricIdx >= 0 && lyricIdx < activeLyrics.lines.length
      ? activeLyrics.lines[lyricIdx]
      : null;

  const secondaryPanel = (
    <div className="flex min-h-0 flex-col justify-center overflow-hidden rounded-xl bg-black/4 px-2 py-1.5 dark:bg-white/5">
      {effectiveSecondary === "queue" && localMedia ? (
        <div className="flex min-h-0 flex-col gap-0.5">
          {localMedia.items.length === 0 ? (
            <button
              type="button"
              onClick={() => void localMedia.pickFiles()}
              className="rounded-lg py-1.5 text-center text-[9px] font-semibold opacity-65 hover:opacity-100 cursor-pointer"
            >
              {t("media.openAudioFiles")}
            </button>
          ) : (
            localMedia.items.slice(0, maxQueueItems).map((tr) => {
              const active = tr.id === localMedia.activeTrack?.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => {
                    onSelectSource?.("local");
                    localMedia.playTrackById(tr.id, 0);
                  }}
                  className={`flex w-full items-center justify-between gap-1.5 rounded-lg px-1.5 py-0.5 text-left text-[9px] transition cursor-pointer ${
                    active
                      ? "bg-[var(--wdi-accent)]/18 font-bold text-[var(--wdi-accent)]"
                      : "hover:bg-black/6 dark:hover:bg-white/8"
                  }`}
                >
                  <span className="truncate">{tr.title || tr.fileName}</span>
                  {tr.artist && (
                    <span className="max-w-18 shrink-0 truncate text-[8px] opacity-55">
                      {tr.artist}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-0.5 text-center">
          {activeLyricLine ? (
            isWideConsole ? (
              [-1, 0, 1].map((off) => {
                const ln = activeLyrics.lines[lyricIdx + off];
                if (!ln) return null;
                return (
                  <button
                    key={`${lyricIdx + off}-${ln.timeMs}`}
                    type="button"
                    onClick={() => {
                      if (durationMs > 0) {
                        const target = Math.max(0, ln.timeMs - lyricsOffsetMs);
                        if (isLocal && localMedia) {
                          localMedia.seekToMs(target);
                        } else {
                          onSeekMs(target);
                        }
                      }
                    }}
                    className={`w-full truncate leading-snug transition cursor-pointer ${
                      off === 0
                        ? "text-[11px] font-extrabold text-zinc-950 dark:text-white"
                        : "text-[9px] font-medium opacity-50 hover:opacity-80"
                    }`}
                  >
                    {ln.text}
                  </button>
                );
              })
            ) : (
              <span className="line-clamp-2 text-[9.5px] font-bold leading-snug opacity-90">
                {activeLyricLine.text}
              </span>
            )
          ) : (
            <span className="text-[9px] opacity-55">
              {activePayload
                ? t("mediaCard.noSyncedLyrics")
                : t("mediaCard.emptyDropHint")}
            </span>
          )}
        </div>
      )}
    </div>
  );

  const playerCore = (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-1">
      <div className="flex min-w-0 flex-col items-center text-center">
        <div className="relative">
          <CoverThumb
            src={artSrc}
            alt={titleText}
            sizeClass={isWideConsole ? "h-[82px] w-[82px]" : "h-[56px] w-[56px]"}
            roundedClass="rounded-2xl"
            accentHex={accentHex}
          />
          <span className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-black/65 px-1.5 py-px text-[6.5px] font-bold uppercase tracking-wide text-white backdrop-blur-xs">
            {sourceLabel}
          </span>
        </div>
        <div className="mt-1 w-full truncate text-[11.5px] font-bold leading-tight">
          {titleText}
        </div>
        <div className="w-full truncate text-[8.5px] leading-tight opacity-65">
          {artistText}
        </div>
      </div>

      <div className="space-y-1">
        <div
          data-no-panel-swipe="true"
          onClick={handleSeekBarClick}
          className={`h-1.5 w-full overflow-hidden rounded-full bg-black/12 dark:bg-white/14 ${
            durationMs > 0 ? "cursor-pointer" : ""
          }`}
        >
          <div
            style={{
              width: `${progressPct.toFixed(1)}%`,
              backgroundColor: accentHex ?? "var(--wdi-accent)",
            }}
            className="h-full rounded-full transition-[width] duration-200"
          />
        </div>
        <div className="flex items-center justify-between text-[8.5px] font-semibold tabular-nums opacity-60">
          <span>{formatMediaTime(elapsedSec)}</span>
          <span>{durationMs > 0 ? `-${formatMediaTime(remainingSec)}` : "--:--"}</span>
        </div>
      </div>

      <div className="flex items-center justify-center gap-1">
        {handleToggleShuffleClick && (
          <button
            type="button"
            disabled={!activePayload}
            onClick={handleToggleShuffleClick}
            aria-pressed={shuffleActive}
            title={t("mediaCard.shuffleShort")}
            aria-label={t("mediaCard.shuffleShort")}
            className={`flex h-6 w-6 items-center justify-center rounded-full transition disabled:opacity-35 cursor-pointer ${
              shuffleActive
                ? "bg-[var(--wdi-accent)]/20 text-[var(--wdi-accent)]"
                : "bg-black/6 opacity-75 hover:opacity-100 dark:bg-white/10"
            }`}
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
            </svg>
          </button>
        )}

        <button
          type="button"
          disabled={!activePayload}
          onClick={handlePrev}
          title={t("media.prevTrackTitle")}
          aria-label={t("media.prevTrackTitle")}
          className="flex h-6 w-6 items-center justify-center rounded-full bg-black/8 transition hover:bg-black/14 disabled:opacity-35 dark:bg-white/12 cursor-pointer"
        >
          <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
          </svg>
        </button>

        <button
          type="button"
          onClick={handlePlayPause}
          aria-label={isPlaying ? t("media.pauseShort") : t("media.play")}
          style={accentHex ? { backgroundColor: accentHex } : undefined}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--wdi-accent)] text-white shadow-md transition hover:opacity-92 active:scale-95 cursor-pointer"
        >
          {isPlaying ? (
            <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg
              className="h-4 w-4 translate-x-px"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>

        <button
          type="button"
          disabled={!activePayload}
          onClick={handleNext}
          title={t("media.nextTrack")}
          aria-label={t("media.nextTrack")}
          className="flex h-6 w-6 items-center justify-center rounded-full bg-black/8 transition hover:bg-black/14 disabled:opacity-35 dark:bg-white/12 cursor-pointer"
        >
          <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
          </svg>
        </button>

        {isLocal && localMedia ? (
          <button
            type="button"
            onClick={localMedia.cycleRepeat}
            title={t("mediaCard.repeatShort")}
            aria-label={t("mediaCard.repeatShort")}
            className={`flex h-6 w-6 items-center justify-center rounded-full text-[8.5px] font-bold transition cursor-pointer ${
              localMedia.repeatMode !== "off"
                ? "bg-[var(--wdi-accent)]/20 text-[var(--wdi-accent)]"
                : "bg-black/6 opacity-75 hover:opacity-100 dark:bg-white/10"
            }`}
          >
            {localMedia.repeatMode === "one"
              ? "1"
              : localMedia.repeatMode === "all"
              ? "∞"
              : "↻"}
          </button>
        ) : handleStopClick ? (
          <button
            type="button"
            disabled={!activePayload}
            onClick={handleStopClick}
            title={t("media.stopPlayback")}
            aria-label={t("media.stopPlayback")}
            className="flex h-6 w-6 items-center justify-center rounded-full bg-black/6 opacity-75 transition hover:bg-rose-500/20 hover:text-rose-500 hover:opacity-100 disabled:opacity-30 dark:bg-white/10 cursor-pointer"
          >
            <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="6" width="12" height="12" rx="1.5" />
            </svg>
          </button>
        ) : null}
      </div>
    </div>
  );

  return (
    <div
      ref={setRootRef}
      className="group/media relative flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl p-2"
    >
      {backdropNode}
      {hoverGear}

      {isWideConsole ? (
        <div className="relative z-10 grid h-full min-h-0 grid-cols-[140px_minmax(0,1fr)] gap-2">
          {playerCore}
          {secondaryPanel}
        </div>
      ) : (
        <div className="relative z-10 flex h-full min-h-0 flex-col justify-between gap-1.5">
          {playerCore}
          {secondaryPanel}
        </div>
      )}

      {dragOverlay}
    </div>
  );
};
