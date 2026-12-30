import { useEffect, type Dispatch, type SetStateAction } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { TranslatorConfigStatus } from "../../../types/plugins";
import type { SettingsSection } from "../shared";

interface UseSettingsEventsParams {
  setActiveSection: Dispatch<SetStateAction<SettingsSection>>;
  setFilesSubmenu: Dispatch<SetStateAction<"local" | "drive">>;
  setTranslatorConfig: Dispatch<SetStateAction<TranslatorConfigStatus | null>>;
  reloadPartialOnPrefsUpdated: () => void;
  refreshGoogle: () => void;
  refreshRecentFiles: () => void;
  refreshDetectedApps: () => void;
  refreshScreenshots: () => void;
  refreshSettings: () => void;
}

export function useSettingsEvents({
  setActiveSection,
  setFilesSubmenu,
  setTranslatorConfig,
  reloadPartialOnPrefsUpdated,
  refreshGoogle,
  refreshRecentFiles,
  refreshDetectedApps,
  refreshScreenshots,
  refreshSettings,
}: UseSettingsEventsParams) {
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    listen<string>("settings:select-section", (event) => {
      const rawTarget = event.payload || "bar";
      if (rawTarget === "drive:google") {
        setActiveSection("drive");
        setFilesSubmenu("drive");
        refreshGoogle();
      } else if (rawTarget === "general") {
        setActiveSection("bar");
      } else if (rawTarget === "dropshelf") {
        setActiveSection("clipboard");
      } else if (rawTarget === "pomodoro") {
        setActiveSection("notes");
      } else if (rawTarget === "network" || rawTarget === "battery") {
        setActiveSection("sysmon");
      } else {
        const target = rawTarget as SettingsSection;
        setActiveSection(target);
        if (target === "drive") {
          setFilesSubmenu("local");
          refreshRecentFiles();
        }
        if (target === "media") {
          refreshDetectedApps();
        }
        if (target === "screenshot") {
          refreshScreenshots();
        }
      }
      refreshSettings();
    }).then((fn) => {
      unlisten = fn;
    });

    let unlistenPrefs: (() => void) | undefined;
    listen("settings:prefs-updated", reloadPartialOnPrefsUpdated).then((fn) => {
      unlistenPrefs = fn;
    });

    invoke<TranslatorConfigStatus>("get_translator_config_status")
      .then(setTranslatorConfig)
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
      if (unlistenPrefs) unlistenPrefs();
    };
  }, [refreshDetectedApps, refreshRecentFiles, refreshScreenshots, refreshSettings]);

  const handleSelectSection = (sec: SettingsSection) => {
    setActiveSection(sec);
    if (sec === "drive") {
      refreshRecentFiles();
    }
    if (sec === "media") {
      refreshDetectedApps();
    }
    if (sec === "screenshot") {
      refreshScreenshots();
    }
    if (sec === "bar" || sec === "system" || sec === "automation") {
      refreshSettings();
    }
    if (sec === "translator") {
      invoke<TranslatorConfigStatus>("get_translator_config_status")
        .then(setTranslatorConfig)
        .catch(() => {});
    }
  };

  return { handleSelectSection };
}
