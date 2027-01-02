import React from "react";
import { useI18n } from "../../../../i18n";
import { WeatherConditionGraphic } from "../../../WeatherConditionGraphic";
import type {
  WeatherIconStyle,
  WeatherPayload,
  WeatherPreferences,
} from "../../../../types/plugins";
import {
  type WeatherCardStyleOverride,
  formatWeatherTemp,
  formatWeatherUpdatedShort,
} from "../../weather/weatherCardTypes";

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
