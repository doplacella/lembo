import { useState, type ChangeEvent } from "react";
import { useI18n } from "../../../i18n";
import { LOCALE_CHANGE_EVENT } from "../../../i18n/i18nCore";
import { savePrefJson } from "../../../utils/preferences";
import {
  applyBackupLocalStorage,
  exportSettingsBackupJson,
  isValidSettingsBackupPayload,
} from "../settingsWindowHelpers";
import type { BackupRestoreSummary } from "./useSettingsPrefsState";

interface UseSettingsBackupParams {
  activeMonitorId: string;
  startInUltraCompact: boolean;
  hideInFullscreen: boolean;
  globalHotkeysEnabled: boolean;
  restoreAllFromBackup: () => BackupRestoreSummary;
  setCity: (city: string | null) => void;
  syncSharedDriveFilter: (
    includeSharedDrives: boolean,
    enabledSharedDriveIds: string[] | null
  ) => void;
  setPingTarget: (host: string) => void;
  setStartInUltraCompact: (enabled: boolean) => void;
  setHideInFullscreen: (enabled: boolean) => void;
  setGlobalHotkeys: (enabled: boolean) => void;
}

export function useSettingsBackup({
  activeMonitorId,
  startInUltraCompact,
  hideInFullscreen,
  globalHotkeysEnabled,
  restoreAllFromBackup,
  setCity,
  syncSharedDriveFilter,
  setPingTarget,
  setStartInUltraCompact,
  setHideInFullscreen,
  setGlobalHotkeys,
}: UseSettingsBackupParams) {
  const { t } = useI18n();
  const [backupStatus, setBackupStatus] = useState<string | null>(null);

  const handleExportBackup = async () => {
    try {
      await exportSettingsBackupJson({
        activeMonitorId,
        startInUltraCompact,
        hideInFullscreen,
        globalHotkeysEnabled,
      });
      setBackupStatus(t("settings.backup.exported"));
    } catch (err) {
      setBackupStatus(t("settings.backup.exportError", { error: String(err) }));
    }
  };

  const handleImportBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!isValidSettingsBackupPayload(parsed)) {
        setBackupStatus(t("settings.backup.invalid"));
        return;
      }
      applyBackupLocalStorage(parsed.localStorage);
      const {
        importedWeather,
        nextIncludeShared,
        nextEnabledSharedIds,
        importedNetwork,
      } = restoreAllFromBackup();

      setCity(importedWeather.city.trim() || null);
      syncSharedDriveFilter(nextIncludeShared, nextEnabledSharedIds);
      if (importedNetwork.pingHost.trim()) {
        setPingTarget(importedNetwork.pingHost.trim());
      }

      if (parsed.system && typeof parsed.system === "object") {
        if (typeof parsed.system.startInUltraCompact === "boolean") {
          setStartInUltraCompact(parsed.system.startInUltraCompact);
        }
        if (typeof parsed.system.hideInFullscreen === "boolean") {
          setHideInFullscreen(parsed.system.hideInFullscreen);
        }
        if (typeof parsed.system.globalHotkeysEnabled === "boolean") {
          setGlobalHotkeys(parsed.system.globalHotkeysEnabled);
        }
      }

      savePrefJson("wdi_backup_restored", Date.now());
      window.dispatchEvent(new Event(LOCALE_CHANGE_EVENT));
      setBackupStatus(t("settings.backup.restored"));
    } catch (err) {
      setBackupStatus(t("settings.backup.importError", { error: String(err) }));
    }
  };

  return { backupStatus, handleExportBackup, handleImportBackup };
}
