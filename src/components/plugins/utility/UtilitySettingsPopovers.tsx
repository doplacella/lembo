import React, { useState } from "react";
import { type TranslationKey, useI18n } from "../../../i18n";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../../ui/FloatingWidgetPopover";
import type { ColorCopyFormat } from "../../../utils/colorPickerCore";
import type {
  BatteryPayload,
  KaraokeFontSize,
  KaraokeHighlightMode,
  MediaPreferences,
  BatteryPreferences,
  NoteTag,
  NotesPreferences,
  PomodoroPreferences,
  PowerProfileId,
  QuickActionTileId,
  QuickActionsPayload,
  QuickActionsPreferences,
  SysMonPreferences,
  VolumePayload,
  VolumePreferences,
} from "../../../types/plugins";
import {
  ALL_QUICK_ACTION_IDS,
  BATTERY_POPOVER_POS_KEY,
  COLORPICKER_POPOVER_POS_KEY,
  KARAOKE_SETTINGS_POPOVER_POS_KEY,
  LAUNCHER_POPOVER_POS_KEY,
  NOTES_POPOVER_POS_KEY,
  POMODORO_POPOVER_POS_KEY,
  QUICKTOGGLES_POPOVER_POS_KEY,
  SYSMON_POPOVER_POS_KEY,
  VOLUME_POPOVER_POS_KEY,
  type BatteryCardPrefs,
  type ColorPickerCardPrefs,
  type KaraokeCardPrefs,
  type LauncherCardPrefs,
  type NotesCardPrefs,
  type PomodoroCardPrefs,
  type QuickTogglesCardPrefs,
  type SysMonCardPrefs,
  type VolumeCardPrefs,
} from "./utilityCardTypes";

const POWER_PROFILE_OPTIONS: readonly {
  id: Exclude<PowerProfileId, "custom">;
  labelKey: TranslationKey;
}[] = [
  { id: "power-saver", labelKey: "batteryPopover.profileSaver" },
  { id: "balanced", labelKey: "batteryPopover.profileBalanced" },
  { id: "high-performance", labelKey: "batteryPopover.profilePerf" },
];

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

interface SharedPopoverBaseProps {
  anchorRect?: DOMRect | null;
  panelRect?: DOMRect | null;
  onOpenFullSettings?: () => void;
  onClose: () => void;
}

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
            <button
              type="button"
              onClick={() =>
                onChangeCardPrefs({ compactLabels: !cardPrefs.compactLabels })
              }
              className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
            >
              <span>{t("quickTogglesPopover.compactLabels")}</span>
              <PopoverToggleSwitch checked={cardPrefs.compactLabels} />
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

export const NotesSettingsPopover: React.FC<
  SharedPopoverBaseProps & {
    prefs: NotesPreferences;
    cardPrefs: NotesCardPrefs;
    completedCount: number;
    onUpdatePrefs: (patch: Partial<NotesPreferences>) => void;
    onChangeCardPrefs: (patch: Partial<NotesCardPrefs>) => void;
    onClearCompleted?: () => void;
  }
> = ({
  prefs,
  cardPrefs,
  completedCount,
  anchorRect,
  panelRect,
  onUpdatePrefs,
  onChangeCardPrefs,
  onClearCompleted,
  onOpenFullSettings,
  onClose,
}) => {
  const { t } = useI18n();
  const tagOpts: readonly { id: NoteTag; labelKey: TranslationKey }[] = [
    { id: "none", labelKey: "notes.tag.none" },
    { id: "lavoro", labelKey: "notes.tag.work" },
    { id: "personale", labelKey: "notes.tag.personal" },
    { id: "urgente", labelKey: "notes.tag.urgent" },
  ];

  return (
    <FloatingWidgetPopover
      title={t("notesPopover.title")}
      storageKey={NOTES_POPOVER_POS_KEY}
      anchorRect={anchorRect}
      panelRect={panelRect}
      forceSingleColumn
      onClose={onClose}
    >
      <div className="space-y-2.5">
        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("settings.focus.defaultModeTitle")}
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#222224] p-1">
            {(
              [
                { v: true, labelKey: "settings.focus.modeTodoLong" },
                { v: false, labelKey: "settings.focus.modeNoteLong" },
              ] as const
            ).map((opt) => {
              const active = prefs.defaultIsTodo === opt.v;
              return (
                <button
                  key={String(opt.v)}
                  type="button"
                  onClick={() => onUpdatePrefs({ defaultIsTodo: opt.v })}
                  style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                  className={`truncate rounded-lg px-1.5 py-1 text-[9.5px] font-bold leading-none transition cursor-pointer ${
                    active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {t(opt.labelKey)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("notesPopover.defaultTagSection")}
          </div>
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#222224] p-1">
            {tagOpts.map((opt) => {
              const active = cardPrefs.defaultTag === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeCardPrefs({ defaultTag: opt.id })}
                  style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                  className={`truncate rounded-lg px-1 py-1 text-[8.5px] font-bold leading-none transition cursor-pointer ${
                    active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {t(opt.labelKey)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          <button
            type="button"
            onClick={() => onUpdatePrefs({ showCompleted: !prefs.showCompleted })}
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("settings.focus.showCompletedTitle")}</span>
            <PopoverToggleSwitch checked={prefs.showCompleted} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({ showTagFilter: !cardPrefs.showTagFilter })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("notesPopover.showTagFilter")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showTagFilter} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({ showTimestamps: !cardPrefs.showTimestamps })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("notesPopover.showTimestamps")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showTimestamps} />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {onClearCompleted && (
            <button
              type="button"
              disabled={completedCount === 0}
              onClick={onClearCompleted}
              className="flex-1 rounded-xl bg-rose-500/15 py-1.5 text-[10px] font-bold text-rose-300 hover:bg-rose-500/25 disabled:opacity-35 cursor-pointer"
            >
              {t("common.clear")} ({completedCount})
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
