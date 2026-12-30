import React, { useMemo, useState } from "react";
import { EtchedDivider } from "../ui/EtchedDivider";
import { WavyLinearProgress } from "../ui/WavyLinearProgress";
import {
  WeatherIconStyle,
  WeatherPayload,
  WeatherPreferences,
} from "../../types/plugins";
import { useI18n } from "../../i18n";
import { WeatherConditionGraphic } from "../WeatherConditionGraphic";
import {
  computeSunArcGeometry,
  formatHourShort,
  formatShortDate,
  formatTemp,
  resolveDayPhaseLabel,
} from "./weather/weatherUtils";
import { WeatherIcon } from "./weather/WeatherIcon";
import { WeatherConditionBackdrop } from "./weather/WeatherConditionBackdrop";
import { WeatherSunArc } from "./weather/WeatherSunArc";

export const WeatherCompact: React.FC<{
  weather: WeatherPayload | null;
  prefs: WeatherPreferences;
}> = ({ weather, prefs }) => {
  if (!weather) {
    return <span className="text-[11px] opacity-75">--°</span>;
  }

  return (
    <div className="flex items-center gap-1 font-semibold tabular-nums">
      <WeatherIcon
        condition={weather.condition}
        isDay={weather.isDay}
        className="h-3 w-3"
      />
      <span>{formatTemp(weather.tempC, prefs.unit)}°</span>
    </div>
  );
};

interface WeatherExpandedCardProps {
  weather: WeatherPayload | null;
  prefs: WeatherPreferences;
  iconStyle?: WeatherIconStyle;
  dynamicCanvasEffects?: boolean;
  animationsEnabled?: boolean;
  onRefresh: () => void;
  onSelectCity?: (city: string) => void;
}

export const WeatherExpandedCard: React.FC<WeatherExpandedCardProps> = ({
  weather,
  prefs,
  iconStyle = "classic",
  dynamicCanvasEffects = true,
  animationsEnabled = true,
  onRefresh,
  onSelectCity,
}) => {
  const { t } = useI18n();
  const [viewMode, setViewMode] = useState<"today" | "7days">("today");
  const savedCities = (prefs.savedCities ?? []).slice(0, 3);
  const hourlyList = (weather?.hourly ?? []).slice(0, 12);
  const dailyList = (weather?.daily ?? []).slice(0, 7);

  const condition = weather?.condition ?? "partly-cloudy";
  const isDay = weather?.isDay ?? true;
  const isNightClear = condition === "clear" && !isDay;

  const sunriseMins = weather?.sunriseMinutes ?? 6 * 60 + 30;
  const sunsetMins = weather?.sunsetMinutes ?? 18 * 60 + 30;
  const nowMins = weather?.cityTimeMinutes ?? 12 * 60;

  const dayPhaseLabelRaw = useMemo(
    () => resolveDayPhaseLabel(nowMins, sunriseMins, sunsetMins),
    [nowMins, sunriseMins, sunsetMins]
  );
  const dayPhaseLabel =
    dayPhaseLabelRaw === "Alba"
      ? t("weather.phase.dawn")
      : dayPhaseLabelRaw === "Mattina"
      ? t("weather.phase.morning")
      : dayPhaseLabelRaw === "Pomeriggio"
      ? t("weather.phase.afternoon")
      : dayPhaseLabelRaw === "Tramonto"
      ? t("weather.phase.sunset")
      : dayPhaseLabelRaw === "Crepuscolo"
      ? t("weather.phase.dusk")
      : t("weather.phase.night");

  const currentPrecipProb = useMemo(() => {
    if (hourlyList.length === 0) return null;
    return Math.round(hourlyList[0].precipitationProb);
  }, [hourlyList]);

  const weekTempRange = useMemo(() => {
    if (dailyList.length === 0) {
      return { min: 0, span: 1 };
    }
    const min = Math.min(...dailyList.map((d) => d.minTempC));
    const max = Math.max(...dailyList.map((d) => d.maxTempC));
    return { min, span: Math.max(1, max - min) };
  }, [dailyList]);


  // Arco solare vettoriale ad alta definizione (clipPath su vera ellisse: errore 0.00px per ogni ora)
  const sunArcGeometry = useMemo(
    () => computeSunArcGeometry(nowMins, sunriseMins, sunsetMins),
    [nowMins, sunriseMins, sunsetMins]
  );

  const subtleBtnClass = isNightClear
    ? "bg-white/15 text-white hover:bg-white/25"
    : "bg-black/10 text-zinc-900 hover:bg-black/15 dark:bg-white/15 dark:text-white dark:hover:bg-white/25";

  const cityChips =
    savedCities.length > 0 && onSelectCity ? (
      <div className="relative z-10 mt-1 flex flex-wrap items-center gap-1">
        {savedCities.map((cityName) => {
          const active =
            (prefs.city || "").trim().toLowerCase() ===
            cityName.trim().toLowerCase();
          return (
            <button
              key={cityName}
              type="button"
              onClick={() => onSelectCity(cityName)}
              className={`rounded-md px-1.5 py-0.2 text-[10px] font-bold transition cursor-pointer ${
                active ? "wdi-accent-solid shadow-2xs" : subtleBtnClass
              }`}
            >
              {cityName}
            </button>
          );
        })}
      </div>
    ) : null;

  const panelShellClass = `relative flex min-w-0 flex-col overflow-hidden rounded-[20px] p-3 ${
    isNightClear ? "text-white" : "text-zinc-950 dark:text-white"
  }`;

  const readabilityScrimClass = isNightClear
    ? "pointer-events-none absolute inset-0 rounded-[20px] bg-linear-to-b from-slate-950/18 via-slate-950/32 to-slate-950/50"
    : "pointer-events-none absolute inset-0 rounded-[20px] bg-linear-to-b from-white/22 via-white/34 to-white/48 dark:from-slate-950/18 dark:via-slate-950/32 dark:to-slate-950/50";

  const headerBar = (isSevenDays: boolean) => (
    <div className="relative z-10 flex items-center justify-between gap-2">
      {/* Sinistra: città, fase giorno (es. ALBA) + pulsanti 7 giorni e Aggiorna subito accanto */}
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="truncate text-[12px] font-bold tracking-tight">
          {weather ? weather.city : t("weather.loadingTitle")}
        </span>
        <span
          className={`shrink-0 rounded-full px-1.5 py-0.2 text-[10px] font-bold uppercase tracking-wide ${
            isNightClear
              ? "bg-white/15 text-indigo-100"
              : "bg-black/10 text-zinc-700 dark:bg-white/14 dark:text-zinc-200"
          }`}
        >
          {isSevenDays ? t("weather.sevenDays") : dayPhaseLabel}
        </span>

        <button
          type="button"
          onClick={() => setViewMode(isSevenDays ? "today" : "7days")}
          title={
            isSevenDays
              ? t("weather.today12hTitle")
              : t("weather.show7DaysTitle")
          }
          aria-label={
            isSevenDays
              ? t("weather.backTodayAria")
              : t("weather.show7DaysTitle")
          }
          className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${subtleBtnClass}`}
        >
          {isSevenDays ? (
            <>
              <svg
                className="h-2.5 w-2.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              <span>{t("calendar.today")}</span>
            </>
          ) : (
            <>
              <svg
                className="h-2.5 w-2.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path strokeLinecap="round" d="M16 2v4M8 2v4M3 10h18" />
              </svg>
              <span>{t("weather.sevenDays")}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onRefresh}
          title={t("dashboard.refreshWeather")}
          aria-label={t("dashboard.refreshWeather")}
          className={`shrink-0 rounded-full p-1 opacity-80 transition hover:opacity-100 cursor-pointer ${
            isNightClear
              ? "hover:bg-white/15"
              : "hover:bg-black/10 dark:hover:bg-white/15"
          }`}
        >
          <svg
            className="h-3 w-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 4v5h5M20 20v-5h-5M5.64 18.36A9 9 0 0 0 19.95 13M18.36 5.64A9 9 0 0 0 4.05 11"
            />
          </svg>
        </button>
      </div>

      {/* Destra: riepilogo luce diurna compatto (orari Alba e Tramonto integrati sotto l'arco solare) */}
      <div
        title={t("weather.sunTitle", { rise: weather?.sunrise ?? "06:30", set: weather?.sunset ?? "18:30", daylight: sunArcGeometry.daylightText })}
        className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold tabular-nums ${
          isNightClear
            ? "bg-white/14 text-white"
            : "bg-black/8 text-zinc-900 dark:bg-white/14 dark:text-white"
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        <span>
          {isSevenDays
            ? `${weather?.sunrise ?? "06:30"} – ${weather?.sunset ?? "18:30"}`
            : t("weather.daylightText", { daylight: sunArcGeometry.daylightText })}
        </span>
      </div>
    </div>
  );

  if (viewMode === "7days") {
    return (
      <div onClick={(e) => e.stopPropagation()}>
        <div className={panelShellClass}>
          <WeatherConditionBackdrop
            condition={condition}
            isDay={isDay}
            dynamicCanvasEffects={dynamicCanvasEffects}
            animationsEnabled={animationsEnabled}
            roundedClassName="rounded-[20px]"
          />
          <div aria-hidden="true" className={readabilityScrimClass} />

          {headerBar(true)}
          {cityChips}

          {dailyList.length === 0 ? (
            <div className="relative z-10 my-4 rounded-xl border border-dashed border-current/20 px-3 py-4 text-center text-[10px] font-medium opacity-80">
              {t("weather.no7Days")}
            </div>
          ) : (
            <div className="wdi-weather-etched relative z-10 mt-2.5">
              {dailyList.map((d, idx) => {
                const startPct = Math.max(
                  0,
                  Math.min(
                    100,
                    ((d.minTempC - weekTempRange.min) / weekTempRange.span) * 100
                  )
                );
                const rawWidthPct =
                  ((d.maxTempC - d.minTempC) / weekTempRange.span) * 100;
                const widthPct = Math.min(100 - startPct, Math.max(8, rawWidthPct));

                return (
                  <React.Fragment key={d.dateIso}>
                    {idx > 0 && <EtchedDivider />}
                  <div
                    className={`flex items-center gap-2 px-1 py-1 text-[10px] ${
                      idx === 0 ? "font-semibold" : ""
                    }`}
                  >
                    <div className="flex w-21.5 shrink-0 items-baseline gap-1 truncate">
                      <span
                        className={`truncate ${
                          idx === 0 ? "font-extrabold" : "font-bold"
                        }`}
                      >
                        {d.dayLabel}
                      </span>
                      <span className="shrink-0 text-[10px] tabular-nums opacity-65">
                        {formatShortDate(d.dateIso)}
                      </span>
                    </div>

                    <WeatherConditionGraphic
                      condition={d.condition}
                      isDay
                      style={iconStyle}
                      animated={false}
                      className="h-5 w-5 shrink-0"
                    />

                    <span className="min-w-0 flex-1 truncate text-[10px] opacity-85">
                      {d.conditionLabel}
                    </span>

                    <span className="w-7 shrink-0 text-right font-semibold tabular-nums opacity-70">
                      {formatTemp(d.minTempC, prefs.unit)}°
                    </span>

                    <div className="w-20 shrink-0">
                      <WavyLinearProgress
                        startPct={startPct}
                        progressPct={widthPct}
                        defaultWidthPx={80}
                        heightPx={7}
                        strokeWidth={2.1}
                        amplitudePx={1.05}
                        wavelengthPx={16}
                        gradientStops={[
                          { offset: "0%", color: "#38bdf8" },
                          { offset: "50%", color: "#fcd34d" },
                          { offset: "100%", color: "#f97316" },
                        ]}
                        trackClassName={
                          isNightClear
                            ? "stroke-white/20"
                            : "stroke-black/14 dark:stroke-white/16"
                        }
                      />
                    </div>

                    <span className="w-7 shrink-0 text-right font-extrabold tabular-nums">
                      {formatTemp(d.maxTempC, prefs.unit)}°
                    </span>
                  </div>
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div onClick={(e) => e.stopPropagation()}>
      <div className={panelShellClass}>
        <WeatherConditionBackdrop
          condition={condition}
          isDay={isDay}
          dynamicCanvasEffects={dynamicCanvasEffects}
          animationsEnabled={animationsEnabled}
          roundedClassName="rounded-[20px]"
        />
        <div aria-hidden="true" className={readabilityScrimClass} />

        {headerBar(false)}
        {cityChips}

        {/* HERO: temperatura + condizione a sinistra, metriche e arco solare a destra */}
        <div className="relative z-10 mt-2.5 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {weather && (
              <WeatherConditionGraphic
                condition={weather.condition}
                isDay={weather.isDay}
                style={iconStyle}
                className={`${
                  iconStyle === "meteocons" ? "h-12 w-12" : "h-11 w-11"
                } shrink-0 drop-shadow-sm`}
              />
            )}
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[32px] font-extrabold leading-none tracking-tight tabular-nums">
                  {weather
                    ? `${formatTemp(weather.tempC, prefs.unit)}°${prefs.unit}`
                    : "--°"}
                </span>
                {weather && (
                  <span className="truncate text-[10px] font-semibold opacity-70 tabular-nums">
                    Percepita {formatTemp(weather.apparentTempC, prefs.unit)}°
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[10px] font-semibold opacity-85">
                <span>{weather ? weather.conditionLabel : "Open-Meteo"}</span>
                {prefs.showMinMax && weather && (
                  <span className="tabular-nums opacity-85">
                    Max {formatTemp(weather.maxTempC, prefs.unit)}° · Min{" "}
                    {formatTemp(weather.minTempC, prefs.unit)}°
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <WeatherSunArc
              geometry={sunArcGeometry}
              sunrise={weather?.sunrise}
              sunset={weather?.sunset}
            />

            {/* Stack metriche borderless */}
            {(prefs.showWind || prefs.showHumidity || currentPrecipProb !== null) &&
              weather && (
                <div className="flex flex-col items-end gap-0.5 text-[10px] font-bold tabular-nums opacity-90">
                  {prefs.showWind && (
                    <span className="flex items-center gap-1" title={t("weather.wind")}>
                      <svg
                        className="h-2.5 w-2.5 opacity-75"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          d="M9.6 4.6A2 2 0 1 1 11 8H2m10.6 11.4A2 2 0 1 0 14 16H2m15.7-8.3A2.5 2.5 0 1 1 19.5 12H2"
                        />
                      </svg>
                      <span>{Math.round(weather.windKmh)} km/h</span>
                    </span>
                  )}
                  {currentPrecipProb !== null && (
                    <span
                      className="flex items-center gap-1"
                      title={t("weather.precipProb")}
                    >
                      <svg
                        className="h-2.5 w-2.5 text-sky-600 dark:text-sky-300"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                      </svg>
                      <span>{currentPrecipProb}%</span>
                    </span>
                  )}
                  {prefs.showHumidity && (
                    <span className="flex items-center gap-1" title={t("weather.humidity")}>
                      <svg
                        className="h-2.5 w-2.5 opacity-75"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          d="M3 12c2-2.5 4-2.5 6 0s4 2.5 6 0 4-2.5 6 0"
                        />
                      </svg>
                      <span>{weather.humidity}%</span>
                    </span>
                  )}
                </div>
              )}
          </div>
        </div>

        {/* Striscia oraria prossime 12 ore */}
        <div className="wdi-weather-etched relative z-10 mt-3">
          <EtchedDivider className="mb-2" />
          {hourlyList.length === 0 ? (
            <div className="py-1.5 text-center text-[10px] font-medium opacity-70">
              {t("weather.hourlyUpdating")}
            </div>
          ) : (
            <div className="grid grid-cols-12 gap-0.5 text-center">
              {hourlyList.map((item, idx) => {
                const showRain = item.precipitationProb > 0;
                return (
                  <div
                    key={item.timeIso}
                    title={`${item.hourLabel} · ${item.conditionLabel} · ${formatTemp(item.tempC, prefs.unit)}°${prefs.unit}${
                      showRain ? ` · ${t("weather.rainPct", { pct: item.precipitationProb })}` : ""
                    }`}
                    className={`flex min-w-0 flex-col items-center gap-0.5 rounded-lg py-1 ${
                      idx === 0
                        ? isNightClear
                          ? "bg-white/14"
                          : "bg-black/7 dark:bg-white/11"
                        : ""
                    }`}
                  >
                    <span
                      className={`text-[10px] tabular-nums leading-none ${
                        idx === 0 ? "font-extrabold" : "font-semibold opacity-65"
                      }`}
                    >
                      {formatHourShort(item.hourLabel, idx, t("weather.nowShort"))}
                    </span>
                    <WeatherConditionGraphic
                      condition={item.condition}
                      isDay={item.isDay}
                      style={iconStyle}
                      animated={false}
                      className={`${
                        iconStyle === "meteocons" ? "h-5 w-5" : "h-4 w-4"
                      } shrink-0`}
                    />
                    <span className="text-[10px] font-bold tabular-nums leading-none">
                      {formatTemp(item.tempC, prefs.unit)}°
                    </span>
                    <span
                      className={`text-[10px] font-bold tabular-nums leading-none ${
                        showRain
                          ? isNightClear
                            ? "text-sky-300"
                            : "text-sky-700 dark:text-sky-300"
                          : "opacity-0"
                      }`}
                    >
                      {item.precipitationProb}%
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
