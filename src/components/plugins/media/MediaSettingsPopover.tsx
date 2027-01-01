import React from "react";
import { useI18n } from "../../../i18n";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../../ui/FloatingWidgetPopover";
import type { LocalMediaController } from "../../../hooks/useLocalMedia";
import type {
  KaraokeFontSize,
  KaraokeHighlightMode,
  MediaPreferences,
} from "../../../types/plugins";
import {
  MEDIA_POPOVER_POS_KEY,
  type MediaCardPrefs,
  type MediaCardSecondaryView,
  type MediaCardSourcePref,
  formatOffsetShort,
} from "./mediaCardTypes";

interface MediaSettingsPopoverProps {
  cardPrefs: MediaCardPrefs;
  mediaPrefs?: MediaPreferences;
  localMedia?: LocalMediaController;
  anchorRect?: DOMRect | null;
  panelRect?: DOMRect | null;
  onChangeCardPrefs: (patch: Partial<MediaCardPrefs>) => void;
  onUpdateMediaPrefs?: (next: MediaPreferences) => void;
  onSelectSource?: (source: "local" | "radio" | "smtc") => void;
  onOpenFullSettings?: () => void;
  onClose: () => void;
}

export const MediaSettingsPopover: React.FC<MediaSettingsPopoverProps> = ({
  cardPrefs,
  mediaPrefs,
  localMedia,
  anchorRect,
  panelRect,
  onChangeCardPrefs,
  onUpdateMediaPrefs,
  onSelectSource,
  onOpenFullSettings,
  onClose,
}) => {
  const { t } = useI18n();

  const handleSourceChange = (next: MediaCardSourcePref) => {
    onChangeCardPrefs({ sourcePref: next });
    if (next === "smtc" || next === "local") {
      onSelectSource?.(next);
    }
  };

  const LeftColumn = (
    <div className="space-y-2.5">
      {/* Sorgente preferita */}
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("mediaPopover.sourceSection")}
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#222224] p-1">
          {(
            [
              { id: "auto", labelKey: "clock.layoutAuto" },
              { id: "smtc", labelKey: "mediaCard.sourceSmtcShort" },
              { id: "local", labelKey: "mediaCard.sourceLocalShort" },
            ] as const
          ).map((opt) => {
            const active = cardPrefs.sourcePref === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSourceChange(opt.id)}
                style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                className={`rounded-lg py-1 text-[9.5px] font-bold leading-none transition cursor-pointer ${
                  active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                }`}
              >
                {t(opt.labelKey)}
              </button>
            );
          })}
        </div>
      </div>

      {/* File audio locali */}
      {localMedia && (
        <div className="space-y-1">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">
              {t("mediaPopover.localLibrarySection")}
            </span>
            <span className="text-[9px] font-semibold tabular-nums text-zinc-400">
              {localMedia.items.length}
            </span>
          </div>
          <div className="space-y-1 rounded-xl bg-[#222224] p-1.5">
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  onSelectSource?.("local");
                  void localMedia.pickFiles();
                }}
                className="rounded-lg bg-white/8 px-2 py-1.5 text-[9.5px] font-semibold text-zinc-100 transition hover:bg-white/16 cursor-pointer"
              >
                {t("media.openAudioFiles")}
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectSource?.("local");
                  void localMedia.pickFolder();
                }}
                className="rounded-lg bg-white/8 px-2 py-1.5 text-[9.5px] font-semibold text-zinc-100 transition hover:bg-white/16 cursor-pointer"
              >
                {t("media.openFolder")}
              </button>
            </div>
            {localMedia.items.length > 0 && (
              <button
                type="button"
                onClick={localMedia.clearPlaylist}
                className="w-full rounded-lg bg-rose-500/15 py-1 text-[9.5px] font-bold text-rose-300 transition hover:bg-rose-500/25 cursor-pointer"
              >
                {t("media.clearQueueTitle")}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Visualizzazione card */}
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("clock.displaySection")}
        </div>
        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({
                showCoverBackdrop: !cardPrefs.showCoverBackdrop,
              })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("mediaPopover.coverBackdropLabel")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showCoverBackdrop} />
          </button>

          {mediaPrefs && onUpdateMediaPrefs && (
            <button
              type="button"
              onClick={() =>
                onUpdateMediaPrefs({
                  ...mediaPrefs,
                  showEdgeProgressBar: !mediaPrefs.showEdgeProgressBar,
                })
              }
              className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
            >
              <span className="truncate pr-2">
                {t("mediaPopover.edgeProgressShort")}
              </span>
              <PopoverToggleSwitch
                checked={Boolean(mediaPrefs.showEdgeProgressBar)}
              />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const RightColumn = (
    <div className="space-y-2.5">
      {/* Vista secondaria 2x2+ */}
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("mediaPopover.secondaryViewSection")}
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#222224] p-1">
          {(
            [
              { id: "auto", labelKey: "clock.layoutAuto" },
              { id: "lyrics", labelKey: "mediaPopover.viewLyricsShort" },
              { id: "queue", labelKey: "mediaPopover.viewQueueShort" },
            ] as const
          ).map((opt) => {
            const active = cardPrefs.secondaryView === opt.id;
            const disabled = opt.id === "queue" && !localMedia;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={disabled}
                onClick={() =>
                  onChangeCardPrefs({
                    secondaryView: opt.id as MediaCardSecondaryView,
                  })
                }
                style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                className={`rounded-lg py-1 text-[9.5px] font-bold leading-none transition ${
                  disabled
                    ? "cursor-not-allowed text-zinc-500/50"
                    : active
                    ? "text-white cursor-pointer"
                    : "text-zinc-300 hover:bg-white/10 cursor-pointer"
                }`}
              >
                {t(opt.labelKey)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Karaoke & Sincronia */}
      {mediaPrefs && onUpdateMediaPrefs && (
        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("mediaPopover.karaokeSection")}
          </div>
          <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
              <span className="text-[10px] font-medium text-zinc-200">
                {t("media.settings.karaokeHighlightTitle")}
              </span>
              <div className="flex shrink-0 gap-0.5 rounded-lg bg-[#141416] p-0.5">
                {(["fill", "glow"] as const).map((mode: KaraokeHighlightMode) => {
                  const active = mediaPrefs.karaokeHighlightMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        onUpdateMediaPrefs({
                          ...mediaPrefs,
                          karaokeHighlightMode: mode,
                        })
                      }
                      style={
                        active
                          ? { backgroundColor: "var(--wdi-accent)" }
                          : undefined
                      }
                      className={`rounded-md px-1.5 py-0.5 text-[8.5px] font-bold leading-none transition cursor-pointer ${
                        active ? "text-white" : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      {mode === "fill" ? "Fill" : "Glow"}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
              <span className="text-[10px] font-medium text-zinc-200">
                {t("media.settings.karaokeFontSizeTitle")}
              </span>
              <div className="flex shrink-0 gap-0.5 rounded-lg bg-[#141416] p-0.5">
                {(["sm", "md", "lg"] as const).map((sz: KaraokeFontSize) => {
                  const active = mediaPrefs.karaokeFontSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() =>
                        onUpdateMediaPrefs({
                          ...mediaPrefs,
                          karaokeFontSize: sz,
                        })
                      }
                      style={
                        active
                          ? { backgroundColor: "var(--wdi-accent)" }
                          : undefined
                      }
                      className={`rounded-md px-1.5 py-0.5 text-[8.5px] font-bold uppercase leading-none transition cursor-pointer ${
                        active ? "text-white" : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      {sz === "sm" ? "S" : sz === "md" ? "M" : "L"}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
              <span className="text-[10px] font-medium text-zinc-200">
                {t("mediaPopover.offsetShort")}
              </span>
              <div className="flex items-center gap-0.5 rounded-lg bg-[#141416] px-1 py-0.5 text-[9px] font-bold tabular-nums">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMediaPrefs({
                      ...mediaPrefs,
                      lyricsOffsetMs: Math.max(-3000, mediaPrefs.lyricsOffsetMs - 250),
                    })
                  }
                  className="px-1 text-zinc-300 hover:text-white cursor-pointer"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMediaPrefs({ ...mediaPrefs, lyricsOffsetMs: 0 })
                  }
                  title={t("media.settings.lyricsOffsetReset")}
                  className="min-w-[38px] text-center text-zinc-100 cursor-pointer"
                >
                  {formatOffsetShort(mediaPrefs.lyricsOffsetMs)}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMediaPrefs({
                      ...mediaPrefs,
                      lyricsOffsetMs: Math.min(3000, mediaPrefs.lyricsOffsetMs + 250),
                    })
                  }
                  className="px-1 text-zinc-300 hover:text-white cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {onOpenFullSettings && (
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenFullSettings();
          }}
          className="w-full rounded-xl bg-white/8 py-1.5 text-[10px] font-semibold text-zinc-200 transition hover:bg-white/15 hover:text-white cursor-pointer"
        >
          {t("weatherPopover.openFullSettings")}
        </button>
      )}
    </div>
  );

  return (
    <FloatingWidgetPopover
      title={t("mediaPopover.title")}
      storageKey={MEDIA_POPOVER_POS_KEY}
      anchorRect={anchorRect}
      panelRect={panelRect}
      onClose={onClose}
    >
      {LeftColumn}
      {RightColumn}
    </FloatingWidgetPopover>
  );
};
