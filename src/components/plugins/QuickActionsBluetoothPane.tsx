import React, { useEffect, useState } from "react";
import { useI18n } from "../../i18n";
import { EtchedDivider } from "../ui/EtchedDivider";
import { WavyLinearProgress } from "../ui/WavyLinearProgress";
import {
  BluetoothBatteryDevice,
  BluetoothManagedDevice,
  BluetoothManagedDeviceKind,
} from "../../types/plugins";
import {
  formatBtTransportBadge,
  isPairingPinValid,
  matchBluetoothBatteryPercent,
  normalizePairingPin,
  splitPairedBluetoothDevices,
} from "../../utils/bluetoothCore";
import type { useBluetoothManager } from "../../hooks/useBluetoothManager";

const BtDeviceGlyph: React.FC<{
  kind: BluetoothManagedDeviceKind;
  connected: boolean;
}> = ({ kind, connected }) => {
  const cls = `h-3.5 w-3.5 shrink-0 ${connected ? "wdi-accent-icon" : "opacity-65"}`;
  switch (kind) {
    case "headphones":
      return (
        <svg className={cls} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 18v-6a9 9 0 0 1 18 0v6" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
        </svg>
      );
    case "speaker":
      return (
        <svg className={cls} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <rect x="5" y="3" width="14" height="18" rx="2" />
          <circle cx="12" cy="14" r="3.2" />
          <circle cx="12" cy="7.5" r="0.8" fill="currentColor" />
        </svg>
      );
    case "mouse":
      return (
        <svg className={cls} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <rect x="7" y="3" width="10" height="18" rx="5" />
          <path strokeLinecap="round" d="M12 7v4" />
        </svg>
      );
    case "keyboard":
      return (
        <svg className={cls} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <rect x="2" y="6" width="20" height="12" rx="2" />
          <path strokeLinecap="round" d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
        </svg>
      );
    case "controller":
      return (
        <svg className={cls} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <rect x="3" y="8" width="18" height="9" rx="4" />
          <path strokeLinecap="round" d="M7 12.5h3M8.5 11v3M16 11.5h.01M18 13.5h.01" />
        </svg>
      );
    case "phone":
      return (
        <svg className={cls} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <rect x="7" y="2" width="10" height="20" rx="2" />
          <path strokeLinecap="round" d="M11.5 18h1" />
        </svg>
      );
    default:
      return (
        <svg className={cls} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 6.5l11 11L12 23V1l5.5 5.5-11 11" />
        </svg>
      );
  }
};

interface QuickActionsBluetoothPaneProps {
  btEnabled: boolean;
  btAvailable: boolean;
  toggleBusy: boolean;
  btDevices?: BluetoothBatteryDevice[];
  animationsEnabled?: boolean;
  manager: ReturnType<typeof useBluetoothManager>;
  onBack: () => void;
  onToggleBluetooth: () => void;
  onOpenBtSettings: () => void;
}

export const QuickActionsBluetoothPane: React.FC<QuickActionsBluetoothPaneProps> = ({
  btEnabled,
  btAvailable,
  toggleBusy,
  btDevices = [],
  animationsEnabled = true,
  manager,
  onBack,
  onToggleBluetooth,
  onOpenBtSettings,
}) => {
  const { t } = useI18n();
  const [confirmUnpair, setConfirmUnpair] = useState<BluetoothManagedDevice | null>(
    null
  );
  const [pinInput, setPinInput] = useState("");

  useEffect(() => {
    setPinInput("");
  }, [manager.activePairing?.requestId]);

  const { connected, disconnected } = splitPairedBluetoothDevices(manager.paired);
  const orderedPaired = [...connected, ...disconnected];
  const activePrompt = manager.activePairing;
  const pairingInFlight = Boolean(manager.pairingBusyId || activePrompt);

  return (
    <div className="space-y-2">
      {/* Header con ritorno, toggle radio, scansione e Impostazioni Windows */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onBack}
            aria-label={t("quickactions.bt.back")}
            title={t("quickactions.bt.back")}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-black/5 opacity-80 transition hover:bg-black/10 hover:opacity-100 dark:bg-white/8 dark:hover:bg-white/15 cursor-pointer"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              btEnabled ? "wdi-accent-bg" : "bg-zinc-400/50"
            }`}
          />
          <span className="truncate text-[11px] font-bold">Bluetooth</span>
          <span className="text-[10px] opacity-60">
            {!btAvailable
              ? t("quickactions.missing")
              : btEnabled
              ? t("settings.quickactions.on")
              : t("quickactions.off")}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={!btAvailable || toggleBusy}
            onClick={onToggleBluetooth}
            className={`rounded-lg px-2 py-1 text-[10px] font-bold transition disabled:opacity-40 cursor-pointer ${
              btEnabled
                ? "wdi-accent-solid"
                : "bg-black/6 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15"
            }`}
          >
            {btEnabled ? t("quickactions.off") : t("settings.quickactions.on")}
          </button>
          <button
            type="button"
            disabled={!btAvailable || !btEnabled}
            onClick={() => {
              if (manager.scanning) {
                void manager.stopScan();
              } else {
                void manager.startScan();
              }
            }}
            className="rounded-lg bg-black/5 px-2 py-1 text-[10px] font-semibold transition wdi-accent-row-hover disabled:opacity-40 dark:bg-white/8 cursor-pointer"
          >
            {manager.scanning ? t("quickactions.bt.stopScan") : t("quickactions.bt.scan")}
          </button>
          <button
            type="button"
            onClick={onOpenBtSettings}
            title={t("quickactions.bt.openSettings")}
            aria-label={t("quickactions.bt.openSettings")}
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-black/5 opacity-75 transition wdi-accent-row-hover hover:opacity-100 dark:bg-white/8 cursor-pointer"
          >
            <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 5h5v5M19 5l-9 9M10 7H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-3" />
            </svg>
          </button>
        </div>
      </div>

      {manager.scanning && (
        <WavyLinearProgress
          progressPct={0}
          heightPx={6}
          strokeWidth={2}
          amplitudePx={1.15}
          wavelengthPx={18}
          indeterminate
          animate
          animationsEnabled={animationsEnabled}
        />
      )}

      {/* Banner Custom Pairing inline */}
      {activePrompt && (
        <div className="space-y-1.5 rounded-xl bg-sky-500/12 px-2.5 py-2 text-[10px] dark:bg-sky-500/15">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-bold">
              {activePrompt.kind === "confirmOnly"
                ? t("quickactions.bt.confirmOnly", { name: activePrompt.deviceName })
                : activePrompt.kind === "confirmPinMatch"
                ? t("quickactions.bt.confirmPin", { name: activePrompt.deviceName })
                : activePrompt.kind === "displayPin"
                ? t("quickactions.bt.displayPin", { name: activePrompt.deviceName })
                : t("quickactions.bt.providePin", { name: activePrompt.deviceName })}
            </span>
          </div>

          {activePrompt.pin &&
            (activePrompt.kind === "confirmPinMatch" ||
              activePrompt.kind === "displayPin") && (
              <div className="rounded-lg bg-black/8 px-2 py-1 text-center font-mono text-sm font-extrabold tracking-widest dark:bg-white/12">
                {activePrompt.pin}
              </div>
            )}

          {activePrompt.kind === "providePin" && (
            <input
              type="text"
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(normalizePairingPin(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && isPairingPinValid(pinInput)) {
                  void manager.respondPairing(activePrompt.requestId, true, pinInput);
                }
              }}
              placeholder={t("quickactions.bt.pinPlaceholder")}
              className="h-7 w-full rounded-lg border border-transparent bg-white/80 px-2 font-mono text-[11px] font-bold tracking-widest outline-none wdi-accent-border-focus dark:bg-zinc-900/80"
            />
          )}

          <div className="flex items-center justify-end gap-1.5">
            {activePrompt.kind === "displayPin" ? (
              <button
                type="button"
                onClick={() => void manager.cancelPairing()}
                className="rounded-lg bg-black/10 px-2 py-0.5 font-semibold hover:bg-black/15 dark:bg-white/12 cursor-pointer"
              >
                {t("quickactions.bt.closePrompt")}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={
                    activePrompt.kind === "providePin" && !isPairingPinValid(pinInput)
                  }
                  onClick={() =>
                    void manager.respondPairing(
                      activePrompt.requestId,
                      true,
                      activePrompt.kind === "providePin" ? pinInput : undefined
                    )
                  }
                  className="rounded-lg wdi-accent-solid px-2.5 py-0.5 font-bold disabled:opacity-45 cursor-pointer"
                >
                  {activePrompt.kind === "confirmPinMatch"
                    ? t("quickactions.bt.pinMatches")
                    : t("quickactions.confirmBtn")}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void manager.respondPairing(activePrompt.requestId, false)
                  }
                  className="rounded-lg bg-black/10 px-2 py-0.5 font-semibold dark:bg-white/15 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Griglia 2 colonne: Accoppiati | Disponibili */}
      <div className="grid grid-cols-[minmax(0,1fr)_2px_minmax(0,1fr)] items-stretch gap-2.5">
        {/* Colonna sinistra: Connessi / Accoppiati */}
        <div className="flex min-w-0 flex-col">
          <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider opacity-65">
            <span>{t("quickactions.bt.pairedHeading")}</span>
            <span className="tabular-nums">{orderedPaired.length}</span>
          </div>

          {orderedPaired.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl bg-black/3 px-2 py-4 text-center text-[10px] opacity-65 dark:bg-white/4">
              {t("quickactions.bt.noPaired")}
            </div>
          ) : (
            <div className="max-h-44 space-y-1 overflow-y-auto pr-0.5">
              {orderedPaired.map((dev) => {
                const isBusy = manager.busyDeviceId === dev.id;
                const batteryPct = matchBluetoothBatteryPercent(dev.name, btDevices);
                return (
                  <div
                    key={dev.id}
                    className="flex items-center justify-between gap-1.5 rounded-lg bg-black/3 px-1.5 py-1.5 dark:bg-white/4"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <BtDeviceGlyph kind={dev.deviceKind} connected={dev.isConnected} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[10.5px] font-semibold leading-tight">
                          {dev.name}
                        </div>
                        <div className="flex items-center gap-1 text-[9px] opacity-65">
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              dev.isConnected ? "bg-emerald-500" : "bg-zinc-400/60"
                            }`}
                          />
                          <span>
                            {dev.isConnected
                              ? t("quickactions.bt.connected")
                              : t("quickactions.bt.paired")}
                          </span>
                          <span>· {formatBtTransportBadge(dev.transport)}</span>
                          {batteryPct !== null && (
                            <span className="tabular-nums font-bold">· {batteryPct}%</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {dev.transport === "classic" && dev.canDisconnect && btEnabled && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void manager.setDeviceConnected(
                              dev.id,
                              dev.addressHex,
                              !dev.isConnected
                            )
                          }
                          className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-bold transition disabled:opacity-45 cursor-pointer ${
                            dev.isConnected
                              ? "bg-amber-500/18 text-amber-800 hover:bg-amber-500/28 dark:text-amber-200"
                              : "wdi-accent-chip"
                          }`}
                        >
                          {dev.isConnected
                            ? t("quickactions.bt.disconnect")
                            : t("quickactions.bt.connect")}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmUnpair(dev)}
                        title={t("quickactions.bt.unpair")}
                        aria-label={t("quickactions.bt.unpair")}
                        className="rounded-md p-1 text-rose-600 opacity-75 transition hover:bg-rose-500/15 hover:opacity-100 disabled:opacity-40 dark:text-rose-400 cursor-pointer"
                      >
                        <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                        </svg>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <EtchedDivider orientation="vertical" />

        {/* Colonna destra: Disponibili per il pairing */}
        <div className="flex min-w-0 flex-col">
          <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider opacity-65">
            <span>{t("quickactions.bt.availableHeading")}</span>
            <span className="tabular-nums">{manager.discovered.length}</span>
          </div>

          {!btEnabled ? (
            <div className="flex flex-1 items-center justify-center rounded-xl bg-black/3 px-2 py-4 text-center text-[10px] opacity-65 dark:bg-white/4">
              {t("quickactions.bt.turnOnToScan")}
            </div>
          ) : manager.discovered.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl bg-black/3 px-2 py-4 text-center text-[10px] opacity-65 dark:bg-white/4">
              {manager.scanning
                ? t("quickactions.bt.scanningHint")
                : t("quickactions.bt.noAvailable")}
            </div>
          ) : (
            <div className="max-h-44 space-y-1 overflow-y-auto pr-0.5">
              {manager.discovered.map((dev) => {
                const isPairingThis = manager.pairingBusyId === dev.id;
                return (
                  <div
                    key={dev.id}
                    className="flex items-center justify-between gap-1.5 rounded-lg bg-black/3 px-1.5 py-1.5 dark:bg-white/4"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <BtDeviceGlyph kind={dev.deviceKind} connected={false} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[10.5px] font-semibold leading-tight">
                          {dev.name}
                        </div>
                        <div className="truncate text-[9px] opacity-60">
                          {formatBtTransportBadge(dev.transport)}
                          {dev.addressHex ? ` · ${dev.addressHex}` : ""}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={pairingInFlight || !dev.canPair}
                      onClick={() => void manager.startPairing(dev.id)}
                      className="shrink-0 rounded-md wdi-accent-solid px-1.5 py-0.5 text-[9.5px] font-bold transition disabled:opacity-45 cursor-pointer"
                    >
                      {isPairingThis
                        ? t("quickactions.bt.pairing")
                        : t("quickactions.bt.pair")}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Conferma inline rimozione (unpair) */}
      {confirmUnpair && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-500/15 px-2.5 py-1.5 text-[10px]">
          <span className="truncate font-semibold">
            {t("quickactions.bt.confirmUnpair", { name: confirmUnpair.name })}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                const target = confirmUnpair;
                setConfirmUnpair(null);
                void manager.unpairDevice(target.id, target.addressHex);
              }}
              className="rounded-lg bg-amber-600 px-2 py-0.5 font-bold text-white hover:bg-amber-500 cursor-pointer"
            >
              {t("quickactions.confirmBtn")}
            </button>
            <button
              type="button"
              onClick={() => setConfirmUnpair(null)}
              className="rounded-lg bg-black/10 px-2 py-0.5 font-semibold dark:bg-white/15 cursor-pointer"
            >
              {t("common.cancel")}
            </button>
          </div>
        </div>
      )}

      {manager.btError && (
        <div className="line-clamp-2 text-[10px] text-rose-500">
          {manager.btError}
        </div>
      )}
      {!manager.btError && manager.btNotice && (
        <div className="line-clamp-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
          {manager.btNotice}
        </div>
      )}
    </div>
  );
};
