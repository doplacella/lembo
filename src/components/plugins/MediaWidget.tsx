import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { useCoverAccent, useIsDarkSurface } from "../../hooks/useCoverAccent";
import { formatRepeatModeLabel } from "../../utils/localMediaCore";
import { normalizeWheelDeltaY } from "../island/constants";
import { MediaPlayerColumn } from "./media/MediaPlayerColumn";
import { KaraokeStageColumn } from "./media/KaraokeStageColumn";
import { WebRadioColumn } from "./media/WebRadioColumn";
import { LocalQueueColumn } from "./media/LocalQueueColumn";

type MediaRightView = "lyrics" | "queue" | "radio";
type ActiveSourceMode = "local" | "radio" | "smtc" | "idle";
const RIGHT_VIEW_ORDER: readonly MediaRightView[] = ["lyrics", "queue", "radio"];
const LAST_MEDIA_VIEW_KEY = "wdi_media_last_view_v1";
const MEDIA_VIEW_WHEEL_THRESHOLD = 20;
const MEDIA_VIEW_WHEEL_COOLDOWN_MS = 300;

function parseAccentHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function mixHexChannel(channel: number, target: number, ratio: number): number {
  return Math.max(0, Math.min(255, Math.round(channel + (target - channel) * ratio)));
}

function buildPanelAccentStyle(
  hex: string | null | undefined
): React.CSSProperties | undefined {
  if (!hex) return undefined;
  const rgb = parseAccentHexRgb(hex);
  if (!rgb) return undefined;
  const [r, g, b] = rgb;
  const rgba = (a: number) => `rgba(${r}, ${g}, ${b}, ${a})`;
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const onSolid = luminance > 0.36 ? "#09090b" : "#ffffff";
  const onSolidSoft =
    luminance > 0.36 ? "rgba(9, 9, 11, 0.14)" : "rgba(255, 255, 255, 0.22)";
  const toHex = (nr: number, ng: number, nb: number) =>
    `#${[nr, ng, nb].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
  const strongHex = toHex(
    mixHexChannel(r, 0, 0.18),
    mixHexChannel(g, 0, 0.18),
    mixHexChannel(b, 0, 0.18)
  );
  const hoverHex = toHex(
    mixHexChannel(r, 255, 0.16),
    mixHexChannel(g, 255, 0.16),
    mixHexChannel(b, 255, 0.16)
  );

  const vars: Record<string, string> = {
    "--wdi-accent": hex,
    "--wdi-accent-soft": rgba(0.18),
    "--wdi-accent-strong": strongHex,
    "--wdi-accent-text": hex,
    "--wdi-accent-text-light": strongHex,
    "--wdi-accent-text-dark": hoverHex,
    "--wdi-accent-icon": hex,
    "--wdi-accent-icon-light": strongHex,
    "--wdi-accent-icon-dark": hoverHex,
    "--wdi-accent-surface": rgba(0.08),
    "--wdi-accent-surface-light": rgba(0.07),
    "--wdi-accent-surface-dark": rgba(0.11),
    "--wdi-accent-surface-strong": rgba(0.16),
    "--wdi-accent-surface-strong-light": rgba(0.14),
    "--wdi-accent-surface-strong-dark": rgba(0.22),
    "--wdi-accent-surface-hover": rgba(0.24),
    "--wdi-accent-surface-hover-light": rgba(0.2),
    "--wdi-accent-surface-hover-dark": rgba(0.28),
    "--wdi-accent-border": rgba(0.22),
    "--wdi-accent-border-light": rgba(0.22),
    "--wdi-accent-border-dark": rgba(0.28),
    "--wdi-accent-border-strong": rgba(0.45),
    "--wdi-accent-border-strong-light": rgba(0.42),
    "--wdi-accent-border-strong-dark": rgba(0.5),
    "--wdi-accent-on-solid": onSolid,
    "--wdi-accent-on-solid-soft": onSolidSoft,
    "--wdi-accent-solid-hover": hoverHex,
  };
  return vars as React.CSSProperties;
}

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

const RightViewIcon: React.FC<{ view: MediaRightView }> = ({ view }) => {
  if (view === "lyrics") {
    return (
      <svg
        className="h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h12M4 11h9M4 16h7" />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M17 18V9l4-1v8"
        />
        <circle cx="15.5" cy="18" r="1.5" />
      </svg>
    );
  }
  if (view === "queue") {
    return (
      <svg
        className="h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h10" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M18 15v6M21 18h-6" />
      </svg>
    );
  }
  return (
    <svg
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      viewBox="0 0 24 24"
    >
      <circle cx="12" cy="12" r="2" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5.5 5.5a9.2 9.2 0 0 0 0 13M18.5 5.5a9.2 9.2 0 0 1 0 13"
      />
    </svg>
  );
};

export const MediaExpandedCard: React.FC<MediaExpandedCardProps> = ({
  media,
  lyrics,
  livePositionMs,
  karaokeHighlightMode = "fill",
  karaokeFontSize = "md",
  lyricsOffsetMs = 0,
  dynamicMediaBackground = true,
  animationsEnabled = true,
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

  const [rightView, setRightView] = useState<MediaRightView>(() => {
    try {
      const saved = localStorage.getItem(LAST_MEDIA_VIEW_KEY);
      if (saved === "radio" || (saved === "queue" && Boolean(localMedia))) {
        return saved;
      }
      return "lyrics";
    } catch {
      return "lyrics";
    }
  });

  // Se localMedia non è disponibile mentre era selezionata la coda, ripiega su Karaoke
  useEffect(() => {
    if (rightView === "queue" && !localMedia) {
      setRightView("lyrics");
    }
  }, [rightView, localMedia]);

  // Attiva la ricerca testi locali solo quando la vista destra è Karaoke
  const setLocalLyricsEnabled = localMedia?.setLyricsEnabled;
  useEffect(() => {
    setLocalLyricsEnabled?.(rightView === "lyrics");
  }, [setLocalLyricsEnabled, rightView]);

  // Quando parte una sorgente esterna o locale passa alla vista Karaoke nella colonna destra
  const prevMediaLiveRef = useRef(isMediaLive);
  const prevLocalLiveRef = useRef(isLocalLive);
  useEffect(() => {
    const wasMedia = prevMediaLiveRef.current;
    prevMediaLiveRef.current = isMediaLive;
    if (!wasMedia && isMediaLive) {
      localMedia?.pauseForOtherSource();
      setPreferredSource("smtc");
      setRightView("lyrics");
    }
  }, [isMediaLive, localMedia]);

  useEffect(() => {
    const wasLocal = prevLocalLiveRef.current;
    prevLocalLiveRef.current = isLocalLive;
    if (!wasLocal && isLocalLive) {
      setPreferredSource("local");
      setRightView("lyrics");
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

  const availableViews: readonly MediaRightView[] = localMedia
    ? RIGHT_VIEW_ORDER
    : (["lyrics", "radio"] as const);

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

  const switchRightView = (next: MediaRightView) => {
    setRightView(next);
    setSourceMenuOpen(false);
    try {
      localStorage.setItem(LAST_MEDIA_VIEW_KEY, next);
    } catch {
      // Ignora errori storage in ambienti ristretti
    }
  };

  const handleRailWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const scale = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 360 : 1;
    const dy = normalizeWheelDeltaY(e);
    const dx = e.deltaX * scale;
    const delta = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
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
      const idx = Math.max(0, availableViews.indexOf(rightView));
      const nextIdx = (idx + dir + availableViews.length) % availableViews.length;
      switchRightView(availableViews[nextIdx]);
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

  // Colore accento e sfondo ambientale unificato sull'intero pannello Media
  const activeArtSrc = showRadioInPlayer
    ? radioActiveStation?.iconUrl?.trim() || null
    : activeMediaForColumn?.thumbnail || null;
  const [rootEl, setRootEl] = useState<HTMLDivElement | null>(null);
  const [prevArtSrc, setPrevArtSrc] = useState<string | null>(null);
  const [curArtSrc, setCurArtSrc] = useState<string | null>(activeArtSrc);
  const [artFadeIn, setArtFadeIn] = useState<boolean>(true);
  const [ambientFailed, setAmbientFailed] = useState<boolean>(false);
  const handleAmbientError = useCallback(() => setAmbientFailed(true), []);

  useEffect(() => {
    setAmbientFailed(false);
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

  const isDarkSurface = useIsDarkSurface(rootEl);
  const coverAccentPair = useCoverAccent(ambientFailed ? null : activeArtSrc);
  const adaptiveCoverHex = coverAccentPair
    ? isDarkSurface
      ? coverAccentPair.dark
      : coverAccentPair.light
    : null;
  const panelAccentHex = showRadioInPlayer
    ? radioActiveStation?.accentHex?.trim() || adaptiveCoverHex
    : adaptiveCoverHex;
  const panelAccentStyle = useMemo(
    () => buildPanelAccentStyle(panelAccentHex),
    [panelAccentHex]
  );
  const panelAccentRgb = panelAccentHex ? parseAccentHexRgb(panelAccentHex) : null;
  const panelTintBg = panelAccentRgb
    ? `radial-gradient(ellipse 90% 95% at 18% 30%, rgba(${panelAccentRgb[0]}, ${panelAccentRgb[1]}, ${panelAccentRgb[2]}, ${
        isDarkSurface ? 0.3 : 0.2
      }) 0%, transparent 72%), radial-gradient(ellipse 75% 85% at 88% 72%, rgba(${panelAccentRgb[0]}, ${panelAccentRgb[1]}, ${panelAccentRgb[2]}, ${
        isDarkSurface ? 0.18 : 0.12
      }) 0%, transparent 74%)`
    : undefined;
  const isAnyPlayingLive = showRadioInPlayer
    ? radioIsPlaying
    : Boolean(activeMediaForColumn?.isPlaying);

  return (
    <div
      ref={setRootEl}
      style={panelAccentStyle}
      onClick={(e) => e.stopPropagation()}
      className="wdi-accent-card relative overflow-hidden rounded-2xl"
    >
      {/* Sfondo ambientale e tinta accento unificati su tutto il pannello */}
      {dynamicMediaBackground ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
        >
          {panelTintBg && (
            <div
              style={{ background: panelTintBg }}
              className="absolute inset-0 transition-opacity duration-500"
            />
          )}
          {prevArtSrc && (
            <img
              src={prevArtSrc}
              alt=""
              referrerPolicy="no-referrer"
              className={`absolute inset-0 h-full w-full scale-125 object-cover blur-3xl saturate-150 transition-opacity duration-700 ${
                artFadeIn ? "opacity-0" : "opacity-50 dark:opacity-45"
              }`}
            />
          )}
          {curArtSrc && !ambientFailed && (
            <img
              src={curArtSrc}
              alt=""
              referrerPolicy="no-referrer"
              onError={handleAmbientError}
              className={`absolute inset-0 h-full w-full object-cover blur-3xl saturate-150 transition-opacity duration-700 ${
                artFadeIn ? "opacity-55 dark:opacity-50" : "opacity-0"
              } ${
                isAnyPlayingLive && animationsEnabled
                  ? "wdi-cover-breathe"
                  : "scale-124"
              }`}
            />
          )}
          <div className="absolute inset-0 bg-linear-to-b from-white/76 via-white/62 to-white/82 dark:from-zinc-950/72 dark:via-zinc-950/58 dark:to-zinc-950/80" />
        </div>
      ) : (
        panelTintBg && (
          <div
            aria-hidden="true"
            style={{ background: panelTintBg }}
            className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-500"
          />
        )
      )}

      <div className="relative z-10 grid h-64 min-h-0 w-full grid-cols-[minmax(224px,0.72fr)_auto_minmax(0,1.28fr)] items-stretch gap-2">
        {/* COLONNA SINISTRA: Player fisso */}
        <MediaPlayerColumn
          media={activeMediaForColumn}
          leftCardTitle={leftCardTitle}
          subtitleText={subtitleText}
          durationMs={durationMs}
          elapsedSec={elapsedSec}
          remainingSec={remainingSec}
          progressPct={progressPct}
          dynamicMediaBackground={dynamicMediaBackground}
          hideAmbientBackdrop
          transparentSurface
          accentColorOverride={panelAccentHex}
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

        {/* COLONNA CENTRALE VERTICALE: sorgente, switch viste (Karaoke / Coda / Radio), apri file */}
        <div
          onWheel={handleRailWheel}
          className="relative flex w-8 shrink-0 flex-col items-center justify-between py-2"
        >
          {/* Alto: menu sorgente compatto */}
          <div ref={sourceMenuRef} className="relative flex items-center justify-center">
            {localMedia && (
              <>
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={sourceMenuOpen}
                  aria-label={`Sorgente attiva: ${sourceChipLabel}`}
                  title={`Sorgente: ${sourceChipLabel} (clicca per opzioni)`}
                  onClick={() => setSourceMenuOpen((prev) => !prev)}
                  className={`relative flex h-6.5 w-6.5 items-center justify-center rounded-lg transition cursor-pointer ${
                    sourceMenuOpen
                      ? "wdi-accent-soft wdi-accent-text"
                      : "text-zinc-500 opacity-75 hover:bg-black/6 hover:opacity-100 dark:text-zinc-400 dark:hover:bg-white/10"
                  }`}
                >
                  <svg
                    className="h-3.5 w-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                    <circle cx="8" cy="6" r="1.5" fill="currentColor" stroke="none" />
                    <circle cx="16" cy="12" r="1.5" fill="currentColor" stroke="none" />
                    <circle cx="10" cy="18" r="1.5" fill="currentColor" stroke="none" />
                  </svg>
                  {activeSource !== "idle" && (
                    <span
                      className={`pointer-events-none absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full ${
                        activeSource === "local"
                          ? "bg-emerald-500"
                          : activeSource === "radio"
                          ? "bg-rose-500"
                          : "bg-sky-500"
                      }`}
                    />
                  )}
                </button>

                {sourceMenuOpen && (
                  <div
                    role="menu"
                    className="absolute top-0 left-9 z-40 w-48 space-y-0.5 rounded-xl border border-black/10 bg-white/95 p-1 shadow-xl backdrop-blur-md dark:border-white/12 dark:bg-zinc-900/95"
                  >
                    <div className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider opacity-55">
                      {`Sorgente: ${sourceChipLabel}`}
                    </div>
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

                    {localMedia.items.length > 0 && (
                      <>
                        <div className="my-0.5 h-px bg-black/8 dark:bg-white/10" />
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
                      </>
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

          {/* Centro: 3 icone verticali per la colonna destra (Karaoke / Coda locale / Web Radio) */}
          <div
            role="tablist"
            aria-orientation="vertical"
            aria-label="Sezione colonna destra Media Player"
            title="Scorri con la rotellina o clicca per cambiare sezione (Karaoke / Coda locale / Web Radio)"
            className="flex flex-col items-center gap-1.5"
          >
            {availableViews.map((view) => {
              const isActive = rightView === view;
              const isRadioDotLive =
                view === "radio" && isRadioLive && !isActive;
              const isLocalDotLive =
                view === "queue" && isLocalLive && !isActive;
              const showQueueAlert = view === "queue" && hasLocalAlert;
              const label =
                view === "lyrics"
                  ? "Karaoke / Testi"
                  : view === "queue"
                  ? `Coda locale (${localMedia?.items.length ?? 0})`
                  : "Web Radio";
              return (
                <button
                  key={view}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={label}
                  title={
                    showQueueAlert
                      ? `${label} · ${localMedia?.errorMsg || localMedia?.noticeMsg}`
                      : label
                  }
                  onClick={() => switchRightView(view)}
                  className={`relative flex h-7 w-7 items-center justify-center rounded-lg ${
                    animationsEnabled ? "transition" : ""
                  } cursor-pointer ${
                    isActive
                      ? "wdi-accent-soft wdi-accent-text"
                      : "text-zinc-500 opacity-75 hover:bg-black/6 hover:opacity-100 dark:text-zinc-400 dark:hover:bg-white/10"
                  }`}
                >
                  <RightViewIcon view={view} />
                  {showQueueAlert && (
                    <span
                      className={`pointer-events-none absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full ${
                        localMedia?.errorMsg ? "bg-rose-500" : "bg-amber-500"
                      }`}
                    />
                  )}
                  {isRadioDotLive && (
                    <span className="pointer-events-none absolute right-0.5 bottom-0.5 h-1.5 w-1.5 rounded-full bg-rose-500" />
                  )}
                  {isLocalDotLive && (
                    <span className="pointer-events-none absolute right-0.5 bottom-0.5 h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Basso: icona folder per aprire file audio (selezione multipla) */}
          <div className="flex items-center justify-center">
            {localMedia && (
              <button
                type="button"
                onClick={() => {
                  setPreferredSource("local");
                  void localMedia.pickFiles();
                }}
                title="Apri file audio locali (selezione multipla)"
                aria-label="Apri file audio locali (selezione multipla)"
                className="flex h-6.5 w-6.5 items-center justify-center rounded-lg text-zinc-500 opacity-75 transition hover:bg-black/6 hover:opacity-100 dark:text-zinc-400 dark:hover:bg-white/10 cursor-pointer"
              >
                <svg
                  className="h-3.5 w-3.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"
                  />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* COLONNA DESTRA: Karaoke / Coda locale / Web Radio */}
        <div className={`min-w-0 min-h-0 h-full ${rightView === "lyrics" ? "" : "p-2.5"}`}>
          {rightView === "radio" ? (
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
          ) : rightView === "queue" && localMedia ? (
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
            <KaraokeStageColumn
              media={showLocalInPlayer ? activeMediaForColumn : media}
              showingRadioInLeftCard={showRadioInPlayer}
              activeLyrics={
                showLocalInPlayer && localMedia
                  ? localMedia.lyrics
                  : showRadioInPlayer && radioLyrics
                  ? radioLyrics
                  : lyrics
              }
              effectivePosMs={
                showRadioInPlayer ? radioLivePositionMs : effectivePosMs
              }
              durationMs={showRadioInPlayer ? 0 : durationMs}
              lyricsOffsetMs={lyricsOffsetMs}
              karaokeHighlightMode={karaokeHighlightMode}
              karaokeFontSize={karaokeFontSize}
              dynamicMediaBackground={dynamicMediaBackground}
              hasKaraokeTarget={
                showLocalInPlayer
                  ? Boolean(activeMediaForColumn)
                  : showRadioInPlayer
                  ? Boolean(radioActiveStation)
                  : Boolean(media)
              }
              canSeekKaraokeLine={!showRadioInPlayer && durationMs > 0}
              radioActiveStation={showRadioInPlayer ? radioActiveStation : null}
              radioIsPlaying={showRadioInPlayer && radioIsPlaying}
              radioIsBuffering={showRadioInPlayer && radioIsBuffering}
              radioNowPlaying={showRadioInPlayer ? radioNowPlaying : null}
              radioLivePositionMs={showRadioInPlayer ? radioLivePositionMs : 0}
              onSeekMs={
                showLocalInPlayer && localMedia ? localMedia.seekToMs : onSeekMs
              }
              onChangeOffsetMs={onChangeOffsetMs}
              onSeekRadioLyricsMs={
                showRadioInPlayer ? onSeekRadioLyricsMs : undefined
              }
              activeRetryHandler={
                showLocalInPlayer && localMedia
                  ? localMedia.retryLyrics
                  : showRadioInPlayer
                  ? onRetryRadioLyrics
                  : onRetryLyrics
              }
              hideAmbientBackdrop
              transparentSurface
            />
          )}
        </div>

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
    </div>
  );
};
