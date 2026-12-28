import React from "react";
import { EtchedDivider } from "../ui/EtchedDivider";
import { useI18n } from "../../i18n";
import { ToggleSwitch } from "./shared";
import type { SettingsSectionsContext } from "./context";

export const SystemSettingsSection: React.FC<{ ctx: SettingsSectionsContext }> = ({ ctx }) => {
  const { t } = useI18n();
  const {
    activeSection,
    settings,
    setAutostart,
    setStartInUltraCompact,
    backupStatus,
    handleExportBackup,
    handleImportBackup
  } = ctx;

  return (
    <>
        {/* 4. SEZIONE: AVVIO, RISPARMIO & BACKUP */}
        {activeSection === "system" && (
          <div className="w-full space-y-5">
            <div>
              <h1 className="text-lg font-bold">{t("settings.system.title")}</h1>
            </div>

            {/* Card Avvio & Risparmio Memoria */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
                {t("settings.system.startupHeading")}
              </h2>

              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold">
                    {t("settings.system.autostartTitle")}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {t("settings.system.autostartDesc")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAutostart(!settings.autostart)}
                  className="cursor-pointer"
                >
                  <ToggleSwitch checked={settings.autostart} />
                </button>
              </div>

              <EtchedDivider />
              <div className="flex items-center justify-between pt-3">
                <div>
                  <div className="text-xs font-semibold">
                    {t("settings.system.startUltraTitle")}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {t("settings.system.startUltraDesc")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setStartInUltraCompact(!settings.startInUltraCompact)
                  }
                  className="cursor-pointer"
                >
                  <ToggleSwitch checked={settings.startInUltraCompact} />
                </button>
              </div>

              <EtchedDivider />
              <div className="flex items-center justify-between gap-3 pt-3">
                <div>
                  <div className="text-xs font-semibold">
                    {t("settings.system.backupTitle")}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {t("settings.system.backupDesc")}
                  </div>
                  {backupStatus && (
                    <div className="mt-1 text-[11px] font-semibold wdi-accent-text">
                      {backupStatus}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 cursor-pointer"
                  >
                    {t("settings.system.exportBtn")}
                  </button>
                  <label className="rounded-xl wdi-accent-chip wdi-accent-chip-hover px-3 py-1.5 text-xs font-semibold transition cursor-pointer">
                    <span>{t("settings.system.importBtn")}</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportBackup}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </section>

          </div>
        )}

    </>
  );
};
