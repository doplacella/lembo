import { getVersion } from "@tauri-apps/api/app";
import type { SettingsSection } from "./shared";

export const HIDE_GOOGLE_AVATAR_KEY = "wdi_hide_google_avatar_v1";

export function resolveInitialSettingsSection(): SettingsSection {
  try {
    const sec = new URLSearchParams(window.location.search).get("section");
    if (sec === "general") return "bar";
    if (sec === "drive:google") return "drive";
    if (sec === "dropshelf") return "clipboard";
    if (sec === "pomodoro") return "notes";
    if (sec === "network" || sec === "battery") return "sysmon";
    if (sec) return sec as SettingsSection;
  } catch {
    // Fallback
  }
  return "bar";
}

export function readHideGoogleAvatar(): boolean {
  try {
    return localStorage.getItem(HIDE_GOOGLE_AVATAR_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeHideGoogleAvatar(hidden: boolean): void {
  try {
    localStorage.setItem(HIDE_GOOGLE_AVATAR_KEY, hidden ? "1" : "0");
  } catch {
    // Ignora errori storage in contesti protetti
  }
}

export interface SettingsBackupSystemState {
  activeMonitorId?: string | null;
  startInUltraCompact?: boolean;
  hideInFullscreen?: boolean;
  globalHotkeysEnabled?: boolean;
}

export interface SettingsBackupPayload {
  app: string;
  version: string;
  exportedAt: string;
  localStorage: Record<string, string>;
  system: SettingsBackupSystemState;
}

export function collectWdiLocalStorage(): Record<string, string> {
  const localDump: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith("wdi_")) {
      const val = localStorage.getItem(key);
      if (val !== null) localDump[key] = val;
    }
  }
  return localDump;
}

export function isValidSettingsBackupPayload(
  parsed: unknown
): parsed is {
  app: string;
  localStorage: Record<string, unknown>;
  system?: Record<string, unknown>;
} {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return false;
  }
  const obj = parsed as Record<string, unknown>;
  return (
    (obj.app === "Lembo" || obj.app === "WinDynamicIsland") &&
    Boolean(obj.localStorage) &&
    typeof obj.localStorage === "object" &&
    !Array.isArray(obj.localStorage)
  );
}

export function applyBackupLocalStorage(
  localDump: Record<string, unknown>
): void {
  for (const [k, v] of Object.entries(localDump)) {
    if (k.startsWith("wdi_") && typeof v === "string") {
      localStorage.setItem(k, v);
    }
  }
}

export async function exportSettingsBackupJson(
  system: SettingsBackupSystemState
): Promise<void> {
  let appVersion = "0.77.4";
  try {
    const runtimeVer = await getVersion();
    if (runtimeVer && runtimeVer.trim()) {
      appVersion = runtimeVer.trim();
    }
  } catch {
    // Fallback alla versione del build corrente
  }
  const payload: SettingsBackupPayload = {
    app: "Lembo",
    version: appVersion,
    exportedAt: new Date().toISOString(),
    localStorage: collectWdiLocalStorage(),
    system,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const dateTag = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `lembo-backup-${dateTag}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
