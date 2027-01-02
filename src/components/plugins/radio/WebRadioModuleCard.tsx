import React, { useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "../../../i18n";
import type { WebRadioStation } from "../../../types/plugins";
import {
  formatMediaTime,
  getActiveLyricIndex,
  parseHexRgb,
} from "../media/mediaCardTypes";
import { MiniEqualizer } from "../media/MiniEqualizer";
import {
  type WebRadioCardPrefs,
  type WebRadioController,
  getStationInitials,
} from "./webRadioCardTypes";

export interface WebRadioModuleCardProps {
  colSpan: number;
  rowSpan: number;
  webRadio?: WebRadioController;
  cardPrefs: WebRadioCardPrefs;
  editMode?: boolean;
  onPauseForRadio?: () => void;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}

const StationLogo: React.FC<{
  station: WebRadioStation | null;
  sizeClass: string;
  roundedClass?: string;
  textSizeClass?: string;
}> = ({
  station,
  sizeClass,
  roundedClass = "rounded-xl",
  textSizeClass = "text-[12px]",
}) => {
  const [failed, setFailed] = useState<boolean>(false);
  const src = station?.iconUrl?.trim() || null;

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={station?.name ?? "Web Radio"}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} shrink-0 ${roundedClass} bg-white/90 object-contain p-1 shadow-sm ring-1 ring-black/10 dark:bg-zinc-900/90 dark:ring-white/12`}
      />
    );
  }

  const accent = station?.accentHex?.trim() || "#10b981";
  return (
    <div
      style={{
        backgroundColor: `${accent}26`,
        color: accent,
      }}
      className={`${sizeClass} flex shrink-0 items-center justify-center ${roundedClass} ${textSizeClass} font-extrabold tracking-tight ring-1 ring-black/8 dark:ring-white/10`}
    >
      {getStationInitials(station?.name ?? "FM")}
    </div>
  );
};

export const WebRadioModuleCard: React.FC<WebRadioModuleCardProps> = ({
  colSpan,
  rowSpan,
  webRadio,
  cardPrefs,
  editMode = false,
  onPauseForRadio,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);

  const stations = webRadio?.enabledStations ?? [];
  const activeStation = webRadio?.activeStation ?? stations[0] ?? null;
  const isPlaying = Boolean(webRadio?.isPlaying);
  const isBuffering = Boolean(webRadio?.isBuffering);
  const isLive = isPlaying || isBuffering;
  const nowPlaying = webRadio?.nowPlaying ?? null;
  const errorMsg = webRadio?.errorMsg ?? null;
  const accentHex = activeStation?.accentHex?.trim() || "#10b981";
  const accentRgb = useMemo(() => parseHexRgb(accentHex), [accentHex]);

  const tuneStation = (station: WebRadioStation) => {
    if (!webRadio) return;
    if (webRadio.activeStationId === station.id && isLive) {
      webRadio.togglePlayPauseRadio();
      return;
    }
    onPauseForRadio?.();
    void webRadio.selectStation(station);
  };

  const handleTogglePlay = () => {
    if (!webRadio) return;
    if (webRadio.activeStation) {
      if (!isLive) {
        onPauseForRadio?.();
      }
      webRadio.togglePlayPauseRadio();
      return;
    }
    if (stations[0]) {
      onPauseForRadio?.();
      void webRadio.selectStation(stations[0]);
    }
  };

  const handleSkip = (delta: -1 | 1) => {
    if (!webRadio || stations.length === 0) return;
    onPauseForRadio?.();
    webRadio.skipStation(delta);
  };

  const handleShuffle = () => {
    if (!webRadio || stations.length === 0) return;
    onPauseForRadio?.();
    webRadio.shuffleStation();
  };

  const handleStop = () => {
    webRadio?.stopRadio();
  };

  const activeLineIdx = useMemo(
    () =>
      getActiveLyricIndex(
        webRadio?.radioLyrics,
        webRadio?.radioLivePositionMs ?? 0
      ),
    [webRadio?.radioLyrics, webRadio?.radioLivePositionMs]
  );
  const activeLyricText =
    activeLineIdx >= 0
      ? webRadio?.radioLyrics.lines[activeLineIdx]?.text ?? ""
      : "";

  const statusLabel = isBuffering
    ? t("media.bufferingShort")
    : isPlaying
    ? t("webradio.liveLabel")
    : webRadio?.activeStation
    ? t("media.paused")
    : t("radioCard.readyLabel");

  const stationName = activeStation?.name ?? t("settings.sections.radio");
  const trackText = nowPlaying?.title?.trim()
    ? nowPlaying.artist?.trim()
      ? `${nowPlaying.artist.trim()} · ${nowPlaying.title.trim()}`
      : nowPlaying.title.trim()
    : isBuffering
    ? t("karaoke.radioConnecting")
    : isPlaying
    ? t("karaoke.radioWaitingTitle")
    : stations.length === 0
    ? t("radioCard.emptyShort")
    : t("karaoke.radioPaused");

  const finitePct =
    webRadio?.isFiniteActive && webRadio.finiteDurationMs > 0
      ? Math.min(100, (webRadio.finitePositionMs / webRadio.finiteDurationMs) * 100)
      : 0;

  const hoverGear = !editMode && onOpenSettings && (
    <button
      type="button"
      data-widget-settings-trigger="true"
      onClick={(e) => {
        e.stopPropagation();
        onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null);
      }}
      title={t("radioPopover.title")}
      aria-label={t("radioPopover.title")}
      className="absolute right-1.5 top-1.5 z-30 flex h-5 w-5 items-center justify-center rounded-full bg-white/80 text-zinc-700 opacity-0 shadow-xs backdrop-blur-md transition-opacity duration-150 group-hover/radio:opacity-100 focus-visible:opacity-100 hover:bg-white hover:text-zinc-950 dark:bg-zinc-900/80 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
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

  const backdropNode = cardPrefs.showAmbientBackdrop && accentRgb && (
    <div
      aria-hidden="true"
      style={{
        background: `radial-gradient(ellipse 95% 95% at 18% 22%, rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, ${
          isLive ? 0.28 : 0.14
        }) 0%, transparent 72%)`,
      }}
      className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300"
    />
  );

  const liveDotCls = isBuffering
    ? "animate-pulse bg-amber-400"
    : isPlaying
    ? "animate-pulse bg-emerald-400"
    : "bg-zinc-400/70";

  // ---------------------------------------------------------------------------
  // LAYOUT 1: 1x1 (96x96 px) — Logo stazione + pallino Live + Play/Pause
  // ---------------------------------------------------------------------------
  if (colSpan === 1 && rowSpan === 1) {
    return (
      <div
        ref={rootRef}
        className="group/radio relative flex h-full min-h-0 w-full flex-col items-center justify-between overflow-hidden rounded-2xl p-1.5"
      >
        {backdropNode}
        {hoverGear}

        <div className="relative z-10 flex w-full items-center justify-between">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/8 px-1.5 py-0.5 text-[7.5px] font-bold uppercase tracking-wide dark:bg-white/12">
            <span className={`h-1.5 w-1.5 rounded-full ${liveDotCls}`} />
            {isPlaying ? "LIVE" : isBuffering ? "…" : "FM"}
          </span>
        </div>

        <button
          type="button"
          onClick={handleTogglePlay}
          disabled={!activeStation}
          aria-label={isLive ? t("media.pauseShort") : t("media.play")}
          className="relative z-10 flex items-center justify-center rounded-2xl transition active:scale-95 disabled:opacity-40 cursor-pointer"
        >
          <StationLogo
            station={activeStation}
            sizeClass="h-[42px] w-[42px]"
            roundedClass="rounded-2xl"
            textSizeClass="text-[14px]"
          />
          <span
            style={isLive ? { backgroundColor: accentHex } : undefined}
            className={`absolute inset-0 flex items-center justify-center rounded-2xl text-white backdrop-blur-[1px] transition-opacity duration-150 ${
              isLive
                ? "bg-black/45 opacity-0 group-hover/radio:opacity-100"
                : "bg-black/40 opacity-95"
            }`}
          >
            {isLive ? (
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
          </span>
        </button>

        <div className="relative z-10 w-full min-w-0">
          <div className="truncate text-center text-[8.5px] font-bold leading-tight">
            {stationName}
          </div>
          {nowPlaying?.title?.trim() && (
            <div className="truncate text-center text-[7px] leading-tight opacity-60">
              {nowPlaying.title}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // LAYOUT 2A: 2C+ x 1R orizzontale (198x96 / 300x96 px)
  // ---------------------------------------------------------------------------
  if (colSpan >= 2 && rowSpan === 1) {
    return (
      <div
        ref={rootRef}
        className="group/radio relative flex h-full min-h-0 w-full items-center gap-2 overflow-hidden rounded-2xl px-2 py-1.5"
      >
        {backdropNode}
        {hoverGear}

        <button
          type="button"
          onClick={handleTogglePlay}
          disabled={!activeStation}
          aria-label={isLive ? t("media.pauseShort") : t("media.play")}
          className="relative z-10 shrink-0 rounded-xl transition active:scale-96 disabled:opacity-40 cursor-pointer"
        >
          <StationLogo
            station={activeStation}
            sizeClass="h-[58px] w-[58px]"
            textSizeClass="text-[15px]"
          />
        </button>

        <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-between self-stretch py-0.5">
          <div className="min-w-0 pr-5">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/8 px-1.5 py-px text-[7.5px] font-bold uppercase dark:bg-white/12">
                <span className={`h-1.5 w-1.5 rounded-full ${liveDotCls}`} />
                {statusLabel}
              </span>
              <span className="min-w-0 flex-1 truncate text-[11px] font-bold leading-tight">
                {stationName}
              </span>
              {colSpan >= 3 && <MiniEqualizer playing={isPlaying} color={accentHex} />}
            </div>
            <div className="mt-1 truncate text-[9px] leading-tight opacity-65">
              {errorMsg ? errorMsg : trackText}
            </div>
          </div>

          {webRadio?.isFiniteActive && webRadio.finiteDurationMs > 0 && (
            <div
              data-no-panel-swipe="true"
              onClick={(e) => {
                if (!webRadio.finiteCanSeek) return;
                const r = e.currentTarget.getBoundingClientRect();
                if (r.width <= 0) return;
                const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
                webRadio.seekFiniteMs(Math.round(ratio * webRadio.finiteDurationMs));
              }}
              className="flex items-center gap-1.5 text-[7.5px] tabular-nums"
            >
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-black/12 dark:bg-white/14">
                <div
                  style={{ width: `${finitePct.toFixed(1)}%`, backgroundColor: accentHex }}
                  className="h-full rounded-full"
                />
              </div>
              <span className="opacity-55">
                {formatMediaTime(webRadio.finitePositionMs / 1000)}
              </span>
            </div>
          )}

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={stations.length < 2}
              onClick={() => handleSkip(-1)}
              title={t("media.prevStation")}
              aria-label={t("media.prevStation")}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-black/6 transition hover:bg-black/14 disabled:opacity-30 dark:bg-white/10 cursor-pointer"
            >
              <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
              </svg>
            </button>
            <button
              type="button"
              disabled={!activeStation}
              onClick={handleTogglePlay}
              aria-label={isLive ? t("media.pauseShort") : t("media.play")}
              style={{ backgroundColor: accentHex }}
              className="flex h-7 w-7 items-center justify-center rounded-full text-white shadow-sm transition hover:opacity-92 active:scale-95 disabled:opacity-40 cursor-pointer"
            >
              {isLive ? (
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
              disabled={stations.length < 2}
              onClick={() => handleSkip(1)}
              title={t("media.nextStation")}
              aria-label={t("media.nextStation")}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-black/6 transition hover:bg-black/14 disabled:opacity-30 dark:bg-white/10 cursor-pointer"
            >
              <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
              </svg>
            </button>
            {webRadio?.activeStation && (
              <button
                type="button"
                onClick={handleStop}
                title={t("media.stopRadio")}
                aria-label={t("media.stopRadio")}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-black/6 opacity-75 transition hover:bg-rose-500/20 hover:text-rose-500 hover:opacity-100 dark:bg-white/10 cursor-pointer"
              >
                <svg className="h-2.5 w-2.5" fill="currentColor" viewBox="0 0 24 24">
                  <rect x="6" y="6" width="12" height="12" rx="1.5" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Q3: elenco stazioni compatto su 3x1 */}
        {colSpan >= 3 && (
          <div className="relative z-10 flex h-full w-[92px] shrink-0 flex-col gap-0.5 overflow-y-auto border-l border-black/8 pl-1.5 dark:border-white/10">
            {stations.slice(0, 6).map((st) => {
              const active = webRadio?.activeStationId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => tuneStation(st)}
                  className={`flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-[7.5px] leading-tight transition cursor-pointer ${
                    active
                      ? "bg-emerald-500/20 font-bold text-emerald-600 dark:text-emerald-300"
                      : "hover:bg-black/6 dark:hover:bg-white/10"
                  }`}
                >
                  <span
                    style={{ backgroundColor: st.accentHex?.trim() || "#10b981" }}
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                  />
                  <span className="min-w-0 flex-1 truncate">{st.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // LAYOUT 2B: 1C x 2R+ verticale (96x198 / 96x300 px)
  // ---------------------------------------------------------------------------
  if (colSpan === 1 && rowSpan >= 2) {
    const quickList = stations.slice(0, rowSpan >= 3 ? 4 : 2);
    return (
      <div
        ref={rootRef}
        className="group/radio relative flex h-full min-h-0 w-full flex-col items-center justify-between gap-1 overflow-hidden rounded-2xl px-1.5 py-2 text-center"
      >
        {backdropNode}
        {hoverGear}

        <span className="relative z-10 inline-flex items-center gap-1 rounded-full bg-black/8 px-2 py-0.5 text-[7.5px] font-bold uppercase dark:bg-white/12">
          <span className={`h-1.5 w-1.5 rounded-full ${liveDotCls}`} />
          {statusLabel}
        </span>

        <button
          type="button"
          onClick={handleTogglePlay}
          disabled={!activeStation}
          aria-label={isLive ? t("media.pauseShort") : t("media.play")}
          className="relative z-10 rounded-2xl transition active:scale-96 cursor-pointer"
        >
          <StationLogo
            station={activeStation}
            sizeClass="h-[52px] w-[52px]"
            roundedClass="rounded-2xl"
            textSizeClass="text-[16px]"
          />
        </button>

        <div className="relative z-10 w-full min-w-0">
          <div className="truncate text-[10.5px] font-bold leading-tight">
            {stationName}
          </div>
          <div className="mt-0.5 line-clamp-2 text-[8px] leading-tight opacity-65">
            {errorMsg ? errorMsg : trackText}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-center gap-0.5">
          <button
            type="button"
            disabled={stations.length < 2}
            onClick={() => handleSkip(-1)}
            aria-label={t("media.prevStation")}
            className="flex h-6 w-6 items-center justify-center rounded-full bg-black/8 disabled:opacity-30 dark:bg-white/12 cursor-pointer"
          >
            <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
            </svg>
          </button>
          <button
            type="button"
            disabled={!activeStation}
            onClick={handleTogglePlay}
            aria-label={isLive ? t("media.pauseShort") : t("media.play")}
            style={{ backgroundColor: accentHex }}
            className="flex h-7 w-7 items-center justify-center rounded-full text-white shadow-sm disabled:opacity-40 cursor-pointer"
          >
            {isLive ? (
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
            disabled={stations.length < 2}
            onClick={() => handleSkip(1)}
            aria-label={t("media.nextStation")}
            className="flex h-6 w-6 items-center justify-center rounded-full bg-black/8 disabled:opacity-30 dark:bg-white/12 cursor-pointer"
          >
            <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
            </svg>
          </button>
        </div>

        {quickList.length > 0 && (
          <div className="relative z-10 w-full space-y-1 border-t border-black/8 pt-1.5 dark:border-white/8">
            {quickList.map((st) => {
              const active = webRadio?.activeStationId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => tuneStation(st)}
                  className={`flex w-full items-center gap-1 rounded-lg px-1.5 py-0.5 text-left text-[8px] font-semibold transition cursor-pointer ${
                    active
                      ? "bg-emerald-500/18 text-emerald-700 dark:text-emerald-300"
                      : "bg-black/4 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/12"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      active && isLive ? "bg-emerald-400" : "bg-zinc-400/50"
                    }`}
                  />
                  <span className="truncate">{st.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // LAYOUT 3: 2x2+ (198x198 / 300x198 / 402x198 / 2x3) — Console stazioni
  // ---------------------------------------------------------------------------
  const gridCols = colSpan >= 4 ? 4 : colSpan >= 3 ? 3 : 2;
  const maxStations = colSpan >= 3 ? 9 : 4;
  const shownStations = stations.slice(0, maxStations);

  return (
    <div
      ref={rootRef}
      className="group/radio relative flex h-full min-h-0 w-full flex-col justify-between gap-1.5 overflow-hidden rounded-2xl p-2"
    >
      {backdropNode}
      {hoverGear}

      {/* Top half Q1 (Logo) | Q2-Q3 (Info + Controlli, zero overlap sul logo) */}
      <div className="relative z-10 flex min-w-0 items-center gap-2.5">
        <StationLogo
          station={activeStation}
          sizeClass={colSpan >= 3 ? "h-[78px] w-[78px]" : "h-[44px] w-[44px]"}
          roundedClass="rounded-2xl"
          textSizeClass="text-[18px]"
        />
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-1 self-stretch py-0.5 pr-4">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="min-w-0 truncate text-[12px] font-extrabold leading-tight">
                {stationName}
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                {colSpan >= 3 && <MiniEqualizer playing={isPlaying} color={accentHex} />}
                <span className="inline-flex items-center gap-1 rounded-full bg-black/8 px-1.5 py-px text-[7px] font-bold uppercase dark:bg-white/12">
                  <span className={`h-1.5 w-1.5 rounded-full ${liveDotCls}`} />
                  {statusLabel}
                </span>
              </span>
            </div>
            <div className="mt-0.5 truncate text-[9px] leading-tight opacity-65">
              {errorMsg ? errorMsg : trackText}
            </div>
          </div>

          {/* Controlli principali allineati in Q2-Q3 */}
          <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={stations.length < 2}
          onClick={handleShuffle}
          title={t("mediaCard.shuffleShort")}
          aria-label={t("mediaCard.shuffleShort")}
          className="flex h-6 w-6 items-center justify-center rounded-full bg-black/6 opacity-75 transition hover:opacity-100 disabled:opacity-30 dark:bg-white/10 cursor-pointer"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
          </svg>
        </button>

        <button
          type="button"
          disabled={stations.length < 2}
          onClick={() => handleSkip(-1)}
          title={t("media.prevStation")}
          aria-label={t("media.prevStation")}
          className="flex h-6 w-6 items-center justify-center rounded-full bg-black/8 disabled:opacity-30 dark:bg-white/12 cursor-pointer"
        >
          <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
          </svg>
        </button>

        <button
          type="button"
          disabled={!activeStation}
          onClick={handleTogglePlay}
          aria-label={isLive ? t("media.pauseShort") : t("media.play")}
          style={{ backgroundColor: accentHex }}
          className="flex h-7 w-7 items-center justify-center rounded-full text-white shadow-md transition hover:opacity-92 active:scale-95 disabled:opacity-40 cursor-pointer"
        >
          {isLive ? (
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
          disabled={stations.length < 2}
          onClick={() => handleSkip(1)}
          title={t("media.nextStation")}
          aria-label={t("media.nextStation")}
          className="flex h-6 w-6 items-center justify-center rounded-full bg-black/8 disabled:opacity-30 dark:bg-white/12 cursor-pointer"
        >
          <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
          </svg>
        </button>

        <button
          type="button"
          disabled={!webRadio?.activeStation}
          onClick={handleStop}
          title={t("media.stopRadio")}
          aria-label={t("media.stopRadio")}
          className="flex h-6 w-6 items-center justify-center rounded-full bg-black/6 opacity-75 transition hover:bg-rose-500/20 hover:text-rose-500 hover:opacity-100 disabled:opacity-30 dark:bg-white/10 cursor-pointer"
        >
          <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
            <rect x="6" y="6" width="12" height="12" rx="1.5" />
          </svg>
        </button>
          </div>
        </div>
      </div>

      {cardPrefs.showLiveLyrics && colSpan >= 3 && activeLyricText && (
        <div className="relative z-10 truncate rounded-lg bg-black/5 px-2 py-1 text-center text-[9.5px] font-semibold italic opacity-85 dark:bg-white/6">
          “{activeLyricText}”
        </div>
      )}

      {/* Griglia stazioni preferite */}
      {cardPrefs.showStationGrid && (
        <div className="relative z-10 min-h-0 flex-1 overflow-y-auto">
          {shownStations.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-xl bg-black/4 px-2 text-center text-[9px] opacity-60 dark:bg-white/5">
              {t("webradio.empty")}
            </div>
          ) : (
            <div
              style={{
                gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
              }}
              className="grid gap-1"
            >
              {shownStations.map((st) => {
                const active = webRadio?.activeStationId === st.id;
                const stAccent = st.accentHex?.trim() || "#10b981";
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => tuneStation(st)}
                    style={
                      active
                        ? {
                            borderColor: `${stAccent}88`,
                            backgroundColor: `${stAccent}1f`,
                          }
                        : undefined
                    }
                    className={`flex min-w-0 items-center gap-1.5 rounded-xl border px-1.5 py-1 text-left transition cursor-pointer ${
                      active
                        ? "font-bold"
                        : "border-transparent bg-black/4 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10"
                    }`}
                  >
                    <StationLogo
                      station={st}
                      sizeClass="h-5 w-5"
                      roundedClass="rounded-md"
                      textSizeClass="text-[7px]"
                    />
                    <span className="min-w-0 flex-1 truncate text-[8px] leading-tight">
                      {st.name}
                    </span>
                    {active && isLive && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
