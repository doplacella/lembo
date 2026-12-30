import type {
  BluetoothBatteryDevice,
  BluetoothManagedDevice,
  BluetoothTransport,
} from "../types/plugins";

export function splitPairedBluetoothDevices(devices: readonly BluetoothManagedDevice[]): {
  connected: BluetoothManagedDevice[];
  disconnected: BluetoothManagedDevice[];
} {
  const connected: BluetoothManagedDevice[] = [];
  const disconnected: BluetoothManagedDevice[] = [];
  for (const dev of devices) {
    if (dev.isConnected) {
      connected.push(dev);
    } else {
      disconnected.push(dev);
    }
  }
  return { connected, disconnected };
}

export function matchBluetoothBatteryPercent(
  deviceName: string,
  batteryDevices?: readonly BluetoothBatteryDevice[]
): number | null {
  if (!batteryDevices || batteryDevices.length === 0) return null;
  const target = deviceName.trim().toLowerCase();
  if (!target) return null;

  for (const item of batteryDevices) {
    const candidate = item.name.trim().toLowerCase();
    if (candidate && candidate === target) {
      return Math.max(0, Math.min(100, Math.round(item.percent)));
    }
  }
  for (const item of batteryDevices) {
    const candidate = item.name.trim().toLowerCase();
    if (candidate && (candidate.includes(target) || target.includes(candidate))) {
      return Math.max(0, Math.min(100, Math.round(item.percent)));
    }
  }
  return null;
}

export function normalizePairingPin(raw: string): string {
  return raw.replace(/\s+/g, "").slice(0, 16);
}

export function isPairingPinValid(raw: string): boolean {
  const norm = normalizePairingPin(raw);
  return norm.length >= 1 && norm.length <= 16;
}

export function formatBtTransportBadge(transport: BluetoothTransport): string {
  return transport === "ble" ? "BLE" : "Classic";
}
