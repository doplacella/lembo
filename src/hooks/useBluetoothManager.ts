import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type {
  BluetoothManagerPayload,
  BluetoothPairingPrompt,
  BluetoothPairingResultPayload,
} from "../types/plugins";

const EMPTY_BT_STATE: BluetoothManagerPayload = {
  scanning: false,
  paired: [],
  discovered: [],
  activePairing: null,
  lastError: null,
};

export function useBluetoothManager(active: boolean) {
  const [state, setState] = useState<BluetoothManagerPayload>(EMPTY_BT_STATE);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [busyDeviceId, setBusyDeviceId] = useState<string | null>(null);
  const [pairingBusyId, setPairingBusyId] = useState<string | null>(null);
  const [btError, setBtError] = useState<string | null>(null);
  const [btNotice, setBtNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;

    let cancelled = false;
    const unlisteners: Array<() => void> = [];

    invoke<BluetoothManagerPayload>("bt_get_devices_state")
      .then((res) => {
        if (!cancelled && res) setState(res);
      })
      .catch(() => {});

    const register = async () => {
      const u1 = await listen<BluetoothManagerPayload>(
        "bt:devices-update",
        (event) => {
          if (!cancelled && event.payload) {
            setState(event.payload);
          }
        }
      );
      if (cancelled) {
        u1();
        return;
      }
      unlisteners.push(u1);

      const u2 = await listen<BluetoothPairingPrompt>(
        "bt:pairing-request",
        (event) => {
          if (!cancelled && event.payload) {
            setBtError(null);
            setState((prev) => ({ ...prev, activePairing: event.payload }));
          }
        }
      );
      if (cancelled) {
        u2();
        return;
      }
      unlisteners.push(u2);

      const u3 = await listen<BluetoothPairingResultPayload>(
        "bt:pairing-result",
        (event) => {
          if (!cancelled && event.payload) {
            setPairingBusyId(null);
            if (event.payload.success) {
              setBtError(null);
              setBtNotice(event.payload.message);
            } else {
              setBtNotice(null);
              setBtError(event.payload.message);
            }
          }
        }
      );
      if (cancelled) {
        u3();
        return;
      }
      unlisteners.push(u3);
    };

    register().catch(() => {});

    return () => {
      cancelled = true;
      for (const fn of unlisteners) {
        fn();
      }
      invoke("bt_stop_scan").catch(() => {});
      invoke("bt_cancel_custom_pairing").catch(() => {});
    };
  }, [active]);

  const refreshDevices = useCallback(async () => {
    try {
      setIsRefreshing(true);
      setBtError(null);
      const next = await invoke<BluetoothManagerPayload>("bt_refresh_devices");
      if (next) setState(next);
    } catch (err) {
      setBtError(typeof err === "string" ? err : String(err));
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const startScan = useCallback(async () => {
    try {
      setBtError(null);
      setBtNotice(null);
      const next = await invoke<BluetoothManagerPayload>("bt_start_scan");
      if (next) setState(next);
    } catch (err) {
      setBtError(typeof err === "string" ? err : String(err));
    }
  }, []);

  const stopScan = useCallback(async () => {
    try {
      const next = await invoke<BluetoothManagerPayload>("bt_stop_scan");
      if (next) setState(next);
    } catch {
      // Ignore stop error
    }
  }, []);

  const startPairing = useCallback(async (deviceId: string) => {
    try {
      setPairingBusyId(deviceId);
      setBtError(null);
      setBtNotice(null);
      await invoke<number>("bt_start_custom_pairing", { deviceId });
    } catch (err) {
      setPairingBusyId(null);
      setBtError(typeof err === "string" ? err : String(err));
    }
  }, []);

  const respondPairing = useCallback(
    async (requestId: number, accept: boolean, pin?: string) => {
      try {
        await invoke("bt_respond_custom_pairing", {
          requestId,
          accept,
          pin: pin ?? null,
        });
      } catch (err) {
        setBtError(typeof err === "string" ? err : String(err));
      }
    },
    []
  );

  const cancelPairing = useCallback(async () => {
    try {
      await invoke("bt_cancel_custom_pairing");
    } catch {
      // Ignore cancel error
    } finally {
      setPairingBusyId(null);
      setState((prev) => ({ ...prev, activePairing: null }));
    }
  }, []);

  const setDeviceConnected = useCallback(
    async (deviceId: string, addressHex: string, connect: boolean) => {
      try {
        setBusyDeviceId(deviceId);
        setBtError(null);
        setBtNotice(null);
        const next = await invoke<BluetoothManagerPayload>(
          "bt_set_device_connected",
          { addressHex, connect }
        );
        if (next) setState(next);
      } catch (err) {
        setBtError(typeof err === "string" ? err : String(err));
      } finally {
        setBusyDeviceId(null);
      }
    },
    []
  );

  const unpairDevice = useCallback(async (deviceId: string, addressHex: string) => {
    try {
      setBusyDeviceId(deviceId);
      setBtError(null);
      setBtNotice(null);
      const next = await invoke<BluetoothManagerPayload>("bt_unpair_device", {
        deviceId,
        addressHex,
      });
      if (next) setState(next);
    } catch (err) {
      setBtError(typeof err === "string" ? err : String(err));
    } finally {
      setBusyDeviceId(null);
    }
  }, []);

  return {
    ...state,
    isRefreshing,
    busyDeviceId,
    pairingBusyId,
    btError: btError ?? state.lastError,
    btNotice,
    refreshDevices,
    startScan,
    stopScan,
    startPairing,
    respondPairing,
    cancelPairing,
    setDeviceConnected,
    unpairDevice,
  };
}
