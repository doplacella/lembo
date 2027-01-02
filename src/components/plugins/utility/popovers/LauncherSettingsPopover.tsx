import React from "react";
import { useI18n } from "../../../../i18n";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../../../ui/FloatingWidgetPopover";
import {
  LAUNCHER_POPOVER_POS_KEY,
  type LauncherCardPrefs,
} from "../utilityCardTypes";
import type { SharedPopoverBaseProps } from "./SharedPopoverTypes";

export const LauncherSettingsPopover: React.FC<
  SharedPopoverBaseProps & {
    cardPrefs: LauncherCardPrefs;
    onChangeCardPrefs: (patch: Partial<LauncherCardPrefs>) => void;
  }
> = ({
  cardPrefs,
  anchorRect,
  panelRect,
  onChangeCardPrefs,
  onOpenFullSettings,
  onClose,
}) => {
  const { t } = useI18n();
  return (
    <FloatingWidgetPopover
      title={t("launcherPopover.title")}
      storageKey={LAUNCHER_POPOVER_POS_KEY}
      anchorRect={anchorRect}
      panelRect={panelRect}
      forceSingleColumn
      onClose={onClose}
    >
      <div className="space-y-2.5">
        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({ showActiveLabel: !cardPrefs.showActiveLabel })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("launcherPopover.showActiveLabel")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showActiveLabel} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({
                showSuggestedFallback: !cardPrefs.showSuggestedFallback,
              })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("launcherPopover.showSuggested")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showSuggestedFallback} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({
                enableScrollTick: !cardPrefs.enableScrollTick,
              })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("launcherPopover.scrollTick")}</span>
            <PopoverToggleSwitch checked={cardPrefs.enableScrollTick} />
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
