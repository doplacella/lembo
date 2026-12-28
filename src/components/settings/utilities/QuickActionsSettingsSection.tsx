import React from "react";
import { EtchedDivider } from "../../ui/EtchedDivider";
import { useI18n } from "../../../i18n";
import { ToggleSwitch } from "../shared";
import type { SettingsSectionsContext } from "../context";

{/* 13D. WIDGET: AZIONI RAPIDE & CONNETTIVITÀ */}
export const QuickActionsSettingsSection: React.FC<{ ctx: SettingsSectionsContext }> = ({ ctx }) => {
  const { t } = useI18n();
  const {
    activeSection,
    selectedPluginObj,
    quickActions,
    quickActionsPrefs,
    updateQuickActionsPrefs,
    quickActionError,
    quickBusyAction,
    toggleBluetooth,
    toggleWifi,
    toggleAirplaneMode,
    emptyRecycleBin,
    runSystemAction,
  } = ctx;

  if (activeSection !== "quickactions" || !selectedPluginObj) return null;

  return (
    <div className="w-full space-y-5">
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold">{t("settings.quickactions.btTitle")}</div>
            <div className="text-[11px] opacity-60">
              {!quickActions.bluetoothAvailable
                ? t("settings.quickactions.btMissing")
                : quickActions.bluetoothEnabled
                ? t("settings.quickactions.on")
                : t("settings.quickactions.off")}
            </div>
          </div>
          <button
            type="button"
            disabled={!quickActions.bluetoothAvailable || quickBusyAction === "bluetooth"}
            onClick={toggleBluetooth}
            className="cursor-pointer disabled:opacity-40"
          >
            <ToggleSwitch checked={quickActions.bluetoothEnabled} />
          </button>
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-between pt-3">
          <div>
            <div className="text-xs font-semibold">{t("settings.quickactions.wifiTitle")}</div>
            <div className="text-[11px] opacity-60">
              {!quickActions.wifiAvailable
                ? t("settings.quickactions.wifiMissing")
                : quickActions.wifiEnabled
                ? t("settings.quickactions.on")
                : t("settings.quickactions.off")}
            </div>
          </div>
          <button
            type="button"
            disabled={!quickActions.wifiAvailable || quickBusyAction === "wifi"}
            onClick={toggleWifi}
            className="cursor-pointer disabled:opacity-40"
          >
            <ToggleSwitch checked={Boolean(quickActions.wifiEnabled)} />
          </button>
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-between pt-3">
          <div>
            <div className="text-xs font-semibold">{t("settings.quickactions.airplaneTitle")}</div>
            <div className="text-[11px] opacity-60">
              {quickActions.airplaneModeActive
                ? quickActions.airplaneRestoreHint
                  ? t("settings.quickactions.radiosOffRestore", { hint: quickActions.airplaneRestoreHint })
                  : t("settings.quickactions.allRadiosOff")
                : t("settings.quickactions.airplaneDesc")}
            </div>
          </div>
          <button
            type="button"
            disabled={
              (!quickActions.wifiAvailable &&
                !quickActions.bluetoothAvailable &&
                !quickActions.airplaneModeActive) ||
              quickBusyAction === "airplane"
            }
            onClick={toggleAirplaneMode}
            className="cursor-pointer disabled:opacity-40"
          >
            <ToggleSwitch checked={Boolean(quickActions.airplaneModeActive)} />
          </button>
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-between pt-3">
          <div>
            <div className="text-xs font-semibold">{t("settings.quickactions.recycleTitle")}</div>
            <div className="text-[11px] opacity-60">
              {quickActions.recycleBinItems === 0
                ? t("settings.quickactions.recycleEmpty")
                : t("settings.quickactions.recycleStats", { count: quickActions.recycleBinItems, size: quickActions.recycleBinSizeMb.toFixed(1) })}
            </div>
          </div>
          <button
            type="button"
            disabled={quickActions.recycleBinItems === 0 || quickBusyAction === "recycle"}
            onClick={emptyRecycleBin}
            className="rounded-xl wdi-accent-chip wdi-accent-chip-hover px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 cursor-pointer"
          >
            {t("settings.quickactions.emptyRecycle")}
          </button>
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-between pt-3">
          <span className="text-xs font-semibold">{t("settings.quickactions.instantTitle")}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => runSystemAction("display_off")}
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 cursor-pointer"
            >
              {t("settings.quickactions.tile.display_off")}
            </button>
            <button
              type="button"
              onClick={() => runSystemAction("lock")}
              className="rounded-xl wdi-accent-chip wdi-accent-chip-hover px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
            >
              {t("settings.quickactions.tile.lock")}
            </button>
          </div>
        </div>

        <EtchedDivider />
        <div className="space-y-2 pt-3">
          <div className="text-xs font-semibold">
            {t("settings.quickactions.visibleTilesTitle")}
          </div>
          <div className="grid grid-cols-2 gap-1.5 md:grid-cols-4">
            {(
              [
                { id: "bluetooth", label: "Bluetooth" },
                { id: "wifi", label: "Wi-Fi" },
                { id: "airplane", label: t("settings.quickactions.tile.airplane") },
                { id: "display_off", label: t("settings.quickactions.tile.display_off") },
                { id: "lock", label: t("settings.quickactions.tile.lock") },
                { id: "recycle", label: t("settings.quickactions.tile.recycle") },
                { id: "sleep", label: t("settings.quickactions.tile.sleep") },
                { id: "restart", label: t("settings.quickactions.tile.restart") },
                { id: "terminal", label: t("settings.quickactions.tile.terminal") },
                { id: "settings_sound", label: t("settings.quickactions.tile.settings_sound") },
                { id: "settings_focus", label: t("settings.quickactions.tile.settings_focus") },
              ] as const
            ).map((tile) => {
              const active = quickActionsPrefs.enabledActions.includes(tile.id);
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => {
                    const prev = quickActionsPrefs.enabledActions;
                    const next = active
                      ? prev.filter((x) => x !== tile.id)
                      : [...prev, tile.id];
                    if (next.length === 0) return;
                    updateQuickActionsPrefs({ enabledActions: next });
                  }}
                  style={
                    active
                      ? {
                          backgroundColor: "var(--wdi-accent-soft)",
                          borderColor: "var(--wdi-accent)",
                          color: "var(--wdi-accent)",
                        }
                      : undefined
                  }
                  className={`rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                    active
                      ? ""
                      : "border-zinc-200 bg-zinc-50 opacity-70 hover:opacity-100 dark:border-zinc-800 dark:bg-zinc-950"
                  }`}
                >
                  {tile.label}
                </button>
              );
            })}
          </div>
        </div>

        {quickActionError && (
          <div className="text-xs text-rose-500">{quickActionError}</div>
        )}
      </section>
    </div>
  );
};
