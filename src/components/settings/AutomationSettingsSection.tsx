import React from "react";
import { EtchedDivider } from "../ui/EtchedDivider";
import { DEFAULT_HOTKEY_BINDINGS } from "../../hooks/useSystemSettings";
import { useI18n } from "../../i18n";
import { ToggleSwitch } from "./shared";
import type { SettingsSectionsContext } from "./context";

export const AutomationSettingsSection: React.FC<{ ctx: SettingsSectionsContext }> = ({ ctx }) => {
  const { t } = useI18n();
  const {
    activeSection,
    settings,
    setGlobalHotkeys,
    updateHotkeyBindings,
    recordingHotkey,
    setRecordingHotkey,
    handleCaptureHotkey,
    liveActivityPrefs,
    updateLiveActivityPrefs
  } = ctx;

  return (
    <>
        {/* 3. SEZIONE: AUTOMAZIONI & SCORCIATOIE */}
        {activeSection === "automation" && (
          <div className="w-full space-y-5">
            <div>
              <h1 className="text-lg font-bold">{t("settings.automation.title")}</h1>
            </div>

            {/* Card Live Activities */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
                    {t("settings.automation.liveHeading")}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateLiveActivityPrefs({
                      enabled: !liveActivityPrefs.enabled,
                    })
                  }
                  className="cursor-pointer"
                >
                  <ToggleSwitch checked={liveActivityPrefs.enabled} />
                </button>
              </div>

              <EtchedDivider />
              <div
 className={`space-y-2.5 pt-3 transition-opacity ${
 liveActivityPrefs.enabled
 ? "opacity-100"
 : "opacity-45 pointer-events-none"
 }`}
 >
                {[
                  {
                    key: "calendarAlert" as const,
                    label: t("settings.automation.calendarAlert"),
                  },
                  {
                    key: "whatsappAlert" as const,
                    label: t("settings.automation.whatsappAlert"),
                  },
                  {
                    key: "pomodoroComplete" as const,
                    label: t("settings.automation.pomodoroComplete"),
                  },
                  {
                    key: "mediaTrackChange" as const,
                    label: t("settings.automation.mediaTrackChange"),
                  },
                  {
                    key: "batteryLow" as const,
                    label: t("settings.automation.batteryLow"),
                  },
                  {
                    key: "downloadAlert" as const,
                    label: t("settings.automation.downloadAlert"),
                  },
                ].map((item) => {
                  const isChecked = liveActivityPrefs[item.key] ?? true;
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between"
                    >
                      <span className="text-xs">{item.label}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateLiveActivityPrefs({
                            [item.key]: !isChecked,
                          })
                        }
                        className="cursor-pointer"
                      >
                        <ToggleSwitch checked={isChecked} />
                      </button>
                    </div>
                  );
                })}

                <EtchedDivider />
                <div className="flex items-center justify-between pt-2.5">
                  <span className="text-xs font-medium">
                    {t("settings.automation.autoCloseLabel")}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[4, 6, 8, 10].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() =>
                          updateLiveActivityPrefs({ autoCloseSeconds: sec })
                        }
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                          liveActivityPrefs.autoCloseSeconds === sec
                            ? "wdi-accent-solid"
                            : "border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950"
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Card Monitoraggio Download (opzionale, opt-in) */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
                    {t("settings.automation.downloadsHeading")}
                  </h2>
                  <div className="mt-2 text-xs font-semibold">
                    {t("settings.automation.chromiumProgressTitle")}
                  </div>
                  <p className="mt-0.5 text-[11px] opacity-60">
                    {t("settings.automation.chromiumProgressDesc")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateLiveActivityPrefs({
                      chromiumDownloadProgress: !(
                        liveActivityPrefs.chromiumDownloadProgress ?? false
                      ),
                    })
                  }
                  className="mt-0.5 shrink-0 cursor-pointer"
                >
                  <ToggleSwitch
                    checked={Boolean(liveActivityPrefs.chromiumDownloadProgress)}
                  />
                </button>
              </div>
            </section>

            {/* Card Scorciatoie Globali */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
                    {t("settings.automation.hotkeysHeading")}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setGlobalHotkeys(!settings.globalHotkeysEnabled)
                  }
                  className="cursor-pointer"
                >
                  <ToggleSwitch checked={settings.globalHotkeysEnabled} />
                </button>
              </div>

              <EtchedDivider />
              <div
 className={`space-y-2 pt-3 transition-opacity ${
 settings.globalHotkeysEnabled
 ? "opacity-100"
 : "opacity-45 pointer-events-none"
 }`}
 >
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[11px] opacity-65">
                    {t("settings.automation.hotkeysHint")}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRecordingHotkey(null);
                      updateHotkeyBindings(DEFAULT_HOTKEY_BINDINGS);
                    }}
                    className="shrink-0 rounded-lg border border-zinc-200 px-2 py-0.5 text-[10.5px] font-semibold opacity-80 hover:opacity-100 dark:border-zinc-700 cursor-pointer"
                  >
                    {t("settings.automation.resetDefaults")}
                  </button>
                </div>

                {(
                  [
                    {
                      field: "spotlight" as const,
                      desc: t("settings.automation.hotkeySpotlight"),
                    },
                    {
                      field: "clipboard" as const,
                      desc: t("settings.automation.hotkeyClipboard"),
                    },
                    {
                      field: "notes" as const,
                      desc: t("settings.automation.hotkeyNotes"),
                    },
                    {
                      field: "screenshot" as const,
                      desc: t("settings.automation.hotkeyScreenshot"),
                    },
                    {
                      field: "ultraCompact" as const,
                      desc: t("settings.automation.hotkeyUltraCompact"),
                    },
                  ] as const
                ).map((sc) => {
                  const isRec = recordingHotkey === sc.field;
                  const val =
                    settings.hotkeyBindings?.[sc.field] ??
                    DEFAULT_HOTKEY_BINDINGS[sc.field];
                  return (
                    <div
                      key={sc.field}
                      className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/50"
                    >
                      <span className="text-xs font-medium">{sc.desc}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setRecordingHotkey(isRec ? null : sc.field)
                        }
                        onKeyDown={(e) => handleCaptureHotkey(sc.field, e)}
                        className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold transition cursor-pointer ${
                          isRec
                            ? "wdi-accent-border-strong wdi-accent-solid animate-pulse"
                            : "wdi-accent-hover-border-solid border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-800"
                        }`}
                      >
                        {isRec ? t("settings.automation.pressKeys") : val}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

    </>
  );
};
