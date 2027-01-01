import React from "react";
import { useI18n } from "../../../i18n";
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
        onWheel={handleWheel}
        className={`group/volume relative flex h-full min-h-0 w-full flex-col items-center justify-between gap-2 ${padCls}`}
      >
        {gear}
        <span className="pr-2 text-[11px] font-extrabold tabular-nums">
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
      onWheel={handleWheel}
      className={`group/volume relative flex h-full min-h-0 w-full flex-col justify-between gap-1.5 ${padCls}`}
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
          type="range"
          min={0}
          max={100}
          value={pct}
          aria-label={t("volume.masterAria")}
          onChange={(e) => onSetVolumePercent(Number(e.target.value))}
          className="h-1.5 w-full accent-[var(--wdi-accent)] cursor-pointer"
        />
      </div>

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

      {!showMixer && cardPrefs.showDeviceName && (
        <div className="truncate text-[9px] font-medium opacity-50">
          {volume.activeDeviceName || "--"}
        </div>
      )}
    </div>
  );
};

export const QuickTogglesModuleCard: React.FC<{
  colSpan: number;
  rowSpan: number;
  quickActions: QuickActionsPayload | null;
  quickActionsPrefs?: QuickActionsPreferences;
  cardPrefs?: QuickTogglesCardPrefs;
  editMode?: boolean;
  onToggleWifi: () => void;
  onToggleBluetooth: () => void;
  onToggleAirplaneMode: () => void;
  onEmptyRecycleBin?: () => void;
  onRunSystemAction: (action: string) => void;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}> = ({
  colSpan,
  rowSpan,
  quickActions,
  quickActionsPrefs,
  cardPrefs = DEFAULT_QUICKTOGGLES_CARD_PREFS,
  editMode = false,
  onToggleWifi,
  onToggleBluetooth,
  onToggleAirplaneMode,
  onEmptyRecycleBin,
  onRunSystemAction,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const [confirmBin, setConfirmBin] = React.useState<boolean>(false);
  const padCls = colSpan === 1 || rowSpan === 1 ? "p-1.5" : "p-2";
  const compact = cardPrefs.compactLabels;

  const gear = !editMode && onOpenSettings && (
    <CardGearButton
      title={t("quickTogglesPopover.title")}
      hoverGroupClass="group-hover/qtoggles:opacity-100"
      onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
    />
  );

  const enabledIds: readonly QuickActionTileId[] =
    quickActionsPrefs?.enabledActions ?? ["wifi", "bluetooth", "airplane"];

  const buildTile = (id: QuickActionTileId): {
    id: string;
    label: string;
    active: boolean;
    disabled: boolean;
    onClick: () => void;
  } => {
    switch (id) {
      case "wifi":
        return {
          id,
          label: compact ? "WF" : "Wi-Fi",
          active: Boolean(quickActions?.wifiEnabled),
          disabled: quickActions?.wifiAvailable === false,
          onClick: onToggleWifi,
        };
      case "bluetooth":
        return {
          id,
          label: compact ? "BT" : "BT",
          active: Boolean(quickActions?.bluetoothEnabled),
          disabled: quickActions?.bluetoothAvailable === false,
          onClick: onToggleBluetooth,
        };
      case "airplane":
        return {
          id,
          label: compact ? "✈" : t("modGrid.airplaneShort"),
          active: Boolean(quickActions?.airplaneModeActive),
          disabled: false,
          onClick: onToggleAirplaneMode,
        };
      case "display_off":
        return {
          id,
          label: compact ? "☾" : t("quickTogglesPopover.tileDisplayOff"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("display_off"),
        };
      case "lock":
        return {
          id,
          label: compact ? "🔒" : t("quickTogglesPopover.tileLock"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("lock"),
        };
      case "recycle":
        return {
          id,
          label: confirmBin
            ? t("quickactions.confirmBtn")
            : compact
            ? `🗑${quickActions?.recycleBinItems ?? 0}`
            : `${t("quickTogglesPopover.tileRecycle")}`,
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
          label: compact ? "Zzz" : t("quickTogglesPopover.tileSleep"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("sleep"),
        };
      case "restart":
        return {
          id,
          label: compact ? "↻" : t("quickTogglesPopover.tileRestart"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("restart"),
        };
      case "settings_sound":
        return {
          id,
          label: compact ? "♪" : t("quickTogglesPopover.tileSound"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("settings_sound"),
        };
      case "settings_focus":
        return {
          id,
          label: compact ? "DND" : t("quickTogglesPopover.tileFocus"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("settings_focus"),
        };
      case "terminal":
        return {
          id,
          label: compact ? ">_" : t("modGrid.terminalShort"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("terminal"),
        };
    }
  };

  const maxTiles = rowSpan >= 2 ? (colSpan >= 4 ? 10 : colSpan >= 3 ? 8 : 6) : Math.max(4, colSpan * 2);
  const tiles = [
    ...enabledIds.map(buildTile),
    ...(cardPrefs.showTerminalShortcut && !enabledIds.includes("terminal")
      ? [
          {
            id: "terminal",
            label: compact ? ">_" : t("modGrid.terminalShort"),
            active: false,
            disabled: false,
            onClick: () => onRunSystemAction("terminal"),
          },
        ]
      : []),
  ].slice(0, maxTiles);

  const cols = rowSpan >= 2 ? (colSpan >= 3 ? 3 : 2) : Math.min(tiles.length || 1, colSpan >= 3 ? 6 : 4);

  return (
    <div
      ref={rootRef}
      className={`group/qtoggles relative flex h-full min-h-0 w-full flex-col justify-between gap-1.5 ${padCls}`}
    >
      {gear}
      <div className="pr-5 text-[9.5px] font-bold uppercase tracking-wider opacity-60">
        {t("modGrid.quickTogglesTitle")}
      </div>
      <div
        style={{ gridTemplateColumns: `repeat(${Math.max(1, cols)}, minmax(0, 1fr))` }}
        className="grid flex-1 gap-1"
      >
        {tiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            disabled={tile.disabled}
            onClick={tile.onClick}
            className={`flex flex-col items-center justify-center rounded-lg px-0.5 py-0.5 text-[8.5px] font-bold transition disabled:opacity-40 cursor-pointer ${
              tile.active
                ? "wdi-accent-solid shadow-xs"
                : "bg-black/6 text-zinc-700 hover:bg-black/12 dark:bg-white/8 dark:text-zinc-200 dark:hover:bg-white/14"
            }`}
          >
            <span className="max-w-full truncate">{tile.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
