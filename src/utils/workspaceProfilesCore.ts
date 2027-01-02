import type {
  CompactIndicatorsPreferences,
  DashboardProfile,
  PluginConfig,
} from "../types/plugins";
import type { PanelLayoutsState } from "./panelLayoutCore";

export type WorkspaceProfileId = DashboardProfile;

export const WORKSPACE_PROFILES_STORAGE_KEY = "wdi_workspace_profiles_v1";
export const WORKSPACE_PROFILES_VERSION = 1 as const;

export interface WorkspaceProfilePluginEntry {
  id: string;
  enabled: boolean;
}

export interface WorkspaceProfileSnapshot {
  panelLayouts: PanelLayoutsState;
  plugins: WorkspaceProfilePluginEntry[];
  compactIndicators: CompactIndicatorsPreferences;
  updatedAtMs: number;
}

export interface WorkspaceProfilesStore {
  version: 1;
  activeProfile: WorkspaceProfileId;
  profiles: Partial<Record<WorkspaceProfileId, WorkspaceProfileSnapshot>>;
}

export interface SwitchWorkspaceProfileResult {
  store: WorkspaceProfilesStore;
  targetSnapshot: WorkspaceProfileSnapshot;
  createdFresh: boolean;
}

const WORK_PLUGIN_ORDER: readonly WorkspaceProfilePluginEntry[] = [
  { id: "dashboard", enabled: true },
  { id: "spotlight", enabled: true },
  { id: "calendar", enabled: true },
  { id: "drive", enabled: true },
  { id: "notes", enabled: true },
  { id: "meetings", enabled: true },
  { id: "clipboard", enabled: true },
  { id: "filetools", enabled: true },
  { id: "translator", enabled: true },
  { id: "quickactions", enabled: true },
  { id: "sysmon", enabled: true },
  { id: "whatsapp", enabled: true },
  { id: "weather", enabled: true },
  { id: "volume", enabled: true },
  { id: "media", enabled: true },
  { id: "screenshot", enabled: true },
  { id: "news", enabled: true },
  { id: "support", enabled: false },
];

const PERSONAL_PLUGIN_ORDER: readonly WorkspaceProfilePluginEntry[] = [
  { id: "dashboard", enabled: true },
  { id: "media", enabled: true },
  { id: "whatsapp", enabled: true },
  { id: "weather", enabled: true },
  { id: "screenshot", enabled: true },
  { id: "news", enabled: true },
  { id: "notes", enabled: true },
  { id: "spotlight", enabled: true },
  { id: "volume", enabled: true },
  { id: "clipboard", enabled: true },
  { id: "calendar", enabled: true },
  { id: "drive", enabled: true },
  { id: "quickactions", enabled: true },
  { id: "sysmon", enabled: true },
  { id: "translator", enabled: true },
  { id: "filetools", enabled: true },
  { id: "meetings", enabled: false },
  { id: "support", enabled: false },
];

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function isWorkspaceProfileId(value: unknown): value is WorkspaceProfileId {
  return value === "work" || value === "personal";
}

export function getOppositeWorkspaceProfile(
  profile: WorkspaceProfileId
): WorkspaceProfileId {
  return profile === "work" ? "personal" : "work";
}

export function cloneWorkspaceProfileSnapshot(
  snapshot: WorkspaceProfileSnapshot
): WorkspaceProfileSnapshot {
  return {
    panelLayouts: JSON.parse(JSON.stringify(snapshot.panelLayouts)) as PanelLayoutsState,
    plugins: snapshot.plugins.map((p) => ({ id: p.id, enabled: p.enabled })),
    compactIndicators: JSON.parse(
      JSON.stringify(snapshot.compactIndicators)
    ) as CompactIndicatorsPreferences,
    updatedAtMs:
      typeof snapshot.updatedAtMs === "number" && Number.isFinite(snapshot.updatedAtMs)
        ? Math.floor(snapshot.updatedAtMs)
        : 0,
  };
}

export function cloneWorkspaceProfilesStore(
  store: WorkspaceProfilesStore
): WorkspaceProfilesStore {
  const profiles: Partial<Record<WorkspaceProfileId, WorkspaceProfileSnapshot>> = {};
  if (store.profiles.work) {
    profiles.work = cloneWorkspaceProfileSnapshot(store.profiles.work);
  }
  if (store.profiles.personal) {
    profiles.personal = cloneWorkspaceProfileSnapshot(store.profiles.personal);
  }
  return {
    version: WORKSPACE_PROFILES_VERSION,
    activeProfile: store.activeProfile,
    profiles,
  };
}

export function createEmptyWorkspaceProfilesStore(
  activeProfile: WorkspaceProfileId = "work"
): WorkspaceProfilesStore {
  return {
    version: WORKSPACE_PROFILES_VERSION,
    activeProfile,
    profiles: {},
  };
}

export function toProfilePluginEntries(
  plugins: readonly Pick<PluginConfig, "id" | "enabled">[]
): WorkspaceProfilePluginEntry[] {
  const seen = new Set<string>();
  const out: WorkspaceProfilePluginEntry[] = [];
  for (const entry of plugins) {
    if (!entry || typeof entry.id !== "string" || seen.has(entry.id)) continue;
    seen.add(entry.id);
    out.push({ id: entry.id, enabled: Boolean(entry.enabled) });
  }
  return out;
}

/**
 * Applica ordine e stati attivo/disattivo salvati nel profilo alla lista plugin
 * corrente, preservando etichette esistenti e accodando eventuali plugin nuovi.
 */
export function applyPluginEntriesToCurrent(
  savedEntries: readonly WorkspaceProfilePluginEntry[] | undefined,
  currentPlugins: readonly PluginConfig[]
): PluginConfig[] {
  if (!Array.isArray(savedEntries) || savedEntries.length === 0) {
    return currentPlugins.map((p) => ({ ...p }));
  }
  const byId = new Map<string, PluginConfig>();
  for (const p of currentPlugins) {
    byId.set(p.id, p);
  }
  const used = new Set<string>();
  const out: PluginConfig[] = [];

  for (const entry of savedEntries) {
    if (!entry || typeof entry.id !== "string" || used.has(entry.id)) continue;
    const match = byId.get(entry.id);
    if (!match) continue;
    used.add(entry.id);
    out.push({ ...match, enabled: Boolean(entry.enabled) });
  }
  for (const p of currentPlugins) {
    if (!used.has(p.id)) {
      used.add(p.id);
      out.push({ ...p });
    }
  }
  return out;
}

function sanitizeCustomPillLayoutField(
  raw: unknown
): CompactIndicatorsPreferences["customPillLayout"] {
  if (raw === null || raw === undefined) return null;
  if (!isPlainRecord(raw)) return null;
  if (!Array.isArray(raw.left) && !Array.isArray(raw.right)) return null;
  const seen = new Set<string>();
  const left: string[] = [];
  const right: string[] = [];
  for (const id of Array.isArray(raw.left) ? raw.left : []) {
    if (typeof id === "string" && id.length > 0 && !seen.has(id)) {
      seen.add(id);
      left.push(id);
    }
  }
  for (const id of Array.isArray(raw.right) ? raw.right : []) {
    if (typeof id === "string" && id.length > 0 && !seen.has(id)) {
      seen.add(id);
      right.push(id);
    }
  }
  if (left.length === 0 && right.length === 0) return null;
  return { left, right } as CompactIndicatorsPreferences["customPillLayout"];
}

export function sanitizeCompactIndicatorsSnapshot(
  raw: unknown,
  fallback: CompactIndicatorsPreferences
): CompactIndicatorsPreferences {
  if (!isPlainRecord(raw)) {
    return JSON.parse(JSON.stringify(fallback)) as CompactIndicatorsPreferences;
  }
  const boolOr = (key: keyof CompactIndicatorsPreferences, fb: boolean | undefined) =>
    typeof raw[key] === "boolean" ? (raw[key] as boolean) : fb;
  const next: CompactIndicatorsPreferences = {
    enabled: boolOr("enabled", fallback.enabled) ?? true,
    showPrivacyLeds: boolOr("showPrivacyLeds", fallback.showPrivacyLeds) ?? true,
    showMedia: boolOr("showMedia", fallback.showMedia) ?? true,
    showPomodoro: boolOr("showPomodoro", fallback.showPomodoro) ?? true,
    showWeather: boolOr("showWeather", fallback.showWeather) ?? true,
    showUnreadMail: boolOr("showUnreadMail", fallback.showUnreadMail ?? true),
    showWhatsApp: boolOr("showWhatsApp", fallback.showWhatsApp ?? false),
    showCalendarEvent: boolOr("showCalendarEvent", fallback.showCalendarEvent ?? false),
    showBattery: boolOr("showBattery", fallback.showBattery ?? false),
    showDownloads: boolOr("showDownloads", fallback.showDownloads ?? true),
    customPillLayout:
      "customPillLayout" in raw
        ? sanitizeCustomPillLayoutField(raw.customPillLayout)
        : fallback.customPillLayout ?? null,
  };
  return next;
}

function sanitizePluginEntries(raw: unknown): WorkspaceProfilePluginEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: WorkspaceProfilePluginEntry[] = [];
  for (const entry of raw) {
    if (
      isPlainRecord(entry) &&
      typeof entry.id === "string" &&
      entry.id.length > 0 &&
      typeof entry.enabled === "boolean" &&
      !seen.has(entry.id)
    ) {
      seen.add(entry.id);
      out.push({ id: entry.id, enabled: entry.enabled });
    }
  }
  return out;
}

export function sanitizeWorkspaceProfileSnapshot(
  raw: unknown,
  sanitizePanelLayouts: (rawLayouts: unknown) => PanelLayoutsState,
  fallbackCompact: CompactIndicatorsPreferences
): WorkspaceProfileSnapshot | null {
  if (!isPlainRecord(raw)) return null;
  if (!("panelLayouts" in raw) && !("plugins" in raw) && !("compactIndicators" in raw)) {
    return null;
  }
  return {
    panelLayouts: sanitizePanelLayouts(raw.panelLayouts),
    plugins: sanitizePluginEntries(raw.plugins),
    compactIndicators: sanitizeCompactIndicatorsSnapshot(
      raw.compactIndicators,
      fallbackCompact
    ),
    updatedAtMs:
      typeof raw.updatedAtMs === "number" && Number.isFinite(raw.updatedAtMs)
        ? Math.floor(raw.updatedAtMs)
        : 0,
  };
}

export function sanitizeWorkspaceProfilesStore(
  raw: unknown,
  fallbackActive: WorkspaceProfileId,
  sanitizePanelLayouts: (rawLayouts: unknown) => PanelLayoutsState,
  fallbackCompact: CompactIndicatorsPreferences
): WorkspaceProfilesStore {
  if (!isPlainRecord(raw)) {
    return createEmptyWorkspaceProfilesStore(fallbackActive);
  }
  const activeProfile: WorkspaceProfileId = isWorkspaceProfileId(raw.activeProfile)
    ? raw.activeProfile
    : fallbackActive;
  const profiles: Partial<Record<WorkspaceProfileId, WorkspaceProfileSnapshot>> = {};
  if (isPlainRecord(raw.profiles)) {
    const work = sanitizeWorkspaceProfileSnapshot(
      raw.profiles.work,
      sanitizePanelLayouts,
      fallbackCompact
    );
    if (work) profiles.work = work;
    const personal = sanitizeWorkspaceProfileSnapshot(
      raw.profiles.personal,
      sanitizePanelLayouts,
      fallbackCompact
    );
    if (personal) profiles.personal = personal;
  }
  return {
    version: WORKSPACE_PROFILES_VERSION,
    activeProfile,
    profiles,
  };
}

export function parseWorkspaceProfilesJson(
  rawJson: string | null | undefined,
  fallbackActive: WorkspaceProfileId,
  sanitizePanelLayouts: (rawLayouts: unknown) => PanelLayoutsState,
  fallbackCompact: CompactIndicatorsPreferences
): WorkspaceProfilesStore {
  if (!rawJson) {
    return createEmptyWorkspaceProfilesStore(fallbackActive);
  }
  try {
    const parsed: unknown = JSON.parse(rawJson);
    return sanitizeWorkspaceProfilesStore(
      parsed,
      fallbackActive,
      sanitizePanelLayouts,
      fallbackCompact
    );
  } catch {
    return createEmptyWorkspaceProfilesStore(fallbackActive);
  }
}

export function serializeWorkspaceProfilesStore(
  store: WorkspaceProfilesStore
): string {
  return JSON.stringify(store);
}

export function saveSnapshotIntoStore(
  store: WorkspaceProfilesStore,
  profileId: WorkspaceProfileId,
  snapshot: WorkspaceProfileSnapshot,
  nowMs: number = Date.now()
): WorkspaceProfilesStore {
  const next = cloneWorkspaceProfilesStore(store);
  next.profiles[profileId] = {
    ...cloneWorkspaceProfileSnapshot(snapshot),
    updatedAtMs: Math.floor(nowMs),
  };
  return next;
}

/**
 * Salva lo stato live corrente nel profilo uscente `fromProfile` e restituisce lo
 * snapshot da applicare per `toProfile`. Se `toProfile` non esiste ancora, clona
 * lo stato corrente come base iniziale così il primo cambio non cancella nulla.
 */
export function switchProfileInStore(
  store: WorkspaceProfilesStore,
  fromProfile: WorkspaceProfileId,
  toProfile: WorkspaceProfileId,
  currentLiveSnapshot: WorkspaceProfileSnapshot,
  nowMs: number = Date.now()
): SwitchWorkspaceProfileResult {
  const ts = Math.floor(nowMs);
  const next = saveSnapshotIntoStore(store, fromProfile, currentLiveSnapshot, ts);
  next.activeProfile = toProfile;

  const existingTarget = next.profiles[toProfile];
  if (existingTarget) {
    return {
      store: next,
      targetSnapshot: cloneWorkspaceProfileSnapshot(existingTarget),
      createdFresh: false,
    };
  }

  const seeded: WorkspaceProfileSnapshot = {
    ...cloneWorkspaceProfileSnapshot(currentLiveSnapshot),
    updatedAtMs: ts,
  };
  next.profiles[toProfile] = cloneWorkspaceProfileSnapshot(seeded);
  return {
    store: next,
    targetSnapshot: seeded,
    createdFresh: true,
  };
}

export function copyProfileInStore(
  store: WorkspaceProfilesStore,
  fromProfile: WorkspaceProfileId,
  toProfile: WorkspaceProfileId,
  currentLiveSnapshot: WorkspaceProfileSnapshot,
  nowMs: number = Date.now()
): WorkspaceProfilesStore {
  const ts = Math.floor(nowMs);
  let next = saveSnapshotIntoStore(store, fromProfile, currentLiveSnapshot, ts);
  next = saveSnapshotIntoStore(next, toProfile, currentLiveSnapshot, ts);
  return next;
}

/**
 * Preset consigliato opzionale per i profili Lavoro e Personale (applicato solo
 * su clic esplicito dell'utente, mai automaticamente all'avvio).
 */
export function buildRecommendedProfilePreset(
  profileId: WorkspaceProfileId,
  nowMs: number = Date.now()
): WorkspaceProfileSnapshot {
  if (profileId === "work") {
    return {
      panelLayouts: {
        version: 2,
        gapPx: 6,
        widthMode: "dynamic",
        emptyPolicy: "collapse",
        panels: [
          {
            id: "focus",
            title: "Focus",
            icon: "layers",
            cols: 6,
            rows: 2,
            items: [
              { id: "notes", col: 0, row: 0, colSpan: 2, rowSpan: 2 },
              { id: "pomodoro", col: 2, row: 0, colSpan: 2, rowSpan: 2 },
              { id: "calendar", col: 4, row: 0, colSpan: 2, rowSpan: 1 },
              { id: "clock", col: 4, row: 1, colSpan: 1, rowSpan: 1 },
              { id: "quicktoggles", col: 5, row: 1, colSpan: 1, rowSpan: 1 },
            ],
          },
        ],
      },
      plugins: WORK_PLUGIN_ORDER.map((p) => ({ ...p })),
      compactIndicators: {
        enabled: true,
        showPrivacyLeds: true,
        showMedia: true,
        showPomodoro: true,
        showWeather: true,
        showUnreadMail: true,
        showWhatsApp: false,
        showCalendarEvent: true,
        showBattery: false,
        showDownloads: true,
        customPillLayout: null,
      },
      updatedAtMs: Math.floor(nowMs),
    };
  }

  return {
    panelLayouts: {
      version: 2,
      gapPx: 6,
      widthMode: "dynamic",
      emptyPolicy: "collapse",
      panels: [
        {
          id: "focus",
          title: "Focus",
          icon: "layers",
          cols: 6,
          rows: 2,
          items: [
            { id: "media", col: 0, row: 0, colSpan: 2, rowSpan: 1 },
            { id: "weather", col: 2, row: 0, colSpan: 2, rowSpan: 1 },
            { id: "messages", col: 4, row: 0, colSpan: 2, rowSpan: 2 },
            { id: "webradio", col: 0, row: 1, colSpan: 2, rowSpan: 1 },
            { id: "launcher", col: 2, row: 1, colSpan: 2, rowSpan: 1 },
          ],
        },
      ],
    },
    plugins: PERSONAL_PLUGIN_ORDER.map((p) => ({ ...p })),
    compactIndicators: {
      enabled: true,
      showPrivacyLeds: true,
      showMedia: true,
      showPomodoro: false,
      showWeather: true,
      showUnreadMail: false,
      showWhatsApp: true,
      showCalendarEvent: false,
      showBattery: true,
      showDownloads: true,
      customPillLayout: null,
    },
    updatedAtMs: Math.floor(nowMs),
  };
}
