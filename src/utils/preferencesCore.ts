import { DEFAULT_NEWS_PREFS_VALUE } from "./newsCore";
import {
  AppearancePreferences,
  BarBehaviorPreferences,
  BatteryPreferences,
  CalendarPreferences,
  ClipboardPreferences,
  CompactIndicatorsPreferences,
  ContactsPreferences,
  DashboardPreferences,
  DrivePreferences,
  DropShelfPreferences,
  FileToolsPreferences,
  LiveActivityPreferences,
  MediaPreferences,
  NetworkPreferences,
  NewsPreferences,
  NotesPreferences,
  PluginConfig,
  PluginId,
  PluginPlacement,
  PomodoroPreferences,
  QuickActionsPreferences,
  RecentFilesPreferences,
  ScreenshotPreferences,
  SysMonPreferences,
  TranslatorPreferences,
  VolumePreferences,
  WeatherPreferences,
  WhatsAppPreferences,
} from "../types/plugins";

export const DEFAULT_PLUGINS: PluginConfig[] = [
  { id: "dashboard", label: "Dashboard", enabled: true, placement: "bar" },
  { id: "spotlight", label: "Spotlight", enabled: true, placement: "bar" },
  { id: "translator", label: "Traduttore", enabled: true, placement: "bar" },
  { id: "news", label: "News", enabled: true, placement: "bar" },
  { id: "media", label: "Media Player", enabled: true, placement: "bar" },
  { id: "volume", label: "Volume", enabled: true, placement: "bar" },
  { id: "meetings", label: "Riunioni", enabled: true, placement: "bar" },
  { id: "calendar", label: "Google Calendar", enabled: true, placement: "bar" },
  { id: "drive", label: "File Recenti e Google Drive", enabled: true, placement: "bar" },
  { id: "clipboard", label: "Clipboard", enabled: true, placement: "bar" },
  { id: "filetools", label: "Strumenti File", enabled: true, placement: "bar" },
  { id: "whatsapp", label: "Contatti", enabled: true, placement: "bar" },
  { id: "screenshot", label: "Screenshot", enabled: true, placement: "bar" },
  { id: "notes", label: "Note Rapide", enabled: true, placement: "bar" },
  { id: "pomodoro", label: "Timer Pomodoro", enabled: true, placement: "bar" },
  { id: "weather", label: "Meteo", enabled: true, placement: "bar" },
  { id: "quickactions", label: "Azioni rapide", enabled: true, placement: "bar" },
  { id: "sysmon", label: "Sistema e Batteria", enabled: true, placement: "bar" },
  { id: "support", label: "Feedback e Supporto", enabled: false, placement: "bar" },
];

export const PLUGIN_STORAGE_KEY = "wdi_plugins_config_v1";
export const BAR_BEHAVIOR_PREFS_KEY = "wdi_bar_behavior_prefs";
export const COMPACT_INDICATORS_PREFS_KEY = "wdi_compact_indicators_prefs";
export const APPEARANCE_PREFS_KEY = "wdi_appearance_prefs";
export const LIVE_ACTIVITY_PREFS_KEY = "wdi_live_activity_prefs";
export const MEDIA_PREFS_KEY = "wdi_media_prefs";
export const WEATHER_PREFS_KEY = "wdi_weather_prefs";
export const CALENDAR_PREFS_KEY = "wdi_calendar_prefs";
export const DRIVE_PREFS_KEY = "wdi_drive_prefs";
export const DROPSHELF_PREFS_KEY = "wdi_dropshelf_prefs";
export const FILETOOLS_PREFS_KEY = "wdi_filetools_prefs";
export const RECENT_FILES_PREFS_KEY = "wdi_recent_files_prefs";
export const SCREENSHOT_PREFS_KEY = "wdi_screenshot_prefs";
export const CLIPBOARD_PREFS_KEY = "wdi_clipboard_prefs";
export const NETWORK_PREFS_KEY = "wdi_network_prefs";
export const BATTERY_PREFS_KEY = "wdi_battery_prefs";
export const NOTES_PREFS_KEY = "wdi_notes_prefs";
export const SYSMON_PREFS_KEY = "wdi_sysmon_prefs";
export const VOLUME_PREFS_KEY = "wdi_volume_prefs";
export const POMODORO_PREFS_KEY = "wdi_pomodoro_prefs";
export const WHATSAPP_PREFS_KEY = "wdi_whatsapp_prefs";
export const CONTACTS_PREFS_KEY = "wdi_contacts_prefs_v1";
export const DASHBOARD_PREFS_KEY = "wdi_dashboard_prefs";
export const QUICKACTIONS_PREFS_KEY = "wdi_quickactions_prefs";
export const TRANSLATOR_PREFS_KEY = "wdi_translator_prefs";
export const NEWS_PREFS_KEY = "wdi_news_prefs";

export const DEFAULT_DASHBOARD_PREFS: DashboardPreferences = {
  activeProfile: "work",
  workStartHour: 9,
  workEndHour: 18,
  personalStartHour: 8,
  personalEndHour: 23,
};

export const DEFAULT_BAR_BEHAVIOR_PREFS: BarBehaviorPreferences = {
  maxVisibleBarIcons: 0,
  autoHideMeetingsWhenIdle: false,
  wheelToggleUltraCompact: true,
};

export const DEFAULT_COMPACT_INDICATORS_PREFS: CompactIndicatorsPreferences = {
  enabled: true,
  showPrivacyLeds: true,
  showMedia: true,
  showPomodoro: true,
  showWeather: true,
  showUnreadMail: true,
  showWhatsApp: false,
  showCalendarEvent: false,
  showBattery: false,
  showDownloads: true,
};

export const DEFAULT_LIVE_ACTIVITY_PREFS: LiveActivityPreferences = {
  enabled: true,
  calendarAlert: true,
  whatsappAlert: true,
  pomodoroComplete: true,
  mediaTrackChange: true,
  batteryLow: true,
  downloadAlert: true,
  chromiumDownloadProgress: false,
  autoCloseSeconds: 6,
};

export const DEFAULT_APPEARANCE_PREFS: AppearancePreferences = {
  themeMode: "system",
  surfaceTheme: "adaptive",
  accentColor: "sky",
  weatherIconStyle: "classic",
  compactTypography: true,
  animationsEnabled: true,
  motionPreset: "elastic",
  barOpacity: 100,
  barZoom: 1.0,
  barZoomAuto: false,
  barShadowIntensity: 35,
  barShadowBlur: 12,
  glassEffects: true,
  nativeAcrylic: true,
  dynamicCanvasEffects: true,
  dynamicMediaBackground: true,
  liquidMorph: true,
  adaptiveIconVisibility: true,
  settingsVibrancy: "mica",
};

export const DEFAULT_MEDIA_PREFS: MediaPreferences = {
  showLyrics: true,
  showRadio: true,
  karaokeHighlightMode: "fill",
  karaokeFontSize: "md",
  lyricsOffsetMs: 0,
  showEdgeProgressBar: false,
};

export const DEFAULT_WEATHER_PREFS: WeatherPreferences = {
  city: "",
  savedCities: [],
  unit: "C",
  showMinMax: true,
  showHumidity: true,
  showWind: true,
};

export const DEFAULT_CALENDAR_PREFS: CalendarPreferences = {
  showPastEvents: false,
  maxItems: 4,
  reminderMinutes: 2,
  enabledCalendarIds: null,
};

export const DEFAULT_RECENT_FILES_PREFS: RecentFilesPreferences = {
  maxItems: 4,
};

export const DEFAULT_DROPSHELF_PREFS: DropShelfPreferences = {
  autoOpenOnDrag: true,
  clearOnExit: false,
};

export const DEFAULT_FILETOOLS_PREFS: FileToolsPreferences = {
  defaultScalePercent: 50,
  defaultQualityPercent: 80,
  defaultConvertToJpeg: false,
  defaultPdfPageMode: "a4",
  presets: [
    {
      id: "email",
      label: "Foto Email",
      scalePercent: 50,
      qualityPercent: 75,
      convertToJpeg: true,
    },
    {
      id: "web",
      label: "Web Leggero",
      scalePercent: 75,
      qualityPercent: 70,
      convertToJpeg: true,
    },
  ],
};

export const DEFAULT_DRIVE_PREFS: DrivePreferences = {
  maxItems: 4,
  includeSharedDrives: true,
  enabledSharedDriveIds: null,
};

export const DEFAULT_SCREENSHOT_PREFS: ScreenshotPreferences = {
  maxItems: 8,
  defaultCoverAction: "copy",
};

export const DEFAULT_CLIPBOARD_PREFS: ClipboardPreferences = {
  autoPasteOnClick: true,
  autoClearSensitiveMinutes: 0,
};

export const DEFAULT_NETWORK_PREFS: NetworkPreferences = {
  pingHost: "1.1.1.1",
  showSessionTotals: true,
};

export const DEFAULT_BATTERY_PREFS: BatteryPreferences = {
  lowBatteryThreshold: 20,
  autoSwitchProfiles: false,
  preferredAcProfile: "balanced",
  preferredBatteryProfile: "power-saver",
};

export const DEFAULT_QUICKACTIONS_PREFS: QuickActionsPreferences = {
  enabledActions: [
    "bluetooth",
    "wifi",
    "airplane",
    "display_off",
    "lock",
    "recycle",
    "sleep",
    "restart",
    "terminal",
  ],
};

export const DEFAULT_NOTES_PREFS: NotesPreferences = {
  defaultIsTodo: true,
  showCompleted: true,
};

export const DEFAULT_SYSMON_PREFS: SysMonPreferences = {
  showCpuCompact: true,
  showRamCompact: true,
  showDiskSection: true,
  showTopProcesses: true,
};

export const DEFAULT_VOLUME_PREFS: VolumePreferences = {
  wheelStep: 5,
};

export const DEFAULT_WHATSAPP_PREFS: WhatsAppPreferences = {
  maxItems: 5,
  showPreview: true,
};

export const DEFAULT_CONTACTS_PREFS: ContactsPreferences = {
  orderedFavoriteIds: [],
  addedFavoriteIds: [],
  removedStarredIds: [],
  recentIds: [],
  gridColumns: 3,
  defaultClickAction: "menu",
  nameFormat: "lastFirst",
  showPhotos: true,
};

export const DEFAULT_POMODORO_PREFS: PomodoroPreferences = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  soundEnabled: true,
  dialClickEnabled: true,
};

export const DEFAULT_TRANSLATOR_PREFS: TranslatorPreferences = {
  engine: "mymemory",
  sourceLang: "auto",
  targetLang: "",
  fallbackTargetLang: "en",
  autoTranslate: true,
  autoFlip: true,
};

export const DEFAULT_NEWS_PREFS: NewsPreferences = DEFAULT_NEWS_PREFS_VALUE;

const CLIP_LEGACY_GROUP = ["clipboard", "dropshelf"];
const SYS_LEGACY_GROUP = ["sysmon", "network", "battery"];

export interface SavedPluginEntry {
  id: string;
  enabled: boolean;
  placement?: PluginPlacement;
}

export function normalizePluginPlacement(raw: unknown): PluginPlacement | undefined {
  return raw === "bar" || raw === "menu" ? raw : undefined;
}

export function getPluginPlacement(
  plugin: Pick<PluginConfig, "placement">
): PluginPlacement {
  return plugin.placement === "menu" ? "menu" : "bar";
}

export function hasExplicitPluginPlacements(raw: unknown): boolean {
  if (!Array.isArray(raw)) return false;
  return raw.some(
    (entry) =>
      isPlainRecord(entry) &&
      typeof entry.id === "string" &&
      typeof entry.enabled === "boolean" &&
      normalizePluginPlacement(entry.placement) !== undefined
  );
}

export function mapLegacyPluginId(rawId: string): string {
  if (rawId === "dropshelf") return "clipboard";
  if (rawId === "network" || rawId === "battery") return "sysmon";
  return rawId;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Normalizza e migra la lista di plugin salvata in `localStorage`:
 * - ignora payload non validi o voci malformate;
 * - fonde gli ID legacy (`dropshelf`→`clipboard`, `network`/`battery`→`sysmon`)
 *   mantenendo attivo il gruppo se almeno uno era attivo;
 * - preserva l'ordine salvato e la posizione `bar` / `menu`, elimina duplicati
 *   e accoda i plugin predefiniti mancanti.
 */
export function mergeSavedPlugins(raw: unknown): PluginConfig[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_PLUGINS.map((def) => ({ ...def }));
  }

  const saved: SavedPluginEntry[] = [];
  for (const entry of raw) {
    if (
      isPlainRecord(entry) &&
      typeof entry.id === "string" &&
      typeof entry.enabled === "boolean"
    ) {
      const placement = normalizePluginPlacement(entry.placement);
      saved.push(
        placement !== undefined
          ? { id: entry.id, enabled: entry.enabled, placement }
          : { id: entry.id, enabled: entry.enabled }
      );
    }
  }

  const hasAnyLegacy = (ids: string[]) => saved.some((s) => ids.includes(s.id));
  const legacyGroupEnabled = (ids: string[]) =>
    saved.filter((s) => ids.includes(s.id)).some((s) => s.enabled);
  const legacyGroupPlacement = (ids: string[]): PluginPlacement => {
    const group = saved.filter((s) => ids.includes(s.id));
    if (group.some((s) => s.placement === "bar")) return "bar";
    return group.find((s) => s.placement !== undefined)?.placement ?? "bar";
  };

  const ordered: PluginConfig[] = [];
  for (const item of saved) {
    const mappedId = mapLegacyPluginId(item.id);
    const def = DEFAULT_PLUGINS.find((d) => d.id === mappedId);
    if (def && !ordered.some((o) => o.id === def.id)) {
      let enabled = item.enabled;
      let placement: PluginPlacement = item.placement ?? "bar";
      if (def.id === "clipboard" && hasAnyLegacy(CLIP_LEGACY_GROUP)) {
        enabled = legacyGroupEnabled(CLIP_LEGACY_GROUP);
        placement = legacyGroupPlacement(CLIP_LEGACY_GROUP);
      } else if (def.id === "sysmon" && hasAnyLegacy(SYS_LEGACY_GROUP)) {
        enabled = legacyGroupEnabled(SYS_LEGACY_GROUP);
        placement = legacyGroupPlacement(SYS_LEGACY_GROUP);
      }
      ordered.push({ ...def, enabled, placement });
    }
  }

  for (const def of DEFAULT_PLUGINS) {
    if (!ordered.some((o) => o.id === def.id)) {
      ordered.push({ ...def });
    }
  }

  return ordered;
}

export function partitionPluginsByPlacement(plugins: PluginConfig[]): {
  bar: PluginConfig[];
  menu: PluginConfig[];
} {
  const bar: PluginConfig[] = [];
  const menu: PluginConfig[] = [];
  for (const plugin of plugins) {
    if (getPluginPlacement(plugin) === "menu") {
      menu.push(plugin);
    } else {
      bar.push(plugin);
    }
  }
  return { bar, menu };
}

/**
 * Applica un preset rapido di distribuzione tra barra principale e menu `⋯`.
 * Se `maxVisibleBarIcons <= 0`, riporta tutti i moduli sulla barra.
 * I moduli disattivati mantengono la propria posizione corrente.
 */
export function applyQuickMaxVisibleLimit(
  plugins: PluginConfig[],
  maxVisibleBarIcons: number
): PluginConfig[] {
  const limit = Number.isFinite(maxVisibleBarIcons)
    ? Math.max(0, Math.floor(maxVisibleBarIcons))
    : 0;
  if (limit === 0) {
    return plugins.map((p) => ({ ...p, placement: "bar" }));
  }

  let enabledOnBar = 0;
  return plugins.map((p) => {
    if (!p.enabled) {
      return { ...p, placement: getPluginPlacement(p) };
    }
    if (enabledOnBar < limit) {
      enabledOnBar += 1;
      return { ...p, placement: "bar" };
    }
    return { ...p, placement: "menu" };
  });
}

/**
 * Sposta un modulo nella zona `targetPlacement`, opzionalmente subito prima di `beforeId`.
 * Se `beforeId` è assente o non valido nella zona di destinazione, accoda alla fine della zona.
 */
export function movePluginToPlacement(
  plugins: PluginConfig[],
  id: PluginId,
  targetPlacement: PluginPlacement,
  beforeId?: PluginId | null
): PluginConfig[] {
  const fromIdx = plugins.findIndex((p) => p.id === id);
  if (fromIdx === -1 || beforeId === id) {
    return plugins;
  }

  const moving: PluginConfig = { ...plugins[fromIdx], placement: targetPlacement };
  const rest = plugins.filter((p) => p.id !== id);

  let insertAt = -1;
  if (beforeId) {
    const beforeIdx = rest.findIndex(
      (p) => p.id === beforeId && getPluginPlacement(p) === targetPlacement
    );
    if (beforeIdx !== -1) {
      insertAt = beforeIdx;
    }
  }

  if (insertAt === -1) {
    let lastInZone = -1;
    for (let i = rest.length - 1; i >= 0; i--) {
      if (getPluginPlacement(rest[i]) === targetPlacement) {
        lastInZone = i;
        break;
      }
    }
    insertAt = lastInZone !== -1 ? lastInZone + 1 : rest.length;
  }

  const next = [...rest];
  next.splice(insertAt, 0, moving);
  return next;
}

/**
 * Inserisce un modulo alla posizione `targetVisibleIndex` calcolata rispetto ai soli
 * moduli visibili della zona di destinazione, lasciando invariati quelli nascosti/disattivati.
 */
export function insertPluginInZoneAtIndex(
  plugins: PluginConfig[],
  id: PluginId,
  targetPlacement: PluginPlacement,
  targetVisibleIndex: number,
  isVisible: (plugin: PluginConfig) => boolean = () => true
): PluginConfig[] {
  const fromIdx = plugins.findIndex((p) => p.id === id);
  if (fromIdx === -1) {
    return plugins;
  }

  const moving: PluginConfig = { ...plugins[fromIdx], placement: targetPlacement };
  const rest = plugins.filter((p) => p.id !== id);
  const zoneVisible = rest.filter(
    (p) => getPluginPlacement(p) === targetPlacement && isVisible(p)
  );
  const safeIdx = Math.max(
    0,
    Math.min(zoneVisible.length, Math.floor(targetVisibleIndex))
  );

  let insertAt: number;
  if (safeIdx < zoneVisible.length) {
    insertAt = rest.findIndex((p) => p.id === zoneVisible[safeIdx].id);
  } else if (zoneVisible.length > 0) {
    const lastVisId = zoneVisible[zoneVisible.length - 1].id;
    insertAt = rest.findIndex((p) => p.id === lastVisId) + 1;
  } else {
    let lastInZone = -1;
    for (let i = rest.length - 1; i >= 0; i--) {
      if (getPluginPlacement(rest[i]) === targetPlacement) {
        lastInZone = i;
        break;
      }
    }
    insertAt = lastInZone !== -1 ? lastInZone + 1 : rest.length;
  }

  const next = [...rest];
  next.splice(insertAt, 0, moving);
  return next;
}

/**
 * Unisce in modo sicuro un payload JSON deserializzato sopra i valori predefiniti,
 * ignorando `null`, valori primitivi e array.
 */
export function mergeSavedJson<T extends object>(raw: unknown, fallback: T): T {
  if (!isPlainRecord(raw)) {
    return fallback;
  }
  return { ...fallback, ...(raw as Partial<T>) } as T;
}
