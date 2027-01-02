import React, { useState } from "react";
import { type TranslationKey, useI18n } from "../../../../i18n";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../../../ui/FloatingWidgetPopover";
import type {
  QuickActionTileId,
  QuickActionsPayload,
  QuickActionsPreferences,
} from "../../../../types/plugins";
import {
  ALL_QUICK_ACTION_IDS,
  QUICKTOGGLES_POPOVER_POS_KEY,
  type QuickTogglesCardPrefs,
} from "../utilityCardTypes";
import type { SharedPopoverBaseProps } from "./SharedPopoverTypes";

const QUICK_ACTION_LABELS: Record<QuickActionTileId, TranslationKey> = {
  wifi: "quickTogglesPopover.tileWifi",
  bluetooth: "quickTogglesPopover.tileBt",
  airplane: "quickactions.airplaneShort",
  display_off: "quickTogglesPopover.tileDisplayOff",
  lock: "quickTogglesPopover.tileLock",
  recycle: "quickTogglesPopover.tileRecycle",
  sleep: "quickTogglesPopover.tileSleep",
  restart: "quickTogglesPopover.tileRestart",
  settings_sound: "quickTogglesPopover.tileSound",
  settings_focus: "quickTogglesPopover.tileFocus",
  terminal: "settings.quickactions.tile.terminal",
};

export const QuickTogglesSettingsPopover: React.FC<
  SharedPopoverBaseProps & {
    quickActions: QuickActionsPayload | null;
    prefs: QuickActionsPreferences;
    cardPrefs: QuickTogglesCardPrefs;
    onUpdatePrefs: (patch: Partial<QuickActionsPreferences>) => void;
    onChangeCardPrefs: (patch: Partial<QuickTogglesCardPrefs>) => void;
    onRefreshQuickActions?: () => void;
    onEmptyRecycleBin?: () => void;
  }
> = ({
  quickActions,
  prefs,
  cardPrefs,
  anchorRect,
  panelRect,
  onUpdatePrefs,
  onChangeCardPrefs,
  onRefreshQuickActions,
  onEmptyRecycleBin,
  onOpenFullSettings,
  onClose,
}) => {
  const { t } = useI18n();
  const [confirmEmpty, setConfirmEmpty] = useState<boolean>(false);

  const toggleTile = (id: QuickActionTileId) => {
    const exists = prefs.enabledActions.includes(id);
    const next = exists
      ? prefs.enabledActions.filter((a) => a !== id)
      : [...prefs.enabledActions, id];
    onUpdatePrefs({ enabledActions: next });
  };

  return (
    <FloatingWidgetPopover
      title={t("quickTogglesPopover.title")}
      storageKey={QUICKTOGGLES_POPOVER_POS_KEY}
      anchorRect={anchorRect}
      panelRect={panelRect}
      onClose={onClose}
    >
      <div className="space-y-2">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("quickTogglesPopover.tilesSection")}
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#222224] p-1.5">
          {ALL_QUICK_ACTION_IDS.map((id) => {
            const active = prefs.enabledActions.includes(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggleTile(id)}
                style={active ? { borderColor: "var(--wdi-accent)" } : undefined}
                className={`truncate rounded-lg border px-2 py-1 text-left text-[9.5px] font-semibold transition cursor-pointer ${
                  active
                    ? "bg-[var(--wdi-accent)]/20 text-white"
                    : "border-transparent bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
                }`}
              >
                {t(QUICK_ACTION_LABELS[id])}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("clock.displaySection")}
          </div>
          <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
            <button
              type="button"
              onClick={() =>
                onChangeCardPrefs({
                  showTerminalShortcut: !cardPrefs.showTerminalShortcut,
                })
              }
              className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
            >
              <span>{t("quickTogglesPopover.showTerminal")}</span>
              <PopoverToggleSwitch checked={cardPrefs.showTerminalShortcut} />
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeCardPrefs({
                  showReadingModeToggle: !cardPrefs.showReadingModeToggle,
                })
              }
              className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
            >
              <span>{t("quickTogglesPopover.tileReadingMode")}</span>
              <PopoverToggleSwitch checked={cardPrefs.showReadingModeToggle} />
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeCardPrefs({
                  showThemeToggle: !cardPrefs.showThemeToggle,
                })
              }
              className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
            >
              <span>{t("quickTogglesPopover.tileTheme")}</span>
              <PopoverToggleSwitch checked={cardPrefs.showThemeToggle} />
            </button>
          </div>
        </div>

        {onEmptyRecycleBin && (
          <button
            type="button"
            disabled={(quickActions?.recycleBinItems ?? 0) === 0}
            onClick={() => {
              if (!confirmEmpty) {
                setConfirmEmpty(true);
                return;
              }
              setConfirmEmpty(false);
              onEmptyRecycleBin();
            }}
            className={`w-full rounded-xl py-1.5 text-[10px] font-bold transition disabled:opacity-35 cursor-pointer ${
              confirmEmpty
                ? "bg-rose-500 text-white"
                : "bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
            }`}
          >
            {confirmEmpty
              ? t("quickactions.confirmBtn")
              : `${t("quickTogglesPopover.emptyBin")} (${quickActions?.recycleBinItems ?? 0})`}
          </button>
        )}

        <div className="flex items-center gap-1.5">
          {onRefreshQuickActions && (
            <button
              type="button"
              onClick={onRefreshQuickActions}
              className="flex-1 rounded-xl bg-white/8 py-1.5 text-[10px] font-bold text-zinc-100 hover:bg-white/15 cursor-pointer"
            >
              ↻ {t("common.refresh")}
            </button>
          )}
          {onOpenFullSettings && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullSettings();
              }}
              className="rounded-xl bg-white/8 px-2.5 py-1.5 text-[10px] font-semibold text-zinc-300 hover:bg-white/15 hover:text-white cursor-pointer"
            >
              {t("weatherPopover.openFullSettings")}
            </button>
          )}
        </div>
      </div>
    </FloatingWidgetPopover>
  );
};
