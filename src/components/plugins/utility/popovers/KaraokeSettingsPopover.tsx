import React from "react";
import { useI18n } from "../../../../i18n";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../../../ui/FloatingWidgetPopover";
import type {
  KaraokeFontSize,
  KaraokeHighlightMode,
  MediaPreferences,
} from "../../../../types/plugins";
import {
  KARAOKE_SETTINGS_POPOVER_POS_KEY,
  type KaraokeCardPrefs,
} from "../utilityCardTypes";
import type { SharedPopoverBaseProps } from "./SharedPopoverTypes";

export const KaraokeSettingsPopover: React.FC<
  SharedPopoverBaseProps & {
    mediaPrefs?: MediaPreferences;
    cardPrefs: KaraokeCardPrefs;
    onUpdateMediaPrefs?: (next: MediaPreferences) => void;
    onChangeCardPrefs: (patch: Partial<KaraokeCardPrefs>) => void;
  }
> = ({
  mediaPrefs,
  cardPrefs,
  anchorRect,
  panelRect,
  onUpdateMediaPrefs,
  onChangeCardPrefs,
  onOpenFullSettings,
  onClose,
}) => {
  const { t } = useI18n();
  const mode: KaraokeHighlightMode = mediaPrefs?.karaokeHighlightMode ?? "fill";
  const fontSize: KaraokeFontSize = mediaPrefs?.karaokeFontSize ?? "md";
  const offsetMs = mediaPrefs?.lyricsOffsetMs ?? 0;

  const patchMedia = (patch: Partial<MediaPreferences>) => {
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

  const offsetText =
    Math.abs(offsetMs) < 10
      ? "0.0s"
      : `${offsetMs > 0 ? "+" : ""}${(offsetMs / 1000).toFixed(2).replace(/0$/, "")}s`;

  return (
    <FloatingWidgetPopover
      title={t("karaokePopover.title")}
      storageKey={KARAOKE_SETTINGS_POPOVER_POS_KEY}
      anchorRect={anchorRect}
      panelRect={panelRect}
      forceSingleColumn
      onClose={onClose}
    >
      <div className="space-y-2.5">
        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("media.settings.karaokeHighlightTitle")}
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#222224] p-1">
            {(["fill", "glow"] as const).map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => patchMedia({ karaokeHighlightMode: m })}
                  style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                  className={`rounded-lg py-1 text-[9.5px] font-bold transition cursor-pointer ${
                    active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {m === "fill"
                    ? t("media.settings.karaokeHighlightFill")
                    : t("media.settings.karaokeHighlightGlow")}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("media.settings.karaokeFontSizeTitle")}
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#222224] p-1">
            {(
              [
                { id: "sm", labelKey: "media.settings.karaokeSizeSm" },
                { id: "md", labelKey: "media.settings.karaokeSizeMd" },
                { id: "lg", labelKey: "media.settings.karaokeSizeLg" },
              ] as const
            ).map((sz) => {
              const active = fontSize === sz.id;
              return (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => patchMedia({ karaokeFontSize: sz.id })}
                  style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                  className={`rounded-lg py-1 text-[9px] font-bold transition cursor-pointer ${
                    active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {t(sz.labelKey)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("karaoke.offsetGroupTitle")}
          </div>
          <div className="flex items-center justify-between gap-1 rounded-xl bg-[#222224] p-1 font-mono text-[9.5px] tabular-nums">
            <button
              type="button"
              onClick={() =>
                patchMedia({ lyricsOffsetMs: Math.max(-15000, offsetMs - 250) })
              }
              title={t("karaoke.offsetDelay")}
              className="rounded-lg bg-white/8 px-2 py-1 font-bold text-zinc-100 hover:bg-white/14 cursor-pointer"
            >
              -0.25s
            </button>
            <button
              type="button"
              onClick={() => patchMedia({ lyricsOffsetMs: 0 })}
              title={t("karaoke.offsetReset")}
              className="px-2 py-1 font-bold text-zinc-300 hover:text-white cursor-pointer"
            >
              {offsetText}
            </button>
            <button
              type="button"
              onClick={() =>
                patchMedia({ lyricsOffsetMs: Math.min(15000, offsetMs + 250) })
              }
              title={t("karaoke.offsetAdvance")}
              className="rounded-lg bg-white/8 px-2 py-1 font-bold text-zinc-100 hover:bg-white/14 cursor-pointer"
            >
              +0.25s
            </button>
          </div>
        </div>

        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({ showSourceBadge: !cardPrefs.showSourceBadge })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("karaokePopover.showSource")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showSourceBadge} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({ showMiniCover: !cardPrefs.showMiniCover })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("karaokePopover.showMiniCover")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showMiniCover} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({ showSyncFooter: !cardPrefs.showSyncFooter })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("karaokePopover.showSyncFooter")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showSyncFooter} />
          </button>
        </div>

        {onOpenFullSettings && (
          <button
            type="button"
            onClick={onOpenFullSettings}
            className="w-full rounded-xl bg-white/8 py-1.5 text-[10px] font-bold text-zinc-200 hover:bg-white/14 cursor-pointer"
          >
            {t("weatherPopover.openFullSettings")}
          </button>
        )}
      </div>
    </FloatingWidgetPopover>
  );
};
