import React from "react";
import { useI18n } from "../../../i18n";
import type { SunArcGeometry } from "./weatherUtils";

interface WeatherSunArcProps {
  geometry: SunArcGeometry;
  sunrise?: string | null;
  sunset?: string | null;
}

export const WeatherSunArc: React.FC<WeatherSunArcProps> = ({
  geometry,
  sunrise,
  sunset,
}) => {
  const { t } = useI18n();

  // Arco solare ad alta definizione 184×48 (rapporto 1:1, clipPath esatto, luna con mask SVG)
  return (
    <div
      title={t("weather.sunTitle", { rise: sunrise ?? "06:30", set: sunset ?? "18:30", daylight: geometry.daylightText })}
      className="flex w-[184px] shrink-0 flex-col items-center"
    >
      <div className="relative h-[48px] w-[184px]">
        <svg
          width="184"
          height="48"
          viewBox="0 0 184 48"
          className="block h-[48px] w-[184px] overflow-visible"
        >
          <defs>
            <linearGradient id="wdi-weather-sun-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="52%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#f97316" />
            </linearGradient>
            <linearGradient id="wdi-weather-sun-area" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
            </linearGradient>
            <radialGradient id="wdi-weather-sun-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fde047" stopOpacity="0.88" />
              <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.30" />
              <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
            </radialGradient>
            <clipPath id="wdi-weather-sun-clip">
              <rect
                x="0"
                y="0"
                width={geometry.sunX}
                height={geometry.cy}
              />
            </clipPath>
            <mask id="wdi-weather-moon-mask">
              <rect x="0" y="0" width="184" height="48" fill="black" />
              <circle cx="92" cy="24" r="6.5" fill="white" />
              <circle cx="95.2" cy="21.5" r="5.6" fill="black" />
            </mask>
          </defs>

          {/* Linea orizzonte */}
          <line
            x1="12"
            y1={geometry.cy}
            x2="172"
            y2={geometry.cy}
            stroke="currentColor"
            strokeOpacity="0.28"
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          {/* Arco base completo */}
          <path
            d={`M ${geometry.leftX} ${geometry.cy} A ${geometry.rx} ${geometry.ry} 0 0 1 ${geometry.rightX} ${geometry.cy}`}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.24"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Riempimento morbido + tratto percorso tagliati esattamente a sunX */}
          {geometry.isSunAboveHorizon && geometry.t > 0.005 && (
            <g clipPath="url(#wdi-weather-sun-clip)">
              <path
                d={`M ${geometry.leftX} ${geometry.cy} A ${geometry.rx} ${geometry.ry} 0 0 1 ${geometry.rightX} ${geometry.cy} Z`}
                fill="url(#wdi-weather-sun-area)"
              />
              <path
                d={`M ${geometry.leftX} ${geometry.cy} A ${geometry.rx} ${geometry.ry} 0 0 1 ${geometry.rightX} ${geometry.cy}`}
                fill="none"
                stroke="url(#wdi-weather-sun-grad)"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* Ancore Alba / Tramonto */}
          <circle cx={geometry.leftX} cy={geometry.cy} r="2.8" fill="#f59e0b" />
          <circle cx={geometry.rightX} cy={geometry.cy} r="2.8" fill="#f97316" />

          {/* Disco solare oppure falce lunare via mask SVG */}
          {geometry.isSunAboveHorizon ? (
            <>
              <circle
                cx={geometry.sunX}
                cy={geometry.sunY}
                r="8.8"
                fill="url(#wdi-weather-sun-glow)"
              />
              <circle
                cx={geometry.sunX}
                cy={geometry.sunY}
                r="4.2"
                fill="#fef08a"
                stroke="#ffffff"
                strokeWidth="1.25"
              />
            </>
          ) : (
            <>
              <circle cx="76" cy="21" r="1.1" fill="currentColor" fillOpacity="0.65" />
              <circle cx="109" cy="18" r="0.9" fill="currentColor" fillOpacity="0.55" />
              <circle cx="102" cy="29" r="0.8" fill="currentColor" fillOpacity="0.5" />
              <rect
                x="82"
                y="14"
                width="20"
                height="20"
                fill="currentColor"
                fillOpacity="0.9"
                mask="url(#wdi-weather-moon-mask)"
              />
            </>
          )}
        </svg>
        {!geometry.isSunAboveHorizon && (
          <span className="pointer-events-none absolute inset-x-0 bottom-[6px] text-center text-[10px] font-semibold leading-none opacity-75">
            {t("weather.phase.night")}
          </span>
        )}
      </div>

      {/* Etichette native nitide allineate sotto le ancore Alba e Tramonto */}
      <div className="mt-0.5 flex w-full items-center justify-between px-2 leading-none">
        <div className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          <span className="text-[10px] font-medium uppercase tracking-wide opacity-75">
            {t("weather.phase.dawn")}
          </span>
          <span className="text-[11px] font-bold tabular-nums">
            {sunrise ?? "06:30"}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-[11px] font-bold tabular-nums">
            {sunset ?? "18:30"}
          </span>
          <span className="text-[10px] font-medium uppercase tracking-wide opacity-75">
            {t("weather.sunsetShort")}
          </span>
          <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
        </div>
      </div>
    </div>
  );
};
