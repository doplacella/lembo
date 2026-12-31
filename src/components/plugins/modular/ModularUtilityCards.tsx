import React from "react";
import { useI18n } from "../../../i18n";
import { WeatherConditionGraphic } from "../../WeatherConditionGraphic";
import type {
  BatteryPayload,
  BluetoothBatteryDevice,
  QuickActionsPayload,
  SysMonPayload,
  VolumePayload,
  WeatherIconStyle,
  WeatherPayload,
  WeatherPreferences,
} from "../../../types/plugins";

function formatTemp(tempC: number, unit: "C" | "F"): number {
  return unit === "F" ? Math.round((tempC * 9) / 5 + 32) : Math.round(tempC);
}

function formatRemaining(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes <= 0) return "--";
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export const WeatherModuleCard: React.FC<{
  colSpan: number;
  rowSpan: number;
  weather: WeatherPayload | null;
  weatherPrefs: WeatherPreferences;
  weatherIconStyle: WeatherIconStyle;
  onRefresh: () => void;
}> = ({ colSpan, rowSpan, weather, weatherPrefs, weatherIconStyle, onRefresh }) => {
  const { t } = useI18n();
  const isCompact = colSpan === 1 && rowSpan === 1;
  const isWide = colSpan >= 2 && rowSpan === 1;

  if (!weather) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-center">
        <span className="text-[11px] font-semibold opacity-60">{t("common.loading")}</span>
        <button
          type="button"
          onClick={onRefresh}
          className="rounded-lg bg-black/6 px-2 py-0.5 text-[9.5px] font-bold hover:bg-black/12 dark:bg-white/10 cursor-pointer"
        >
          {t("common.refresh")}
        </button>
      </div>
    );
  }

  const temp = formatTemp(weather.tempC, weatherPrefs.unit);
  const minT = formatTemp(weather.minTempC, weatherPrefs.unit);
  const maxT = formatTemp(weather.maxTempC, weatherPrefs.unit);

  if (isCompact) {
    return (
      <div className="flex h-full min-h-0 w-full flex-col justify-between">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-[9.5px] font-bold uppercase tracking-wider opacity-60">
            {weather.city}
          </span>
          <button
            type="button"
            onClick={onRefresh}
            title={t("common.refresh")}
            aria-label={t("common.refresh")}
            className="shrink-0 opacity-50 transition hover:opacity-100 cursor-pointer"
          >
            <svg className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M5.64 18.36A9 9 0 0 0 19.95 13M18.36 5.64A9 9 0 0 0 4.05 11" />
            </svg>
          </button>
        </div>

        <div className="flex items-center justify-center gap-1.5">
          <WeatherConditionGraphic
            condition={weather.condition}
            isDay={weather.isDay}
            style={weatherIconStyle}
            animated={false}
            className="h-7 w-7 shrink-0"
          />
          <span className="text-[22px] font-extrabold leading-none tabular-nums">
            {temp}°
          </span>
        </div>

        <div className="truncate text-center text-[9px] font-semibold opacity-60 tabular-nums">
          {weather.conditionLabel}
        </div>
      </div>
    );
  }

  if (isWide) {
    return (
      <div className="flex h-full min-h-0 w-full items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <WeatherConditionGraphic
            condition={weather.condition}
            isDay={weather.isDay}
            style={weatherIconStyle}
            animated={false}
            className="h-9 w-9 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[24px] font-extrabold leading-none tabular-nums">
                {temp}°{weatherPrefs.unit}
              </span>
              <span className="truncate text-[10.5px] font-bold opacity-75">
                {weather.city}
              </span>
            </div>
            <div className="truncate text-[9.5px] opacity-60">{weather.conditionLabel}</div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-0.5 text-[9.5px] font-semibold tabular-nums">
          <span className="opacity-75">
            {minT}° / {maxT}°
          </span>
          <span className="opacity-55">
            {weather.humidity}% · {Math.round(weather.windKmh)} km/h
          </span>
          <button
            type="button"
            onClick={onRefresh}
            className="rounded-md bg-black/6 px-1.5 py-0.5 text-[8.5px] font-bold opacity-75 hover:opacity-100 dark:bg-white/10 cursor-pointer"
          >
            {t("common.refresh")}
          </button>
        </div>
      </div>
    );
  }

  // Tall / large weather card (rowSpan >= 2)
  const hourly = (weather.hourly ?? []).slice(0, colSpan >= 3 ? 6 : 4);
  return (
    <div className="flex h-full min-h-0 w-full flex-col justify-between gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <WeatherConditionGraphic
            condition={weather.condition}
            isDay={weather.isDay}
            style={weatherIconStyle}
            animated={false}
            className="h-10 w-10 shrink-0"
          />
          <div className="min-w-0">
            <div className="truncate text-[11px] font-bold opacity-80">{weather.city}</div>
            <div className="text-[26px] font-extrabold leading-none tabular-nums">
              {temp}°{weatherPrefs.unit}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          title={t("common.refresh")}
          aria-label={t("common.refresh")}
          className="rounded-lg bg-black/6 px-2 py-1 text-[9.5px] font-bold opacity-75 hover:opacity-100 dark:bg-white/10 cursor-pointer"
        >
          ↻
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1 rounded-xl bg-black/4 px-2 py-1 text-[9.5px] font-semibold tabular-nums dark:bg-white/5">
        <span className="truncate">{weather.conditionLabel}</span>
        <span className="opacity-70">
          {minT}°–{maxT}° · {weather.humidity}% · {Math.round(weather.windKmh)} km/h
        </span>
      </div>

      {hourly.length > 0 && (
        <div
          style={{ gridTemplateColumns: `repeat(${hourly.length}, minmax(0, 1fr))` }}
          className="grid gap-1"
        >
          {hourly.map((h, i) => (
            <div
              key={`${h.hourLabel}-${i}`}
              className="flex flex-col items-center gap-0.5 rounded-xl bg-black/4 px-1 py-1 text-[9px] tabular-nums dark:bg-white/5"
            >
              <span className="opacity-55">{h.hourLabel}</span>
              <span className="font-extrabold">
                {formatTemp(h.tempC, weatherPrefs.unit)}°
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const BatteryModuleCard: React.FC<{
  colSpan: number;
  rowSpan: number;
  battery: BatteryPayload | null;
  btDevices: BluetoothBatteryDevice[];
}> = ({ colSpan, rowSpan, battery, btDevices }) => {
  const { t } = useI18n();
  if (!battery) {
    return (
      <div className="flex h-full w-full items-center justify-center text-[11px] font-semibold opacity-55">
        --%
      </div>
    );
  }

  const pct = Math.max(0, Math.min(100, Math.round(battery.percent)));
  const fillColor =
    pct <= 20
      ? "bg-rose-500"
      : battery.isCharging || battery.isPluggedIn
      ? "bg-emerald-500"
      : battery.batterySaverActive
      ? "bg-amber-500"
      : "wdi-accent-bg";
  const statusLabel = battery.hasBattery
    ? battery.isCharging
      ? t("battery.charging")
      : battery.isPluggedIn
      ? t("battery.pluggedIn")
      : t("battery.onBattery")
    : t("battery.acPower");

  if (colSpan === 1 && rowSpan === 1) {
    return (
      <div className="flex h-full min-h-0 w-full flex-col justify-between">
        <div className="flex items-center justify-between gap-1 text-[9.5px] font-bold uppercase tracking-wider opacity-60">
          <span className="truncate">{t("modGrid.batteryShort")}</span>
          {battery.isCharging && <span className="text-emerald-500">⚡</span>}
        </div>
        <div className="text-center text-[25px] font-extrabold leading-none tabular-nums">
          {battery.hasBattery ? `${pct}%` : "CA"}
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
          <div style={{ width: `${battery.hasBattery ? pct : 100}%` }} className={`h-full rounded-full ${fillColor}`} />
        </div>
      </div>
    );
  }

  const topBt = btDevices.slice(0, rowSpan >= 2 ? 3 : 2);
  return (
    <div className="flex h-full min-h-0 w-full flex-col justify-between gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[10px] font-bold opacity-65">{statusLabel}</div>
          <div className="flex items-baseline gap-1.5 tabular-nums">
            <span className="text-[24px] font-extrabold leading-none">
              {battery.hasBattery ? `${pct}%` : "CA"}
            </span>
            {battery.hasBattery && battery.remainingMinutes !== null && (
              <span className="text-[10px] font-semibold opacity-60">
                {formatRemaining(battery.remainingMinutes)}
              </span>
            )}
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-black/6 px-2 py-0.5 text-[9px] font-bold opacity-75 dark:bg-white/10">
          {battery.powerProfileLabel}
        </span>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
        <div style={{ width: `${battery.hasBattery ? pct : 100}%` }} className={`h-full rounded-full ${fillColor}`} />
      </div>

      {topBt.length > 0 && rowSpan >= 2 && (
        <div className="space-y-1">
          {topBt.map((dev) => (
            <div
              key={dev.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-black/4 px-2 py-1 text-[9.5px] dark:bg-white/5"
            >
              <span className="truncate font-semibold opacity-80">{dev.name}</span>
              <span className="shrink-0 font-bold tabular-nums">{dev.percent}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const SysMonModuleCard: React.FC<{
  colSpan: number;
  rowSpan: number;
  sysmon: SysMonPayload | null;
}> = ({ colSpan, rowSpan, sysmon }) => {
  const { t } = useI18n();
  if (!sysmon) {
    return (
      <div className="flex h-full w-full items-center justify-center text-[11px] font-semibold opacity-55">
        CPU --%
      </div>
    );
  }

  const cpu = Math.round(sysmon.cpuPercent);
  const ram = Math.round(sysmon.ramPercent);
  const primaryDisk = sysmon.disks[0] ?? null;

  if (colSpan === 1 && rowSpan === 1) {
    return (
      <div className="flex h-full min-h-0 w-full flex-col justify-between">
        <div className="flex items-center justify-between text-[9.5px] font-bold uppercase tracking-wider opacity-60">
          <span>CPU</span>
          <span className="tabular-nums opacity-85">RAM {ram}%</span>
        </div>
        <div className="text-center text-[25px] font-extrabold leading-none tabular-nums">
          {cpu}%
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
          <div style={{ width: `${Math.min(100, cpu)}%` }} className="h-full rounded-full wdi-accent-bg" />
        </div>
      </div>
    );
  }

  const bars = [
    { label: "CPU", value: cpu, detail: `${cpu}%` },
    { label: "RAM", value: ram, detail: `${sysmon.ramUsedGb.toFixed(1)}/${sysmon.ramTotalGb.toFixed(0)} GB` },
    ...(primaryDisk && rowSpan >= 2
      ? [{ label: primaryDisk.drive, value: Math.round(primaryDisk.percent), detail: `${Math.round(primaryDisk.freeGb)} GB` }]
      : []),
  ];

  return (
    <div className="flex h-full min-h-0 w-full flex-col justify-between gap-1.5">
      <div className="flex items-center justify-between text-[9.5px] font-bold uppercase tracking-wider opacity-60">
        <span>{t("modGrid.sysmonTitle")}</span>
        <span className="tabular-nums">{cpu}% · {ram}%</span>
      </div>

      <div className="space-y-1.5">
        {bars.map((b) => (
          <div key={b.label} className="space-y-0.5">
            <div className="flex items-center justify-between text-[9.5px] font-semibold tabular-nums">
              <span className="opacity-75">{b.label}</span>
              <span className="opacity-65">{b.detail}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
              <div
                style={{ width: `${Math.max(2, Math.min(100, b.value))}%` }}
                className={`h-full rounded-full ${b.value >= 85 ? "bg-rose-500" : "wdi-accent-bg"}`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const VolumeModuleCard: React.FC<{
  colSpan: number;
  rowSpan: number;
  volume: VolumePayload | null;
  onSetVolumePercent: (pct: number) => void;
  onToggleMute: () => void;
}> = ({ colSpan, rowSpan, volume, onSetVolumePercent, onToggleMute }) => {
  const { t } = useI18n();
  if (!volume) {
    return (
      <div className="flex h-full w-full items-center justify-center text-[11px] font-semibold opacity-55">
        --%
      </div>
    );
  }

  const pct = volume.isMuted ? 0 : Math.max(0, Math.min(100, Math.round(volume.volumePercent)));

  if (colSpan === 1 && rowSpan >= 2) {
    return (
      <div className="flex h-full min-h-0 w-full flex-col items-center justify-between gap-2 py-0.5">
        <span className="text-[11px] font-extrabold tabular-nums">
          {volume.isMuted ? "MUTE" : `${pct}%`}
        </span>
        <div className="flex min-h-0 w-full flex-1 items-center justify-center">
          <input
            type="range"
            min={0}
            max={100}
            value={pct}
            aria-label={t("volume.masterAria")}
            onChange={(e) => onSetVolumePercent(Number(e.target.value))}
            className="h-1.5 w-28 -rotate-90 accent-[var(--wdi-accent)] cursor-pointer"
          />
        </div>
        <button
          type="button"
          onClick={onToggleMute}
          className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold transition cursor-pointer ${
            volume.isMuted
              ? "bg-rose-500 text-white"
              : "wdi-accent-solid shadow-xs"
          }`}
          title={t("volume.muteTitle")}
          aria-label={t("volume.muteTitle")}
        >
          {volume.isMuted ? "🔇" : "🔊"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col justify-between gap-1.5">
      <div className="flex items-center justify-between gap-1.5">
        <span className="truncate text-[9.5px] font-bold uppercase tracking-wider opacity-60">
          {colSpan >= 2 ? volume.activeDeviceName || t("plugins.volume") : t("plugins.volume")}
        </span>
        <button
          type="button"
          onClick={onToggleMute}
          title={t("volume.muteTitle")}
          aria-label={t("volume.muteTitle")}
          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none transition cursor-pointer ${
            volume.isMuted
              ? "bg-rose-500 text-white"
              : "wdi-accent-chip hover:opacity-90"
          }`}
        >
          {volume.isMuted ? "MUTE" : `${pct}%`}
        </button>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="range"
          min={0}
          max={100}
          value={pct}
          aria-label={t("volume.masterAria")}
          onChange={(e) => onSetVolumePercent(Number(e.target.value))}
          className="h-1.5 w-full accent-[var(--wdi-accent)] cursor-pointer"
        />
      </div>

      <div className="truncate text-[9px] font-medium opacity-50">
        {volume.activeDeviceName || "--"}
      </div>
    </div>
  );
};

export const QuickTogglesModuleCard: React.FC<{
  colSpan: number;
  rowSpan: number;
  quickActions: QuickActionsPayload | null;
  onToggleWifi: () => void;
  onToggleBluetooth: () => void;
  onToggleAirplaneMode: () => void;
  onRunSystemAction: (action: string) => void;
}> = ({
  rowSpan,
  quickActions,
  onToggleWifi,
  onToggleBluetooth,
  onToggleAirplaneMode,
  onRunSystemAction,
}) => {
  const { t } = useI18n();
  const tiles = [
    {
      id: "wifi",
      label: "Wi-Fi",
      active: Boolean(quickActions?.wifiEnabled),
      onClick: onToggleWifi,
      disabled: quickActions?.wifiAvailable === false,
    },
    {
      id: "bt",
      label: "BT",
      active: Boolean(quickActions?.bluetoothEnabled),
      onClick: onToggleBluetooth,
      disabled: quickActions?.bluetoothAvailable === false,
    },
    {
      id: "airplane",
      label: t("modGrid.airplaneShort"),
      active: Boolean(quickActions?.airplaneModeActive),
      onClick: onToggleAirplaneMode,
      disabled: false,
    },
    {
      id: "terminal",
      label: t("modGrid.terminalShort"),
      active: false,
      onClick: () => onRunSystemAction("terminal"),
      disabled: false,
    },
  ];

  const cols = rowSpan >= 2 ? 2 : 4;
  return (
    <div className="flex h-full min-h-0 w-full flex-col justify-between gap-1.5">
      <div className="text-[9.5px] font-bold uppercase tracking-wider opacity-60">
        {t("modGrid.quickTogglesTitle")}
      </div>
      <div
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        className="grid flex-1 gap-1.5"
      >
        {tiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            disabled={tile.disabled}
            onClick={tile.onClick}
            className={`flex flex-col items-center justify-center rounded-xl px-1 py-1 text-[10px] font-bold transition disabled:opacity-40 cursor-pointer ${
              tile.active
                ? "wdi-accent-solid shadow-xs"
                : "bg-black/6 text-zinc-700 hover:bg-black/12 dark:bg-white/8 dark:text-zinc-200 dark:hover:bg-white/14"
            }`}
          >
            <span className="truncate">{tile.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
