import React, { useState } from "react";
import { useI18n } from "../../i18n";
import { useBluetoothManager } from "../../hooks/useBluetoothManager";
import {
  BluetoothBatteryDevice,
  QuickActionTileId,
  QuickActionsPayload,
} from "../../types/plugins";
import { useWifiManager } from "../../hooks/useWifiManager";
import { QuickActionsBluetoothPane } from "./QuickActionsBluetoothPane";
import { QuickActionsWifiPane } from "./QuickActionsWifiPane";

const DEFAULT_ENABLED_TILES: QuickActionTileId[] = [
  "bluetooth",
  "wifi",
  "airplane",
  "display_off",
  "lock",
  "recycle",
  "sleep",
  "restart",
  "terminal",
];

interface QuickActionsExpandedCardProps {
  quickActions: QuickActionsPayload;
  enabledActions?: QuickActionTileId[];
  actionError: string | null;
  busyAction: string | null;
  onToggleBluetooth: () => void;
  onToggleWifi?: () => void;
  onToggleAirplaneMode?: () => void;
  onEmptyRecycleBin: () => void;
  onRunSystemAction: (action: string) => void;
  btDevices?: BluetoothBatteryDevice[];
  animationsEnabled?: boolean;
}

export const QuickActionsExpandedCard: React.FC<QuickActionsExpandedCardProps> = ({
  quickActions,
  enabledActions,
  actionError,
  busyAction,
  onToggleBluetooth,
  onToggleWifi,
  onToggleAirplaneMode,
  onEmptyRecycleBin,
  onRunSystemAction,
  btDevices = [],
  animationsEnabled = true,
}) => {
  const { t } = useI18n();
  const [confirmAction, setConfirmAction] = useState<
    "sleep" | "restart" | "recycle" | null
  >(null);
  const [btPaneOpen, setBtPaneOpen] = useState(false);
  const [wifiPaneOpen, setWifiPaneOpen] = useState(false);
  const btManager = useBluetoothManager(btPaneOpen);
  const wifiManager = useWifiManager(wifiPaneOpen);

  const handleOpenBtPane = () => {
    setConfirmAction(null);
    setWifiPaneOpen(false);
    setBtPaneOpen(true);
    if (quickActions.bluetoothAvailable && quickActions.bluetoothEnabled) {
      void btManager.startScan();
    } else {
      void btManager.refreshDevices();
    }
  };

  const handleCloseBtPane = () => {
    void btManager.stopScan();
    void btManager.cancelPairing();
    setBtPaneOpen(false);
  };

  const handleOpenWifiPane = () => {
    setConfirmAction(null);
    setBtPaneOpen(false);
    setWifiPaneOpen(true);
    if (quickActions.wifiAvailable && quickActions.wifiEnabled) {
      void wifiManager.refreshNetworks(true);
    } else {
      void wifiManager.refreshNetworks(false);
    }
  };

  const handleCloseWifiPane = () => {
    wifiManager.clearTransientState();
    setWifiPaneOpen(false);
  };

  if (wifiPaneOpen) {
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col justify-between px-0.5"
      >
        <QuickActionsWifiPane
          wifiEnabled={Boolean(quickActions.wifiEnabled)}
          wifiAvailable={Boolean(quickActions.wifiAvailable)}
          toggleBusy={busyAction === "wifi"}
          animationsEnabled={animationsEnabled}
          manager={wifiManager}
          onBack={handleCloseWifiPane}
          onToggleWifi={() => onToggleWifi?.()}
          onOpenWifiSettings={() => onRunSystemAction("settings_wifi")}
          onOpenLocationSettings={() => onRunSystemAction("settings_location")}
        />
      </div>
    );
  }

  if (btPaneOpen) {
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col justify-between px-0.5"
      >
        <QuickActionsBluetoothPane
          btEnabled={quickActions.bluetoothEnabled}
          btAvailable={quickActions.bluetoothAvailable}
          toggleBusy={busyAction === "bluetooth"}
          btDevices={btDevices}
          animationsEnabled={animationsEnabled}
          manager={btManager}
          onBack={handleCloseBtPane}
          onToggleBluetooth={() => {
            if (quickActions.bluetoothEnabled) {
              void btManager.stopScan();
            }
            onToggleBluetooth();
          }}
          onOpenBtSettings={() => onRunSystemAction("settings_bluetooth")}
        />
      </div>
    );
  }

  const visibleIds =
    enabledActions && enabledActions.length > 0
      ? enabledActions
      : DEFAULT_ENABLED_TILES;

  const isVisible = (id: QuickActionTileId) => visibleIds.includes(id);

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="flex flex-col justify-between px-0.5"
    >
      <div className="grid grid-cols-3 gap-1.5">
        {isVisible("bluetooth") && (
          <div
            className={`flex items-stretch overflow-hidden rounded-xl transition ${
              quickActions.bluetoothEnabled
                ? "wdi-accent-soft"
                : "bg-black/4 dark:bg-white/5"
            }`}
          >
            <button
              type="button"
              disabled={!quickActions.bluetoothAvailable || busyAction === "bluetooth"}
              onClick={onToggleBluetooth}
              title={
                quickActions.bluetoothEnabled
                  ? t("quickactions.bt.toggleOff")
                  : t("quickactions.bt.toggleOn")
              }
              className="flex min-w-0 flex-1 flex-col items-start justify-between p-2 text-left transition hover:bg-black/5 dark:hover:bg-white/6 cursor-pointer disabled:opacity-40"
            >
              <div className="flex w-full items-center justify-between">
                <svg
                  className={`h-4 w-4 ${
                    quickActions.bluetoothEnabled ? "wdi-accent-icon" : "opacity-70"
                  }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6.5 6.5l11 11L12 23V1l5.5 5.5-11 11"
                  />
                </svg>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    quickActions.bluetoothEnabled ? "wdi-accent-bg" : "bg-zinc-400/50"
                  }`}
                />
              </div>
              <div className="mt-1.5">
                <div className="text-[10px] font-bold leading-tight">Bluetooth</div>
                <div className="text-[10px] opacity-65">
                  {!quickActions.bluetoothAvailable
                    ? t("quickactions.missing")
                    : quickActions.bluetoothEnabled
                    ? t("settings.quickactions.on")
                    : t("quickactions.off")}
                </div>
              </div>
            </button>
            <button
              type="button"
              disabled={!quickActions.bluetoothAvailable}
              onClick={handleOpenBtPane}
              title={t("quickactions.bt.openDevices")}
              aria-label={t("quickactions.bt.openDevices")}
              className="flex w-6 shrink-0 items-center justify-center border-l border-black/8 opacity-75 transition hover:bg-black/8 hover:opacity-100 disabled:opacity-35 dark:border-white/10 dark:hover:bg-white/10 cursor-pointer"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 18l6-6-6-6" />
              </svg>
            </button>
          </div>
        )}

        {isVisible("wifi") && (
          <div
            className={`flex items-stretch overflow-hidden rounded-xl transition ${
              quickActions.wifiEnabled
                ? "wdi-accent-soft"
                : "bg-black/4 dark:bg-white/5"
            }`}
          >
            <button
              type="button"
              disabled={!quickActions.wifiAvailable || busyAction === "wifi" || !onToggleWifi}
              onClick={() => onToggleWifi?.()}
              title={
                quickActions.wifiEnabled
                  ? t("quickactions.wifi.toggleOff")
                  : t("quickactions.wifi.toggleOn")
              }
              className="flex min-w-0 flex-1 flex-col items-start justify-between p-2 text-left transition hover:bg-black/5 dark:hover:bg-white/6 cursor-pointer disabled:opacity-40"
            >
              <div className="flex w-full items-center justify-between">
                <svg
                  className={`h-4 w-4 ${
                    quickActions.wifiEnabled ? "wdi-accent-icon" : "opacity-70"
                  }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0" />
                  <circle cx="12" cy="20" r="1" fill="currentColor" />
                </svg>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    quickActions.wifiEnabled ? "wdi-accent-bg" : "bg-zinc-400/50"
                  }`}
                />
              </div>
              <div className="mt-1.5">
                <div className="text-[10px] font-bold leading-tight">Wi-Fi</div>
                <div className="text-[10px] opacity-65">
                  {!quickActions.wifiAvailable
                    ? t("quickactions.missing")
                    : quickActions.wifiEnabled
                    ? t("settings.quickactions.on")
                    : t("quickactions.off")}
                </div>
              </div>
            </button>
            <button
              type="button"
              disabled={!quickActions.wifiAvailable}
              onClick={handleOpenWifiPane}
              title={t("quickactions.wifi.openNetworks")}
              aria-label={t("quickactions.wifi.openNetworks")}
              className="flex w-6 shrink-0 items-center justify-center border-l border-black/8 opacity-75 transition hover:bg-black/8 hover:opacity-100 disabled:opacity-35 dark:border-white/10 dark:hover:bg-white/10 cursor-pointer"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 18l6-6-6-6" />
              </svg>
            </button>
          </div>
        )}

        {isVisible("airplane") && (
          <button
            type="button"
            disabled={
              (!quickActions.wifiAvailable && !quickActions.bluetoothAvailable) ||
              busyAction === "airplane" ||
              !onToggleAirplaneMode
            }
            onClick={() => onToggleAirplaneMode?.()}
            title={
              quickActions.airplaneModeActive
                ? quickActions.airplaneRestoreHint || t("quickactions.airplaneDisable")
                : t("quickactions.airplaneEnable")
            }
            className={`flex flex-col items-start justify-between rounded-xl p-2 text-left transition cursor-pointer disabled:opacity-40 ${
              quickActions.airplaneModeActive
                ? "bg-amber-500/18 text-amber-900 dark:text-amber-100"
                : "bg-black/4 hover:bg-black/8 dark:bg-white/5 dark:hover:bg-white/10"
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <svg
                className={`h-4 w-4 ${
                  quickActions.airplaneModeActive ? "text-amber-600 dark:text-amber-400" : "opacity-70"
                }`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"
                />
              </svg>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  quickActions.airplaneModeActive ? "bg-amber-500" : "bg-zinc-400/50"
                }`}
              />
            </div>
            <div className="mt-1.5">
              <div className="text-[10px] font-bold leading-tight">{t("quickactions.airplaneShort")}</div>
              <div className="truncate text-[10px] opacity-65">
                {quickActions.airplaneModeActive
                  ? quickActions.airplaneRestoreHint
                    ? quickActions.airplaneRestoreHint.replace("Ripristina: ", "Off · ")
                    : "Radio off"
                  : "Wireless on"}
              </div>
            </div>
          </button>
        )}

        {isVisible("display_off") && (
          <button
            type="button"
            onClick={() => onRunSystemAction("display_off")}
            className="flex flex-col items-start justify-between rounded-xl bg-black/4 p-2 text-left transition wdi-accent-row-hover dark:bg-white/5 cursor-pointer"
          >
            <svg
              className="h-4 w-4 wdi-accent-icon"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <path strokeLinecap="round" d="M8 21h8M12 17v4M4 5l16 10" />
            </svg>
            <div className="mt-1.5">
              <div className="text-[10px] font-bold leading-tight">{t("settings.quickactions.tile.display_off")}</div>
              <div className="text-[10px] opacity-65">{t("quickactions.displaySub")}</div>
            </div>
          </button>
        )}

        {isVisible("lock") && (
          <button
            type="button"
            onClick={() => onRunSystemAction("lock")}
            className="flex flex-col items-start justify-between rounded-xl bg-black/4 p-2 text-left transition wdi-accent-row-hover dark:bg-white/5 cursor-pointer"
          >
            <svg
              className="h-4 w-4 wdi-accent-icon"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 11V7a4 4 0 0 1 8 0v4"
              />
            </svg>
            <div className="mt-1.5">
              <div className="text-[10px] font-bold leading-tight">{t("settings.quickactions.tile.lock")}</div>
              <div className="text-[10px] opacity-65">Win + L</div>
            </div>
          </button>
        )}

        {isVisible("recycle") && (
          <button
            type="button"
            disabled={quickActions.recycleBinItems === 0 || busyAction === "recycle"}
            onClick={() => setConfirmAction("recycle")}
            className="flex flex-col items-start justify-between rounded-xl bg-black/4 p-2 text-left transition wdi-accent-row-hover disabled:opacity-45 dark:bg-white/5 cursor-pointer"
          >
            <svg
              className="h-4 w-4 wdi-accent-icon"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"
              />
            </svg>
            <div className="mt-1.5">
              <div className="text-[10px] font-bold leading-tight">{t("settings.quickactions.tile.recycle")}</div>
              <div className="text-[10px] tabular-nums opacity-65">
                {quickActions.recycleBinItems === 0
                  ? t("quickactions.empty")
                  : t("quickactions.binStats", { count: quickActions.recycleBinItems, size: quickActions.recycleBinSizeMb.toFixed(0) })}
              </div>
            </div>
          </button>
        )}

        {isVisible("sleep") && (
          <button
            type="button"
            onClick={() => setConfirmAction("sleep")}
            className="flex flex-col items-start justify-between rounded-xl bg-black/4 p-2 text-left transition wdi-accent-row-hover dark:bg-white/5 cursor-pointer"
          >
            <svg
              className="h-4 w-4 wdi-accent-icon"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
              />
            </svg>
            <div className="mt-1.5">
              <div className="text-[10px] font-bold leading-tight">{t("settings.quickactions.tile.sleep")}</div>
              <div className="text-[10px] opacity-65">{t("quickactions.sleepSub")}</div>
            </div>
          </button>
        )}

        {isVisible("restart") && (
          <button
            type="button"
            onClick={() => setConfirmAction("restart")}
            className="flex flex-col items-start justify-between rounded-xl bg-black/4 p-2 text-left transition hover:bg-rose-500/15 dark:bg-white/5 dark:hover:bg-rose-500/15 cursor-pointer"
          >
            <svg
              className="h-4 w-4 text-rose-600 dark:text-rose-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"
              />
            </svg>
            <div className="mt-1.5">
              <div className="text-[10px] font-bold leading-tight">{t("settings.quickactions.tile.restart")}</div>
              <div className="text-[10px] opacity-65">{t("quickactions.restartSub")}</div>
            </div>
          </button>
        )}

        {isVisible("terminal") && (
          <button
            type="button"
            onClick={() => onRunSystemAction("terminal")}
            title={t("quickactions.terminalTitle")}
            className="flex flex-col items-start justify-between rounded-xl bg-black/4 p-2 text-left transition wdi-accent-row-hover dark:bg-white/5 cursor-pointer"
          >
            <svg
              className="h-4 w-4 wdi-accent-icon"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <rect x="2" y="4" width="20" height="16" rx="2.5" />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m7 9 3 3-3 3M13 15h4"
              />
            </svg>
            <div className="mt-1.5">
              <div className="text-[10px] font-bold leading-tight">{t("settings.quickactions.tile.terminal")}</div>
              <div className="text-[10px] opacity-65">Windows Terminal</div>
            </div>
          </button>
        )}

        {isVisible("settings_sound") && (
          <button
            type="button"
            onClick={() => onRunSystemAction("settings_sound")}
            className="flex flex-col items-start justify-between rounded-xl bg-black/4 p-2 text-left transition wdi-accent-row-hover dark:bg-white/5 cursor-pointer"
          >
            <svg
              className="h-4 w-4 wdi-accent-icon"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M11 5L6 9H2v6h4l5 4V5zM15.54 8.46a5 5 0 0 1 0 7.07"
              />
            </svg>
            <div className="mt-1.5">
              <div className="text-[10px] font-bold leading-tight">{t("settings.quickactions.tile.settings_sound")}</div>
              <div className="text-[10px] opacity-65">{t("quickactions.soundSub")}</div>
            </div>
          </button>
        )}

        {isVisible("settings_focus") && (
          <button
            type="button"
            onClick={() => onRunSystemAction("settings_focus")}
            className="flex flex-col items-start justify-between rounded-xl bg-black/4 p-2 text-left transition wdi-accent-row-hover dark:bg-white/5 cursor-pointer"
          >
            <svg
              className="h-4 w-4 wdi-accent-icon"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"
              />
            </svg>
            <div className="mt-1.5">
              <div className="text-[10px] font-bold leading-tight">{t("settings.quickactions.tile.settings_focus")}</div>
              <div className="text-[10px] opacity-65">{t("quickactions.focusSub")}</div>
            </div>
          </button>
        )}
      </div>

      {confirmAction && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-amber-500/15 px-2.5 py-1.5 text-[10px]">
          <span className="font-semibold">
            {confirmAction === "sleep"
              ? t("quickactions.confirmSleep")
              : confirmAction === "restart"
              ? t("quickactions.confirmRestart")
              : t("quickactions.confirmRecycle")}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                const act = confirmAction;
                setConfirmAction(null);
                if (act === "recycle") {
                  onEmptyRecycleBin();
                } else {
                  onRunSystemAction(act);
                }
              }}
              className="rounded-lg bg-amber-600 px-2 py-0.5 font-bold text-white hover:bg-amber-500 cursor-pointer"
            >
              {t("quickactions.confirmBtn")}
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction(null)}
              className="rounded-lg bg-black/10 px-2 py-0.5 font-semibold dark:bg-white/15 cursor-pointer"
            >
              {t("common.cancel")}
            </button>
          </div>
        </div>
      )}

      {actionError && (
        <div className="mt-1 text-[10px] text-rose-500 line-clamp-1">
          {actionError}
        </div>
      )}
    </div>
  );
};
