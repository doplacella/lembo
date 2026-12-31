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

  // 1x1 (120x120 px) — bounding box non sovrapposti, ↻ e ⚙ solo in hover
  if (colSpan === 1 && rowSpan === 1) {
    return (
      <div
        ref={rootRef}
        className="group/weather relative flex h-full min-h-0 w-full flex-col justify-between px-2 pb-1.5 pt-2"
      >
        {hoverActions}

        <div className="truncate text-center text-[10px] font-semibold leading-tight opacity-85">
          {weather.city}
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-[46px_minmax(0,1fr)] items-center gap-1 py-0.5">
          <div className="flex items-center justify-center">
            <WeatherConditionGraphic
              condition={weather.condition}
              isDay={weather.isDay}
              style={effectiveIconStyle}
              animated={false}
              className="h-11 w-11 shrink-0"
            />
          </div>
          <div className="flex min-w-0 flex-col items-center justify-center">
            <span className="text-[22px] font-bold leading-none tabular-nums">
              {temp}°
            </span>
            <span className="mt-1 truncate text-[8px] font-medium leading-none opacity-65 tabular-nums">
              {t("weatherCard.apparentShort", { temp: apparent })}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-1 text-[8px] leading-none">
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

  // 2C x 1R orizzontale (246x120 px) — 2 colonne pulite sopra + fascia oraria sotto
  if (colSpan >= 2 && rowSpan === 1) {
    const hourlyWide = (weather.hourly ?? []).slice(0, colSpan >= 3 ? 6 : 4);
    return (
      <div
        ref={rootRef}
        className="group/weather relative flex h-full min-h-0 w-full flex-col justify-between gap-1.5 px-2.5 py-2"
      >
        {hoverActions}

        <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <WeatherConditionGraphic
              condition={weather.condition}
              isDay={weather.isDay}
              style={effectiveIconStyle}
              animated={false}
              className="h-11 w-11 shrink-0"
            />
            <div className="min-w-0">
              <div className="truncate text-[10.5px] font-bold leading-tight opacity-90">
                {weather.city}
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
                <span className="text-[23px] font-extrabold leading-none">
                  {temp}°{weatherPrefs.unit}
                </span>
                {weatherPrefs.showMinMax && (
                  <span className="truncate text-[9px] font-semibold opacity-70">
                    {minT}°/{maxT}°
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex max-w-[88px] shrink-0 flex-col items-end justify-center gap-0.5 text-right leading-tight tabular-nums">
            {weatherPrefs.showHumidity && (
              <span className="text-[8.5px] font-semibold text-sky-600 dark:text-sky-300">
                {weather.humidity}%
              </span>
            )}
            <span className="max-w-full truncate text-[9px] font-medium opacity-75">
              {weather.conditionLabel}
            </span>
            {weatherPrefs.showWind && (
              <span className="text-[8.5px] opacity-65">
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
                className="flex flex-col items-center justify-center gap-0.5 rounded-lg bg-black/4 px-1 py-1 text-[8.5px] leading-none tabular-nums dark:bg-white/5"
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

  // 1C x 2R+ verticale (120x246 / 120x372 px)
  if (colSpan === 1 && rowSpan >= 2) {
    const hourlyVert = (weather.hourly ?? []).slice(0, rowSpan >= 3 ? 3 : 0);
    return (
      <div
        ref={rootRef}
        className="group/weather relative flex h-full min-h-0 w-full flex-col items-center justify-between px-2 py-2.5 text-center"
      >
        {hoverActions}

        <div className="w-full truncate text-[11px] font-bold leading-tight">
          {weather.city}
        </div>

        <WeatherConditionGraphic
          condition={weather.condition}
          isDay={weather.isDay}
          style={effectiveIconStyle}
          animated={false}
          className="h-[54px] w-[54px] shrink-0"
        />

        <div className="text-[30px] font-extrabold leading-none tabular-nums">
          {temp}°
        </div>

        <div className="w-full truncate text-[9.5px] font-medium opacity-75">
          {weather.conditionLabel}
        </div>

        <div className="w-full space-y-1 text-[9px] font-semibold leading-tight tabular-nums">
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

  // 2C x 2R (246x246 px), 3C x 2R (372x246), 4C x 2R (498x246), 2C x 3R (246x372)
  const hourlyCount = colSpan >= 4 ? 6 : colSpan >= 3 ? 5 : 4;
  const hourly = (weather.hourly ?? []).slice(0, hourlyCount);
  const heroIconCls = colSpan >= 3 ? "h-[82px] w-[82px]" : "h-[72px] w-[72px]";
  const heroTempCls = colSpan >= 3 ? "text-[40px]" : "text-[36px]";

  return (
    <div
      ref={rootRef}
      className="group/weather relative flex h-full min-h-0 w-full flex-col justify-between gap-1.5 p-2.5"
    >
      {hoverActions}

      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="truncate text-[13px] font-bold leading-tight">
          {weather.city}
        </span>
        {updatedShort && (
          <span className="shrink-0 text-[8.5px] font-medium opacity-50 tabular-nums transition-[padding] group-hover/weather:pr-11">
            {t("weatherCard.updatedShort", { time: updatedShort })}
          </span>
        )}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5">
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
          <div className="mt-1 truncate text-[9.5px] font-medium opacity-70 tabular-nums">
            {t("weatherCard.apparentShort", { temp: apparent })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 rounded-xl bg-black/4 px-2 py-1.5 text-[9px] leading-tight dark:bg-white/5">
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
              className="flex flex-col items-center gap-0.5 rounded-xl bg-black/4 px-1 py-1 text-[8.5px] leading-none tabular-nums dark:bg-white/5"
            >
              <span className="opacity-55">{h.hourLabel}</span>
              <WeatherConditionGraphic
                condition={h.condition}
                isDay={h.isDay}
                style={effectiveIconStyle}
                animated={false}
                className="h-4 w-4 shrink-0"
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
