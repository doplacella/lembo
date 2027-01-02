import type { CompactIndicatorsPreferences } from "../types/plugins";
import {
  PANEL_LAYOUTS_STORAGE_KEY,
  parsePanelLayoutsJson,
  sanitizePanelLayoutsState,
} from "./panelLayoutCore";
import {
  DEFAULT_COMPACT_INDICATORS_PREFS,
  PLUGIN_STORAGE_KEY,
  mergeSavedPlugins,
} from "./preferencesCore";
import {
  WORKSPACE_PROFILES_STORAGE_KEY,
  type WorkspaceProfileId,
  type WorkspaceProfilesStore,
  createEmptyWorkspaceProfilesStore,
  parseWorkspaceProfilesJson,
  saveSnapshotIntoStore,
  serializeWorkspaceProfilesStore,
  toProfilePluginEntries,
} from "./workspaceProfilesCore";

export const WORKSPACE_PROFILES_LOCAL_SYNC_EVENT = "wdi:prefs-local-sync";

function sanitizeLayoutsForProfile(raw: unknown) {
  return sanitizePanelLayoutsState(raw);
}

export function loadWorkspaceProfilesStore(
  fallbackActive: WorkspaceProfileId
): WorkspaceProfilesStore {
  try {
    const raw = localStorage.getItem(WORKSPACE_PROFILES_STORAGE_KEY);
    return parseWorkspaceProfilesJson(
      raw,
      fallbackActive,
      sanitizeLayoutsForProfile,
      DEFAULT_COMPACT_INDICATORS_PREFS
    );
  } catch {
    return createEmptyWorkspaceProfilesStore(fallbackActive);
  }
}

export function saveWorkspaceProfilesStore(store: WorkspaceProfilesStore): void {
  try {
    localStorage.setItem(
      WORKSPACE_PROFILES_STORAGE_KEY,
      serializeWorkspaceProfilesStore(store)
    );
  } catch {
    // Ignora errori quota/storage
  }
}

/**
 * Aggiorna lo snapshot `compactIndicators` del profilo attivo anche quando
 * l'utente modifica o riordina le pillole in modalità Ultra-compatta.
 */
export function updateStoredProfileCompactIndicators(
  profileId: WorkspaceProfileId,
  compactIndicators: CompactIndicatorsPreferences
): void {
  try {
    const store = loadWorkspaceProfilesStore(profileId);
    const existing = store.profiles[profileId];
    if (existing) {
      const next = saveSnapshotIntoStore(store, profileId, {
        ...existing,
        compactIndicators,
      });
      saveWorkspaceProfilesStore(next);
      return;
    }
    const rawLayouts = localStorage.getItem(PANEL_LAYOUTS_STORAGE_KEY);
    const rawPlugins = localStorage.getItem(PLUGIN_STORAGE_KEY);
    const parsedPlugins = rawPlugins
      ? mergeSavedPlugins(JSON.parse(rawPlugins) as unknown)
      : mergeSavedPlugins(null);
    const next = saveSnapshotIntoStore(store, profileId, {
      panelLayouts: parsePanelLayoutsJson(rawLayouts),
      plugins: toProfilePluginEntries(parsedPlugins),
      compactIndicators,
      updatedAtMs: Date.now(),
    });
    saveWorkspaceProfilesStore(next);
  } catch {
    // Ignora errori quota/storage
  }
}

export function dispatchLocalPrefsSync(): void {
  try {
    window.dispatchEvent(new Event(WORKSPACE_PROFILES_LOCAL_SYNC_EVENT));
  } catch {
    // Ignora fuori dal contesto browser
  }
}
