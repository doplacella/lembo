import React, { useEffect, useState } from "react";
import { useI18n } from "../../../i18n";
import { WeatherConditionGraphic } from "../../WeatherConditionGraphic";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../../ui/FloatingWidgetPopover";
import type {
  WeatherIconStyle,
  WeatherPayload,
  WeatherPreferences,
} from "../../../types/plugins";
import {
  MAX_WEATHER_FAVORITES,
  WEATHER_ICON_STYLE_OPTIONS,
  WEATHER_POPOVER_POS_KEY,
  type WeatherCardStyleOverride,
  normalizeWeatherFavorites,
} from "./weatherCardTypes";

interface WeatherSettingsPopoverProps {
  weather: WeatherPayload | null;
  prefs: WeatherPreferences;
  themeIconStyle: WeatherIconStyle;
  iconOverride: WeatherCardStyleOverride;
  anchorRect?: DOMRect | null;
  panelRect?: DOMRect | null;
  onUpdatePrefs: (next: WeatherPreferences) => void;
  onSelectCity: (city: string) => void;
  onChangeIconOverride: (next: WeatherCardStyleOverride) => void;
  onRefresh: () => void;
  onOpenFullSettings?: () => void;
  onClose: () => void;
}

export const WeatherSettingsPopover: React.FC<WeatherSettingsPopoverProps> = ({
  weather,
  prefs,
  themeIconStyle,
  iconOverride,
  anchorRect,
  panelRect,
  onUpdatePrefs,
  onSelectCity,
  onChangeIconOverride,
  onRefresh,
  onOpenFullSettings,
  onClose,
}) => {
  const { t } = useI18n();
  const [cityDraft, setCityDraft] = useState<string>(prefs.city);

  useEffect(() => {
    setCityDraft(prefs.city);
  }, [prefs.city]);

  const savedCities = normalizeWeatherFavorites(prefs.savedCities);
  const currentCityName = weather?.city ?? prefs.city;
  const canSaveCurrent =
    Boolean(currentCityName.trim()) &&
    savedCities.length < MAX_WEATHER_FAVORITES &&
    !savedCities.some(
      (c) => c.toLowerCase() === currentCityName.trim().toLowerCase()
    );

  const handleSubmitCity = (e: React.FormEvent) => {
    e.preventDefault();
    onSelectCity(cityDraft.trim());
  };

  const handleAddFavorite = () => {
    const clean = currentCityName.trim();
    if (!clean || savedCities.length >= MAX_WEATHER_FAVORITES) return;
    if (savedCities.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      return;
    }
    onUpdatePrefs({ ...prefs, savedCities: [...savedCities, clean] });
  };

  const handleRemoveFavorite = (target: string) => {
    onUpdatePrefs({
      ...prefs,
      savedCities: savedCities.filter(
        (c) => c.toLowerCase() !== target.toLowerCase()
      ),
    });
  };

  const previewCondition = weather?.condition ?? "clear";
  const previewIsDay = weather?.isDay ?? true;

  const LeftColumn = (
    <div className="space-y-2.5">
      {/* Località */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("settings.weather.locationLabel")}
          </span>
          <span className="max-w-[140px] truncate text-[9px] font-semibold text-amber-300">
            {currentCityName || t("settings.weather.autoIp")}
          </span>
        </div>

        <form
          onSubmit={handleSubmitCity}
          className="space-y-1.5 rounded-xl bg-[#222224] p-2"
        >
          <input
            type="text"
            value={cityDraft}
            onChange={(e) => setCityDraft(e.target.value)}
            placeholder={t("settings.weather.cityPlaceholder")}
            className="w-full rounded-lg border border-white/10 bg-[#141416] px-2 py-1 text-[10.5px] text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-[var(--wdi-accent)]"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              style={{ backgroundColor: "var(--wdi-accent)" }}
              className="flex-1 rounded-lg py-1 text-[10px] font-bold text-white transition hover:opacity-90 cursor-pointer"
            >
              {t("common.save")}
            </button>
            <button
              type="button"
              onClick={() => {
                setCityDraft("");
                onSelectCity("");
                onRefresh();
              }}
              className="rounded-lg bg-white/8 px-2 py-1 text-[10px] font-semibold text-zinc-200 transition hover:bg-white/16 cursor-pointer"
            >
              {t("settings.weather.autoIp")}
            </button>
          </div>
        </form>
      </div>

      {/* Città preferite rapide (max 3) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("settings.weather.savedCitiesTitle")}
          </span>
          <button
            type="button"
            disabled={!canSaveCurrent}
            onClick={handleAddFavorite}
            className="rounded-md bg-white/10 px-1.5 py-0.5 text-[8.5px] font-bold text-zinc-200 transition hover:bg-white/18 disabled:opacity-35 cursor-pointer"
          >
            {t("settings.weather.saveCurrentBtn")}
          </button>
        </div>

        <div className="flex min-h-[30px] flex-wrap items-center gap-1 rounded-xl bg-[#222224] p-1.5">
          {savedCities.length === 0 ? (
            <span className="px-1 text-[9.5px] text-zinc-500">
              {t("weatherPopover.emptyFavorites")}
            </span>
          ) : (
            savedCities.map((city) => {
              const active =
                prefs.city.trim().toLowerCase() === city.toLowerCase();
              return (
                <div
                  key={city}
                  className={`flex items-center gap-1 rounded-lg px-2 py-0.5 text-[9.5px] font-semibold transition ${
                    active
                      ? "bg-[var(--wdi-accent)]/25 text-white ring-1 ring-inset ring-[var(--wdi-accent)]/55"
                      : "bg-white/8 text-zinc-200 hover:bg-white/14"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectCity(city)}
                    className="max-w-[96px] truncate cursor-pointer"
                  >
                    {city}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveFavorite(city)}
                    aria-label={t("weatherPopover.removeFavoriteAria", { city })}
                    className="text-[11px] leading-none opacity-65 transition hover:opacity-100 cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Unità temperatura */}
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("settings.weather.unitTitle")}
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#222224] p-1">
          {(["C", "F"] as const).map((unit) => {
            const active = prefs.unit === unit;
            return (
              <button
                key={unit}
                type="button"
                onClick={() => onUpdatePrefs({ ...prefs, unit })}
                style={
                  active ? { backgroundColor: "var(--wdi-accent)" } : undefined
                }
                className={`rounded-lg py-1 text-[10.5px] font-bold leading-none transition cursor-pointer ${
                  active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                }`}
              >
                °{unit}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const RightColumn = (
    <div className="space-y-2.5">
      {/* Dettagli visibili */}
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("clock.displaySection")}
        </div>
        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          <button
            type="button"
            onClick={() =>
              onUpdatePrefs({ ...prefs, showMinMax: !prefs.showMinMax })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("settings.weather.showMinMax")}</span>
            <PopoverToggleSwitch checked={prefs.showMinMax} />
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdatePrefs({ ...prefs, showHumidity: !prefs.showHumidity })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("settings.weather.showHumidity")}</span>
            <PopoverToggleSwitch checked={prefs.showHumidity} />
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdatePrefs({ ...prefs, showWind: !prefs.showWind })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("settings.weather.showWind")}</span>
            <PopoverToggleSwitch checked={prefs.showWind} />
          </button>
        </div>
      </div>

      {/* Set icone locale per la card */}
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("settings.weather.iconSetTitle")}
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#222224] p-1">
          <button
            type="button"
            onClick={() => onChangeIconOverride("theme")}
            style={
              iconOverride === "theme"
                ? { borderColor: "var(--wdi-accent)" }
                : undefined
            }
            className={`flex flex-col items-center gap-0.5 rounded-lg border px-1 py-1 text-[8.5px] font-semibold transition cursor-pointer ${
              iconOverride === "theme"
                ? "bg-[#323236] text-white"
                : "border-transparent text-zinc-400 hover:bg-white/8 hover:text-zinc-100"
            }`}
          >
            <WeatherConditionGraphic
              condition={previewCondition}
              isDay={previewIsDay}
              style={themeIconStyle}
              animated={false}
              className="h-5 w-5"
            />
            <span className="truncate">{t("weatherPopover.styleThemeLabel")}</span>
          </button>

          {WEATHER_ICON_STYLE_OPTIONS.map((opt) => {
            const active = iconOverride === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeIconOverride(opt.id)}
                style={
                  active ? { borderColor: "var(--wdi-accent)" } : undefined
                }
                className={`flex flex-col items-center gap-0.5 rounded-lg border px-1 py-1 text-[8.5px] font-semibold transition cursor-pointer ${
                  active
                    ? "bg-[#323236] text-white"
                    : "border-transparent text-zinc-400 hover:bg-white/8 hover:text-zinc-100"
                }`}
              >
                <WeatherConditionGraphic
                  condition={previewCondition}
                  isDay={previewIsDay}
                  style={opt.id}
                  animated={false}
                  className="h-5 w-5"
                />
                <span className="truncate">{t(opt.labelKey)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Azioni rapide */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onRefresh}
          className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-white/8 py-1.5 text-[10px] font-bold text-zinc-100 transition hover:bg-white/15 cursor-pointer"
        >
          <span>↻</span>
          <span>{t("common.refresh")}</span>
        </button>
        {onOpenFullSettings && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFullSettings();
            }}
            className="rounded-xl bg-white/8 px-2.5 py-1.5 text-[10px] font-semibold text-zinc-300 transition hover:bg-white/15 hover:text-white cursor-pointer"
          >
            {t("weatherPopover.openFullSettings")}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <FloatingWidgetPopover
      title={t("weatherPopover.title")}
      storageKey={WEATHER_POPOVER_POS_KEY}
      anchorRect={anchorRect}
      panelRect={panelRect}
      onClose={onClose}
    >
      {LeftColumn}
      {RightColumn}
    </FloatingWidgetPopover>
  );
};
