import React from "react";
import { useI18n } from "../../../../i18n";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../../../ui/FloatingWidgetPopover";
import type { ColorCopyFormat } from "../../../../utils/colorPickerCore";
import {
  COLORPICKER_POPOVER_POS_KEY,
  type ColorPickerCardPrefs,
} from "../utilityCardTypes";
import type { SharedPopoverBaseProps } from "./SharedPopoverTypes";

export const ColorPickerSettingsPopover: React.FC<
  SharedPopoverBaseProps & {
    defaultFormat: ColorCopyFormat;
    cardPrefs: ColorPickerCardPrefs;
    onChangeDefaultFormat: (fmt: ColorCopyFormat) => void;
    onChangeCardPrefs: (patch: Partial<ColorPickerCardPrefs>) => void;
    onClearHistory: () => void;
  }
> = ({
  defaultFormat,
  cardPrefs,
  anchorRect,
  panelRect,
  onChangeDefaultFormat,
  onChangeCardPrefs,
  onClearHistory,
  onClose,
}) => {
  const { t } = useI18n();
  return (
    <FloatingWidgetPopover
      title={t("colorPickerPopover.title")}
      storageKey={COLORPICKER_POPOVER_POS_KEY}
      anchorRect={anchorRect}
      panelRect={panelRect}
      forceSingleColumn
      onClose={onClose}
    >
      <div className="space-y-2.5">
        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("colorPickerPopover.defaultFormat")}
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#222224] p-1">
            {(["hex", "rgb", "hsl"] as const).map((fmt) => {
              const active = defaultFormat === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onChangeDefaultFormat(fmt)}
                  style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                  className={`rounded-lg py-1 text-[9.5px] font-bold uppercase leading-none transition cursor-pointer ${
                    active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {fmt}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({ showWcagBadge: !cardPrefs.showWcagBadge })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("colorPickerPopover.showWcag")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showWcagBadge} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({ showRecentRow: !cardPrefs.showRecentRow })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("colorPicker.recent")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showRecentRow} />
          </button>
        </div>

        <button
          type="button"
          onClick={onClearHistory}
          className="w-full rounded-xl bg-rose-500/15 py-1.5 text-[10px] font-bold text-rose-300 hover:bg-rose-500/25 cursor-pointer"
        >
          {t("colorPicker.clearRecent")}
        </button>
      </div>
    </FloatingWidgetPopover>
  );
};
