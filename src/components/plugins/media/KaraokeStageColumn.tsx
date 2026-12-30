import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  KaraokeFontSize,
  KaraokeHighlightMode,
  LyricLine,
  LyricsPayload,
  MediaPayload,
  RadioNowPlayingPayload,
  WebRadioStation,
} from "../../../types/plugins";
import { useI18n } from "../../../i18n";
import { formatOffsetLabel, formatTime } from "./mediaUtils";
import { WavyLinearProgress } from "../../ui/WavyLinearProgress";

const ActiveKaraokeLineContent: React.FC<{
  line: LyricLine;
  effectivePosMs: number;
  highlightMode: KaraokeHighlightMode;
  fontSize: KaraokeFontSize;
}> = ({ line, effectivePosMs, highlightMode, fontSize }) => {
  const sizeClass =
    fontSize === "lg"
      ? "text-[23px] leading-[1.16] tracking-[-0.02em]"
      : fontSize === "sm"
      ? "text-[18.5px] leading-[1.2] tracking-[-0.015em]"
      : "text-[21px] leading-[1.18] tracking-[-0.02em]";

  if (line.words && line.words.length > 0 && highlightMode === "fill") {
    return (
      <span
        style={{
          textShadow: "0 2px 18px color-mix(in srgb, var(--wdi-accent) 32%, transparent)",
        }}
        className={`inline-flex flex-wrap items-center justify-center gap-x-1.5 font-extrabold ${sizeClass}`}
      >
        {line.words.map((w, idx) => {
          const isSung = effectivePosMs >= w.timeMs;
          return (
            <span
              key={`${idx}-${w.timeMs}`}
              style={isSung ? { color: "var(--wdi-accent-text)" } : undefined}
              className={`transition-colors duration-100 ${
                isSung ? "" : "text-zinc-900/45 dark:text-white/45"
              }`}
            >
              {w.text}
            </span>
          );
        })}
      </span>
    );
  }

  if (highlightMode === "fill") {
    const start = line.timeMs;
    const end = Math.max(start + 700, line.endTimeMs || start + 3500);
    const pct = Math.min(
      100,
      Math.max(0, ((effectivePosMs - start) / (end - start)) * 100)
    );

    return (
      <span
        style={{
          backgroundImage: `linear-gradient(90deg, var(--wdi-accent-text) 0%, var(--wdi-accent) ${Math.max(
            0,
            pct - 4
          ).toFixed(1)}%, currentColor ${pct.toFixed(
            1
          )}%, rgba(148,163,184,0.48) ${Math.min(100, pct + 5).toFixed(1)}%)`,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          WebkitTextFillColor: "transparent",
          filter:
            "drop-shadow(0 2px 14px color-mix(in srgb, var(--wdi-accent) 26%, transparent))",
        }}
        className={`inline-block font-extrabold ${sizeClass}`}
      >
        {line.text}
      </span>
    );
  }

  return (
    <span
      style={{
        textShadow: "0 0 22px color-mix(in srgb, var(--wdi-accent) 42%, transparent)",
      }}
      className={`inline-block font-extrabold text-zinc-950 dark:text-white ${sizeClass}`}
    >
      {line.text}
    </span>
  );
};

interface KaraokeStageColumnProps {
  media: MediaPayload | null;
  showingRadioInLeftCard: boolean;
  activeLyrics: LyricsPayload;
  effectivePosMs: number;
  durationMs: number;
  lyricsOffsetMs: number;
  karaokeHighlightMode: KaraokeHighlightMode;
  karaokeFontSize: KaraokeFontSize;
  hasKaraokeTarget: boolean;
  canSeekKaraokeLine: boolean;
  radioActiveStation: WebRadioStation | null;
  radioIsPlaying: boolean;
  radioIsBuffering: boolean;
  radioNowPlaying: RadioNowPlayingPayload | null;
  radioLivePositionMs: number;
  onSeekMs: (positionMs: number) => void;
  onChangeOffsetMs?: (nextOffsetMs: number) => void;
  onSeekRadioLyricsMs?: (positionMs: number) => void;
  activeRetryHandler?: (customTitle?: string, customArtist?: string) => void;
}

export const KaraokeStageColumn: React.FC<KaraokeStageColumnProps> = ({
  media,
  showingRadioInLeftCard,
  activeLyrics,
  effectivePosMs,
  durationMs,
  lyricsOffsetMs,
  karaokeHighlightMode,
  karaokeFontSize,
  hasKaraokeTarget,
  canSeekKaraokeLine,
  radioActiveStation,
  radioIsPlaying,
  radioIsBuffering,
  radioNowPlaying,
  radioLivePositionMs,
  onSeekMs,
  onChangeOffsetMs,
  onSeekRadioLyricsMs,
  activeRetryHandler,
}) => {
  const { t } = useI18n();
  const [showManualSearch, setShowManualSearch] = useState(false);
  const [queryTitle, setQueryTitle] = useState("");
  const [queryArtist, setQueryArtist] = useState("");

  const { activeLineIndex, isInstrumentalBreak } = useMemo(() => {
    if (!activeLyrics.lines.length) {
      return { activeLineIndex: -1, isInstrumentalBreak: false };
    }

    const firstLineMs = activeLyrics.lines[0].timeMs;
    if (
      activeLyrics.status === "synced" &&
      !activeLyrics.instrumental &&
      firstLineMs > 4500 &&
      effectivePosMs + 300 < firstLineMs
    ) {
      return { activeLineIndex: 0, isInstrumentalBreak: true };
    }

    let idx = 0;
    for (let i = 0; i < activeLyrics.lines.length; i++) {
      if (effectivePosMs + 140 >= activeLyrics.lines[i].timeMs) {
        idx = i;
      } else {
        break;
      }
    }

    const curLine = activeLyrics.lines[idx];
    const nextLine = activeLyrics.lines[idx + 1];
    const gapToNext = nextLine ? nextLine.timeMs - curLine.timeMs : 0;
    const interlude =
      activeLyrics.status === "synced" &&
      !activeLyrics.instrumental &&
      gapToNext > 9500 &&
      effectivePosMs > curLine.endTimeMs + 900 &&
      nextLine &&
      effectivePosMs + 700 < nextLine.timeMs;

    return { activeLineIndex: idx, isInstrumentalBreak: Boolean(interlude) };
  }, [activeLyrics, effectivePosMs]);

  const activeLine =
    activeLineIndex >= 0 && activeLineIndex < activeLyrics.lines.length
      ? activeLyrics.lines[activeLineIndex]
      : null;

  const verseProgressPct = useMemo(() => {
    if (!activeLine || isInstrumentalBreak) return 0;
    const start = activeLine.timeMs;
    const end = Math.max(start + 700, activeLine.endTimeMs || start + 3500);
    return Math.min(100, Math.max(0, ((effectivePosMs - start) / (end - start)) * 100));
  }, [activeLine, isInstrumentalBreak, effectivePosMs]);

  const handleOpenManualSearch = () => {
    if (showingRadioInLeftCard) {
      setQueryTitle(radioNowPlaying?.title ?? "");
      setQueryArtist(radioNowPlaying?.artist ?? "");
    } else {
      setQueryTitle(media?.title ?? "");
      setQueryArtist(media?.artist ?? "");
    }
    setShowManualSearch((v) => !v);
  };

  const handleSubmitManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRetryHandler) return;
    activeRetryHandler(queryTitle, queryArtist);
    setShowManualSearch(false);
  };

  const sideTextClass =
    karaokeFontSize === "lg"
      ? "text-[13px]"
      : karaokeFontSize === "sm"
      ? "text-[11px]"
      : "text-[12px]";

  const canSyncControl =
    (showingRadioInLeftCard &&
      Boolean(onSeekRadioLyricsMs) &&
      (activeLyrics.status === "synced" || activeLyrics.status === "plain") &&
      !activeLyrics.instrumental) ||
    (!showingRadioInLeftCard &&
      Boolean(onChangeOffsetMs) &&
      (activeLyrics.status === "synced" || activeLyrics.status === "plain") &&
      !activeLyrics.instrumental);

  return (
    <div className="group/karaoke relative flex h-full min-h-0 min-w-0 flex-col justify-center overflow-hidden py-2.5 pl-1.5 pr-2.5">
      {hasKaraokeTarget && activeLyrics.lines.length > 0 && !showManualSearch && (
        <div
          aria-hidden="true"
          style={{
            background:
              "radial-gradient(ellipse 72% 48% at 50% 50%, color-mix(in srgb, var(--wdi-accent) 24%, transparent) 0%, transparent 74%)",
          }}
          className="pointer-events-none absolute inset-0"
        />
      )}

      {hasKaraokeTarget && (
        <div
          className={`absolute top-2 right-2.5 z-20 flex items-center gap-1 transition-opacity duration-200 ${
            showManualSearch || lyricsOffsetMs !== 0
              ? "opacity-100"
              : "opacity-0 group-hover/karaoke:opacity-100 group-focus-within/karaoke:opacity-100"
          }`}
        >
          {activeLyrics.status === "plain" && (
            <span
              title={t("karaoke.plainBadgeTitle")}
              className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 backdrop-blur-xs dark:text-amber-300"
            >
              {t("karaoke.plainBadge")}
            </span>
          )}

          {canSyncControl && showingRadioInLeftCard && onSeekRadioLyricsMs && (
            <div
              title={t("karaoke.radioSyncGroupTitle")}
              className="flex items-center rounded-md bg-black/8 px-0.5 py-0.5 text-[9.5px] font-bold tabular-nums backdrop-blur-xs dark:bg-white/10"
            >
              <button
                type="button"
                onClick={() =>
                  onSeekRadioLyricsMs(Math.max(0, radioLivePositionMs - 1000))
                }
                title={t("karaoke.radioBack1s")}
                className="px-1 opacity-75 hover:opacity-100 cursor-pointer"
              >
                −
              </button>
              <span className="px-0.5 opacity-75">
                {formatTime(radioLivePositionMs / 1000)}
              </span>
              <button
                type="button"
                onClick={() => onSeekRadioLyricsMs(radioLivePositionMs + 1000)}
                title={t("karaoke.radioFwd1s")}
                className="px-1 opacity-75 hover:opacity-100 cursor-pointer"
              >
                +
              </button>
            </div>
          )}

          {canSyncControl && !showingRadioInLeftCard && onChangeOffsetMs && (
            <div
              title={t("karaoke.offsetGroupTitle")}
              className="flex items-center rounded-md bg-black/8 px-0.5 py-0.5 text-[9.5px] font-bold tabular-nums backdrop-blur-xs dark:bg-white/10"
            >
              <button
                type="button"
                onClick={() =>
                  onChangeOffsetMs(Math.max(-3000, lyricsOffsetMs - 250))
                }
                title={t("karaoke.offsetDelay")}
                className="px-1 opacity-75 hover:opacity-100 cursor-pointer"
              >
                −
              </button>
              <button
                type="button"
                onClick={() => onChangeOffsetMs(0)}
                title={t("karaoke.offsetReset")}
                className={`px-0.5 cursor-pointer ${
                  lyricsOffsetMs !== 0
                    ? "text-emerald-600 dark:text-emerald-300"
                    : "opacity-75"
                }`}
              >
                {formatOffsetLabel(lyricsOffsetMs)}
              </button>
              <button
                type="button"
                onClick={() =>
                  onChangeOffsetMs(Math.min(3000, lyricsOffsetMs + 250))
                }
                title={t("karaoke.offsetAdvance")}
                className="px-1 opacity-75 hover:opacity-100 cursor-pointer"
              >
                +
              </button>
            </div>
          )}

          {activeRetryHandler && (
            <button
              type="button"
              onClick={handleOpenManualSearch}
              title={t("karaoke.searchBtnTitle")}
              aria-label={t("karaoke.searchBtnAria")}
              className={`flex h-5.5 w-5.5 items-center justify-center rounded-md backdrop-blur-xs transition cursor-pointer ${
                showManualSearch
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950"
                  : "bg-black/8 opacity-80 hover:opacity-100 dark:bg-white/10"
              }`}
            >
              <svg
                aria-hidden="true"
                className="h-3 w-3"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                viewBox="0 0 24 24"
              >
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
            </button>
          )}
        </div>
      )}

      {showManualSearch && hasKaraokeTarget ? (
        <form
          onSubmit={handleSubmitManualSearch}
          className="relative z-10 my-auto space-y-1.5 rounded-xl border border-black/10 bg-white/85 p-2.5 backdrop-blur-sm dark:border-white/15 dark:bg-zinc-900/90"
        >
          <div className="text-[10px] font-bold opacity-70">
            {t("karaoke.searchHeading")}
          </div>
          <input
            type="text"
            value={queryTitle}
            onChange={(e) => setQueryTitle(e.target.value)}
            placeholder={t("karaoke.trackTitlePlaceholder")}
            className="w-full rounded-lg border border-black/15 bg-white px-2 py-1 text-[10px] outline-none placeholder:opacity-80 dark:border-white/15 dark:bg-zinc-950"
          />
          <input
            type="text"
            value={queryArtist}
            onChange={(e) => setQueryArtist(e.target.value)}
            placeholder={t("karaoke.artistPlaceholder")}
            className="w-full rounded-lg border border-black/15 bg-white px-2 py-1 text-[10px] outline-none placeholder:opacity-80 dark:border-white/15 dark:bg-zinc-950"
          />
          <div className="flex justify-end gap-1">
            <button
              type="button"
              onClick={() => setShowManualSearch(false)}
              className="rounded-md px-2 py-0.5 text-[10px] opacity-70 hover:opacity-100 cursor-pointer"
            >
              {t("common.close")}
            </button>
            <button
              type="submit"
              className="wdi-accent-solid rounded-md px-2.5 py-0.5 text-[10px] font-bold cursor-pointer"
            >
              {t("common.search")}
            </button>
          </div>
        </form>
      ) : (
        <div
          style={{
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.85) 18%, black 34%, black 66%, rgba(0,0,0,0.85) 82%, transparent 100%)",
            maskImage:
              "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.85) 18%, black 34%, black 66%, rgba(0,0,0,0.85) 82%, transparent 100%)",
          }}
          className="relative z-10 flex min-h-0 w-full flex-1 flex-col items-center justify-center overflow-hidden px-2 text-center select-none"
        >
          {!hasKaraokeTarget ? (
            <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
              {t("karaoke.idlePrompt")}
            </span>
          ) : activeLyrics.status === "loading" ||
            (showingRadioInLeftCard &&
              Boolean(radioNowPlaying?.title) &&
              activeLyrics.status === "idle") ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex h-3.5 items-end gap-1">
                {[0, 0.2, 0.4].map((d, i) => (
                  <span
                    key={i}
                    style={{
                      animationDelay: `${d}s`,
                      backgroundColor: "var(--wdi-accent)",
                    }}
                    className="wdi-eq-active h-3.5 w-[2.5px] rounded-full"
                  />
                ))}
              </div>
              <span className="text-[10.5px] font-medium opacity-75">
                {t("karaoke.syncing")}
              </span>
            </div>
          ) : activeLyrics.lines.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-2">
              {showingRadioInLeftCard && !radioNowPlaying?.title ? (
                <>
                  <span className="text-[11px] font-bold wdi-accent-text">
                    {radioActiveStation?.name}
                  </span>
                  <span className="text-[10.5px] font-medium text-zinc-600 dark:text-zinc-300">
                    {radioIsBuffering
                      ? t("karaoke.radioConnecting")
                      : radioNowPlaying && !radioNowPlaying.supportsIcy
                      ? t("karaoke.radioNoIcy")
                      : radioIsPlaying
                      ? t("karaoke.radioWaitingTitle")
                      : t("karaoke.radioPaused")}
                  </span>
                </>
              ) : (
                <span className="text-[10.5px] font-medium text-zinc-600 dark:text-zinc-300">
                  {t("karaoke.notFound")}
                </span>
              )}
              {activeRetryHandler && (
                <button
                  type="button"
                  onClick={handleOpenManualSearch}
                  style={{
                    backgroundColor: "var(--wdi-accent-soft)",
                    color: "var(--wdi-accent-text)",
                  }}
                  className="rounded-lg px-2.5 py-1 text-[10px] font-bold transition hover:opacity-85 cursor-pointer"
                >
                  {t("karaoke.searchManually")}
                </button>
              )}
            </div>
          ) : (
            <div className="flex w-full flex-col items-center justify-center gap-2.5">
              {[-1, 0, 1].map((offset) => {
                const targetIdx = activeLineIndex + offset;
                const line =
                  targetIdx >= 0 && targetIdx < activeLyrics.lines.length
                    ? activeLyrics.lines[targetIdx]
                    : null;

                const isCurrent = offset === 0 && !isInstrumentalBreak;
                const isBreakSlot = offset === 0 && isInstrumentalBreak;

                if (isBreakSlot) {
                  return (
                    <div
                      key="instrumental-wave"
                      aria-label={t("karaoke.instrumentalAria")}
                      className="flex h-12 w-full flex-col items-center justify-center gap-2"
                    >
                      <span
                        style={{
                          background:
                            "linear-gradient(90deg, transparent 0%, var(--wdi-accent) 50%, transparent 100%)",
                        }}
                        className="wdi-karaoke-wave block h-[2.5px] w-28 rounded-full"
                      />
                      <span className="text-[10px] font-semibold tracking-wider uppercase opacity-55">
                        {t("karaoke.instrumentalLabel")}
                      </span>
                    </div>
                  );
                }

                return (
                  <motion.div
                    key={line ? `${targetIdx}-${line.timeMs}` : `empty-${offset}`}
                    initial={false}
                    animate={{
                      opacity: !line ? 0 : isCurrent ? 1 : 0.44,
                      scale: isCurrent ? 1 : 0.94,
                      y: 0,
                    }}
                    transition={{
                      duration: 0.24,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    onClick={() => {
                      if (!line) return;
                      if (showingRadioInLeftCard && onSeekRadioLyricsMs) {
                        onSeekRadioLyricsMs(line.timeMs);
                      } else if (durationMs > 0) {
                        onSeekMs(Math.max(0, line.timeMs - lyricsOffsetMs));
                      }
                    }}
                    title={line ? line.text : undefined}
                    className={`w-full px-1 transition-all ${
                      line && canSeekKaraokeLine ? "cursor-pointer" : ""
                    } ${
                      isCurrent
                        ? "line-clamp-3"
                        : `line-clamp-1 font-medium text-zinc-700 dark:text-zinc-200 blur-[0.4px] hover:blur-none hover:opacity-80 ${sideTextClass}`
                    }`}
                  >
                    {!line ? (
                      " "
                    ) : isCurrent ? (
                      <div className="flex flex-col items-center gap-2">
                        <ActiveKaraokeLineContent
                          line={line}
                          effectivePosMs={effectivePosMs}
                          highlightMode={karaokeHighlightMode}
                          fontSize={karaokeFontSize}
                        />
                        {activeLyrics.status === "synced" && (
                          <div aria-hidden="true" className="w-28">
                            <WavyLinearProgress
                              progressPct={verseProgressPct}
                              defaultWidthPx={112}
                              heightPx={7}
                              strokeWidth={2.2}
                              amplitudePx={1.15}
                              wavelengthPx={18}
                              phaseRad={effectivePosMs / 420}
                              color="var(--wdi-accent)"
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      line.text
                    )}
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
