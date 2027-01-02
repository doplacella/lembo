import React from "react";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../../i18n";
import { SpectrumCanvas } from "../volume/SpectrumCanvas";
import { WeatherConditionGraphic } from "../../WeatherConditionGraphic";
import type {
  BatteryPayload,
  BatteryPreferences,
  BluetoothBatteryDevice,
  QuickActionTileId,
  QuickActionsPayload,
  QuickActionsPreferences,
  SysMonPayload,
  SysMonPreferences,
  VolumePayload,
  VolumePreferences,
  VolumeSpectrumPayload,
  WeatherIconStyle,
  WeatherPayload,
  WeatherPreferences,
} from "../../../types/plugins";
import {
  CardGearButton,
  DEFAULT_BATTERY_CARD_PREFS,
  DEFAULT_QUICKTOGGLES_CARD_PREFS,
  DEFAULT_SYSMON_CARD_PREFS,
  DEFAULT_VOLUME_CARD_PREFS,
  type BatteryCardPrefs,
  type QuickTogglesCardPrefs,
  type SysMonCardPrefs,
  type VolumeCardPrefs,
} from "../utility/utilityCardTypes";
import {
  type WeatherCardStyleOverride,
  formatWeatherTemp,
  formatWeatherUpdatedShort,
} from "../weather/weatherCardTypes";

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
  iconOverride?: WeatherCardStyleOverride;
  editMode?: boolean;
  onRefresh: () => void;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}> = ({
  colSpan,
  rowSpan,
  weather,
  weatherPrefs,
  weatherIconStyle,
  iconOverride = "theme",
  editMode = false,
  onRefresh,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const effectiveIconStyle: WeatherIconStyle =
    iconOverride === "theme" ? weatherIconStyle : iconOverride;

  const hoverActions = !editMode && (
    <div className="absolute right-1 top-1 z-20 flex items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover/weather:opacity-100 focus-within:opacity-100">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRefresh();
        }}
        title={t("common.refresh")}
        aria-label={t("common.refresh")}
        className="flex h-5 w-5 items-center justify-center rounded-full bg-white/80 text-[10.5px] font-bold text-zinc-700 shadow-xs backdrop-blur-md transition hover:bg-white hover:text-zinc-950 dark:bg-zinc-900/80 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
      >
        ↻
      </button>
      {onOpenSettings && (
        <button
          type="button"
          data-widget-settings-trigger="true"
          onClick={(e) => {
            e.stopPropagation();
            onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null);
          }}
          title={t("weatherPopover.title")}
          aria-label={t("weatherPopover.title")}
          className="flex h-5 w-5 items-center justify-center rounded-full bg-white/80 text-zinc-700 shadow-xs backdrop-blur-md transition hover:bg-white hover:text-zinc-950 dark:bg-zinc-900/80 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
        >
          <svg
            className="h-3 w-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      )}
    </div>
  );

  if (!weather) {
    return (
      <div
        ref={rootRef}
        className="group/weather relative flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-center"
      >
        {hoverActions}
        <span className="text-[11px] font-semibold opacity-60">
          {t("common.loading")}
        </span>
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

  const temp = formatWeatherTemp(weather.tempC, weatherPrefs.unit);
  const apparent = formatWeatherTemp(weather.apparentTempC, weatherPrefs.unit);
  const minT = formatWeatherTemp(weather.minTempC, weatherPrefs.unit);
  const maxT = formatWeatherTemp(weather.maxTempC, weatherPrefs.unit);
  const updatedShort = formatWeatherUpdatedShort(weather.updatedAt);

  // 1x1 (96x96 px) — bounding box non sovrapposti, ↻ e ⚙ solo in hover
  if (colSpan === 1 && rowSpan === 1) {
    return (
      <div
        ref={rootRef}
        className="group/weather relative flex h-full min-h-0 w-full flex-col justify-between p-1.5"
      >
        {hoverActions}

        <div className="truncate text-center text-[9px] font-semibold leading-tight opacity-85">
          {weather.city}
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-[36px_minmax(0,1fr)] items-center gap-0.5 py-0.5">
          <div className="flex items-center justify-center">
            <WeatherConditionGraphic
              condition={weather.condition}
              isDay={weather.isDay}
              style={effectiveIconStyle}
              animated={false}
              className="h-9 w-9 shrink-0"
            />
          </div>
          <div className="flex min-w-0 flex-col items-center justify-center">
            <span className="text-[19px] font-bold leading-none tabular-nums">
              {temp}°
            </span>
            <span className="mt-0.5 truncate text-[7.5px] font-medium leading-none opacity-65 tabular-nums">
              {t("weatherCard.apparentShort", { temp: apparent })}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-1 text-[7.5px] leading-none">
          <span className="truncate font-medium opacity-75">
            {weather.conditionLabel}
          </span>
          {updatedShort && (
            <span className="shrink-0 opacity-50 tabular-nums">
              {updatedShort}
            </span>
          )}
        </div>
      </div>
    );
  }

  // 2C x 1R orizzontale (198x96 px) — 2 colonne pulite sopra + fascia oraria sotto
  if (colSpan >= 2 && rowSpan === 1) {
    const hourlyWide = (weather.hourly ?? []).slice(0, colSpan >= 3 ? 6 : 4);
    return (
      <div
        ref={rootRef}
        className="group/weather relative flex h-full min-h-0 w-full flex-col justify-between gap-1 px-2 py-1.5"
      >
        {hoverActions}

        <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <WeatherConditionGraphic
              condition={weather.condition}
              isDay={weather.isDay}
              style={effectiveIconStyle}
              animated={false}
              className="h-9 w-9 shrink-0"
            />
            <div className="min-w-0">
              <div className="truncate text-[9.5px] font-bold leading-tight opacity-90">
                {weather.city}
              </div>
              <div className="mt-0.5 flex items-baseline gap-1 tabular-nums">
                <span className="text-[19px] font-extrabold leading-none">
                  {temp}°{weatherPrefs.unit}
                </span>
                {weatherPrefs.showMinMax && (
                  <span className="truncate text-[8px] font-semibold opacity-70">
                    {minT}°/{maxT}°
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex max-w-[68px] shrink-0 flex-col items-end justify-center gap-0.5 text-right leading-tight tabular-nums">
            {weatherPrefs.showHumidity && (
              <span className="text-[7.5px] font-semibold text-sky-600 dark:text-sky-300">
                {weather.humidity}%
              </span>
            )}
            <span className="max-w-full truncate text-[8px] font-medium opacity-75">
              {weather.conditionLabel}
            </span>
            {weatherPrefs.showWind && (
              <span className="text-[7.5px] opacity-65">
                {Math.round(weather.windKmh)} km/h
              </span>
            )}
          </div>
        </div>

        {hourlyWide.length > 0 ? (
          <div
            style={{
              gridTemplateColumns: `repeat(${hourlyWide.length}, minmax(0, 1fr))`,
            }}
            className="grid gap-1"
          >
            {hourlyWide.map((h, i) => (
              <div
                key={`${h.hourLabel}-${i}`}
                className="flex flex-col items-center justify-center gap-0.5 rounded-lg bg-black/4 px-0.5 py-0.5 text-[7.5px] leading-none tabular-nums dark:bg-white/5"
              >
                <span className="opacity-55">{h.hourLabel}</span>
                <span className="font-bold">
                  {formatWeatherTemp(h.tempC, weatherPrefs.unit)}°
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="truncate rounded-lg bg-black/4 px-2 py-1.5 text-center text-[8.5px] opacity-60 dark:bg-white/5">
            {t("weatherCard.emptyNoHourly")}
          </div>
        )}
      </div>
    );
  }

  // 1C x 2R+ verticale (96x198 / 96x300 px)
  if (colSpan === 1 && rowSpan >= 2) {
    const hourlyVert = (weather.hourly ?? []).slice(0, rowSpan >= 3 ? 3 : 0);
    return (
      <div
        ref={rootRef}
        className="group/weather relative flex h-full min-h-0 w-full flex-col items-center justify-between px-1.5 py-2 text-center"
      >
        {hoverActions}

        <div className="w-full truncate text-[10px] font-bold leading-tight">
          {weather.city}
        </div>

        <WeatherConditionGraphic
          condition={weather.condition}
          isDay={weather.isDay}
          style={effectiveIconStyle}
          animated={false}
          className="h-[46px] w-[46px] shrink-0"
        />

        <div className="text-[26px] font-extrabold leading-none tabular-nums">
          {temp}°
        </div>

        <div className="w-full truncate text-[8.5px] font-medium opacity-75">
          {weather.conditionLabel}
        </div>

        <div className="w-full space-y-0.5 text-[8px] font-semibold leading-tight tabular-nums">
          {weatherPrefs.showMinMax && (
            <div className="opacity-80">
              {minT}° / {maxT}°
            </div>
          )}
          {weatherPrefs.showHumidity && (
            <div className="text-sky-600 dark:text-sky-300">
              {weather.humidity}%
            </div>
          )}
          {weatherPrefs.showWind && (
            <div className="opacity-70">{Math.round(weather.windKmh)} km/h</div>
          )}
        </div>

        {hourlyVert.length > 0 && (
          <div className="w-full space-y-1 border-t border-black/8 pt-1.5 dark:border-white/8">
            {hourlyVert.map((h, i) => (
              <div
                key={`${h.hourLabel}-${i}`}
                className="flex items-center justify-between rounded-lg bg-black/4 px-1.5 py-0.5 text-[8.5px] tabular-nums dark:bg-white/5"
              >
                <span className="opacity-60">{h.hourLabel}</span>
                <span className="font-bold">
                  {formatWeatherTemp(h.tempC, weatherPrefs.unit)}°
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 2C x 2R (198x198 px), 3C x 2R (300x198), 4C x 2R (402x198), 2C x 3R (198x300)
  const hourlyCount = colSpan >= 4 ? 6 : colSpan >= 3 ? 5 : 4;
  const hourly = (weather.hourly ?? []).slice(0, hourlyCount);
  const heroIconCls = colSpan >= 3 ? "h-[64px] w-[64px]" : "h-[52px] w-[52px]";
  const heroTempCls = colSpan >= 3 ? "text-[34px]" : "text-[28px]";

  return (
    <div
      ref={rootRef}
      className="group/weather relative flex h-full min-h-0 w-full flex-col justify-between gap-1 p-2"
    >
      {hoverActions}

      <div className="flex min-w-0 items-center justify-between gap-1.5">
        <span className="truncate text-[11px] font-bold leading-tight">
          {weather.city}
        </span>
        {updatedShort && (
          <span className="shrink-0 text-[7.5px] font-medium opacity-50 tabular-nums transition-[padding] group-hover/weather:pr-11">
            {t("weatherCard.updatedShort", { time: updatedShort })}
          </span>
        )}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
        <WeatherConditionGraphic
          condition={weather.condition}
          isDay={weather.isDay}
          style={effectiveIconStyle}
          animated={false}
          className={`${heroIconCls} shrink-0`}
        />
        <div className="min-w-0">
          <div className={`${heroTempCls} font-extrabold leading-none tracking-tight tabular-nums`}>
            {temp}°{weatherPrefs.unit}
          </div>
          <div className="mt-0.5 truncate text-[8.5px] font-medium opacity-70 tabular-nums">
            {t("weatherCard.apparentShort", { temp: apparent })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-1.5 gap-y-0.5 rounded-xl bg-black/4 px-1.5 py-1 text-[8px] leading-tight dark:bg-white/5">
        <span className="truncate font-semibold opacity-85">
          {weather.conditionLabel}
        </span>
        {weatherPrefs.showMinMax ? (
          <span className="truncate text-right font-semibold opacity-80 tabular-nums">
            {minT}° / {maxT}°
          </span>
        ) : (
          <span />
        )}
        {weatherPrefs.showWind ? (
          <span className="truncate opacity-65 tabular-nums">
            {Math.round(weather.windKmh)} km/h
          </span>
        ) : (
          <span />
        )}
        {weatherPrefs.showHumidity ? (
          <span className="truncate text-right font-semibold text-sky-600 dark:text-sky-300 tabular-nums">
            {weather.humidity}%
          </span>
        ) : (
          <span />
        )}
      </div>

      {hourly.length > 0 && (
        <div
          style={{
            gridTemplateColumns: `repeat(${hourly.length}, minmax(0, 1fr))`,
          }}
          className="grid gap-1"
        >
          {hourly.map((h, i) => (
            <div
              key={`${h.hourLabel}-${i}`}
              className="flex flex-col items-center gap-0.5 rounded-lg bg-black/4 px-0.5 py-0.5 text-[7.5px] leading-none tabular-nums dark:bg-white/5"
            >
              <span className="opacity-55">{h.hourLabel}</span>
              <WeatherConditionGraphic
                condition={h.condition}
                isDay={h.isDay}
                style={effectiveIconStyle}
                animated={false}
                className="h-3.5 w-3.5 shrink-0"
              />
              <span className="font-extrabold">
                {formatWeatherTemp(h.tempC, weatherPrefs.unit)}°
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
  batteryPrefs?: BatteryPreferences;
  cardPrefs?: BatteryCardPrefs;
  editMode?: boolean;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}> = ({
  colSpan,
  rowSpan,
  battery,
  btDevices,
  batteryPrefs,
  cardPrefs = DEFAULT_BATTERY_CARD_PREFS,
  editMode = false,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const padCls = colSpan === 1 || rowSpan === 1 ? "p-1.5" : "p-2";
  const gear = !editMode && onOpenSettings && (
    <CardGearButton
      title={t("batteryPopover.title")}
      hoverGroupClass="group-hover/battery:opacity-100"
      onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
    />
  );

  if (!battery) {
    return (
      <div
        ref={rootRef}
        className={`group/battery relative flex h-full w-full items-center justify-center ${padCls} text-[11px] font-semibold opacity-55`}
      >
        {gear}
        --%
      </div>
    );
  }

  const lowThresh = batteryPrefs?.lowBatteryThreshold ?? 20;
  const pct = Math.max(0, Math.min(100, Math.round(battery.percent)));
  const fillColor =
    pct <= lowThresh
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
      <div
        ref={rootRef}
        className={`group/battery relative flex h-full min-h-0 w-full flex-col justify-between ${padCls}`}
      >
        {gear}
        <div className="flex items-center justify-between gap-1 pr-4 text-[9.5px] font-bold uppercase tracking-wider opacity-60">
          <span className="truncate">{t("modGrid.batteryShort")}</span>
          {battery.isCharging && <span className="text-emerald-500">⚡</span>}
        </div>
        <div className="text-center text-[20px] font-extrabold leading-none tabular-nums">
          {battery.hasBattery ? `${pct}%` : "CA"}
        </div>
        <div className="space-y-1">
          {cardPrefs.showRemaining && battery.hasBattery && battery.remainingMinutes !== null && (
            <div className="truncate text-center text-[8px] font-semibold opacity-55 tabular-nums">
              {formatRemaining(battery.remainingMinutes)}
            </div>
          )}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
            <div
              style={{ width: `${battery.hasBattery ? pct : 100}%` }}
              className={`h-full rounded-full ${fillColor}`}
            />
          </div>
        </div>
      </div>
    );
  }

  const topBt = cardPrefs.showBtDevices
    ? btDevices.slice(0, rowSpan >= 2 ? 3 : 2)
    : [];
  return (
    <div
      ref={rootRef}
      className={`group/battery relative flex h-full min-h-0 w-full flex-col justify-between gap-1.5 ${padCls}`}
    >
      {gear}
      <div className="flex items-center justify-between gap-2 pr-4">
        <div className="min-w-0">
          <div className="truncate text-[10px] font-bold opacity-65">{statusLabel}</div>
          <div className="flex items-baseline gap-1.5 tabular-nums">
            <span className="text-[20px] font-extrabold leading-none">
              {battery.hasBattery ? `${pct}%` : "CA"}
            </span>
            {cardPrefs.showRemaining &&
              battery.hasBattery &&
              battery.remainingMinutes !== null && (
                <span className="text-[10px] font-semibold opacity-60">
                  {formatRemaining(battery.remainingMinutes)}
                </span>
              )}
          </div>
        </div>
        {cardPrefs.showProfileBadge && (
          <span className="shrink-0 rounded-full bg-black/6 px-2 py-0.5 text-[9px] font-bold opacity-75 dark:bg-white/10">
            {battery.powerProfileLabel}
          </span>
        )}
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
        <div
          style={{ width: `${battery.hasBattery ? pct : 100}%` }}
          className={`h-full rounded-full ${fillColor}`}
        />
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
  sysMonPrefs?: SysMonPreferences;
  cardPrefs?: SysMonCardPrefs;
  editMode?: boolean;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}> = ({
  colSpan,
  rowSpan,
  sysmon,
  sysMonPrefs,
  cardPrefs = DEFAULT_SYSMON_CARD_PREFS,
  editMode = false,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const padCls = colSpan === 1 || rowSpan === 1 ? "p-1.5" : "p-2";
  const gear = !editMode && onOpenSettings && (
    <CardGearButton
      title={t("sysmonPopover.title")}
      hoverGroupClass="group-hover/sysmon:opacity-100"
      onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
    />
  );

  if (!sysmon) {
    return (
      <div
        ref={rootRef}
        className={`group/sysmon relative flex h-full w-full items-center justify-center ${padCls} text-[11px] font-semibold opacity-55`}
      >
        {gear}
        CPU --%
      </div>
    );
  }

  const showCpu = sysMonPrefs?.showCpuCompact ?? true;
  const showRam = sysMonPrefs?.showRamCompact ?? true;
  const showDisk = sysMonPrefs?.showDiskSection ?? true;
  const warnAt = cardPrefs.warnThresholdPct;
  const cpu = Math.round(sysmon.cpuPercent);
  const ram = Math.round(sysmon.ramPercent);
  const primaryDisk = sysmon.disks[0] ?? null;

  if (colSpan === 1 && rowSpan === 1) {
    const heroVal = showCpu ? cpu : ram;
    const heroLabel = showCpu ? "CPU" : "RAM";
    return (
      <div
        ref={rootRef}
        className={`group/sysmon relative flex h-full min-h-0 w-full flex-col justify-between ${padCls}`}
      >
        {gear}
        <div className="flex items-center justify-between pr-4 text-[9.5px] font-bold uppercase tracking-wider opacity-60">
          <span>{heroLabel}</span>
          {showCpu && showRam && (
            <span className="tabular-nums opacity-85">RAM {ram}%</span>
          )}
        </div>
        <div className="text-center text-[20px] font-extrabold leading-none tabular-nums">
          {heroVal}%
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
          <div
            style={{ width: `${Math.min(100, heroVal)}%` }}
            className={`h-full rounded-full ${heroVal >= warnAt ? "bg-rose-500" : "wdi-accent-bg"}`}
          />
        </div>
      </div>
    );
  }

  const bars = [
    ...(showCpu ? [{ label: "CPU", value: cpu, detail: `${cpu}%` }] : []),
    ...(showRam
      ? [
          {
            label: "RAM",
            value: ram,
            detail: `${sysmon.ramUsedGb.toFixed(1)}/${sysmon.ramTotalGb.toFixed(0)} GB`,
          },
        ]
      : []),
    ...(showDisk && primaryDisk && rowSpan >= 2
      ? [
          {
            label: primaryDisk.drive,
            value: Math.round(primaryDisk.percent),
            detail: `${Math.round(primaryDisk.freeGb)} GB`,
          },
        ]
      : []),
  ];

  return (
    <div
      ref={rootRef}
      className={`group/sysmon relative flex h-full min-h-0 w-full flex-col justify-between gap-1.5 ${padCls}`}
    >
      {gear}
      <div className="flex items-center justify-between pr-4 text-[9.5px] font-bold uppercase tracking-wider opacity-60">
        <span>{t("modGrid.sysmonTitle")}</span>
        <span className="tabular-nums">
          {cpu}% · {ram}%
        </span>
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
                className={`h-full rounded-full ${
                  b.value >= warnAt ? "bg-rose-500" : "wdi-accent-bg"
                }`}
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
  spectrum?: VolumeSpectrumPayload;
  animationsEnabled?: boolean;
  volumePrefs?: VolumePreferences;
  cardPrefs?: VolumeCardPrefs;
  editMode?: boolean;
  onSetVolumePercent: (pct: number) => void;
  onToggleMute: () => void;
  onSetAppVolumePercent?: (pid: number, pct: number) => void;
  onToggleAppMute?: (pid: number) => void;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}> = ({
  colSpan,
  rowSpan,
  volume,
  spectrum,
  animationsEnabled = true,
  volumePrefs,
  cardPrefs = DEFAULT_VOLUME_CARD_PREFS,
  editMode = false,
  onSetVolumePercent,
  onToggleMute,
  onSetAppVolumePercent,
  onToggleAppMute,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const padCls = colSpan === 1 || rowSpan === 1 ? "p-1.5" : "p-2";
  const wheelStep = volumePrefs?.wheelStep ?? 5;
  const wantSpectrum = Boolean(volume) && colSpan >= 2 && rowSpan === 1 && cardPrefs.showSpectrum;

  React.useEffect(() => {
    if (!wantSpectrum) return;
    invoke("set_volume_spectrum_active", { active: true }).catch(() => {});
    return () => {
      invoke("set_volume_spectrum_active", { active: false }).catch(() => {});
    };
  }, [wantSpectrum]);
  const gear = !editMode && onOpenSettings && (
    <CardGearButton
      title={t("volumePopover.title")}
      hoverGroupClass="group-hover/volume:opacity-100"
      onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
    />
  );

  if (!volume) {
    return (
      <div
        ref={rootRef}
        className={`group/volume relative flex h-full w-full items-center justify-center ${padCls} text-[11px] font-semibold opacity-55`}
      >
        {gear}
        --%
      </div>
    );
  }

  const pct = volume.isMuted
    ? 0
    : Math.max(0, Math.min(100, Math.round(volume.volumePercent)));

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (editMode) return;
    e.stopPropagation();
    const delta = e.deltaY < 0 ? wheelStep : -wheelStep;
    onSetVolumePercent(Math.max(0, Math.min(100, Math.round(volume.volumePercent + delta))));
  };

  if (colSpan === 1 && rowSpan >= 2) {
    return (
      <div
        ref={rootRef}
        data-no-panel-swipe-y="true"
        onWheel={handleWheel}
        className={`group/volume relative flex h-full min-h-0 w-full flex-col items-center justify-between gap-2 ${padCls}`}
      >
        {gear}
        <span className="pr-2 text-[11px] font-extrabold tabular-nums">
          {volume.isMuted ? "MUTE" : `${pct}%`}
        </span>
        <div className="flex min-h-0 w-full flex-1 items-center justify-center">
          <input
            data-no-panel-swipe="true"
            type="range"
            min={0}
            max={100}
            value={pct}
            aria-label={t("volume.masterAria")}
            onChange={(e) => onSetVolumePercent(Number(e.target.value))}
            className="h-1.5 w-24 -rotate-90 accent-[var(--wdi-accent)] cursor-pointer"
          />
        </div>
        <button
          type="button"
          onClick={onToggleMute}
          className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold transition cursor-pointer ${
            volume.isMuted ? "bg-rose-500 text-white" : "wdi-accent-solid shadow-xs"
          }`}
          title={t("volume.muteTitle")}
          aria-label={t("volume.muteTitle")}
        >
          {volume.isMuted ? "🔇" : "🔊"}
        </button>
      </div>
    );
  }

  const showMixer =
    cardPrefs.showAppMixer && colSpan >= 2 && rowSpan >= 2 && volume.appSessions.length > 0;
  const shownApps = showMixer ? volume.appSessions.slice(0, colSpan >= 3 ? 4 : 3) : [];

  return (
    <div
      ref={rootRef}
      data-no-panel-swipe-y="true"
      onWheel={handleWheel}
      className={`group/volume relative flex h-full min-h-0 w-full flex-col justify-between ${wantSpectrum ? "gap-1" : "gap-1.5"} ${padCls}`}
    >
      {gear}
      <div className="flex items-center justify-between gap-1.5 pr-5">
        <span className="truncate text-[9.5px] font-bold uppercase tracking-wider opacity-60">
          {colSpan >= 2 && cardPrefs.showDeviceName
            ? volume.activeDeviceName || t("plugins.volume")
            : t("plugins.volume")}
        </span>
        <button
          type="button"
          onClick={onToggleMute}
          title={t("volume.muteTitle")}
          aria-label={t("volume.muteTitle")}
          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none transition cursor-pointer ${
            volume.isMuted ? "bg-rose-500 text-white" : "wdi-accent-chip hover:opacity-90"
          }`}
        >
          {volume.isMuted ? "MUTE" : `${pct}%`}
        </button>
      </div>

      <div className="flex items-center gap-2">
        <input
          data-no-panel-swipe="true"
          type="range"
          min={0}
          max={100}
          value={pct}
          aria-label={t("volume.masterAria")}
          onChange={(e) => onSetVolumePercent(Number(e.target.value))}
          className="h-1.5 w-full accent-[var(--wdi-accent)] cursor-pointer"
        />
      </div>

      {wantSpectrum && (
        <div className="flex h-[44px] w-full items-end overflow-hidden rounded-lg bg-black/5 px-1 pt-0.5 dark:bg-white/[0.04]">
          <SpectrumCanvas
            bands={spectrum?.bands ?? []}
            muted={volume.isMuted}
            volumePercent={pct}
            animationsEnabled={animationsEnabled}
          />
        </div>
      )}

      {shownApps.length > 0 && (
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto border-t border-black/8 pt-1.5 dark:border-white/8">
          {shownApps.map((sess) => {
            const appPct = sess.isMuted
              ? 0
              : Math.max(0, Math.min(100, Math.round(sess.volumePercent)));
            return (
              <div key={sess.pid} className="space-y-0.5">
                <div className="flex items-center justify-between gap-1 text-[8.5px]">
                  <span className="truncate font-semibold opacity-80">{sess.name}</span>
                  {onToggleAppMute && (
                    <button
                      type="button"
                      onClick={() => onToggleAppMute(sess.pid)}
                      className={`shrink-0 rounded px-1 font-bold leading-tight cursor-pointer ${
                        sess.isMuted ? "bg-rose-500/20 text-rose-400" : "opacity-60 hover:opacity-100"
                      }`}
                    >
                      {sess.isMuted ? "M" : `${appPct}%`}
                    </button>
                  )}
                </div>
                {onSetAppVolumePercent && (
                  <input
                    data-no-panel-swipe="true"
                    type="range"
                    min={0}
                    max={100}
                    value={appPct}
                    aria-label={sess.name}
                    onChange={(e) =>
                      onSetAppVolumePercent(sess.pid, Number(e.target.value))
                    }
                    className="h-1 w-full accent-[var(--wdi-accent)] cursor-pointer"
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {!showMixer && !wantSpectrum && cardPrefs.showDeviceName && (
        <div className="truncate text-[9px] font-medium opacity-50">
          {volume.activeDeviceName || "--"}
        </div>
      )}
    </div>
  );
};

function renderQuickToggleIcon(
  id: string,
  isDarkTheme: boolean,
  sizeCls: string
): React.ReactNode {
  const common = {
    className: `${sizeCls} shrink-0`,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    viewBox: "0 0 24 24",
  };
  switch (id) {
    case "wifi":
      return (
        <svg {...common}>
          <path d="M5 12.55a11 11 0 0 1 14.08 0" />
          <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
          <circle cx="12" cy="20" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "bluetooth":
      return (
        <svg {...common}>
          <path d="m7 7 10 10-5 5V2l5 5L7 17" />
        </svg>
      );
    case "airplane":
      return (
        <svg {...common}>
          <path d="M17.8 19.2 16 11l3.5-3.5a2.1 2.1 0 0 0-3-3L13 8 4.8 6.2 3 8l6 3-3 3H4l-1 1 3 2 2 3 1-1v-2l3-3 3 6z" />
        </svg>
      );
    case "display_off":
      return (
        <svg {...common}>
          <rect x="2" y="4" width="20" height="13" rx="2" />
          <path d="M8 21h8M12 17v4" />
        </svg>
      );
    case "lock":
      return (
        <svg {...common}>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      );
    case "recycle":
      return (
        <svg {...common}>
          <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
        </svg>
      );
    case "sleep":
      return (
        <svg {...common}>
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      );
    case "restart":
      return (
        <svg {...common}>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      );
    case "settings_sound":
      return (
        <svg {...common}>
          <path d="M11 5 6 9H2v6h4l5 4V5Z" />
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        </svg>
      );
    case "settings_focus":
      return (
        <svg {...common}>
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          <path d="M6.3 6.3A6 6 0 0 1 18 8c0 7 3 9 3 9H3s3-2 3-9" />
          <line x1="2" x2="22" y1="2" y2="22" />
        </svg>
      );
    case "reading_mode":
      return (
        <svg {...common}>
          <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v17H4.5A2.5 2.5 0 0 0 2 22Z" />
          <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13v17h6.5a2.5 2.5 0 0 1 2.5 2Z" />
        </svg>
      );
    case "theme_toggle":
      return isDarkTheme ? (
        <svg {...common}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ) : (
        <svg {...common}>
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      );
    case "terminal":
    default:
      return (
        <svg {...common}>
          <path d="m4 17 6-6-6-6M12 19h8" />
        </svg>
      );
  }
}

export const QuickTogglesModuleCard: React.FC<{
  colSpan: number;
  rowSpan: number;
  quickActions: QuickActionsPayload | null;
  quickActionsPrefs?: QuickActionsPreferences;
  cardPrefs?: QuickTogglesCardPrefs;
  effectiveTheme?: "light" | "dark";
  readingMode?: boolean;
  actionError?: string | null;
  busyAction?: string | null;
  onRefreshQuickActions?: () => void;
  editMode?: boolean;
  onToggleWifi: () => void;
  onToggleBluetooth: () => void;
  onToggleAirplaneMode: () => void;
  onToggleReadingMode?: () => void;
  onToggleTheme?: () => void;
  onEmptyRecycleBin?: () => void;
  onRunSystemAction: (action: string) => void;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}> = ({
  colSpan,
  quickActions,
  quickActionsPrefs,
  cardPrefs = DEFAULT_QUICKTOGGLES_CARD_PREFS,
  effectiveTheme = "dark",
  readingMode = false,
  actionError = null,
  busyAction = null,
  onRefreshQuickActions,
  editMode = false,
  onToggleWifi,
  onToggleBluetooth,
  onToggleAirplaneMode,
  onToggleReadingMode,
  onToggleTheme,
  onEmptyRecycleBin,
  onRunSystemAction,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const refreshRef = React.useRef(onRefreshQuickActions);
  refreshRef.current = onRefreshQuickActions;
  const [confirmBin, setConfirmBin] = React.useState<boolean>(false);
  const isDarkTheme = effectiveTheme === "dark";

  // Aggiorna sempre lo stato radio reale al mount del widget nel pannello modulare
  React.useEffect(() => {
    refreshRef.current?.();
  }, []);

  const gear = !editMode && onOpenSettings && (
    <CardGearButton
      title={t("quickTogglesPopover.title")}
      hoverGroupClass="group-hover/qtoggles:opacity-100"
      onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
    />
  );

  const enabledIds: readonly QuickActionTileId[] =
    quickActionsPrefs?.enabledActions ?? ["wifi", "bluetooth", "airplane"];

  type SwitchSpec = {
    id: string;
    label: string;
    active: boolean;
    disabled: boolean;
    onClick: () => void;
  };

  const buildTile = (id: QuickActionTileId): SwitchSpec => {
    switch (id) {
      case "wifi": {
        const unavailable = quickActions?.wifiAvailable === false;
        const baseLabel = t("quickTogglesPopover.tileWifi");
        return {
          id,
          label:
            actionError && busyAction === null && unavailable
              ? `${baseLabel} · ${actionError}`
              : unavailable
              ? `${baseLabel} · ${t("quickactions.missing")}`
              : baseLabel,
          active: Boolean(quickActions?.wifiEnabled),
          disabled: busyAction === "wifi",
          onClick: () => {
            if (unavailable) refreshRef.current?.();
            onToggleWifi();
          },
        };
      }
      case "bluetooth": {
        const unavailable = quickActions?.bluetoothAvailable === false;
        const baseLabel = t("quickTogglesPopover.tileBt");
        return {
          id,
          label:
            actionError && busyAction === null && unavailable
              ? `${baseLabel} · ${actionError}`
              : unavailable
              ? `${baseLabel} · ${t("quickactions.missing")}`
              : baseLabel,
          active: Boolean(quickActions?.bluetoothEnabled),
          disabled: busyAction === "bluetooth",
          onClick: () => {
            if (unavailable) refreshRef.current?.();
            onToggleBluetooth();
          },
        };
      }
      case "airplane":
        return {
          id,
          label: t("modGrid.airplaneShort"),
          active: Boolean(quickActions?.airplaneModeActive),
          disabled: busyAction === "airplane",
          onClick: onToggleAirplaneMode,
        };
      case "display_off":
        return {
          id,
          label: t("quickTogglesPopover.tileDisplayOff"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("display_off"),
        };
      case "lock":
        return {
          id,
          label: t("quickTogglesPopover.tileLock"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("lock"),
        };
      case "recycle":
        return {
          id,
          label: confirmBin
            ? t("quickactions.confirmBtn")
            : `${t("quickTogglesPopover.tileRecycle")} (${quickActions?.recycleBinItems ?? 0})`,
          active: confirmBin,
          disabled: !onEmptyRecycleBin || (quickActions?.recycleBinItems ?? 0) === 0,
          onClick: () => {
            if (!confirmBin) {
              setConfirmBin(true);
              return;
            }
            setConfirmBin(false);
            onEmptyRecycleBin?.();
          },
        };
      case "sleep":
        return {
          id,
          label: t("quickTogglesPopover.tileSleep"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("sleep"),
        };
      case "restart":
        return {
          id,
          label: t("quickTogglesPopover.tileRestart"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("restart"),
        };
      case "settings_sound":
        return {
          id,
          label: t("quickTogglesPopover.tileSound"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("settings_sound"),
        };
      case "settings_focus":
        return {
          id,
          label: t("quickTogglesPopover.tileFocus"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("settings_focus"),
        };
      case "terminal":
        return {
          id,
          label: t("modGrid.terminalShort"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("terminal"),
        };
    }
  };

  const pinnedExtras: SwitchSpec[] = [];
  if (cardPrefs.showReadingModeToggle) {
    pinnedExtras.push({
      id: "reading_mode",
      label: t("quickTogglesPopover.tileReadingMode"),
      active: readingMode,
      disabled: !onToggleReadingMode,
      onClick: () => onToggleReadingMode?.(),
    });
  }
  if (cardPrefs.showThemeToggle) {
    pinnedExtras.push({
      id: "theme_toggle",
      label: isDarkTheme
        ? t("quickTogglesPopover.themeToLight")
        : t("quickTogglesPopover.themeToDark"),
      active: !isDarkTheme,
      disabled: !onToggleTheme,
      onClick: () => onToggleTheme?.(),
    });
  }
  const trailingExtras: SwitchSpec[] = [];
  if (cardPrefs.showTerminalShortcut && !enabledIds.includes("terminal")) {
    trailingExtras.push({
      id: "terminal",
      label: t("modGrid.terminalShort"),
      active: false,
      disabled: false,
      onClick: () => onRunSystemAction("terminal"),
    });
  }

  // Su 1x1 (4 slot) Terminale resta in coda così Wi-Fi e Bluetooth non vengono scalzati
  const maxSwitches = colSpan === 1 ? 4 : 6;
  const baseLimit = Math.max(0, maxSwitches - pinnedExtras.length);
  const switches = [
    ...enabledIds.slice(0, baseLimit).map(buildTile),
    ...pinnedExtras,
    ...trailingExtras,
  ].slice(0, maxSwitches);

  const isCompact = colSpan === 1;
  const trackWCls = isCompact ? "w-[18px]" : "w-[26px]";
  const knobCls = isCompact ? "h-[14px] w-[14px]" : "h-[20px] w-[20px]";
  const knobOffY = isCompact ? "bottom-[2px]" : "bottom-[3px]";
  const knobOnY = isCompact ? "top-[2px]" : "top-[3px]";
  const iconCls = isCompact ? "h-2.5 w-2.5" : "h-3 w-3";
  const gapCls = isCompact ? "gap-1" : "gap-1.5";

  return (
    <div
      ref={rootRef}
      title={actionError ?? undefined}
      className={`group/qtoggles relative flex h-full min-h-0 w-full items-center justify-center p-1.5 ${
        actionError ? "ring-1 ring-inset ring-rose-500/45 rounded-2xl" : ""
      }`}
    >
      {gear}
      <div className={`flex h-full w-full items-center justify-center ${gapCls}`}>
        {switches.map((sw) => (
          <button
            key={sw.id}
            type="button"
            disabled={sw.disabled}
            aria-pressed={sw.active}
            title={sw.label}
            aria-label={sw.label}
            onClick={sw.onClick}
            className={`relative flex h-full ${trackWCls} shrink-0 items-center justify-center rounded-full transition-colors duration-200 disabled:opacity-40 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--wdi-accent)] ${
              sw.active
                ? "bg-zinc-900 shadow-sm dark:bg-[#f1f5f9]"
                : "bg-black/10 hover:bg-black/16 dark:bg-[#2b2e33] dark:hover:bg-[#34383e]"
            }`}
          >
            <span
              className={`absolute left-1/2 flex ${knobCls} -translate-x-1/2 items-center justify-center rounded-full transition-all duration-200 ${
                sw.active
                  ? `${knobOnY} bg-white text-zinc-950 dark:bg-zinc-950 dark:text-white`
                  : `${knobOffY} bg-zinc-700/85 text-white dark:bg-white/22 dark:text-white`
              }`}
            >
              {renderQuickToggleIcon(sw.id, isDarkTheme, iconCls)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
