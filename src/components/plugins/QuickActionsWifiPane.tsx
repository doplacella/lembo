import React, { useEffect, useState } from "react";
import { useI18n } from "../../i18n";
import { EtchedDivider } from "../ui/EtchedDivider";
import { WavyLinearProgress } from "../ui/WavyLinearProgress";
import type { WifiNetworkItem } from "../../types/plugins";
import type { useWifiManager } from "../../hooks/useWifiManager";
import {
  buildWifiConnectKey,
  formatWifiSecuritySummary,
  isWifiPasswordValid,
  signalBarsFromPercent,
} from "../../utils/wifiCore";

const WifiSignalGlyph: React.FC<{
  signal: number;
  connected?: boolean;
  secured?: boolean;
}> = ({ signal, connected = false, secured = false }) => {
  const bars = signalBarsFromPercent(signal);
  const strokeCls = connected ? "wdi-accent-icon" : "opacity-80";
  return (
    <div className="relative flex h-4 w-4 shrink-0 items-center justify-center">
      <svg
        className={`h-3.5 w-3.5 ${strokeCls}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        viewBox="0 0 24 24"
      >
        <path
          d="M1.42 9a16 16 0 0 1 21.16 0"
          opacity={bars >= 4 ? 1 : 0.22}
        />
        <path
          d="M5 12.55a11 11 0 0 1 14.08 0"
          opacity={bars >= 3 ? 1 : 0.22}
        />
        <path
          d="M8.53 16.11a6 6 0 0 1 6.95 0"
          opacity={bars >= 2 ? 1 : 0.22}
        />
        <circle
          cx="12"
          cy="20"
          r="1.1"
          fill="currentColor"
          stroke="none"
          opacity={bars >= 1 ? 1 : 0.25}
        />
      </svg>
      {secured && (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 flex h-2 w-2 items-center justify-center rounded-full bg-zinc-900/80 text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          <svg className="h-1.5 w-1.5" fill="none" stroke="currentColor" strokeWidth="2.8" viewBox="0 0 24 24">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
        </span>
      )}
    </div>
  );
};

interface QuickActionsWifiPaneProps {
  wifiEnabled: boolean;
  wifiAvailable: boolean;
  toggleBusy: boolean;
  animationsEnabled?: boolean;
  manager: ReturnType<typeof useWifiManager>;
  onBack: () => void;
  onToggleWifi: () => void;
  onOpenWifiSettings: () => void;
  onOpenLocationSettings: () => void;
}

export const QuickActionsWifiPane: React.FC<QuickActionsWifiPaneProps> = ({
  wifiEnabled,
  wifiAvailable,
  toggleBusy,
  animationsEnabled = true,
  manager,
  onBack,
  onToggleWifi,
  onOpenWifiSettings,
  onOpenLocationSettings,
}) => {
  const { t } = useI18n();
  const [passwordTarget, setPasswordTarget] = useState<WifiNetworkItem | null>(null);
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [autoConnect, setAutoConnect] = useState(true);
  const [confirmForget, setConfirmForget] = useState<string | null>(null);

  useEffect(() => {
    setPasswordInput("");
    setShowPassword(false);
    setAutoConnect(true);
  }, [passwordTarget?.ssid]);

  useEffect(() => {
    if (!wifiEnabled) {
      setPasswordTarget(null);
      setConfirmForget(null);
    }
  }, [wifiEnabled]);

  const savedTotal =
    (manager.connected ? 1 : 0) +
    manager.savedInRange.length +
    manager.savedOutOfRange.length;
  const pwdValid = passwordTarget
    ? isWifiPasswordValid(passwordTarget.securityKind, passwordInput)
    : false;
  const busyGlobal = manager.scanning || manager.isConnecting;

  const handleRequestConnect = (net: WifiNetworkItem) => {
    if (net.needsWindowsSettings) {
      onOpenWifiSettings();
      return;
    }
    if (net.requiresPassword) {
      setConfirmForget(null);
      setPasswordTarget(net);
      return;
    }
    void manager.connectNetwork({
      ssid: net.ssid,
      ssidHex: net.ssidHex,
      profileName: net.profileName || net.ssid,
      password: null,
      securityKind: net.securityKind,
      authAlgo: net.authAlgo,
      cipherAlgo: net.cipherAlgo,
      bssType: net.bssType,
      hasProfile: net.hasProfile,
      autoConnect: true,
    });
  };

  const handleSubmitPassword = async () => {
    if (!passwordTarget || !pwdValid) return;
    const target = passwordTarget;
    const ok = await manager.connectNetwork({
      ssid: target.ssid,
      ssidHex: target.ssidHex,
      profileName: target.ssid,
      password: passwordInput,
      securityKind: target.securityKind,
      authAlgo: target.authAlgo,
      cipherAlgo: target.cipherAlgo,
      bssType: target.bssType,
      hasProfile: false,
      autoConnect,
    });
    if (ok) {
      setPasswordTarget(null);
      setPasswordInput("");
    }
  };

  return (
    <div className="space-y-2">
      {/* Header con ritorno, toggle radio, scansione e Impostazioni Wi-Fi Windows */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onBack}
            aria-label={t("quickactions.wifi.back")}
            title={t("quickactions.wifi.back")}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-black/5 opacity-80 transition hover:bg-black/10 hover:opacity-100 dark:bg-white/8 dark:hover:bg-white/15 cursor-pointer"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              wifiEnabled ? "wdi-accent-bg" : "bg-zinc-400/50"
            }`}
          />
          <span className="truncate text-[11px] font-bold">Wi-Fi</span>
          <span className="truncate text-[10px] opacity-60">
            {!wifiAvailable
              ? t("quickactions.missing")
              : wifiEnabled
              ? t("settings.quickactions.on")
              : t("quickactions.off")}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={!wifiAvailable || toggleBusy}
            onClick={onToggleWifi}
            className={`rounded-lg px-2 py-1 text-[10px] font-bold transition disabled:opacity-40 cursor-pointer ${
              wifiEnabled
                ? "wdi-accent-solid"
                : "bg-black/6 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15"
            }`}
          >
            {wifiEnabled ? t("quickactions.off") : t("settings.quickactions.on")}
          </button>
          <button
            type="button"
            disabled={!wifiAvailable || !wifiEnabled || busyGlobal}
            onClick={() => void manager.refreshNetworks(true)}
            className="rounded-lg bg-black/5 px-2 py-1 text-[10px] font-semibold transition wdi-accent-row-hover disabled:opacity-40 dark:bg-white/8 cursor-pointer"
          >
            {manager.scanning ? t("quickactions.wifi.scanning") : t("quickactions.wifi.scan")}
          </button>
          <button
            type="button"
            onClick={onOpenWifiSettings}
            title={t("quickactions.wifi.openSettings")}
            aria-label={t("quickactions.wifi.openSettings")}
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-black/5 opacity-75 transition wdi-accent-row-hover hover:opacity-100 dark:bg-white/8 cursor-pointer"
          >
            <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 5h5v5M19 5l-9 9M10 7H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-3" />
            </svg>
          </button>
        </div>
      </div>

      {busyGlobal && (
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

      {/* Banner permesso Posizione Windows 11 (ERROR_ACCESS_DENIED) */}
      {manager.locationDenied && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-500/15 px-2.5 py-1.5 text-[10px]">
          <span className="min-w-0 flex-1 font-medium text-amber-900 dark:text-amber-100">
            {t("quickactions.wifi.locationHint")}
          </span>
          <button
            type="button"
            onClick={onOpenLocationSettings}
            className="shrink-0 rounded-lg bg-amber-600 px-2 py-0.5 font-bold text-white hover:bg-amber-500 cursor-pointer"
          >
            {t("quickactions.wifi.openLocation")}
          </button>
        </div>
      )}

      {/* Prompt password inline per reti protette non ancora salvate */}
      {passwordTarget && (
        <div className="space-y-1.5 rounded-xl bg-sky-500/12 px-2.5 py-2 text-[10px] dark:bg-sky-500/15">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-bold">
              {t("quickactions.wifi.passwordPromptTitle", { ssid: passwordTarget.ssid })}
            </span>
            <span className="shrink-0 rounded bg-black/8 px-1.5 py-0.5 text-[9px] font-bold dark:bg-white/12">
              {passwordTarget.securityLabel}
            </span>
          </div>

          <div className="relative flex items-center">
            <input
              type={showPassword ? "text" : "password"}
              autoFocus
              autoComplete="off"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && pwdValid && !manager.isConnecting) {
                  void handleSubmitPassword();
                } else if (e.key === "Escape") {
                  setPasswordTarget(null);
                }
              }}
              placeholder={t("quickactions.wifi.passwordPh")}
              className="h-7 w-full rounded-lg border border-transparent bg-white/85 pl-2 pr-8 text-[11px] font-medium outline-none wdi-accent-border-focus dark:bg-zinc-900/85"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={
                showPassword
                  ? t("quickactions.wifi.hidePassword")
                  : t("quickactions.wifi.showPassword")
              }
              title={
                showPassword
                  ? t("quickactions.wifi.hidePassword")
                  : t("quickactions.wifi.showPassword")
              }
              className="absolute right-1.5 flex h-5 w-5 items-center justify-center rounded opacity-65 hover:opacity-100 cursor-pointer"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                {showPassword ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A9.8 9.8 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.1 4.2M6.2 6.2C3.5 8.1 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 3.7-.7" />
                ) : (
                  <>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
                    <circle cx="12" cy="12" r="2.5" />
                  </>
                )}
              </svg>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-[9.5px] opacity-80 cursor-pointer">
              <input
                type="checkbox"
                checked={autoConnect}
                onChange={(e) => setAutoConnect(e.target.checked)}
                className="h-3 w-3 accent-sky-500"
              />
              <span>{t("quickactions.wifi.autoConnect")}</span>
            </label>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={!pwdValid || manager.isConnecting}
                onClick={() => void handleSubmitPassword()}
                className="rounded-lg wdi-accent-solid px-2.5 py-0.5 font-bold disabled:opacity-45 cursor-pointer"
              >
                {manager.isConnecting
                  ? t("quickactions.wifi.connecting")
                  : t("quickactions.wifi.connect")}
              </button>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                className="rounded-lg bg-black/10 px-2 py-0.5 font-semibold dark:bg-white/15 cursor-pointer"
              >
                {t("common.cancel")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Griglia 2 colonne: Connessa & Salvate | Disponibili */}
      <div className="grid grid-cols-[minmax(0,1fr)_2px_minmax(0,1fr)] items-stretch gap-2.5">
        {/* Colonna sinistra: Connessa e reti salvate */}
        <div className="flex min-w-0 flex-col">
          <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider opacity-65">
            <span>{t("quickactions.wifi.savedHeading")}</span>
            <span className="tabular-nums">{savedTotal}</span>
          </div>

          {savedTotal === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl bg-black/3 px-2 py-4 text-center text-[10px] opacity-65 dark:bg-white/4">
              {t("quickactions.wifi.noSaved")}
            </div>
          ) : (
            <div className="max-h-44 space-y-1 overflow-y-auto pr-0.5">
              {manager.connected && (
                <div className="flex items-center justify-between gap-1.5 rounded-lg wdi-accent-soft px-1.5 py-1.5">
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    <WifiSignalGlyph
                      signal={manager.connected.signalQuality}
                      connected
                      secured={manager.connected.isSecured}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[10.5px] font-bold leading-tight">
                        {manager.connected.ssid}
                      </div>
                      <div className="flex items-center gap-1 truncate text-[9px] opacity-75">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                        <span>{t("quickactions.wifi.connected")}</span>
                        <span className="tabular-nums">· {manager.connected.signalQuality}%</span>
                        <span>
                          ·{" "}
                          {formatWifiSecuritySummary(
                            manager.connected.securityLabel,
                            manager.connected.phyLabel
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={busyGlobal}
                      onClick={() => void manager.disconnect()}
                      className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-800 transition hover:bg-amber-500/30 disabled:opacity-45 dark:text-amber-200 cursor-pointer"
                    >
                      {t("quickactions.wifi.disconnect")}
                    </button>
                  </div>
                </div>
              )}

              {manager.savedInRange.map((net) => {
                const isBusy = manager.busyKey === buildWifiConnectKey(net.ssid);
                const profName = net.profileName || net.ssid;
                return (
                  <div
                    key={`saved-${net.ssid}`}
                    className="flex items-center justify-between gap-1.5 rounded-lg bg-black/3 px-1.5 py-1.5 dark:bg-white/4"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <WifiSignalGlyph
                        signal={net.signalQuality}
                        secured={net.isSecured}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[10.5px] font-semibold leading-tight">
                          {net.ssid}
                        </div>
                        <div className="truncate text-[9px] opacity-65 tabular-nums">
                          {net.signalQuality}% ·{" "}
                          {formatWifiSecuritySummary(net.securityLabel, net.phyLabel)}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        disabled={busyGlobal || !wifiEnabled}
                        onClick={() => handleRequestConnect(net)}
                        className="rounded-md wdi-accent-chip px-1.5 py-0.5 text-[9.5px] font-bold transition disabled:opacity-45 cursor-pointer"
                      >
                        {isBusy ? t("quickactions.wifi.connecting") : t("quickactions.wifi.connect")}
                      </button>
                      <button
                        type="button"
                        disabled={busyGlobal}
                        onClick={() => setConfirmForget(profName)}
                        title={t("quickactions.wifi.forget")}
                        aria-label={t("quickactions.wifi.forget")}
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

              {manager.savedOutOfRange.map((prof) => (
                <div
                  key={`oor-${prof.name}`}
                  className="flex items-center justify-between gap-1.5 rounded-lg bg-black/2 px-1.5 py-1 opacity-75 dark:bg-white/3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[10px] font-medium leading-tight">
                      {prof.name}
                    </div>
                    <div className="truncate text-[9px] opacity-60">
                      {t("quickactions.wifi.outOfRange")}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyGlobal}
                    onClick={() => setConfirmForget(prof.name)}
                    title={t("quickactions.wifi.forget")}
                    aria-label={t("quickactions.wifi.forget")}
                    className="shrink-0 rounded-md p-1 text-rose-600 opacity-75 transition hover:bg-rose-500/15 hover:opacity-100 disabled:opacity-40 dark:text-rose-400 cursor-pointer"
                  >
                    <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <EtchedDivider orientation="vertical" />

        {/* Colonna destra: Reti disponibili */}
        <div className="flex min-w-0 flex-col">
          <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider opacity-65">
            <span>{t("quickactions.wifi.availableHeading")}</span>
            <span className="tabular-nums">{manager.available.length}</span>
          </div>

          {!wifiEnabled ? (
            <div className="flex flex-1 items-center justify-center rounded-xl bg-black/3 px-2 py-4 text-center text-[10px] opacity-65 dark:bg-white/4">
              {t("quickactions.wifi.turnOnToScan")}
            </div>
          ) : manager.available.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl bg-black/3 px-2 py-4 text-center text-[10px] opacity-65 dark:bg-white/4">
              {manager.scanning
                ? t("quickactions.wifi.scanningHint")
                : t("quickactions.wifi.noAvailable")}
            </div>
          ) : (
            <div className="max-h-44 space-y-1 overflow-y-auto pr-0.5">
              {manager.available.map((net) => {
                const isBusy = manager.busyKey === buildWifiConnectKey(net.ssid);
                return (
                  <div
                    key={`avail-${net.ssid}`}
                    className="flex items-center justify-between gap-1.5 rounded-lg bg-black/3 px-1.5 py-1.5 dark:bg-white/4"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <WifiSignalGlyph
                        signal={net.signalQuality}
                        secured={net.isSecured}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[10.5px] font-semibold leading-tight">
                          {net.ssid}
                        </div>
                        <div className="truncate text-[9px] opacity-60 tabular-nums">
                          {net.signalQuality}% ·{" "}
                          {formatWifiSecuritySummary(net.securityLabel, net.phyLabel)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busyGlobal || (!net.connectable && !net.needsWindowsSettings)}
                      onClick={() => handleRequestConnect(net)}
                      className="shrink-0 rounded-md wdi-accent-solid px-1.5 py-0.5 text-[9.5px] font-bold transition disabled:opacity-45 cursor-pointer"
                    >
                      {net.needsWindowsSettings
                        ? t("quickactions.wifi.settingsBtn")
                        : isBusy
                        ? t("quickactions.wifi.connecting")
                        : t("quickactions.wifi.connect")}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Conferma inline rimozione profilo salvato */}
      {confirmForget && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-500/15 px-2.5 py-1.5 text-[10px]">
          <span className="truncate font-semibold">
            {t("quickactions.wifi.confirmForget", { name: confirmForget })}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                const name = confirmForget;
                setConfirmForget(null);
                void manager.forgetProfile(name);
              }}
              className="rounded-lg bg-amber-600 px-2 py-0.5 font-bold text-white hover:bg-amber-500 cursor-pointer"
            >
              {t("quickactions.confirmBtn")}
            </button>
            <button
              type="button"
              onClick={() => setConfirmForget(null)}
              className="rounded-lg bg-black/10 px-2 py-0.5 font-semibold dark:bg-white/15 cursor-pointer"
            >
              {t("common.cancel")}
            </button>
          </div>
        </div>
      )}

      {manager.wifiError && (
        <div className="line-clamp-2 text-[10px] text-rose-500">
          {manager.wifiError}
        </div>
      )}
      {!manager.wifiError && manager.wifiNotice && (
        <div className="line-clamp-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
          {manager.wifiNotice}
        </div>
      )}
    </div>
  );
};
