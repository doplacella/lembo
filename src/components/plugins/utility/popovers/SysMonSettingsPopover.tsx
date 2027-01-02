import React from "react";
import { useI18n } from "../../../../i18n";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../../../ui/FloatingWidgetPopover";
import type { SysMonPreferences } from "../../../../types/plugins";
import {
  SYSMON_POPOVER_POS_KEY,
  type SysMonCardPrefs,
} from "../utilityCardTypes";
import type { SharedPopoverBaseProps } from "./SharedPopoverTypes";

export const SysMonSettingsPopover: React.FC<
  SharedPopoverBaseProps & {
    prefs: SysMonPreferences;
    cardPrefs: SysMonCardPrefs;
    onUpdatePrefs: (patch: Partial<SysMonPreferences>) => void;
    onChangeCardPrefs: (patch: Partial<SysMonCardPrefs>) => void;
  }
> = ({
  prefs,
  cardPrefs,
  anchorRect,
  panelRect,
  onUpdatePrefs,
  onChangeCardPrefs,
  onOpenFullSettings,
  onClose,
}) => {
  const { t } = useI18n();
  return (
    <FloatingWidgetPopover
      title={t("sysmonPopover.title")}
      storageKey={SYSMON_POPOVER_POS_KEY}
      anchorRect={anchorRect}
      panelRect={panelRect}
      forceSingleColumn
      onClose={onClose}
    >
      <div className="space-y-2.5">
        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("clock.displaySection")}
          </div>
          <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
            <button
              type="button"
              onClick={() => onUpdatePrefs({ showCpuCompact: !prefs.showCpuCompact })}
              className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
            >
              <span>{t("sysmonPopover.showCpu")}</span>
              <PopoverToggleSwitch checked={prefs.showCpuCompact} />
            </button>
            <button
              type="button"
              onClick={() => onUpdatePrefs({ showRamCompact: !prefs.showRamCompact })}
              className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
            >
              <span>{t("sysmon.memory")} (RAM)</span>
              <PopoverToggleSwitch checked={prefs.showRamCompact} />
            </button>
            <button
              type="button"
              onClick={() => onUpdatePrefs({ showDiskSection: !prefs.showDiskSection })}
              className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
            >
              <span>{t("sysmon.storage")}</span>
              <PopoverToggleSwitch checked={prefs.showDiskSection} />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdatePrefs({ showTopProcesses: !prefs.showTopProcesses })
              }
              className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
            >
              <span>{t("sysmon.topProcesses")}</span>
              <PopoverToggleSwitch checked={prefs.showTopProcesses} />
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("sysmonPopover.warnThreshold")}
          </div>
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#222224] p-1">
            {([70, 80, 85, 90] as const).map((pct) => {
              const active = cardPrefs.warnThresholdPct === pct;
              return (
                <button
                  key={pct}
                  type="button"
                  onClick={() => onChangeCardPrefs({ warnThresholdPct: pct })}
                  style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                  className={`rounded-lg py-1 text-[9.5px] font-bold tabular-nums leading-none transition cursor-pointer ${
                    active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {pct}%
                </button>
              );
            })}
          </div>
        </div>

        {onOpenFullSettings && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFullSettings();
            }}
            className="w-full rounded-xl bg-white/8 py-1.5 text-[10px] font-semibold text-zinc-200 hover:bg-white/15 hover:text-white cursor-pointer"
          >
            {t("weatherPopover.openFullSettings")}
          </button>
        )}
      </div>
    </FloatingWidgetPopover>
  );
};
