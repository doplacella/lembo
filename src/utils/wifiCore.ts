import type { WifiSecurityKind } from "../types/plugins";

export function clampSignalPercent(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export function signalBarsFromPercent(signalQuality: number): 0 | 1 | 2 | 3 | 4 {
  const pct = clampSignalPercent(signalQuality);
  if (pct <= 0) return 0;
  if (pct < 25) return 1;
  if (pct < 50) return 2;
  if (pct < 75) return 3;
  return 4;
}

export function isWifiPasswordValid(
  securityKind: WifiSecurityKind,
  password: string
): boolean {
  if (securityKind === "open" || securityKind === "owe") {
    return true;
  }
  if (securityKind === "enterprise") {
    return false;
  }
  if (securityKind === "wep") {
    const len = password.length;
    if (len === 5 || len === 13) return true;
    return /^[0-9a-fA-F]{10}$/.test(password) || /^[0-9a-fA-F]{26}$/.test(password);
  }
  if (/^[0-9a-fA-F]{64}$/.test(password)) {
    return true;
  }
  return password.length >= 8 && password.length <= 63;
}

export function formatWifiSecuritySummary(
  securityLabel: string,
  phyLabel?: string | null
): string {
  const cleanSec = securityLabel.trim();
  const cleanPhy = phyLabel?.trim() ?? "";
  if (cleanSec && cleanPhy) return `${cleanSec} · ${cleanPhy}`;
  return cleanSec || cleanPhy || "Wi-Fi";
}

export function buildWifiConnectKey(ssid: string): string {
  return `ssid:${ssid}`;
}
