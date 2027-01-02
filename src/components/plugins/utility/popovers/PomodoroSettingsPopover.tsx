import React from "react";
import { useI18n } from "../../../../i18n";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../../../ui/FloatingWidgetPopover";
import type { PomodoroPreferences } from "../../../../types/plugins";
import {
  POMODORO_POPOVER_POS_KEY,
  type PomodoroCardPrefs,
} from "../utilityCardTypes";
import type { SharedPopoverBaseProps } from "./SharedPopoverTypes";

export const PomodoroSettingsPopover: React.FC<
  SharedPopoverBaseProps & {
    prefs: PomodoroPreferences;
    cardPrefs: PomodoroCardPrefs;
    eyeBreakEnabled?: boolean;
    onToggleEyeBreak?: () => void;
    onUpdatePrefs: (patch: Partial<PomodoroPreferences>) => void;
    onChangeCardPrefs: (patch: Partial<PomodoroCardPrefs>) => void;
  }
> = ({
  prefs,
  cardPrefs,
  eyeBreakEnabled = false,
  onToggleEyeBreak,
  anchorRect,
  panelRect,
  onUpdatePrefs,
  onChangeCardPrefs,
  onOpenFullSettings,
  onClose,
}) => {
  const { t } = useI18n();
  const dialClickOn = prefs.dialClickEnabled ?? true;

  return (
    <FloatingWidgetPopover
      title={t("pomodoroPopover.title")}
      storageKey={POMODORO_POPOVER_POS_KEY}
      anchorRect={anchorRect}
      panelRect={panelRect}
      onClose={onClose}
    >
      <div className="space-y-2.5">
        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("settings.focus.focusDuration")}
          </div>
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#222224] p-1">
            {([15, 25, 45, 60] as const).map((mins) => {
              const active = prefs.focusMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => onUpdatePrefs({ focusMinutes: mins })}
                  style={active ? { backgroundColor: "#b45309" } : undefined}
                  className={`rounded-lg py-1 text-[9.5px] font-bold tabular-nums leading-none transition cursor-pointer ${
                    active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {mins}m
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div className="space-y-1">
            <div className="px-0.5 text-[8.5px] font-bold uppercase tracking-wider text-zinc-400">
              {t("settings.focus.shortBreak")}
            </div>
            <div className="grid grid-cols-3 gap-0.5 rounded-xl bg-[#222224] p-1">
              {([3, 5, 10] as const).map((mins) => {
                const active = prefs.shortBreakMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => onUpdatePrefs({ shortBreakMinutes: mins })}
                    style={active ? { backgroundColor: "#b45309" } : undefined}
                    className={`rounded-md py-1 text-[9px] font-bold tabular-nums leading-none transition cursor-pointer ${
                      active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                    }`}
                  >
                    {mins}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <div className="px-0.5 text-[8.5px] font-bold uppercase tracking-wider text-zinc-400">
              {t("settings.focus.longBreak")}
            </div>
            <div className="grid grid-cols-3 gap-0.5 rounded-xl bg-[#222224] p-1">
              {([10, 15, 20] as const).map((mins) => {
                const active = prefs.longBreakMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => onUpdatePrefs({ longBreakMinutes: mins })}
                    style={active ? { backgroundColor: "#b45309" } : undefined}
                    className={`rounded-md py-1 text-[9px] font-bold tabular-nums leading-none transition cursor-pointer ${
                      active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                    }`}
                  >
                    {mins}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          <button
            type="button"
            onClick={() => onUpdatePrefs({ soundEnabled: !prefs.soundEnabled })}
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("settings.focus.soundTitle")}</span>
            <PopoverToggleSwitch checked={prefs.soundEnabled} />
          </button>
          <button
            type="button"
            onClick={() => onUpdatePrefs({ dialClickEnabled: !dialClickOn })}
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("settings.focus.dialClickTitle")}</span>
            <PopoverToggleSwitch checked={dialClickOn} />
          </button>
          {onToggleEyeBreak && (
            <button
              type="button"
              onClick={onToggleEyeBreak}
              className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
            >
              <span>{t("pomodoroPopover.eyeBreakLabel")}</span>
              <PopoverToggleSwitch checked={eyeBreakEnabled} />
            </button>
          )}
          <button
            type="button"
            onClick={() => onChangeCardPrefs({ showPresets: !cardPrefs.showPresets })}
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("pomodoroPopover.showPresets")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showPresets} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({ showProgressOn1x1: !cardPrefs.showProgressOn1x1 })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("pomodoroPopover.show1x1Bar")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showProgressOn1x1} />
          </button>
        </div>

        {onOpenFullSettings && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFullSettings();
            }}
            className="w-full rounded-xl bg-white/8 py-1.5 text-[10px] font-semibold text-zinc-300 hover:bg-white/15 hover:text-white cursor-pointer"
          >
            {t("weatherPopover.openFullSettings")}
          </button>
        )}
      </div>
    </FloatingWidgetPopover>
  );
};
