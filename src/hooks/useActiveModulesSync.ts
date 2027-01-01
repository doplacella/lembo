import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  ALL_RUNTIME_CAPABILITY_IDS,
  type PanelLayout,
  computeActiveCapabilityIds,
  serializeActiveModulesKey,
} from "../utils/panelLayoutCore";

// Evita tentativi ripetuti se il backend Rust non espone ancora `sync_active_modules` (pre-Fase 4B)
let backendSyncUnsupported = false;
let lastSyncedKey = "";

export interface UseActiveModulesSyncParams {
  panels: readonly PanelLayout[];
  enabledBarPluginIds: readonly string[];
  activePluginId: string | null;
  activeCustomPanelId: string | null;
  isLocalMediaPlaying: boolean;
  isRadioPlaying: boolean;
  isSmtcPlaying: boolean;
}

export function useActiveModulesSync({
  panels,
  enabledBarPluginIds,
  activePluginId,
  activeCustomPanelId,
  isLocalMediaPlaying,
  isRadioPlaying,
  isSmtcPlaying,
}: UseActiveModulesSyncParams) {
  const [backendSyncActive, setBackendSyncActive] = useState<boolean>(false);

  const barIdsKey = enabledBarPluginIds.join(",");

  const activeIds = useMemo(
    () =>
      computeActiveCapabilityIds({
        panels,
        enabledBarPluginIds,
        activePluginId,
        activeCustomPanelId,
        isLocalMediaPlaying,
        isRadioPlaying,
        isSmtcPlaying,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      panels,
      barIdsKey,
      activePluginId,
      activeCustomPanelId,
      isLocalMediaPlaying,
      isRadioPlaying,
      isSmtcPlaying,
    ]
  );

  const activeKey = useMemo(
    () => serializeActiveModulesKey(activeIds),
    [activeIds]
  );

  useEffect(() => {
    if (backendSyncUnsupported || activeKey === lastSyncedKey) return;
    let cancelled = false;

    invoke("sync_active_modules", { active: activeIds })
      .then(() => {
        lastSyncedKey = activeKey;
        if (!cancelled) setBackendSyncActive(true);
      })
      .catch((err) => {
        const msg = String(err ?? "");
        if (/unknown command|not found|does not exist/i.test(msg)) {
          backendSyncUnsupported = true;
        }
        if (!cancelled) setBackendSyncActive(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeIds, activeKey]);

  return {
    activeIds,
    activeKey,
    activeCount: activeIds.length,
    totalCount: ALL_RUNTIME_CAPABILITY_IDS.length,
    backendSyncActive,
  };
}
