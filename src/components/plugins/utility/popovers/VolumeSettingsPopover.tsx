import React from "react";
import { useI18n } from "../../../../i18n";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../../../ui/FloatingWidgetPopover";
import type { VolumePayload, VolumePreferences } from "../../../../types/plugins";
import {
  VOLUME_POPOVER_POS_KEY,
  type VolumeCardPrefs,
} from "../utilityCardTypes";
import type { SharedPopoverBaseProps } from "./SharedPopoverTypes";

export const VolumeSettingsPopover: React.FC<
  SharedPopoverBaseProps & {
    volume: VolumePayload | null;
    prefs: VolumePreferences;
    cardPrefs: VolumeCardPrefs;
    onUpdatePrefs: (patch: Partial<VolumePreferences>) => void;
    onChangeCardPrefs: (patch: Partial<VolumeCardPrefs>) => void;
    onSelectOutputDevice?: (deviceId: string) => void;
    onToggleMute?: () => void;
  }
> = ({
  volume,
  prefs,
  cardPrefs,
  anchorRect,
  panelRect,
  onUpdatePrefs,
  onChangeCardPrefs,
  onSelectOutputDevice,
  onToggleMute,
  onOpenFullSettings,
  onClose,
}) => {
  const { t } = useI18n();
  const devices = volume?.outputDevices ?? [];

  return (
    <FloatingWidgetPopover
      title={t("volumePopover.title")}
      storageKey={VOLUME_POPOVER_POS_KEY}
      anchorRect={anchorRect}
      panelRect={panelRect}
      forceSingleColumn
      contentVersion={devices.length}
      onClose={onClose}
    >
      <div className="space-y-2.5">
        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("volumePopover.wheelStepSection")}
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#222224] p-1">
            {([2, 5, 10] as const).map((step) => {
              const active = prefs.wheelStep === step;
              return (
                <button
                  key={step}
                  type="button"
                  onClick={() => onUpdatePrefs({ wheelStep: step })}
                  style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                  className={`rounded-lg py-1 text-[9.5px] font-bold tabular-nums leading-none transition cursor-pointer ${
                    active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  ±{step}%
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("clock.displaySection")}
          </div>
          <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
            <button
              type="button"
              onClick={() =>
                onChangeCardPrefs({ showDeviceName: !cardPrefs.showDeviceName })
              }
              className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
            >
              <span>{t("volumePopover.showDeviceName")}</span>
              <PopoverToggleSwitch checked={cardPrefs.showDeviceName} />
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeCardPrefs({ showAppMixer: !cardPrefs.showAppMixer })
              }
              className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
            >
              <span>{t("volumePopover.showAppMixer")}</span>
              <PopoverToggleSwitch checked={cardPrefs.showAppMixer} />
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeCardPrefs({ showSpectrum: !cardPrefs.showSpectrum })
              }
              className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
            >
              <span>{t("volumePopover.showSpectrum")}</span>
              <PopoverToggleSwitch checked={cardPrefs.showSpectrum} />
            </button>
          </div>
        </div>

        {devices.length > 0 && onSelectOutputDevice && (
          <div className="space-y-1">
            <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
              {t("volume.outputDeviceAria")}
            </div>
            <div className="max-h-28 divide-y divide-white/6 overflow-y-auto rounded-xl bg-[#222224]">
              {devices.map((dev) => {
                const active = dev.id === volume?.activeDeviceId;
                return (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => onSelectOutputDevice(dev.id)}
                    className={`flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[9.5px] transition cursor-pointer ${
                      active
                        ? "bg-[var(--wdi-accent)]/20 font-bold text-white"
                        : "text-zinc-300 hover:bg-white/8"
                    }`}
                  >
                    <span className="truncate">{dev.name}</span>
                    {active && <span className="text-[10px]">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              className={`flex-1 rounded-xl py-1.5 text-[10px] font-bold transition cursor-pointer ${
                volume?.isMuted
                  ? "bg-rose-500 text-white"
                  : "bg-white/8 text-zinc-100 hover:bg-white/15"
              }`}
            >
              {volume?.isMuted ? t("volume.unmuteTitle") : t("volume.muteTitle")}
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
