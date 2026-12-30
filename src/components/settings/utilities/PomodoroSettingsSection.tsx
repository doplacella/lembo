import React from "react";
import { EtchedDivider } from "../../ui/EtchedDivider";
import { useI18n } from "../../../i18n";
import { ToggleSwitch } from "../shared";
import type { SettingsSectionsContext } from "../context";

export const PomodoroSettingsSection: React.FC<{ ctx: SettingsSectionsContext }> = ({ ctx }) => {
  const { t } = useI18n();
  const {
    activeSection,
    selectedPluginObj,
    pomodoroPrefs,
    updatePomodoroPrefs,
  } = ctx;

  if (activeSection !== "pomodoro" || !selectedPluginObj) return null;

  const dialClickEnabled = pomodoroPrefs.dialClickEnabled ?? true;

  return (
    <div className="w-full space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold">{t("plugins.pomodoro")}</h1>
        </div>
      </div>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
          {t("settings.focus.pomodoroHeading")}
        </h2>
        <div>
          <div className="mb-2 text-xs font-semibold">
            {t("settings.focus.focusDuration")}
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {[5, 10, 15, 25, 45, 60].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => updatePomodoroPrefs({ focusMinutes: mins })}
                className={`rounded-xl py-2 text-xs font-semibold tabular-nums transition cursor-pointer ${
                  pomodoroPrefs.focusMinutes === mins
                    ? "bg-[#b45309] text-white shadow-sm"
                    : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                }`}
              >
                {mins} min
              </button>
            ))}
          </div>
        </div>

        <EtchedDivider />
        <div className="grid grid-cols-2 gap-4 pt-3">
          <div>
            <div className="mb-2 text-xs font-semibold">
              {t("settings.focus.shortBreak")}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[5, 10].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => updatePomodoroPrefs({ shortBreakMinutes: mins })}
                  className={`rounded-xl py-1.5 text-xs font-semibold tabular-nums transition cursor-pointer ${
                    pomodoroPrefs.shortBreakMinutes === mins
                      ? "bg-[#b45309] text-white shadow-sm"
                      : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold">
              {t("settings.focus.longBreak")}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[15, 20, 30].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => updatePomodoroPrefs({ longBreakMinutes: mins })}
                  className={`rounded-xl py-1.5 text-xs font-semibold tabular-nums transition cursor-pointer ${
                    pomodoroPrefs.longBreakMinutes === mins
                      ? "bg-[#b45309] text-white shadow-sm"
                      : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          </div>
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-between pt-3">
          <div>
            <div className="text-xs font-semibold">
              {t("settings.focus.soundTitle")}
            </div>
            <div className="text-[11px] opacity-60">
              {t("settings.focus.soundDesc")}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              updatePomodoroPrefs({
                soundEnabled: !pomodoroPrefs.soundEnabled,
              })
            }
            className="cursor-pointer"
          >
            <ToggleSwitch checked={pomodoroPrefs.soundEnabled} />
          </button>
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-between pt-3">
          <div>
            <div className="text-xs font-semibold">
              {t("settings.focus.dialClickTitle")}
            </div>
            <div className="text-[11px] opacity-60">
              {t("settings.focus.dialClickDesc")}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              updatePomodoroPrefs({
                dialClickEnabled: !dialClickEnabled,
              })
            }
            className="cursor-pointer"
          >
            <ToggleSwitch checked={dialClickEnabled} />
          </button>
        </div>
      </section>
    </div>
  );
};
