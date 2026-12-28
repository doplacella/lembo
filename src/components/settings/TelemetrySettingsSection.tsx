import React from "react";
import { EtchedDivider } from "../ui/EtchedDivider";
import { PowerProfileId } from "../../types/plugins";
import { formatBytesTotal } from "../plugins/NetworkWidget";
import { GlassSelect } from "../ui/GlassSelect";
import { useI18n } from "../../i18n";
import { ToggleSwitch } from "./shared";
import type { SettingsSectionsContext } from "./context";

export const TelemetrySettingsSection: React.FC<{ ctx: SettingsSectionsContext }> = ({ ctx }) => {
  const { t } = useI18n();
  const {
    activeSection,
    selectedPluginObj,
    sysMonPrefs,
    updateSysMonPrefs,
    network,
    networkPrefs,
    updateNetworkPrefs,
    pingHostDraft,
    setPingHostDraft,
    resetNetworkSession,
    batteryPrefs,
    updateBatteryPrefs
  } = ctx;

  return (
    <>
        {/* 14. WIDGET: MONITORAGGIO CPU/RAM */}
        {activeSection === "sysmon" && selectedPluginObj && (
          <div className="w-full space-y-5">
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold">
                    {t("settings.telemetry.cpuTitle")}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {t("settings.telemetry.cpuDesc")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSysMonPrefs({
                      showCpuCompact: !sysMonPrefs.showCpuCompact,
                    })
                  }
                  className="cursor-pointer"
                >
                  <ToggleSwitch checked={sysMonPrefs.showCpuCompact} />
                </button>
              </div>

              <EtchedDivider />
              <div className="flex items-center justify-between pt-3">
                <div>
                  <div className="text-xs font-semibold">
                    {t("settings.telemetry.ramTitle")}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {t("settings.telemetry.ramDesc")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSysMonPrefs({
                      showRamCompact: !sysMonPrefs.showRamCompact,
                    })
                  }
                  className="cursor-pointer"
                >
                  <ToggleSwitch checked={sysMonPrefs.showRamCompact} />
                </button>
              </div>

              <EtchedDivider />
              <div className="flex items-center justify-between pt-3">
                <div>
                  <div className="text-xs font-semibold">
                    {t("settings.telemetry.diskTitle")}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {t("settings.telemetry.diskDesc")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSysMonPrefs({
                      showDiskSection: !sysMonPrefs.showDiskSection,
                    })
                  }
                  className="cursor-pointer"
                >
                  <ToggleSwitch checked={sysMonPrefs.showDiskSection} />
                </button>
              </div>

              <EtchedDivider />
              <div className="flex items-center justify-between pt-3">
                <div>
                  <div className="text-xs font-semibold">
                    {t("settings.telemetry.topProcTitle")}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {t("settings.telemetry.topProcDesc")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSysMonPrefs({
                      showTopProcesses: !sysMonPrefs.showTopProcesses,
                    })
                  }
                  className="cursor-pointer"
                >
                  <ToggleSwitch checked={sysMonPrefs.showTopProcesses} />
                </button>
              </div>
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">{t("settings.telemetry.networkHeading")}</h2>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold">
                    {t("settings.telemetry.pingLabel")}
                  </label>
                  <span className="text-[11px] font-mono opacity-60">
                    {network?.pingTarget ?? networkPrefs.pingHost}
                  </span>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!pingHostDraft.trim()) return;
                    updateNetworkPrefs({ pingHost: pingHostDraft.trim() });
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={pingHostDraft}
                    onChange={(e) => setPingHostDraft(e.target.value)}
                    placeholder={t("settings.telemetry.pingPlaceholder")}
                    className="w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs outline-none wdi-accent-border-focus dark:border-zinc-700 dark:bg-zinc-950"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-xl wdi-accent-solid px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer"
                  >
                    {t("common.save")}
                  </button>
                </form>
              </div>

              <EtchedDivider />
              <div className="flex items-center justify-between pt-3">
                <div>
                  <div className="text-xs font-semibold">
                    {t("settings.telemetry.sessionTotalsTitle")}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {network
                      ? t("settings.telemetry.sessionTotalsCurrent", {
                          down: formatBytesTotal(network.sessionDownloadBytes),
                          up: formatBytesTotal(network.sessionUploadBytes),
                        })
                      : t("settings.telemetry.sessionTotalsHint")}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={resetNetworkSession}
                    className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold opacity-80 hover:opacity-100 dark:border-zinc-700 cursor-pointer"
                  >
                    {t("settings.telemetry.resetBtn")}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateNetworkPrefs({
                        showSessionTotals: !networkPrefs.showSessionTotals,
                      })
                    }
                    className="cursor-pointer"
                  >
                    <ToggleSwitch checked={networkPrefs.showSessionTotals} />
                  </button>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">{t("settings.telemetry.batteryHeading")}</h2>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold">
                      {t("settings.telemetry.autoProfileTitle")}
                    </div>
                    <div className="text-[11px] opacity-60">
                      {t("settings.telemetry.autoProfileDesc")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateBatteryPrefs({
                        autoSwitchProfiles: !batteryPrefs.autoSwitchProfiles,
                      })
                    }
                    className="cursor-pointer"
                  >
                    <ToggleSwitch checked={Boolean(batteryPrefs.autoSwitchProfiles)} />
                  </button>
                </div>

                {batteryPrefs.autoSwitchProfiles && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="mb-1 text-[11px] font-semibold opacity-75">
                        {t("settings.telemetry.acProfileLabel")}
                      </div>
                      <GlassSelect
                        value={batteryPrefs.preferredAcProfile ?? "balanced"}
                        onChange={(val) =>
                          updateBatteryPrefs({
                            preferredAcProfile: val as PowerProfileId,
                          })
                        }
                        options={[
                          { value: "power-saver", label: t("settings.telemetry.profileSaver") },
                          { value: "balanced", label: t("settings.telemetry.profileBalanced") },
                          { value: "high-performance", label: t("settings.telemetry.profilePerformance") },
                        ]}
                        ariaLabel={t("settings.telemetry.acProfileAria")}
                        size="md"
                        className="w-full"
                      />
                    </div>
                    <div>
                      <div className="mb-1 text-[11px] font-semibold opacity-75">
                        {t("settings.telemetry.batteryProfileLabel")}
                      </div>
                      <GlassSelect
                        value={batteryPrefs.preferredBatteryProfile ?? "power-saver"}
                        onChange={(val) =>
                          updateBatteryPrefs({
                            preferredBatteryProfile: val as PowerProfileId,
                          })
                        }
                        options={[
                          { value: "power-saver", label: t("settings.telemetry.profileSaver") },
                          { value: "balanced", label: t("settings.telemetry.profileBalanced") },
                          { value: "high-performance", label: t("settings.telemetry.profilePerformance") },
                        ]}
                        ariaLabel={t("settings.telemetry.batteryProfileAria")}
                        size="md"
                        className="w-full"
                      />
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
    </>
  );
};
