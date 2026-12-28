import React from "react";
import { EtchedDivider } from "../../ui/EtchedDivider";
import type { AppearancePreferences } from "../../../types/plugins";
import {
  isNativeAcrylicOpacityActive,
  opacityToTransparencyPercent,
  transparencyPercentToOpacity,
} from "../../../utils/themeSkins";
import { useI18n } from "../../../i18n";
import { ToggleSwitch } from "../shared";
import type { NotchAcrylicStatus } from "./constants";

interface AppearanceEffectsTabProps {
  appearance: AppearancePreferences;
  updateAppearance: (patch: Partial<AppearancePreferences>) => void;
  acrylicStatus: NotchAcrylicStatus | null;
}

export const AppearanceEffectsTab: React.FC<AppearanceEffectsTabProps> = ({
  appearance,
  updateAppearance,
  acrylicStatus,
}) => {
  const { t } = useI18n();
  const nativeAcrylicOn = appearance.nativeAcrylic ?? true;
  const curTransPct = opacityToTransparencyPercent(appearance.barOpacity);
  const acrylicOpacityActive = isNativeAcrylicOpacityActive(appearance.barOpacity);

  return (
  <div role="tabpanel" className="space-y-4">
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3.5 dark:border-zinc-800 dark:bg-zinc-900">
      <div>
        <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
          {t("settings.appearance.effects.acrylicHeading")}
        </h2>
      </div>

      <EtchedDivider />
      <div className="flex items-center justify-between gap-3 pt-3">
        <div>
          <div className="text-xs font-semibold">
            {t("settings.appearance.effects.glassTitle")}
          </div>
          <div className="text-[11px] opacity-60">
            {t("settings.appearance.effects.glassDesc")}
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            updateAppearance({
              glassEffects: !(appearance.glassEffects ?? true),
            })
          }
          className="shrink-0 cursor-pointer"
        >
          <ToggleSwitch checked={appearance.glassEffects ?? true} />
        </button>
      </div>

      <EtchedDivider />
      <div className="space-y-2 pt-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold">
                {t("settings.appearance.effects.nativeAcrylicTitle")}
              </span>
              {acrylicStatus && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                    !nativeAcrylicOn
                      ? "bg-zinc-200/80 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                      : acrylicStatus.supported
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {!nativeAcrylicOn
                    ? t("settings.appearance.effects.statusDisabled")
                    : acrylicStatus.supported
                    ? t(
                        acrylicStatus.active
                          ? "settings.appearance.effects.statusActive"
                          : "settings.appearance.effects.statusReady",
                        {
                          backend:
                            acrylicStatus.backend === "directcomposition-blur"
                              ? "Acrylic Blur"
                              : acrylicStatus.backend === "directcomposition"
                              ? "DirectComp"
                              : acrylicStatus.backend === "dwm-blur"
                              ? "Blur DWM"
                              : "Acrylic DWM",
                        }
                      )
                    : t("settings.appearance.effects.statusFallback")}
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[11px] opacity-60">
              {t("settings.appearance.effects.nativeAcrylicDesc")}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              updateAppearance({
                nativeAcrylic: !nativeAcrylicOn,
              })
            }
            className="shrink-0 cursor-pointer"
          >
            <ToggleSwitch checked={nativeAcrylicOn} />
          </button>
        </div>

        {nativeAcrylicOn && acrylicStatus && !acrylicStatus.supported && (
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/8 px-2.5 py-1.5 text-[10.5px] opacity-90">
            {t("settings.appearance.effects.fallbackReason", { reason: acrylicStatus.reason })}
          </div>
        )}

        {nativeAcrylicOn && !acrylicOpacityActive && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border wdi-accent-card px-2.5 py-1.5 text-[10.5px]">
            <span className="min-w-0 flex-1 opacity-85">
              {curTransPct < 2
                ? t("settings.appearance.effects.opacityLowHint")
                : t("settings.appearance.effects.opacityHighHint")}
            </span>
            <button
              type="button"
              onClick={() =>
                updateAppearance({
                  surfaceTheme: "frosted-glass",
                  barOpacity: transparencyPercentToOpacity(45),
                })
              }
              className="wdi-accent-solid shrink-0 rounded-lg px-2.5 py-1 text-[10.5px] font-bold transition cursor-pointer"
            >
              {t("settings.appearance.effects.glass45Btn")}
            </button>
          </div>
        )}
      </div>
    </section>

    <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
      <div>
        <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
          {t("settings.appearance.effects.gpuHeading")}
        </h2>
        <p className="text-[11px] opacity-60">
          {t("settings.appearance.effects.gpuSubtitle")}
        </p>
      </div>

      <EtchedDivider />
      <div className="flex items-center justify-between gap-3 pt-3">
        <div>
          <div className="text-xs font-semibold">
            {t("settings.appearance.effects.canvasTitle")}
          </div>
          <div className="text-[11px] opacity-60">
            {t("settings.appearance.effects.canvasDesc")}
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            updateAppearance({
              dynamicCanvasEffects: !(
                appearance.dynamicCanvasEffects ?? true
              ),
            })
          }
          className="shrink-0 cursor-pointer"
        >
          <ToggleSwitch
            checked={appearance.dynamicCanvasEffects ?? true}
          />
        </button>
      </div>

      <EtchedDivider />
      <div className="flex items-center justify-between gap-3 pt-3">
        <div>
          <div className="text-xs font-semibold">
            {t("settings.appearance.effects.mediaBgTitle")}
          </div>
          <div className="text-[11px] opacity-60">
            {t("settings.appearance.effects.mediaBgDesc")}
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            updateAppearance({
              dynamicMediaBackground: !(
                appearance.dynamicMediaBackground ?? true
              ),
            })
          }
          className="shrink-0 cursor-pointer"
        >
          <ToggleSwitch
            checked={appearance.dynamicMediaBackground ?? true}
          />
        </button>
      </div>

      <EtchedDivider />
      <div className="flex items-center justify-between gap-3 pt-3">
        <div>
          <div className="text-xs font-semibold">
            {t("settings.appearance.effects.liquidMorphTitle")}
          </div>
          <div className="text-[11px] opacity-60">
            {t("settings.appearance.effects.liquidMorphDesc")}
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            updateAppearance({
              liquidMorph: !(appearance.liquidMorph ?? true),
            })
          }
          className="shrink-0 cursor-pointer"
        >
          <ToggleSwitch checked={appearance.liquidMorph ?? true} />
        </button>
      </div>
    </section>
  </div>
  );
};
