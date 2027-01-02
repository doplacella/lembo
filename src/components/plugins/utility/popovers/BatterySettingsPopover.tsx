import React from "react";
import { type TranslationKey, useI18n } from "../../../../i18n";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../../../ui/FloatingWidgetPopover";
import type {
  BatteryPayload,
  BatteryPreferences,
  PowerProfileId,
} from "../../../../types/plugins";
import {
  BATTERY_POPOVER_POS_KEY,
  type BatteryCardPrefs,
} from "../utilityCardTypes";
import type { SharedPopoverBaseProps } from "./SharedPopoverTypes";

const POWER_PROFILE_OPTIONS: readonly {
  id: Exclude<PowerProfileId, "custom">;
  labelKey: TranslationKey;
}[] = [
  { id: "power-saver", labelKey: "batteryPopover.profileSaver" },
  { id: "balanced", labelKey: "batteryPopover.profileBalanced" },
  { id: "high-performance", labelKey: "batteryPopover.profilePerf" },
];

export const BatterySettingsPopover: React.FC<
  SharedPopoverBaseProps & {
    battery: BatteryPayload | null;
    prefs: BatteryPreferences;
    cardPrefs: BatteryCardPrefs;
    isRefreshingBt?: boolean;
    onUpdatePrefs: (patch: Partial<BatteryPreferences>) => void;
    onChangeCardPrefs: (patch: Partial<BatteryCardPrefs>) => void;
    onSelectPowerProfile?: (profile: PowerProfileId) => void;
    onSetBrightness?: (percent: number) => void;
    onRefreshBt?: () => void;
  }
> = ({
  battery,
  prefs,
  cardPrefs,
  isRefreshingBt = false,
  anchorRect,
  panelRect,
  onUpdatePrefs,
  onChangeCardPrefs,
  onSelectPowerProfile,
  onSetBrightness,
  onRefreshBt,
  onOpenFullSettings,
  onClose,
}) => {
  const { t } = useI18n();
  const hasBrightness =
    battery &&
    typeof battery.brightnessPercent === "number" &&
    Number.isFinite(battery.brightnessPercent);

  const LeftColumn = (
    <div className="space-y-2.5">
      {onSelectPowerProfile && (
        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("batteryPopover.powerProfileSection")}
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#222224] p-1">
            {POWER_PROFILE_OPTIONS.map((opt) => {
              const active = battery?.powerProfile === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectPowerProfile(opt.id)}
                  style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                  className={`rounded-lg px-1 py-1 text-[9px] font-bold leading-none transition cursor-pointer ${
                    active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {t(opt.labelKey)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {hasBrightness && onSetBrightness && (
        <div className="space-y-1 rounded-xl bg-[#222224] px-2.5 py-2">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-medium text-zinc-100">
              {t("battery.brightnessLabel")}
            </span>
            <span className="font-bold tabular-nums text-zinc-300">
              {Math.round(battery.brightnessPercent!)}%
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            value={Math.round(battery.brightnessPercent!)}
            aria-label={t("battery.brightnessLabel")}
            onChange={(e) => onSetBrightness(Number(e.target.value))}
            style={{ accentColor: "var(--wdi-accent)" }}
            className="h-1 w-full cursor-pointer"
          />
        </div>
      )}

      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("batteryPopover.thresholdSection")}
        </div>
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#222224] p-1">
          {([10, 15, 20, 30] as const).map((pct) => {
            const active = prefs.lowBatteryThreshold === pct;
            return (
              <button
                key={pct}
                type="button"
                onClick={() => onUpdatePrefs({ lowBatteryThreshold: pct })}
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
    </div>
  );

  const RightColumn = (
    <div className="space-y-2.5">
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("clock.displaySection")}
        </div>
        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({ showRemaining: !cardPrefs.showRemaining })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("batteryPopover.showRemaining")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showRemaining} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({ showProfileBadge: !cardPrefs.showProfileBadge })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("batteryPopover.showProfile")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showProfileBadge} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({ showBtDevices: !cardPrefs.showBtDevices })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("battery.btHeading")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showBtDevices} />
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdatePrefs({ autoSwitchProfiles: !prefs.autoSwitchProfiles })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("batteryPopover.autoSwitch")}</span>
            <PopoverToggleSwitch checked={Boolean(prefs.autoSwitchProfiles)} />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {onRefreshBt && (
          <button
            type="button"
            disabled={isRefreshingBt}
            onClick={onRefreshBt}
            className="flex-1 rounded-xl bg-white/8 py-1.5 text-[10px] font-bold text-zinc-100 hover:bg-white/15 disabled:opacity-45 cursor-pointer"
          >
            {isRefreshingBt ? t("common.loading") : t("batteryPopover.refreshBt")}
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
  );

  return (
    <FloatingWidgetPopover
      title={t("batteryPopover.title")}
      storageKey={BATTERY_POPOVER_POS_KEY}
      anchorRect={anchorRect}
      panelRect={panelRect}
      onClose={onClose}
    >
      {LeftColumn}
      {RightColumn}
    </FloatingWidgetPopover>
  );
};
