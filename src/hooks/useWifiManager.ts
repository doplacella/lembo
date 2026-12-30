import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { WifiConnectInput, WifiManagerPayload } from "../types/plugins";

const EMPTY_WIFI_STATE: WifiManagerPayload = {
  adapterAvailable: false,
  adapterName: null,
  scanning: false,
  connected: null,
  savedInRange: [],
  available: [],
  savedOutOfRange: [],
  locationDenied: false,
  lastError: null,
  lastNotice: null,
};

export function useWifiManager(active: boolean) {
  const [state, setState] = useState<WifiManagerPayload>(EMPTY_WIFI_STATE);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [wifiError, setWifiError] = useState<string | null>(null);
  const [wifiNotice, setWifiNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;

    let cancelled = false;
    let unlisten: (() => void) | undefined;

    invoke<WifiManagerPayload>("wifi_get_state")
      .then((res) => {
        if (!cancelled && res) setState(res);
      })
      .catch(() => {});

    listen<WifiManagerPayload>("wifi:networks-update", (event) => {
      if (!cancelled && event.payload) {
        setState(event.payload);
      }
    })
      .then((fn) => {
        if (cancelled) {
          fn();
        } else {
          unlisten = fn;
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (unlisten) unlisten();
      invoke("wifi_clear_transient_state").catch(() => {});
    };
  }, [active]);

  const refreshNetworks = useCallback(async (triggerScan = true) => {
    try {
      setWifiError(null);
      setWifiNotice(null);
      const next = await invoke<WifiManagerPayload>("wifi_refresh_networks", {
        triggerScan,
      });
      if (next) setState(next);
    } catch (err) {
      setWifiError(typeof err === "string" ? err : String(err));
    }
  }, []);

  const connectNetwork = useCallback(
    async (input: WifiConnectInput): Promise<boolean> => {
      try {
        setBusyKey(`ssid:${input.ssid}`);
        setIsConnecting(true);
        setWifiError(null);
        setWifiNotice(null);
        const next = await invoke<WifiManagerPayload>("wifi_connect_network", {
          input,
        });
        if (next) {
          setState(next);
          if (next.lastNotice) setWifiNotice(next.lastNotice);
        }
        return true;
      } catch (err) {
        setWifiError(typeof err === "string" ? err : String(err));
        return false;
      } finally {
        setBusyKey(null);
        setIsConnecting(false);
      }
    },
    []
  );

  const disconnect = useCallback(async () => {
    try {
      setBusyKey("disconnect");
      setIsConnecting(true);
      setWifiError(null);
      setWifiNotice(null);
      const next = await invoke<WifiManagerPayload>("wifi_disconnect");
      if (next) {
        setState(next);
        if (next.lastNotice) setWifiNotice(next.lastNotice);
      }
    } catch (err) {
      setWifiError(typeof err === "string" ? err : String(err));
    } finally {
      setBusyKey(null);
      setIsConnecting(false);
    }
  }, []);

  const forgetProfile = useCallback(async (profileName: string) => {
    try {
      setBusyKey(`forget:${profileName}`);
      setWifiError(null);
      setWifiNotice(null);
      const next = await invoke<WifiManagerPayload>("wifi_forget_profile", {
        profileName,
      });
      if (next) {
        setState(next);
        if (next.lastNotice) setWifiNotice(next.lastNotice);
      }
    } catch (err) {
      setWifiError(typeof err === "string" ? err : String(err));
    } finally {
      setBusyKey(null);
    }
  }, []);

  const clearTransientState = useCallback(() => {
    setWifiError(null);
    setWifiNotice(null);
    invoke("wifi_clear_transient_state").catch(() => {});
  }, []);

  return {
    ...state,
    busyKey,
    isConnecting,
    wifiError: wifiError ?? state.lastError,
    wifiNotice: wifiNotice ?? state.lastNotice,
    refreshNetworks,
    connectNetwork,
    disconnect,
    forgetProfile,
    clearTransientState,
  };
}
