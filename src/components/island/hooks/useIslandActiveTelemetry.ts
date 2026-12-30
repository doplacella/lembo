import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { PluginId } from "../../../types/plugins";
import type { TelemetryTab } from "../../plugins/SystemTelemetryWidget";

interface UseIslandActiveTelemetryParams {
  activePlugin: PluginId | null;
  telemetryTab: TelemetryTab;
  dropShelfClearOnExit?: boolean;
  setDropShelfClearOnExit: (clear: boolean) => void;
  autoSyncIconsIfNeeded: () => void;
  setMetadataPanelActive: (active: boolean) => void;
  setLocalMediaTickActive: (active: boolean) => void;
}

export function useIslandActiveTelemetry({
  activePlugin,
  telemetryTab,
  dropShelfClearOnExit,
  setDropShelfClearOnExit,
  autoSyncIconsIfNeeded,
  setMetadataPanelActive,
  setLocalMediaTickActive,
}: UseIslandActiveTelemetryParams): void {
  // Attiva cattura spettro audio e telemetria dettagliata solo quando i rispettivi pannelli sono aperti
  useEffect(() => {
    if (activePlugin === "volume") {
      invoke("set_volume_spectrum_active", { active: true }).catch(() => {});
      return () => {
        invoke("set_volume_spectrum_active", { active: false }).catch(() => {});
      };
    }
  }, [activePlugin]);

  useEffect(() => {
    invoke("set_active_drop_target", {
      target:
        activePlugin === "filetools"
          ? "filetools"
          : activePlugin === "media"
          ? "media"
          : "dropshelf",
    }).catch(() => {});
  }, [activePlugin]);

  useEffect(() => {
    setDropShelfClearOnExit(Boolean(dropShelfClearOnExit));
  }, [dropShelfClearOnExit, setDropShelfClearOnExit]);

  useEffect(() => {
    if (activePlugin === "sysmon" && telemetryTab === "sysmon") {
      invoke("set_sysmon_detailed_active", { active: true }).catch(() => {});
      return () => {
        invoke("set_sysmon_detailed_active", { active: false }).catch(() => {});
      };
    }
  }, [activePlugin, telemetryTab]);

  useEffect(() => {
    if (activePlugin === "sysmon" && telemetryTab === "battery") {
      invoke("set_battery_detailed_active", { active: true }).catch(() => {});
      return () => {
        invoke("set_battery_detailed_active", { active: false }).catch(() => {});
      };
    }
  }, [activePlugin, telemetryTab]);

  useEffect(() => {
    if (activePlugin === "screenshot") {
      invoke("set_screenshot_detailed_active", { active: true }).catch(() => {});
      return () => {
        invoke("set_screenshot_detailed_active", { active: false }).catch(() => {});
      };
    }
  }, [activePlugin]);

  useEffect(() => {
    if (activePlugin === "drive") {
      invoke("set_recent_files_detailed_active", { active: true }).catch(() => {});
      return () => {
        invoke("set_recent_files_detailed_active", { active: false }).catch(() => {});
      };
    }
  }, [activePlugin]);

  useEffect(() => {
    if (activePlugin === "whatsapp") {
      invoke("set_whatsapp_detailed_active", { active: true }).catch(() => {});
      return () => {
        invoke("set_whatsapp_detailed_active", { active: false }).catch(() => {});
      };
    }
  }, [activePlugin]);

  useEffect(() => {
    if (activePlugin === "meetings") {
      invoke("set_meetings_detailed_active", { active: true }).catch(() => {});
      return () => {
        invoke("set_meetings_detailed_active", { active: false }).catch(() => {});
      };
    }
  }, [activePlugin]);

  useEffect(() => {
    const isMediaOpen = activePlugin === "media";
    setMetadataPanelActive(isMediaOpen);
    setLocalMediaTickActive(isMediaOpen);
    if (isMediaOpen) {
      autoSyncIconsIfNeeded();
    }
  }, [
    activePlugin,
    autoSyncIconsIfNeeded,
    setMetadataPanelActive,
    setLocalMediaTickActive,
  ]);

  useEffect(() => {
    if (activePlugin === "sysmon" && telemetryTab === "network") {
      invoke("set_network_detailed_active", { active: true }).catch(() => {});
      return () => {
        invoke("set_network_detailed_active", { active: false }).catch(() => {});
      };
    }
  }, [activePlugin, telemetryTab]);
}
