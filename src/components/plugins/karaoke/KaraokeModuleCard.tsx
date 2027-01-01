import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "../../../i18n";
import { useCoverAccent, useIsDarkSurface } from "../../../hooks/useCoverAccent";
import type { LocalMediaController } from "../../../hooks/useLocalMedia";
import type {
  KaraokeFontSize,
  KaraokeHighlightMode,
  LyricsPayload,
  MediaPayload,
  MediaPreferences,
} from "../../../types/plugins";
import {
  formatOffsetShort,
  getActiveLyricIndex,
  parseHexRgb,
} from "../media/mediaCardTypes";
import type { WebRadioController } from "../radio/webRadioCardTypes";
import {
  CardGearButton,
  DEFAULT_KARAOKE_CARD_PREFS,
  type KaraokeCardPrefs,
} from "../utility/utilityCardTypes";
import { KaraokePopover } from "./KaraokePopover";

const EMPTY_LYRICS: LyricsPayload = {
  trackKey: "",
  status: "idle",
  instrumental: false,
  sourceTitle: null,
  sourceArtist: null,
  lines: [],
};

export interface KaraokeModuleCardProps {
  colSpan: number;
  rowSpan: number;
  media: MediaPayload | null;
  lyrics: LyricsPayload;
  livePositionMs: number;
  mediaPrefs?: MediaPreferences;
  localMedia?: LocalMediaController;
  webRadio?: WebRadioController;
  lastActiveSource?: "local" | "radio" | "smtc" | null;
  editMode?: boolean;
  onTogglePlayPause?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onUpdateMediaPrefs?: (next: MediaPreferences) => void;
  cardPrefs?: KaraokeCardPrefs;
  externalSettingsOpen?: boolean;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
  onCloseSettings?: () => void;
  onPopoverOpenChange?: (open: boolean) => void;
}

export const KaraokeModuleCard: React.FC<KaraokeModuleCardProps> = ({
  colSpan,
  rowSpan,
  media,
  lyrics,
  livePositionMs,
  mediaPrefs,
  localMedia,
  webRadio,
  lastActiveSource,
  editMode = false,
  onTogglePlayPause,
  onPrev,
  onNext,
  onUpdateMediaPrefs,
  cardPrefs = DEFAULT_KARAOKE_CARD_PREFS,
  externalSettingsOpen = false,
  onOpenSettings,
  onCloseSettings,
  onPopoverOpenChange,
}) => {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [rootEl, setRootEl] = useState<HTMLDivElement | null>(null);
  const [popoverOpen, setPopoverOpen] = useState<boolean>(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);

  const highlightMode: KaraokeHighlightMode = mediaPrefs?.karaokeHighlightMode ?? "fill";
  const fontSize: KaraokeFontSize = mediaPrefs?.karaokeFontSize ?? "md";
  const offsetMs: number = mediaPrefs?.lyricsOffsetMs ?? 0;

  useEffect(() => {
    onPopoverOpenChange?.(popoverOpen);
    return () => {
      onPopoverOpenChange?.(false);
    };
  }, [popoverOpen, onPopoverOpenChange]);

  const setRootNode = (el: HTMLDivElement | null) => {
    rootRef.current = el;
    setRootEl(el);
  };

  const resolvedSource: "local" | "radio" | "smtc" | "idle" = useMemo(() => {
    const isLocalPlaying = Boolean(localMedia?.isPlaying);
    const isRadioPlaying = Boolean(webRadio?.isPlaying);
    const isSmtcPlaying = Boolean(media?.isPlaying);
    if (lastActiveSource === "radio" && isRadioPlaying) return "radio";
    if (lastActiveSource === "local" && isLocalPlaying) return "local";
    if (lastActiveSource === "smtc" && isSmtcPlaying) return "smtc";
    if (isLocalPlaying) return "local";
    if (isRadioPlaying) return "radio";
    if (isSmtcPlaying) return "smtc";
    if (lastActiveSource === "radio" && webRadio?.activeStation) return "radio";
    if (lastActiveSource === "local" && localMedia?.activeTrack) return "local";
    if (media) return "smtc";
    if (localMedia?.activeTrack) return "local";
    if (webRadio?.activeStation) return "radio";
    return "idle";
  }, [lastActiveSource, localMedia, webRadio, media]);

  const activeLyrics: LyricsPayload =
    resolvedSource === "local" && localMedia
      ? localMedia.lyrics
      : resolvedSource === "radio" && webRadio
      ? webRadio.radioLyrics
      : lyrics ?? EMPTY_LYRICS;

  const positionMs =
    resolvedSource === "local" && localMedia
      ? localMedia.positionMs
      : resolvedSource === "radio" && webRadio
      ? webRadio.radioLivePositionMs
      : livePositionMs;

  const isPlaying =
    resolvedSource === "local"
      ? Boolean(localMedia?.isPlaying)
      : resolvedSource === "radio"
      ? Boolean(webRadio?.isPlaying)
      : Boolean(media?.isPlaying);

  const titleText =
    resolvedSource === "local"
      ? localMedia?.syntheticMediaPayload?.title?.trim() || t("karaoke.noTrackTitle")
      : resolvedSource === "radio"
      ? webRadio?.nowPlaying?.title?.trim() ||
        webRadio?.activeStation?.name ||
        t("karaoke.noTrackTitle")
      : media?.title?.trim() || t("karaoke.noTrackTitle");

  const artistText =
    resolvedSource === "local"
      ? localMedia?.syntheticMediaPayload?.artist?.trim() || t("mediaCard.sourceLocalShort")
      : resolvedSource === "radio"
      ? webRadio?.nowPlaying?.artist?.trim() ||
        webRadio?.activeStation?.name ||
        t("settings.sections.radio")
      : media?.artist?.trim() || media?.appName?.trim() || t("media.unknownSource");

  const sourceLabel =
    resolvedSource === "local"
      ? t("mediaCard.sourceLocalShort")
      : resolvedSource === "radio"
      ? t("webradio.liveLabel")
      : resolvedSource === "smtc"
      ? media?.appName?.trim().slice(0, 10) || t("mediaCard.sourceSmtcShort")
      : t("mediaCard.idleLabel");

  const artSrc =
    resolvedSource === "local"
      ? localMedia?.syntheticMediaPayload?.thumbnail ?? null
      : resolvedSource === "radio"
      ? webRadio?.activeStation?.iconUrl ?? null
      : media?.thumbnail ?? null;

  const isDarkSurface = useIsDarkSurface(rootEl);
  const coverAccent = useCoverAccent(resolvedSource === "radio" ? null : artSrc);
  const accentHex =
    resolvedSource === "radio"
      ? webRadio?.activeStation?.accentHex?.trim() || "#10b981"
      : coverAccent
      ? isDarkSurface
        ? coverAccent.dark
        : coverAccent.light
      : null;
  const accentRgb = useMemo(() => parseHexRgb(accentHex), [accentHex]);
  const accentColor = accentHex ?? "var(--wdi-accent)";

  const effectivePosMs = Math.max(0, positionMs + offsetMs);
  const activeIdx = useMemo(
    () =>
      activeLyrics.status === "synced"
        ? getActiveLyricIndex(activeLyrics, effectivePosMs)
        : activeLyrics.lines.length > 0
        ? 0
        : -1,
    [activeLyrics, effectivePosMs]
  );

  const patchPrefs = (patch: Partial<MediaPreferences>) => {
    if (!onUpdateMediaPrefs) return;
    onUpdateMediaPrefs({
      showLyrics: mediaPrefs?.showLyrics ?? true,
      showRadio: mediaPrefs?.showRadio ?? true,
      karaokeHighlightMode: mediaPrefs?.karaokeHighlightMode ?? "fill",
      karaokeFontSize: mediaPrefs?.karaokeFontSize ?? "md",
      lyricsOffsetMs: mediaPrefs?.lyricsOffsetMs ?? 0,
      showEdgeProgressBar: mediaPrefs?.showEdgeProgressBar,
      ...patch,
    });
  };

  const handleTogglePlay = () => {
    if (resolvedSource === "local" && localMedia) {
      localMedia.togglePlayPause();
      return;
    }
    if (resolvedSource === "radio" && webRadio) {
      webRadio.togglePlayPauseRadio();
      return;
    }
    onTogglePlayPause?.();
  };

  const handlePrev = () => {
    if (resolvedSource === "local" && localMedia) {
      localMedia.prevTrack();
      return;
    }
    if (resolvedSource === "radio" && webRadio) {
      webRadio.skipStation(-1);
      return;
    }
    onPrev?.();
  };

  const handleNext = () => {
    if (resolvedSource === "local" && localMedia) {
      localMedia.nextTrack();
      return;
    }
    if (resolvedSource === "radio" && webRadio) {
      webRadio.skipStation(1);
      return;
    }
    onNext?.();
  };

  const openPopover = () => {
    onCloseSettings?.();
    setAnchorRect(rootRef.current?.getBoundingClientRect() ?? null);
    setPopoverOpen(true);
  };

  const handleClosePopover = useCallback(() => {
    setPopoverOpen(false);
  }, []);

  const isWide = colSpan >= 3;
  const isTall = rowSpan >= 2;
  const maxLines =
    rowSpan >= 3 ? 7 : rowSpan === 2 ? (colSpan >= 4 ? 5 : 4) : colSpan >= 3 ? 3 : 2;
  const windowLines = useMemo(() => {
    if (activeLyrics.lines.length === 0) return [];
    const pivot = activeIdx >= 0 ? activeIdx : 0;
    const before = Math.floor((maxLines - 1) / 2);
    const start = Math.max(0, Math.min(activeLyrics.lines.length - maxLines, pivot - before));
    return activeLyrics.lines.slice(start, start + maxLines).map((line, i) => ({
      line,
      idx: start + i,
    }));
  }, [activeLyrics.lines, activeIdx, maxLines]);

  const backdrop = accentRgb && (
    <div
      aria-hidden="true"
      style={{
        background: `radial-gradient(ellipse 95% 90% at 50% 0%, rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 0.22) 0%, transparent 72%)`,
      }}
      className="pointer-events-none absolute inset-0 rounded-2xl"
    />
  );

  const modePill = (
    <button
      type="button"
      onClick={() =>
        patchPrefs({
          karaokeHighlightMode: highlightMode === "fill" ? "glow" : "fill",
        })
      }
      title={
        highlightMode === "fill"
          ? t("media.settings.karaokeHighlightFill")
          : t("media.settings.karaokeHighlightGlow")
      }
      className="shrink-0 rounded-full bg-black/8 px-1.5 py-px text-[7.5px] font-bold uppercase tracking-wide transition hover:bg-black/14 dark:bg-white/12 dark:hover:bg-white/20 cursor-pointer"
    >
      {highlightMode === "fill" ? "Fill" : "Glow"}
    </button>
  );

  const popoverBtn = (
    <button
      type="button"
      disabled={editMode}
      onClick={openPopover}
      title={t("karaoke.openPopover")}
      aria-label={t("karaoke.openPopover")}
      className="flex shrink-0 items-center gap-0.5 rounded-full bg-black/8 px-1.5 py-px text-[7.5px] font-bold transition hover:bg-black/14 disabled:opacity-40 dark:bg-white/12 dark:hover:bg-white/20 cursor-pointer"
    >
      {isWide && <span>Popover</span>}
      <span aria-hidden="true">⤢</span>
    </button>
  );

  const activeLineSize =
    colSpan >= 4
      ? "text-[13.5px]"
      : colSpan === 3 && isTall
      ? "text-[11.5px]"
      : isTall
      ? "text-[10.5px]"
      : "text-[9.5px]";
  const sideLineSize = colSpan >= 4 ? "text-[10.5px]" : isTall ? "text-[9px]" : "text-[8px]";

  const lyricsBody = (
    <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center gap-1 overflow-hidden px-1.5 text-center">
      {activeLyrics.status === "loading" ? (
        <span className="text-[9.5px] opacity-60">{t("karaoke.syncing")}</span>
      ) : activeLyrics.instrumental ? (
        <span className="text-[10px] font-semibold opacity-75">
          ♪ {t("karaoke.instrumentalLabel")} ♪
        </span>
      ) : windowLines.length === 0 ? (
        <span className="truncate max-w-full text-[9.5px] opacity-60">
          {activeLyrics.status === "not_found"
            ? t("karaoke.notFound")
            : t("karaoke.idlePrompt")}
        </span>
      ) : (
        windowLines.map(({ line, idx }) => {
          const isActive = activeLyrics.status === "synced" && idx === activeIdx;
          return (
            <div
              key={`${line.timeMs}-${idx}`}
              style={
                isActive
                  ? highlightMode === "glow"
                    ? { color: accentColor, textShadow: `0 0 12px ${accentColor}` }
                    : {
                        backgroundImage: `linear-gradient(90deg, ${accentColor}, currentColor)`,
                        WebkitBackgroundClip: "text",
                        color: "transparent",
                      }
                  : undefined
              }
              className={`max-w-full truncate leading-snug transition-all duration-200 ${
                isActive
                  ? `${activeLineSize} font-extrabold`
                  : `${sideLineSize} font-medium opacity-50`
              }`}
            >
              {line.text || "♪"}
            </div>
          );
        })
      )}
    </div>
  );

  const gearBtn = !editMode && onOpenSettings && (
    <CardGearButton
      title={t("karaokePopover.title")}
      hoverGroupClass="group-hover/karaoke:opacity-100"
      onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
    />
  );

  const popoverPortal = popoverOpen && (
    <KaraokePopover
      title={titleText}
      artist={artistText}
      sourceLabel={sourceLabel}
      isPlaying={isPlaying}
      lyrics={activeLyrics}
      positionMs={positionMs}
      offsetMs={offsetMs}
      highlightMode={highlightMode}
      fontSize={fontSize}
      accentHex={accentHex}
      anchorRect={anchorRect}
      onTogglePlayPause={handleTogglePlay}
      onPrev={handlePrev}
      onNext={handleNext}
      onChangeMode={(m) => patchPrefs({ karaokeHighlightMode: m })}
      onChangeFontSize={(s) => patchPrefs({ karaokeFontSize: s })}
      onAdjustOffset={(d) =>
        patchPrefs({ lyricsOffsetMs: Math.max(-15000, Math.min(15000, offsetMs + d)) })
      }
      reassertBoundsKey={externalSettingsOpen}
      onResetOffset={() => patchPrefs({ lyricsOffsetMs: 0 })}
      onClose={handleClosePopover}
    />
  );

  if (rowSpan === 1) {
    return (
      <div
        ref={setRootNode}
        className="group/karaoke relative flex h-full min-h-0 w-full flex-col justify-between gap-1 overflow-hidden rounded-2xl p-1.5"
      >
        {backdrop}
        {gearBtn}
        <div className={`relative z-10 flex items-center justify-between gap-1 ${onOpenSettings ? "pr-5" : ""}`}>
          {modePill}
          {popoverBtn}
        </div>
        {lyricsBody}
        {popoverPortal}
      </div>
    );
  }

  if (colSpan === 2 && rowSpan === 2) {
    return (
      <div
        ref={setRootNode}
        className="group/karaoke relative flex h-full min-h-0 w-full flex-col justify-between gap-1.5 overflow-hidden rounded-2xl p-2"
      >
        {backdrop}
        {gearBtn}
        <div className={`relative z-10 flex items-center justify-between gap-1 ${onOpenSettings ? "pr-5" : ""}`}>
          <div className="flex min-w-0 items-center gap-1">
            {cardPrefs.showSourceBadge && (
              <span className="truncate rounded-full bg-black/8 px-1.5 py-px text-[7px] font-bold uppercase opacity-75 dark:bg-white/12">
                {sourceLabel}
              </span>
            )}
            {modePill}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? t("media.pauseShort") : t("media.play")}
              style={accentHex ? { backgroundColor: accentHex } : undefined}
              className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--wdi-accent)] text-white cursor-pointer"
            >
              {isPlaying ? (
                <svg className="h-2.5 w-2.5" fill="currentColor" viewBox="0 0 24 24">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg className="h-2.5 w-2.5 translate-x-px" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>
            <button
              type="button"
              disabled={editMode}
              onClick={openPopover}
              title={t("karaoke.openPopover")}
              aria-label={t("karaoke.openPopover")}
              className="flex h-5 w-5 items-center justify-center rounded-md bg-black/8 text-[10px] font-bold hover:bg-black/14 disabled:opacity-40 dark:bg-white/12 cursor-pointer"
            >
              ⤢
            </button>
          </div>
        </div>
        {lyricsBody}
        {popoverPortal}
      </div>
    );
  }

  return (
    <div
      ref={setRootNode}
      className="group/karaoke relative flex h-full min-h-0 w-full flex-col justify-between gap-1.5 overflow-hidden rounded-2xl p-2"
    >
      {backdrop}
      {gearBtn}
      <div className={`relative z-10 flex items-center justify-between gap-2 ${onOpenSettings ? "pr-5" : ""}`}>
        <div className="flex min-w-0 items-center gap-1.5">
          {cardPrefs.showMiniCover && (artSrc ? (
            <img
              src={artSrc}
              alt={titleText}
              className="h-6 w-6 shrink-0 rounded-md object-cover ring-1 ring-inset ring-white/15"
            />
          ) : (
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-black/10 text-[10px] dark:bg-white/10">
              ♪
            </div>
          ))}
          <div className="min-w-0">
            <div className="truncate text-[9.5px] font-bold leading-tight">{titleText}</div>
            <div className="truncate text-[7.5px] opacity-60 leading-tight">{artistText}</div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {modePill}
          {popoverBtn}
        </div>
      </div>

      {lyricsBody}

      {cardPrefs.showSyncFooter && (
      <div className="relative z-10 flex items-center justify-between gap-1.5 border-t border-black/6 pt-1 text-[8px] font-bold dark:border-white/8">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? t("media.pauseShort") : t("media.play")}
            style={accentHex ? { backgroundColor: accentHex } : undefined}
            className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--wdi-accent)] text-white cursor-pointer"
          >
            {isPlaying ? (
              <svg className="h-2.5 w-2.5" fill="currentColor" viewBox="0 0 24 24">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg className="h-2.5 w-2.5 translate-x-px" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>
          {cardPrefs.showSourceBadge && (
            <span className="rounded-full bg-black/6 px-1.5 py-px text-[7px] uppercase opacity-70 dark:bg-white/10">
              {sourceLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-0.5 font-mono tabular-nums">
          <button
            type="button"
            onClick={() => patchPrefs({ lyricsOffsetMs: Math.max(-15000, offsetMs - 250) })}
            title={t("karaoke.offsetDelay")}
            className="rounded bg-black/6 px-1.5 py-0.5 hover:bg-black/12 dark:bg-white/10 cursor-pointer"
          >
            -0.25s
          </button>
          <button
            type="button"
            onClick={() => patchPrefs({ lyricsOffsetMs: 0 })}
            title={t("karaoke.offsetReset")}
            className="min-w-[34px] rounded px-1 py-0.5 text-center opacity-75 hover:opacity-100 cursor-pointer"
          >
            {formatOffsetShort(offsetMs)}
          </button>
          <button
            type="button"
            onClick={() => patchPrefs({ lyricsOffsetMs: Math.min(15000, offsetMs + 250) })}
            title={t("karaoke.offsetAdvance")}
            className="rounded bg-black/6 px-1.5 py-0.5 hover:bg-black/12 dark:bg-white/10 cursor-pointer"
          >
            +0.25s
          </button>
        </div>
      </div>
      )}

      {popoverPortal}
    </div>
  );
};
