import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "../../../i18n";
import {
  CELL_HEIGHT_PX,
  CELL_WIDTH_PX,
  CUSTOM_PANEL_ICONS,
  DEFAULT_GALLERY_GAP_PX,
  DEFAULT_MODULE_REGISTRY,
  type GalleryGapPx,
  MAX_CUSTOM_PANELS,
  MAX_GRID_COLS,
  MAX_GRID_ROWS,
  MAX_MODULE_GAP_PX,
  MIN_GRID_COLS,
  MIN_GRID_ROWS,
  MIN_MODULE_GAP_PX,
  type PanelLayout,
  type PanelLayoutsState,
  type PlacedModule,
  clampGalleryGapPx,
  clampGapPx,
  compactPanelTracks,
  computePanelGeometry,
  createCustomPanel,
  createDefaultPanelLayoutsState,
  deleteCustomPanel,
  findClosestValidRect,
  findFirstFreeRect,
  generateModuleInstanceKey,
  getModuleIdentity,
  getModuleRegistryEntry,
  getPlacedSingletonLocations,
  mergeAndDeleteCustomPanel,
  moveModuleAcrossPanels,
  placeModuleInPanel,
  pullModuleIntoPanel,
  removeModuleFromPanel,
  renamePanel,
  resizeModuleWithRelocation,
  resizePanelGrid,
  stepModuleSpan,
} from "../../../utils/panelLayoutCore";
import type {
  BatteryPayload,
  BatteryPreferences,
  BluetoothBatteryDevice,
  CalendarEventItem,
  CustomLauncherItem,
  GoogleWorkspacePayload,
  LyricsPayload,
  MediaPayload,
  MediaPreferences,
  NoteTag,
  NotesPreferences,
  NotesStatePayload,
  PomodoroFocusTarget,
  PomodoroPhase,
  PomodoroPreferences,
  PomodoroState,
  PowerProfileId,
  QuickActionsPayload,
  QuickActionsPreferences,
  SysMonPayload,
  SysMonPreferences,
  VolumePayload,
  VolumePreferences,
  VolumeSpectrumPayload,
  WeatherIconStyle,
  WeatherPayload,
  WeatherPreferences,
  WhatsAppPreferences,
  WhatsAppStatePayload,
} from "../../../types/plugins";
import type { LocalMediaController } from "../../../hooks/useLocalMedia";
import {
  type ClockModulePrefs,
  loadClockPrefs,
  saveClockPrefs,
} from "../clock/clockTypes";
import {
  type WeatherCardStyleOverride,
  loadWeatherCardIconOverride,
  saveWeatherCardIconOverride,
} from "../weather/weatherCardTypes";
import {
  type MediaCardPrefs,
  loadMediaCardPrefs,
  saveMediaCardPrefs,
} from "../media/mediaCardTypes";
import {
  type WebRadioCardPrefs,
  type WebRadioController,
  loadWebRadioCardPrefs,
  saveWebRadioCardPrefs,
} from "../radio/webRadioCardTypes";
import { WidgetGalleryOverlay } from "./WidgetGalleryOverlay";
import {
  COLOR_PICKER_FORMAT_KEY,
  type ColorCopyFormat,
  normalizeColorCopyFormat,
} from "../../../utils/colorPickerCore";
import {
  type BatteryCardPrefs,
  type ColorPickerCardPrefs,
  type KaraokeCardPrefs,
  type LauncherCardPrefs,
  type NotesCardPrefs,
  type PomodoroCardPrefs,
  type QuickTogglesCardPrefs,
  type SysMonCardPrefs,
  type VolumeCardPrefs,
  loadBatteryCardPrefs,
  loadColorPickerCardPrefs,
  loadKaraokeCardPrefs,
  loadLauncherCardPrefs,
  loadNotesCardPrefs,
  loadPomodoroCardPrefs,
  loadQuickTogglesCardPrefs,
  loadSysMonCardPrefs,
  loadVolumeCardPrefs,
  saveBatteryCardPrefs,
  saveColorPickerCardPrefs,
  saveKaraokeCardPrefs,
  saveLauncherCardPrefs,
  saveNotesCardPrefs,
  savePomodoroCardPrefs,
  saveQuickTogglesCardPrefs,
  saveSysMonCardPrefs,
  saveVolumeCardPrefs,
} from "../utility/utilityCardTypes";

// Fase 4A — Lazy-loading di tutte le 11 card e di tutti gli 11 popover flottanti
const NotesExpandedCard = lazy(() =>
  import("../NotesWidget").then((m) => ({ default: m.NotesExpandedCard }))
);
const PomodoroExpandedCard = lazy(() =>
  import("../PomodoroWidget").then((m) => ({ default: m.PomodoroExpandedCard }))
);
const ClockModuleCard = lazy(() =>
  import("../ClockModuleCard").then((m) => ({ default: m.ClockModuleCard }))
);
const WeatherModuleCard = lazy(() =>
  import("./ModularUtilityCards").then((m) => ({ default: m.WeatherModuleCard }))
);
const BatteryModuleCard = lazy(() =>
  import("./ModularUtilityCards").then((m) => ({ default: m.BatteryModuleCard }))
);
const SysMonModuleCard = lazy(() =>
  import("./ModularUtilityCards").then((m) => ({ default: m.SysMonModuleCard }))
);
const VolumeModuleCard = lazy(() =>
  import("./ModularUtilityCards").then((m) => ({ default: m.VolumeModuleCard }))
);
const QuickTogglesModuleCard = lazy(() =>
  import("./ModularUtilityCards").then((m) => ({ default: m.QuickTogglesModuleCard }))
);
const MediaModuleCard = lazy(() =>
  import("../media/MediaModuleCard").then((m) => ({ default: m.MediaModuleCard }))
);
const WebRadioModuleCard = lazy(() =>
  import("../radio/WebRadioModuleCard").then((m) => ({ default: m.WebRadioModuleCard }))
);
const ColorPickerPanel = lazy(() =>
  import("../ColorPickerPanel").then((m) => ({ default: m.ColorPickerPanel }))
);
const KaraokeModuleCard = lazy(() =>
  import("../karaoke/KaraokeModuleCard").then((m) => ({ default: m.KaraokeModuleCard }))
);
const LauncherModuleCard = lazy(() =>
  import("../launcher/LauncherModuleCard").then((m) => ({ default: m.LauncherModuleCard }))
);
const CalendarModuleCard = lazy(() =>
  import("../calendar/CalendarModuleCard").then((m) => ({ default: m.CalendarModuleCard }))
);
const MessagesModuleCard = lazy(() =>
  import("../messages/MessagesModuleCard").then((m) => ({ default: m.MessagesModuleCard }))
);

const ClockSettingsOverlay = lazy(() =>
  import("../clock/ClockSettingsOverlay").then((m) => ({ default: m.ClockSettingsOverlay }))
);
const WeatherSettingsPopover = lazy(() =>
  import("../weather/WeatherSettingsPopover").then((m) => ({ default: m.WeatherSettingsPopover }))
);
const MediaSettingsPopover = lazy(() =>
  import("../media/MediaSettingsPopover").then((m) => ({ default: m.MediaSettingsPopover }))
);
const WebRadioSettingsPopover = lazy(() =>
  import("../radio/WebRadioSettingsPopover").then((m) => ({ default: m.WebRadioSettingsPopover }))
);
const BatterySettingsPopover = lazy(() =>
  import("../utility/UtilitySettingsPopovers").then((m) => ({ default: m.BatterySettingsPopover }))
);
const SysMonSettingsPopover = lazy(() =>
  import("../utility/UtilitySettingsPopovers").then((m) => ({ default: m.SysMonSettingsPopover }))
);
const VolumeSettingsPopover = lazy(() =>
  import("../utility/UtilitySettingsPopovers").then((m) => ({ default: m.VolumeSettingsPopover }))
);
const QuickTogglesSettingsPopover = lazy(() =>
  import("../utility/UtilitySettingsPopovers").then((m) => ({ default: m.QuickTogglesSettingsPopover }))
);
const NotesSettingsPopover = lazy(() =>
  import("../utility/UtilitySettingsPopovers").then((m) => ({ default: m.NotesSettingsPopover }))
);
const PomodoroSettingsPopover = lazy(() =>
  import("../utility/UtilitySettingsPopovers").then((m) => ({ default: m.PomodoroSettingsPopover }))
);
const ColorPickerSettingsPopover = lazy(() =>
  import("../utility/UtilitySettingsPopovers").then((m) => ({ default: m.ColorPickerSettingsPopover }))
);
const KaraokeSettingsPopover = lazy(() =>
  import("../utility/UtilitySettingsPopovers").then((m) => ({ default: m.KaraokeSettingsPopover }))
);
const LauncherSettingsPopover = lazy(() =>
  import("../utility/UtilitySettingsPopovers").then((m) => ({ default: m.LauncherSettingsPopover }))
);

const MAGNET_PAD_PX = 40;
const DOCK_PAD_PX = 10;
const DWELL_OPEN_MS = 350;

export interface ModularWidgetsBundle {
  notes: NotesStatePayload;
  notesPrefs: NotesPreferences;
  onAddNote: (text: string, isTodo: boolean, tag?: NoteTag) => void;
  onToggleNoteDone: (id: string) => void;
  onToggleNotePin: (id: string) => void;
  onSetNoteTag?: (id: string, tag: NoteTag) => void;
  onDeleteNote: (id: string) => void;
  onClearCompletedNotes: () => void;
  pomodoro: PomodoroState;
  pomodoroPrefs: PomodoroPreferences;
  onPomodoroToggleRunning: () => void;
  onPomodoroReset: () => void;
  onPomodoroSwitchPhase: (phase: PomodoroPhase) => void;
  onPomodoroSetCustomMinutes?: (minutes: number) => void;
  onPomodoroToggleSound?: () => void;
  todayEvents?: CalendarEventItem[];
  googleAuthenticated?: boolean;
  pomodoroTarget?: PomodoroFocusTarget;
  onPomodoroSelectTarget?: (target: PomodoroFocusTarget) => void;
  eyeBreakEnabled?: boolean;
  onToggleEyeBreak?: () => void;
  eyeBreakDue?: boolean;
  eyeBreakSecondsLeft?: number | null;
  onStartEyeBreak?: () => void;
  onDismissEyeBreak?: () => void;
  weather?: WeatherPayload | null;
  weatherPrefs?: WeatherPreferences;
  weatherIconStyle?: WeatherIconStyle;
  onRefreshWeather?: () => void;
  onUpdateWeatherPrefs?: (next: WeatherPreferences) => void;
  onSelectWeatherCity?: (city: string) => void;
  onOpenWeatherSettings?: () => void;
  battery?: BatteryPayload | null;
  btDevices?: BluetoothBatteryDevice[];
  sysmon?: SysMonPayload | null;
  volume?: VolumePayload | null;
  volumeSpectrum?: VolumeSpectrumPayload;
  animationsEnabled?: boolean;
  onSetVolumePercent?: (pct: number) => void;
  onToggleMute?: () => void;
  quickActions?: QuickActionsPayload | null;
  effectiveTheme?: "light" | "dark";
  readingMode?: boolean;
  onToggleReadingMode?: () => void;
  onToggleTheme?: () => void;
  onToggleWifi?: () => void;
  onToggleBluetooth?: () => void;
  onToggleAirplaneMode?: () => void;
  onRunSystemAction?: (action: string) => void;
  media?: MediaPayload | null;
  mediaLyrics?: LyricsPayload;
  mediaLivePositionMs?: number;
  mediaPrefs?: MediaPreferences;
  mediaIsShuffleActive?: boolean | null;
  lastActiveMediaSource?: "local" | "radio" | "smtc" | null;
  localMedia?: LocalMediaController;
  onMediaTogglePlayPause?: () => void;
  onMediaNext?: () => void;
  onMediaPrev?: () => void;
  onMediaSeekMs?: (positionMs: number) => void;
  onMediaToggleShuffle?: () => void;
  onMediaStop?: () => void;
  onUpdateMediaPrefs?: (next: MediaPreferences) => void;
  onSelectMediaSource?: (source: "local" | "radio" | "smtc") => void;
  onOpenMediaSettings?: () => void;
  webRadio?: WebRadioController;
  onPauseForRadio?: () => void;
  onOpenRadioSettings?: () => void;
  batteryPrefs?: BatteryPreferences;
  isRefreshingBt?: boolean;
  onUpdateBatteryPrefs?: (patch: Partial<BatteryPreferences>) => void;
  onSelectPowerProfile?: (profile: PowerProfileId) => void;
  onSetBrightness?: (percent: number) => void;
  onRefreshBt?: () => void;
  sysMonPrefs?: SysMonPreferences;
  onUpdateSysMonPrefs?: (patch: Partial<SysMonPreferences>) => void;
  volumePrefs?: VolumePreferences;
  onUpdateVolumePrefs?: (patch: Partial<VolumePreferences>) => void;
  onSelectOutputDevice?: (deviceId: string) => void;
  onSetAppVolumePercent?: (pid: number, pct: number) => void;
  onToggleAppMute?: (pid: number) => void;
  quickActionsPrefs?: QuickActionsPreferences;
  onUpdateQuickActionsPrefs?: (patch: Partial<QuickActionsPreferences>) => void;
  quickActionError?: string | null;
  quickBusyAction?: string | null;
  onRefreshQuickActions?: () => void;
  onEmptyRecycleBin?: () => void;
  onUpdateNotesPrefs?: (patch: Partial<NotesPreferences>) => void;
  onUpdatePomodoroPrefs?: (patch: Partial<PomodoroPreferences>) => void;
  customLauncherItems?: CustomLauncherItem[];
  onLaunchCustomTarget?: (targetPath: string) => void;
  google?: GoogleWorkspacePayload | null;
  isGoogleSyncing?: boolean;
  onRefreshGoogle?: () => void;
  onConnectGoogle?: () => void;
  onOpenUrl?: (url: string) => void;
  whatsapp?: WhatsAppStatePayload | null;
  whatsappPrefs?: WhatsAppPreferences;
  isRefreshingWhatsApp?: boolean;
  onRefreshWhatsApp?: () => void;
  onOpenWhatsApp?: (messageId: string | null) => void;
  onMarkWhatsAppRead?: (id: string) => void;
  onMarkAllWhatsAppRead?: () => void;
  onSendQuickMessage?: (
    platform: "whatsapp" | "telegram",
    recipient: string | null,
    text: string
  ) => Promise<string>;
  onOpenSectionSettings?: (section: string) => void;
}

interface DragSession {
  source: "cell" | "dock";
  moduleId: string;
  moduleKey: string;
  colSpan: number;
  rowSpan: number;
  startX: number;
  startY: number;
  activated: boolean;
  overDock: boolean;
  hoverBarPanelId: string | null;
  snapCol: number | null;
  snapRow: number | null;
  lastSnapKey: string;
}

interface SnapPreview {
  col: number;
  row: number;
  colSpan: number;
  rowSpan: number;
  moduleId: string;
}

function getModuleDisplayName(
  moduleId: string,
  t: ReturnType<typeof useI18n>["t"]
): string {
  switch (moduleId) {
    case "notes":
      return t("focusLayout.modNotes");
    case "pomodoro":
      return t("focusLayout.modPomodoro");
    case "clock":
      return t("focusLayout.modClock");
    case "weather":
      return t("plugins.weather");
    case "battery":
      return t("modGrid.batteryShort");
    case "sysmon":
      return t("modGrid.sysmonTitle");
    case "volume":
      return t("plugins.volume");
    case "quicktoggles":
      return t("modGrid.quickTogglesTitle");
    case "colorpicker":
      return t("modGrid.colorPicker");
    case "media":
      return t("plugins.media");
    case "webradio":
      return t("settings.sections.radio");
    case "karaoke":
      return t("modGrid.karaokeTitle");
    case "launcher":
      return t("modGrid.launcherTitle");
    case "calendar":
      return t("plugins.calendar");
    case "messages":
      return t("dashboard.messages");
    default:
      return getModuleRegistryEntry(moduleId)?.label ?? moduleId;
  }
}

export function ModularPanelIcon({ id, className = "h-3.5 w-3.5 shrink-0" }: { id: string; className?: string }) {
  switch (id) {
    case "pomodoro":
      return (
        <svg className={`${className} text-[#d97706] dark:text-[#f59e0b]`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <circle cx="12" cy="13" r="7" />
          <path d="M10 3h4M12 3v3M12 13v-3" />
        </svg>
      );
    case "clock":
      return (
        <svg className={`${className} wdi-accent-icon`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case "weather":
      return (
        <svg className={`${className} wdi-accent-icon`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M17.5 19H9a5 5 0 1 1 .9-9.9A6 6 0 0 1 21 12a4.5 4.5 0 0 1-3.5 7z" />
        </svg>
      );
    case "battery":
      return (
        <svg className={`${className} wdi-accent-icon`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <rect x="2" y="7" width="17" height="10" rx="2" />
          <path d="M22 11v2" />
        </svg>
      );
    case "sysmon":
      return (
        <svg className={`${className} wdi-accent-icon`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <rect x="5" y="5" width="14" height="14" rx="2" />
          <path d="M9 9h6v6H9z" />
        </svg>
      );
    case "volume":
      return (
        <svg className={`${className} wdi-accent-icon`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M11 5L6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7" />
        </svg>
      );
    case "quicktoggles":
      return (
        <svg className={`${className} wdi-accent-icon`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
        </svg>
      );
    case "colorpicker":
      return (
        <svg className={`${className} wdi-accent-icon`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="m2 22 1-1h3l9-9" />
          <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" />
        </svg>
      );
    case "media":
      return (
        <svg className={`${className} wdi-accent-icon`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      );
    case "webradio":
      return (
        <svg className={`${className} wdi-accent-icon`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="2" />
          <path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M5.5 5.5a9.2 9.2 0 0 0 0 13M18.5 5.5a9.2 9.2 0 0 1 0 13" />
        </svg>
      );
    case "karaoke":
      return (
        <svg className={`${className} wdi-accent-icon`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" x2="12" y1="19" y2="22" />
        </svg>
      );
    case "launcher":
      return (
        <svg className={`${className} wdi-accent-icon`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <rect x="3" y="8" width="4" height="8" rx="1" />
          <rect x="10" y="6" width="4" height="12" rx="1" />
          <rect x="17" y="8" width="4" height="8" rx="1" />
        </svg>
      );
    case "star":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M12 2l3 6.5L22 9l-5 4.8L18.2 21 12 17.5 5.8 21 7 13.8 2 9l7-.5L12 2z" />
        </svg>
      );
    case "bolt":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
        </svg>
      );
    case "layers":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
        </svg>
      );
    case "sparkles":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" />
        </svg>
      );
    case "pin":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M12 17v5M9 3h6l-1 7 3 3v2H7v-2l3-3-1-7z" />
        </svg>
      );
    case "sliders":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M4 7h16M4 17h16M8 4v6M16 14v6" />
        </svg>
      );
    case "grid":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" viewBox="0 0 24 24">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "calendar":
      return (
        <svg className={`${className} text-rose-500`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <rect x="3" y="4" width="18" height="18" rx="2.5" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
    case "messages":
      return (
        <svg className={`${className} text-emerald-500`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M21 11.5a8.4 8.4 0 0 1-12.1 7.6L3 21l1.9-5.7A8.5 8.5 0 1 1 21 11.5Z" />
        </svg>
      );
    default:
      return (
        <svg className={`${className} wdi-accent-icon`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      );
  }
}

interface ModularPanelGridProps {
  panelId: string;
  widgets: ModularWidgetsBundle;
  layoutsState?: PanelLayoutsState;
  onChangeLayoutsState?: (next: PanelLayoutsState) => void;
  onResetCurrentPanel?: () => void;
  onSwitchToPanel?: (panelId: string) => void;
  onDragHoverBarPanel?: (panelId: string | null) => void;
  onWidgetSettingsOpenChange?: (open: boolean) => void;
  forceClosePopoverSeq?: number;
  editMode?: boolean;
  onEditModeChange?: (next: boolean) => void;
  snapSoundEnabled?: boolean;
  onToggleSnapSound?: () => void;
  onPlaySnapTick?: () => void;
}

export const ModularPanelGrid: React.FC<ModularPanelGridProps> = ({
  panelId,
  widgets,
  layoutsState: externalLayoutsState,
  onChangeLayoutsState,
  onResetCurrentPanel,
  onSwitchToPanel,
  onDragHoverBarPanel,
  onWidgetSettingsOpenChange,
  forceClosePopoverSeq = 0,
  editMode: externalEditMode,
  onEditModeChange,
  snapSoundEnabled = true,
  onToggleSnapSound,
  onPlaySnapTick,
}) => {
  const { t } = useI18n();
  const [localLayouts, setLocalLayouts] = useState<PanelLayoutsState>(
    createDefaultPanelLayoutsState
  );
  const [localEditMode, setLocalEditMode] = useState<boolean>(false);

  const layoutsState = externalLayoutsState ?? localLayouts;
  const setLayouts = useCallback(
    (next: PanelLayoutsState) => {
      if (onChangeLayoutsState) {
        onChangeLayoutsState(next);
      } else {
        setLocalLayouts(next);
      }
    },
    [onChangeLayoutsState]
  );

  const editMode = externalEditMode ?? localEditMode;
  const setEditMode = useCallback(
    (next: boolean) => {
      if (onEditModeChange) {
        onEditModeChange(next);
      } else {
        setLocalEditMode(next);
      }
    },
    [onEditModeChange]
  );

  const panel: PanelLayout = useMemo(() => {
    return (
      layoutsState.panels.find((p) => p.id === panelId) ??
      createDefaultPanelLayoutsState().panels[0]
    );
  }, [layoutsState.panels, panelId]);

  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== "undefined" ? window.innerWidth : 960
  );
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const liveMaxInnerWidth = Math.max(260, viewportWidth - 48);

  const restGeometry = useMemo(
    () =>
      computePanelGeometry(panel, {
        gapPx: layoutsState.gapPx,
        widthMode: layoutsState.widthMode,
        emptyPolicy: layoutsState.emptyPolicy,
        editMode: false,
        maxInnerWidth: liveMaxInnerWidth,
      }),
    [panel, layoutsState.gapPx, layoutsState.widthMode, layoutsState.emptyPolicy, liveMaxInnerWidth]
  );

  const activeGeometry = useMemo(
    () =>
      computePanelGeometry(panel, {
        gapPx: layoutsState.gapPx,
        widthMode: layoutsState.widthMode,
        emptyPolicy: layoutsState.emptyPolicy,
        editMode,
        maxInnerWidth: liveMaxInnerWidth,
      }),
    [panel, layoutsState.gapPx, layoutsState.widthMode, layoutsState.emptyPolicy, editMode, liveMaxInnerWidth]
  );

  const colIndexLookup = useMemo(() => {
    const map = new Map<number, number>();
    activeGeometry.colTrackIndices.forEach((origCol, idx) => map.set(origCol, idx));
    return map;
  }, [activeGeometry.colTrackIndices]);

  const rowIndexLookup = useMemo(() => {
    const map = new Map<number, number>();
    activeGeometry.rowTrackIndices.forEach((origRow, idx) => map.set(origRow, idx));
    return map;
  }, [activeGeometry.rowTrackIndices]);

  const placedSingletonLocations = useMemo(
    () => getPlacedSingletonLocations(layoutsState, DEFAULT_MODULE_REGISTRY),
    [layoutsState]
  );

  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [draggingModId, setDraggingModId] = useState<string>("");
  const [draggingSpan, setDraggingSpan] = useState<{ c: number; r: number }>({ c: 1, r: 1 });
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);
  const [snapPreview, setSnapPreview] = useState<SnapPreview | null>(null);
  const [overDock, setOverDock] = useState<boolean>(false);
  const [isDraggingFromDock, setIsDraggingFromDock] = useState<boolean>(false);
  const [isDraggingFromGrid, setIsDraggingFromGrid] = useState<boolean>(false);
  const [galleryOpen, setGalleryOpen] = useState<boolean>(false);
  const [galleryPanelRect, setGalleryPanelRect] = useState<DOMRect | null>(null);
  const measurePanelWithDetachedDock = useCallback((panelEl: HTMLElement | null): DOMRect | null => {
    if (!panelEl) return null;
    const p = panelEl.getBoundingClientRect();
    const dockEl = typeof document !== "undefined"
      ? document.querySelector<HTMLElement>("[data-wdi-detached-dock='true']")
      : null;
    if (!dockEl) return p;
    const d = dockEl.getBoundingClientRect();
    if (d.width <= 0 || d.height <= 0) return p;
    const bottom = Math.max(p.bottom, d.bottom);
    return new DOMRect(p.left, p.top, p.width, Math.max(p.height, bottom - p.top));
  }, []);
  const [galleryGapPx, setGalleryGapPx] = useState<GalleryGapPx>(() => {
    try {
      const raw = Number(localStorage.getItem("wdi_gallery_gap_px_v1"));
      return clampGalleryGapPx(Number.isFinite(raw) ? raw : DEFAULT_GALLERY_GAP_PX);
    } catch {
      return DEFAULT_GALLERY_GAP_PX;
    }
  });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusWarn, setStatusWarn] = useState<boolean>(false);
  const [shakeKey, setShakeKey] = useState<string | null>(null);
  const [isRenaming, setIsRenaming] = useState<boolean>(false);
  const [titleDraft, setTitleDraft] = useState<string>(panel.title);
  const [moveMenuKey, setMoveMenuKey] = useState<string | null>(null);
  const [openSettingsKey, setOpenSettingsKey] = useState<string | null>(null);
  const [settingsAnchorRect, setSettingsAnchorRect] = useState<DOMRect | null>(null);
  const [settingsPanelRect, setSettingsPanelRect] = useState<DOMRect | null>(null);
  const [clockPrefsCache, setClockPrefsCache] = useState<Record<string, ClockModulePrefs>>({});
  const [weatherIconOverride, setWeatherIconOverride] = useState<WeatherCardStyleOverride>(loadWeatherCardIconOverride);
  const [mediaCardPrefs, setMediaCardPrefs] = useState<MediaCardPrefs>(loadMediaCardPrefs);
  const [radioCardPrefs, setRadioCardPrefs] = useState<WebRadioCardPrefs>(loadWebRadioCardPrefs);
  const [batteryCardPrefs, setBatteryCardPrefs] = useState<BatteryCardPrefs>(loadBatteryCardPrefs);
  const [sysMonCardPrefs, setSysMonCardPrefs] = useState<SysMonCardPrefs>(loadSysMonCardPrefs);
  const [volumeCardPrefs, setVolumeCardPrefs] = useState<VolumeCardPrefs>(loadVolumeCardPrefs);
  const [quickTogglesCardPrefs, setQuickTogglesCardPrefs] = useState<QuickTogglesCardPrefs>(loadQuickTogglesCardPrefs);
  const [notesCardPrefs, setNotesCardPrefs] = useState<NotesCardPrefs>(loadNotesCardPrefs);
  const [pomodoroCardPrefs, setPomodoroCardPrefs] = useState<PomodoroCardPrefs>(loadPomodoroCardPrefs);
  const [colorPickerCardPrefs, setColorPickerCardPrefs] = useState<ColorPickerCardPrefs>(loadColorPickerCardPrefs);
  const [colorPickerDefaultFmt, setColorPickerDefaultFmt] = useState<ColorCopyFormat>(() => {
    try {
      return normalizeColorCopyFormat(localStorage.getItem(COLOR_PICKER_FORMAT_KEY));
    } catch {
      return "hex";
    }
  });
  const [colorPickerClearSeq, setColorPickerClearSeq] = useState<number>(0);
  const [karaokeCardPrefs, setKaraokeCardPrefs] = useState<KaraokeCardPrefs>(loadKaraokeCardPrefs);
  const [launcherCardPrefs, setLauncherCardPrefs] = useState<LauncherCardPrefs>(loadLauncherCardPrefs);

  const gridRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const dwellTimerRef = useRef<number | null>(null);
  const dwellTargetRef = useRef<string | null>(null);
  const suppressClickRef = useRef<boolean>(false);
  const suppressTimerRef = useRef<number | null>(null);
  const statusTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  const layoutsRef = useRef(layoutsState);
  layoutsRef.current = layoutsState;
  const panelRef = useRef(panel);
  panelRef.current = panel;
  const setLayoutsRef = useRef(setLayouts);
  setLayoutsRef.current = setLayouts;
  const playSnapTickRef = useRef(onPlaySnapTick);
  playSnapTickRef.current = onPlaySnapTick;
  const onSwitchToPanelRef = useRef(onSwitchToPanel);
  onSwitchToPanelRef.current = onSwitchToPanel;
  const onDragHoverBarPanelRef = useRef(onDragHoverBarPanel);
  onDragHoverBarPanelRef.current = onDragHoverBarPanel;
  const onWidgetSettingsOpenChangeRef = useRef(onWidgetSettingsOpenChange);
  onWidgetSettingsOpenChangeRef.current = onWidgetSettingsOpenChange;
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    setTitleDraft(panel.title);
    setIsRenaming(false);
    setMoveMenuKey(null);
  }, [panel.id, panel.title]);

  const prevEditModeRef = useRef<boolean>(editMode);
  useEffect(() => {
    const wasEdit = prevEditModeRef.current;
    prevEditModeRef.current = editMode;
    if (editMode) {
      setOpenSettingsKey(null);
      if (!wasEdit) {
        setGalleryOpen(true);
      }
    } else if (wasEdit) {
      setGalleryOpen(false);
    }
  }, [editMode]);

  useEffect(() => {
    if (forceClosePopoverSeq > 0) {
      setOpenSettingsKey(null);
      setGalleryOpen(false);
    }
  }, [forceClosePopoverSeq]);

  useEffect(() => {
    if (galleryOpen) {
      setOpenSettingsKey(null);
    }
  }, [galleryOpen]);

  useEffect(() => {
    if (
      openSettingsKey &&
      !panel.items.some((m) => getModuleIdentity(m) === openSettingsKey)
    ) {
      setOpenSettingsKey(null);
    }
  }, [openSettingsKey, panel.items]);

  useEffect(() => {
    onWidgetSettingsOpenChangeRef.current?.(Boolean(openSettingsKey || (editMode && galleryOpen)));
    if (!openSettingsKey) {
      setSettingsAnchorRect(null);
      setSettingsPanelRect(null);
      return;
    }
    const refreshRects = () => {
      const panelEl =
        (gridRef.current?.closest("[data-wdi-notch-root='true']") as HTMLElement | null) ??
        gridRef.current;
      if (panelEl) {
        setSettingsPanelRect(measurePanelWithDetachedDock(panelEl));
      }
      const cardEl = gridRef.current?.querySelector<HTMLElement>(
        `[data-module-card-key="${openSettingsKey}"]`
      );
      if (cardEl) {
        setSettingsAnchorRect(cardEl.getBoundingClientRect());
      }
    };
    refreshRects();
    const rafId = window.requestAnimationFrame(refreshRects);
    window.addEventListener("resize", refreshRects);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", refreshRects);
    };
  }, [openSettingsKey, galleryOpen, editMode, panel.items, layoutsState.gapPx, layoutsState.widthMode, layoutsState.emptyPolicy, measurePanelWithDetachedDock]);

  // Traccia la posizione del pannello per ancorare la Galleria Widget staccata sotto la notch
  useEffect(() => {
    if (!editMode || !galleryOpen) {
      setGalleryPanelRect(null);
      return;
    }
    const updatePanelRect = () => {
      const panelEl =
        (gridRef.current?.closest("[data-wdi-notch-root='true']") as HTMLElement | null) ??
        gridRef.current;
      if (panelEl) {
        setGalleryPanelRect(measurePanelWithDetachedDock(panelEl));
      }
    };
    updatePanelRect();
    const rafId = window.requestAnimationFrame(updatePanelRect);
    const panelEl =
      (gridRef.current?.closest("[data-wdi-notch-root='true']") as HTMLElement | null) ??
      gridRef.current;
    const dockEl =
      typeof document !== "undefined"
        ? document.querySelector<HTMLElement>("[data-wdi-detached-dock='true']")
        : null;
    const ro =
      (panelEl || dockEl) && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updatePanelRect)
        : null;
    if (ro && panelEl) ro.observe(panelEl);
    if (ro && dockEl) ro.observe(dockEl);
    window.addEventListener("resize", updatePanelRect);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("resize", updatePanelRect);
    };
  }, [editMode, galleryOpen, panel.cols, panel.rows, panel.items.length, layoutsState.gapPx, layoutsState.widthMode, layoutsState.emptyPolicy, viewportWidth, measurePanelWithDetachedDock]);

  useEffect(() => {
    return () => {
      onWidgetSettingsOpenChangeRef.current?.(false);
    };
  }, []);

  const toggleWidgetSettingsPopover = useCallback(
    (modKey: string, anchorRect: DOMRect | null) => {
      if (openSettingsKey === modKey) {
        setOpenSettingsKey(null);
        return;
      }
      const panelEl =
        (gridRef.current?.closest("[data-wdi-notch-root='true']") as HTMLElement | null) ??
        gridRef.current;
      setSettingsAnchorRect(anchorRect);
      setSettingsPanelRect(panelEl ? measurePanelWithDetachedDock(panelEl) : anchorRect);
      setOpenSettingsKey(modKey);
    },
    [openSettingsKey, measurePanelWithDetachedDock]
  );

  const getClockPrefs = useCallback(
    (modKey: string): ClockModulePrefs =>
      clockPrefsCache[modKey] ?? loadClockPrefs(modKey),
    [clockPrefsCache]
  );

  const updateClockPrefs = useCallback(
    (modKey: string, patch: Partial<ClockModulePrefs>) => {
      setClockPrefsCache((prev) => {
        const base = prev[modKey] ?? loadClockPrefs(modKey);
        const next: ClockModulePrefs = { ...base, ...patch };
        saveClockPrefs(modKey, next);
        return { ...prev, [modKey]: next };
      });
    },
    []
  );

  const flashStatus = useCallback((msg: string, warn = false) => {
    setStatusMsg(msg);
    setStatusWarn(warn);
    if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => {
      statusTimerRef.current = null;
      setStatusMsg(null);
      setStatusWarn(false);
    }, 2200);
  }, []);
  const flashStatusRef = useRef(flashStatus);
  flashStatusRef.current = flashStatus;

  const triggerShake = useCallback((key: string) => {
    setShakeKey(key);
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => {
      shakeTimerRef.current = null;
      setShakeKey(null);
    }, 360);
  }, []);

  const clearDwell = useCallback(() => {
    if (dwellTimerRef.current !== null) {
      window.clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = null;
    }
    dwellTargetRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      clearDwell();
      onDragHoverBarPanelRef.current?.(null);
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
      if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    };
  }, [clearDwell]);

  // Pointer Events engine (zero HTML5 DnD -> zero conflict with native OLE file drop)
  useEffect(() => {
    if (!editMode) {
      dragSessionRef.current = null;
      clearDwell();
      onDragHoverBarPanelRef.current?.(null);
      setDraggingKey(null);
      setGhostPos(null);
      setSnapPreview(null);
      setOverDock(false);
      setIsDraggingFromDock(false);
      setIsDraggingFromGrid(false);
      setMoveMenuKey(null);
      return;
    }

    const resetVisuals = () => {
      clearDwell();
      onDragHoverBarPanelRef.current?.(null);
      dragSessionRef.current = null;
      setDraggingKey(null);
      setGhostPos(null);
      setSnapPreview(null);
      setOverDock(false);
      setIsDraggingFromDock(false);
      setIsDraggingFromGrid(false);
    };

    const onPointerMove = (e: PointerEvent) => {
      const ds = dragSessionRef.current;
      if (!ds) return;
      if (e.buttons === 0) {
        resetVisuals();
        return;
      }

      if (!ds.activated) {
        if (Math.hypot(e.clientX - ds.startX, e.clientY - ds.startY) < 4) return;
        ds.activated = true;
        setDraggingKey(ds.moduleKey);
        setDraggingModId(ds.moduleId);
        setDraggingSpan({ c: ds.colSpan, r: ds.rowSpan });
        setIsDraggingFromDock(ds.source === "dock");
        setIsDraggingFromGrid(ds.source === "cell");
      }

      // Check hover over bar panel tabs (`data-panel-drop-id`) for cross-panel transfer
      let hitBarPanelId: string | null = null;
      const barTargets = document.querySelectorAll<HTMLElement>("[data-panel-drop-id]");
      for (const el of barTargets) {
        const pid = el.dataset.panelDropId;
        if (!pid || pid === panelRef.current.id) continue;
        const r = el.getBoundingClientRect();
        if (
          e.clientX >= r.left - 4 &&
          e.clientX <= r.right + 4 &&
          e.clientY >= r.top - 4 &&
          e.clientY <= r.bottom + 4
        ) {
          hitBarPanelId = pid;
          break;
        }
      }

      if (hitBarPanelId) {
        ds.hoverBarPanelId = hitBarPanelId;
        ds.overDock = false;
        ds.snapCol = null;
        ds.snapRow = null;
        setOverDock(false);
        setSnapPreview(null);
        setGhostPos({ x: e.clientX, y: e.clientY });
        onDragHoverBarPanelRef.current?.(hitBarPanelId);
        if (dwellTargetRef.current !== hitBarPanelId) {
          clearDwell();
          dwellTargetRef.current = hitBarPanelId;
          playSnapTickRef.current?.();
          const targetId = hitBarPanelId;
          dwellTimerRef.current = window.setTimeout(() => {
            dwellTimerRef.current = null;
            const cur = dragSessionRef.current;
            if (cur && cur.hoverBarPanelId === targetId && cur.source === "cell") {
              const dstPanel = layoutsRef.current.panels.find((p) => p.id === targetId);
              if (dstPanel) {
                const free = findFirstFreeRect(dstPanel, cur.colSpan, cur.rowSpan);
                if (free) {
                  const res = moveModuleAcrossPanels(
                    layoutsRef.current,
                    panelRef.current.id,
                    cur.moduleKey,
                    targetId,
                    free.col,
                    free.row
                  );
                  if (res.ok) {
                    setLayoutsRef.current(res.state);
                    onSwitchToPanelRef.current?.(targetId);
                    flashStatusRef.current(tRef.current("modGrid.movedToPanel", { name: dstPanel.title }));
                  }
                } else {
                  flashStatusRef.current(tRef.current("focusLayout.noFreeSlot"), true);
                }
              }
              resetVisuals();
            }
          }, DWELL_OPEN_MS);
        }
        return;
      }

      if (ds.hoverBarPanelId) {
        ds.hoverBarPanelId = null;
        clearDwell();
        onDragHoverBarPanelRef.current?.(null);
      }

      // Check Dock park zone
      const dockEl = dockRef.current;
      const isOverDock = Boolean(
        ds.source === "cell" &&
          dockEl &&
          (() => {
            const dr = dockEl.getBoundingClientRect();
            return (
              e.clientX >= dr.left - DOCK_PAD_PX &&
              e.clientX <= dr.right + DOCK_PAD_PX &&
              e.clientY >= dr.top - DOCK_PAD_PX &&
              e.clientY <= dr.bottom + DOCK_PAD_PX
            );
          })()
      );

      if (isOverDock) {
        ds.overDock = true;
        ds.snapCol = null;
        ds.snapRow = null;
        setOverDock(true);
        setSnapPreview(null);
        setGhostPos({ x: e.clientX, y: e.clientY });
        if (ds.lastSnapKey !== "dock") {
          ds.lastSnapKey = "dock";
          playSnapTickRef.current?.();
        }
        return;
      }

      ds.overDock = false;
      setOverDock(false);

      // Check magnetic free-grid cell snap
      const gridEl = gridRef.current;
      if (gridEl) {
        const gr = gridEl.getBoundingClientRect();
        const inside =
          e.clientX >= gr.left - MAGNET_PAD_PX &&
          e.clientX <= gr.right + MAGNET_PAD_PX &&
          e.clientY >= gr.top - MAGNET_PAD_PX &&
          e.clientY <= gr.bottom + MAGNET_PAD_PX;
        if (inside) {
          const gap = layoutsRef.current.gapPx;
          const rawCol = Math.floor((e.clientX - gr.left) / (CELL_WIDTH_PX + gap));
          const rawRow = Math.floor((e.clientY - gr.top) / (CELL_HEIGHT_PX + gap));
          const ignoreKey = ds.source === "cell" ? ds.moduleKey : undefined;
          const closest = findClosestValidRect(
            panelRef.current,
            ds.colSpan,
            ds.rowSpan,
            rawCol,
            rawRow,
            ignoreKey
          );
          if (closest) {
            ds.snapCol = closest.col;
            ds.snapRow = closest.row;
            const centerX =
              gr.left +
              closest.col * (CELL_WIDTH_PX + gap) +
              (ds.colSpan * CELL_WIDTH_PX + (ds.colSpan - 1) * gap) / 2;
            const centerY =
              gr.top +
              closest.row * (CELL_HEIGHT_PX + gap) +
              (ds.rowSpan * CELL_HEIGHT_PX + (ds.rowSpan - 1) * gap) / 2;
            setSnapPreview({
              col: closest.col,
              row: closest.row,
              colSpan: ds.colSpan,
              rowSpan: ds.rowSpan,
              moduleId: ds.moduleId,
            });
            setGhostPos({
              x: e.clientX + (centerX - e.clientX) * 0.2,
              y: e.clientY + (centerY - e.clientY) * 0.2,
            });
            const key = `${closest.col},${closest.row}`;
            if (ds.lastSnapKey !== key) {
              ds.lastSnapKey = key;
              playSnapTickRef.current?.();
            }
            return;
          }
        }
      }

      ds.snapCol = null;
      ds.snapRow = null;
      ds.lastSnapKey = "";
      setSnapPreview(null);
      setGhostPos({ x: e.clientX, y: e.clientY });
    };

    const onPointerUp = () => {
      const ds = dragSessionRef.current;
      if (!ds) return;

      if (ds.activated) {
        suppressClickRef.current = true;
        if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
        suppressTimerRef.current = window.setTimeout(() => {
          suppressClickRef.current = false;
          suppressTimerRef.current = null;
        }, 80);

        const curState = layoutsRef.current;
        const curPanelId = panelRef.current.id;

        if (ds.hoverBarPanelId && ds.source === "cell") {
          const dstPanel = curState.panels.find((p) => p.id === ds.hoverBarPanelId);
          if (dstPanel) {
            const free = findFirstFreeRect(dstPanel, ds.colSpan, ds.rowSpan);
            if (free) {
              const res = moveModuleAcrossPanels(
                curState,
                curPanelId,
                ds.moduleKey,
                dstPanel.id,
                free.col,
                free.row
              );
              if (res.ok) {
                setLayoutsRef.current(res.state);
                onSwitchToPanelRef.current?.(dstPanel.id);
                playSnapTickRef.current?.();
                flashStatusRef.current(tRef.current("modGrid.movedToPanel", { name: dstPanel.title }));
              }
            } else {
              flashStatusRef.current(tRef.current("focusLayout.noFreeSlot"), true);
            }
          }
        } else if (ds.source === "cell" && ds.overDock) {
          const res = removeModuleFromPanel(curState, curPanelId, ds.moduleKey);
          if (res.ok) {
            const compactedState: PanelLayoutsState = {
              ...res.state,
              panels: res.state.panels.map((p) =>
                p.id === curPanelId
                  ? compactPanelTracks(p, { minCols: 2, minRows: 2 }).panel
                  : p
              ),
            };
            setLayoutsRef.current(compactedState);
            flashStatusRef.current(tRef.current("focusLayout.parkedToast"));
          }
        } else if (ds.snapCol !== null && ds.snapRow !== null) {
          if (ds.source === "cell") {
            const res = moveModuleAcrossPanels(
              curState,
              curPanelId,
              ds.moduleKey,
              curPanelId,
              ds.snapCol,
              ds.snapRow
            );
            if (res.ok) {
              setLayoutsRef.current(res.state);
              playSnapTickRef.current?.();
            }
          } else {
            const entry = getModuleRegistryEntry(ds.moduleId, DEFAULT_MODULE_REGISTRY);
            if (entry) {
              const instanceKey = entry.singleton
                ? undefined
                : generateModuleInstanceKey(curState, ds.moduleId);
              const next: PanelLayoutsState = {
                ...curState,
                panels: curState.panels.map((p) => {
                  if (p.id !== curPanelId) return p;
                  const res = placeModuleInPanel(
                    p,
                    instanceKey
                      ? { id: ds.moduleId, instanceKey, col: ds.snapCol!, row: ds.snapRow!, colSpan: ds.colSpan, rowSpan: ds.rowSpan }
                      : { id: ds.moduleId, col: ds.snapCol!, row: ds.snapRow!, colSpan: ds.colSpan, rowSpan: ds.rowSpan },
                    DEFAULT_MODULE_REGISTRY
                  );
                  return res.ok ? res.panel : p;
                }),
              };
              setLayoutsRef.current(next);
              playSnapTickRef.current?.();
            }
          }
        }
      }

      resetVisuals();
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("blur", resetVisuals);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("blur", resetVisuals);
    };
  }, [editMode, clearDwell]);

  const handleResizeModuleSpan = (
    modKey: string,
    nextColSpan: number,
    nextRowSpan: number
  ) => {
    const res = resizeModuleWithRelocation(
      panel,
      modKey,
      nextColSpan,
      nextRowSpan,
      DEFAULT_MODULE_REGISTRY
    );
    if (!res.ok) {
      triggerShake(modKey);
      flashStatus(
        res.reason === "no-space"
          ? t("modGrid.maxGridReached")
          : t("focusLayout.noSpace"),
        true
      );
      return;
    }
    const next: PanelLayoutsState = {
      ...layoutsState,
      panels: layoutsState.panels.map((p) => (p.id === panel.id ? res.panel : p)),
    };
    setLayouts(next);
    onPlaySnapTick?.();
    const grew = (res.expandedCols ?? 0) > 0 || (res.expandedRows ?? 0) > 0;
    const shrunk = (res.compactedCols ?? 0) > 0 || (res.compactedRows ?? 0) > 0;
    if (grew && shrunk) {
      flashStatus(
        t("modGrid.autoAdjustedToast", { cols: res.panel.cols, rows: res.panel.rows })
      );
    } else if (grew) {
      flashStatus(
        t("modGrid.autoExpandedToast", { cols: res.panel.cols, rows: res.panel.rows })
      );
    } else if (shrunk) {
      flashStatus(
        t("modGrid.autoCompactedToast", { cols: res.panel.cols, rows: res.panel.rows })
      );
    } else if (res.movedNeighborIds.length > 0) {
      flashStatus(t("focusLayout.relocatedToast"));
    }
  };

  const handleChangeGridSize = (deltaCols: number, deltaRows: number) => {
    const res = resizePanelGrid(
      layoutsState,
      panel.id,
      panel.cols + deltaCols,
      panel.rows + deltaRows
    );
    if (!res.ok) {
      flashStatus(t("modGrid.gridShrinkBlocked"), true);
      return;
    }
    setLayouts(res.state);
    onPlaySnapTick?.();
  };

  const handleQuickAddFromDock = (modId: string) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    const entry = getModuleRegistryEntry(modId, DEFAULT_MODULE_REGISTRY);
    if (!entry) return;
    const singletonLoc = entry.singleton
      ? placedSingletonLocations.get(modId) ?? null
      : null;
    if (singletonLoc) {
      if (singletonLoc.panelId === panel.id) {
        flashStatus(t("focusLayout.alreadyPlaced"), true);
        return;
      }
      const label = getModuleDisplayName(modId, t);
      const pulled = pullModuleIntoPanel(
        layoutsState,
        singletonLoc.panelId,
        singletonLoc.moduleKey,
        panel.id,
        DEFAULT_MODULE_REGISTRY
      );
      if (!pulled.ok) {
        flashStatus(t("modGrid.expandGridHint"), true);
        return;
      }
      setLayouts(pulled.state);
      onPlaySnapTick?.();
      flashStatus(
        pulled.usedDefaultSpan
          ? t("modGrid.pulledResizedToast", {
              name: label,
              panel: singletonLoc.panelTitle,
            })
          : t("modGrid.pulledFromPanelToast", {
              name: label,
              panel: singletonLoc.panelTitle,
            })
      );
      return;
    }
    const free = findFirstFreeRect(panel, entry.defaultColSpan, entry.defaultRowSpan);
    if (!free) {
      flashStatus(t("modGrid.expandGridHint"), true);
      return;
    }
    const instanceKey = entry.singleton
      ? undefined
      : generateModuleInstanceKey(layoutsState, modId);
    const next: PanelLayoutsState = {
      ...layoutsState,
      panels: layoutsState.panels.map((p) => {
        if (p.id !== panel.id) return p;
        const res = placeModuleInPanel(
          p,
          instanceKey
            ? { id: modId, instanceKey, col: free.col, row: free.row, colSpan: entry.defaultColSpan, rowSpan: entry.defaultRowSpan }
            : { id: modId, col: free.col, row: free.row, colSpan: entry.defaultColSpan, rowSpan: entry.defaultRowSpan },
          DEFAULT_MODULE_REGISTRY
        );
        return res.ok ? res.panel : p;
      }),
    };
    setLayouts(next);
    onPlaySnapTick?.();
  };

  const handleMoveToOtherPanel = (mod: PlacedModule, dstPanelId: string) => {
    const dst = layoutsState.panels.find((p) => p.id === dstPanelId);
    if (!dst) return;
    const free = findFirstFreeRect(dst, mod.colSpan, mod.rowSpan);
    if (!free) {
      flashStatus(t("focusLayout.noFreeSlot"), true);
      setMoveMenuKey(null);
      return;
    }
    const res = moveModuleAcrossPanels(
      layoutsState,
      panel.id,
      getModuleIdentity(mod),
      dst.id,
      free.col,
      free.row
    );
    if (res.ok) {
      setLayouts(res.state);
      setMoveMenuKey(null);
      onPlaySnapTick?.();
      flashStatus(t("modGrid.movedToPanel", { name: dst.title }));
    }
  };

  const handleCreateCustomPanel = () => {
    const res = createCustomPanel(layoutsState, {
      title: t("modGrid.newPanelDefaultName", {
        n: layoutsState.panels.filter((p) => p.custom).length + 1,
      }),
      icon: "grid",
      cols: 2,
      rows: 2,
    });
    if (!res.ok || !res.createdPanelId) {
      flashStatus(t("modGrid.maxPanelsReached"), true);
      return;
    }
    setLayouts(res.state);
    onPlaySnapTick?.();
    onSwitchToPanel?.(res.createdPanelId);
  };

  const handleMergeCurrentCustomPanel = (targetPanelId: string) => {
    if (!panel.custom) return;
    const res = mergeAndDeleteCustomPanel(
      layoutsState,
      panel.id,
      targetPanelId,
      DEFAULT_MODULE_REGISTRY
    );
    if (!res.ok) return;
    setLayouts(res.state);
    setEditMode(false);
    onPlaySnapTick?.();
    onSwitchToPanel?.(targetPanelId);
  };

  const handleDeleteCurrentCustomPanel = (fallbackPanelId: string) => {
    if (!panel.custom) return;
    const res = deleteCustomPanel(layoutsState, panel.id, { allowNonEmpty: true });
    if (!res.ok) return;
    setLayouts(res.state);
    setEditMode(false);
    onSwitchToPanel?.(fallbackPanelId);
  };

  const firstActiveTodo =
    widgets.notes.items.find((i) => i.isTodo && !i.done)?.text ?? null;

  const renderModuleBody = (mod: PlacedModule) => {
    const modKey = getModuleIdentity(mod);
    switch (mod.id) {
      case "notes":
        return (
          <NotesExpandedCard
            notes={widgets.notes}
            prefs={widgets.notesPrefs}
            compact={mod.colSpan === 1}
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            cardPrefs={notesCardPrefs}
            editMode={editMode}
            onAddItem={widgets.onAddNote}
            onToggleDone={widgets.onToggleNoteDone}
            onTogglePin={widgets.onToggleNotePin}
            onSetItemTag={widgets.onSetNoteTag}
            onDeleteItem={widgets.onDeleteNote}
            onClearCompleted={widgets.onClearCompletedNotes}
            onOpenSettings={(anchorRect) =>
              toggleWidgetSettingsPopover(modKey, anchorRect)
            }
          />
        );
      case "pomodoro":
        return (
          <PomodoroExpandedCard
            pomodoro={widgets.pomodoro}
            prefs={widgets.pomodoroPrefs}
            activeTaskTitle={firstActiveTodo}
            noteItems={widgets.notes.items}
            todayEvents={widgets.todayEvents ?? []}
            googleAuthenticated={widgets.googleAuthenticated ?? false}
            focusTarget={widgets.pomodoroTarget}
            onSelectFocusTarget={widgets.onPomodoroSelectTarget}
            eyeBreakEnabled={widgets.eyeBreakEnabled}
            onToggleEyeBreak={widgets.onToggleEyeBreak}
            eyeBreakDue={widgets.eyeBreakDue}
            eyeBreakSecondsLeft={widgets.eyeBreakSecondsLeft}
            onStartEyeBreak={widgets.onStartEyeBreak}
            onDismissEyeBreak={widgets.onDismissEyeBreak}
            onToggleRunning={widgets.onPomodoroToggleRunning}
            onReset={widgets.onPomodoroReset}
            onSwitchPhase={widgets.onPomodoroSwitchPhase}
            onSetCustomMinutes={widgets.onPomodoroSetCustomMinutes}
            onToggleSound={widgets.onPomodoroToggleSound}
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            cardPrefs={pomodoroCardPrefs}
            editMode={editMode}
            onOpenSettings={(anchorRect) =>
              toggleWidgetSettingsPopover(modKey, anchorRect)
            }
          />
        );
      case "clock":
        return (
          <ClockModuleCard
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            instanceKey={modKey}
            editMode={editMode}
            prefs={getClockPrefs(modKey)}
            onOpenSettings={(anchorRect) => {
              setClockPrefsCache((prev) =>
                prev[modKey] ? prev : { ...prev, [modKey]: loadClockPrefs(modKey) }
              );
              toggleWidgetSettingsPopover(modKey, anchorRect);
            }}
          />
        );
      case "weather":
        return (
          <WeatherModuleCard
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            weather={widgets.weather ?? null}
            weatherPrefs={widgets.weatherPrefs ?? { city: "", unit: "C", showMinMax: true, showHumidity: true, showWind: true }}
            weatherIconStyle={widgets.weatherIconStyle ?? "classic"}
            iconOverride={weatherIconOverride}
            editMode={editMode}
            onRefresh={() => widgets.onRefreshWeather?.()}
            onOpenSettings={(anchorRect) =>
              toggleWidgetSettingsPopover(modKey, anchorRect)
            }
          />
        );
      case "battery":
        return (
          <BatteryModuleCard
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            battery={widgets.battery ?? null}
            btDevices={widgets.btDevices ?? []}
            batteryPrefs={widgets.batteryPrefs}
            cardPrefs={batteryCardPrefs}
            editMode={editMode}
            onOpenSettings={(anchorRect) =>
              toggleWidgetSettingsPopover(modKey, anchorRect)
            }
          />
        );
      case "sysmon":
        return (
          <SysMonModuleCard
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            sysmon={widgets.sysmon ?? null}
            sysMonPrefs={widgets.sysMonPrefs}
            cardPrefs={sysMonCardPrefs}
            editMode={editMode}
            onOpenSettings={(anchorRect) =>
              toggleWidgetSettingsPopover(modKey, anchorRect)
            }
          />
        );
      case "volume":
        return (
          <VolumeModuleCard
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            volume={widgets.volume ?? null}
            spectrum={widgets.volumeSpectrum}
            animationsEnabled={widgets.animationsEnabled ?? true}
            volumePrefs={widgets.volumePrefs}
            cardPrefs={volumeCardPrefs}
            editMode={editMode}
            onSetVolumePercent={(pct) => widgets.onSetVolumePercent?.(pct)}
            onToggleMute={() => widgets.onToggleMute?.()}
            onSetAppVolumePercent={widgets.onSetAppVolumePercent}
            onToggleAppMute={widgets.onToggleAppMute}
            onOpenSettings={(anchorRect) =>
              toggleWidgetSettingsPopover(modKey, anchorRect)
            }
          />
        );
      case "quicktoggles":
        return (
          <QuickTogglesModuleCard
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            quickActions={widgets.quickActions ?? null}
            quickActionsPrefs={widgets.quickActionsPrefs}
            cardPrefs={quickTogglesCardPrefs}
            effectiveTheme={widgets.effectiveTheme}
            readingMode={widgets.readingMode}
            editMode={editMode}
            onToggleWifi={() => widgets.onToggleWifi?.()}
            onToggleBluetooth={() => widgets.onToggleBluetooth?.()}
            onToggleAirplaneMode={() => widgets.onToggleAirplaneMode?.()}
            actionError={widgets.quickActionError}
            busyAction={widgets.quickBusyAction}
            onRefreshQuickActions={widgets.onRefreshQuickActions}
            onToggleReadingMode={widgets.onToggleReadingMode}
            onToggleTheme={widgets.onToggleTheme}
            onEmptyRecycleBin={widgets.onEmptyRecycleBin}
            onRunSystemAction={(act) => widgets.onRunSystemAction?.(act)}
            onOpenSettings={(anchorRect) =>
              toggleWidgetSettingsPopover(modKey, anchorRect)
            }
          />
        );
      case "colorpicker":
        return (
          <ColorPickerPanel
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            defaultFormat={colorPickerDefaultFmt}
            clearHistorySeq={colorPickerClearSeq}
            cardPrefs={colorPickerCardPrefs}
            editMode={editMode}
            onOpenSettings={(anchorRect) =>
              toggleWidgetSettingsPopover(modKey, anchorRect)
            }
          />
        );
      case "media":
        return (
          <MediaModuleCard
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            media={widgets.media ?? null}
            lyrics={
              widgets.mediaLyrics ?? {
                trackKey: "",
                status: "idle",
                instrumental: false,
                sourceTitle: null,
                sourceArtist: null,
                lines: [],
              }
            }
            livePositionMs={widgets.mediaLivePositionMs ?? 0}
            lyricsOffsetMs={widgets.mediaPrefs?.lyricsOffsetMs ?? 0}
            isShuffleActive={widgets.mediaIsShuffleActive ?? null}
            lastActiveSource={widgets.lastActiveMediaSource ?? null}
            localMedia={widgets.localMedia}
            cardPrefs={mediaCardPrefs}
            editMode={editMode}
            onTogglePlayPause={() => widgets.onMediaTogglePlayPause?.()}
            onNext={() => widgets.onMediaNext?.()}
            onPrev={() => widgets.onMediaPrev?.()}
            onSeekMs={(pos) => widgets.onMediaSeekMs?.(pos)}
            onToggleShuffle={widgets.onMediaToggleShuffle}
            onStopMedia={widgets.onMediaStop}
            onSelectSource={widgets.onSelectMediaSource}
            onOpenSettings={(anchorRect) =>
              toggleWidgetSettingsPopover(modKey, anchorRect)
            }
          />
        );
      case "webradio":
        return (
          <WebRadioModuleCard
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            webRadio={widgets.webRadio}
            cardPrefs={radioCardPrefs}
            editMode={editMode}
            onPauseForRadio={widgets.onPauseForRadio}
            onOpenSettings={(anchorRect) =>
              toggleWidgetSettingsPopover(modKey, anchorRect)
            }
          />
        );
      case "karaoke":
        return (
          <KaraokeModuleCard
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            media={widgets.media ?? null}
            lyrics={
              widgets.mediaLyrics ?? {
                trackKey: "",
                status: "idle",
                instrumental: false,
                sourceTitle: null,
                sourceArtist: null,
                lines: [],
              }
            }
            livePositionMs={widgets.mediaLivePositionMs ?? 0}
            mediaPrefs={widgets.mediaPrefs}
            localMedia={widgets.localMedia}
            webRadio={widgets.webRadio}
            lastActiveSource={widgets.lastActiveMediaSource ?? null}
            editMode={editMode}
            onTogglePlayPause={widgets.onMediaTogglePlayPause}
            onPrev={widgets.onMediaPrev}
            onNext={widgets.onMediaNext}
            cardPrefs={karaokeCardPrefs}
            onUpdateMediaPrefs={widgets.onUpdateMediaPrefs}
            onOpenSettings={(anchorRect) =>
              toggleWidgetSettingsPopover(modKey, anchorRect)
            }
          />
        );
      case "launcher":
        return (
          <LauncherModuleCard
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            items={widgets.customLauncherItems}
            cardPrefs={launcherCardPrefs}
            editMode={editMode}
            onOpenSettings={(anchorRect) =>
              toggleWidgetSettingsPopover(modKey, anchorRect)
            }
            onLaunch={widgets.onLaunchCustomTarget}
          />
        );
      case "calendar":
        return (
          <CalendarModuleCard
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            google={widgets.google}
            isSyncing={widgets.isGoogleSyncing}
            onRefresh={widgets.onRefreshGoogle}
            onConnect={widgets.onConnectGoogle}
            onOpenUrl={widgets.onOpenUrl}
            onOpenSettings={
              widgets.onOpenSectionSettings
                ? () => widgets.onOpenSectionSettings?.("calendar")
                : undefined
            }
          />
        );
      case "messages":
        return (
          <MessagesModuleCard
            colSpan={mod.colSpan}
            rowSpan={mod.rowSpan}
            whatsapp={widgets.whatsapp}
            whatsappPrefs={widgets.whatsappPrefs}
            isRefreshing={widgets.isRefreshingWhatsApp}
            onRefresh={widgets.onRefreshWhatsApp}
            onOpenMessage={widgets.onOpenWhatsApp}
            onMarkAsRead={widgets.onMarkWhatsAppRead}
            onMarkAllAsRead={widgets.onMarkAllWhatsAppRead}
            onSendQuickMessage={widgets.onSendQuickMessage}
          />
        );
      default:
        return null;
    }
  };

  const gap = layoutsState.gapPx;
  const visibleCols = activeGeometry.visibleCols;
  const visibleRows = activeGeometry.visibleRows;
  const gridWidthPx =
    visibleCols > 0 ? visibleCols * CELL_WIDTH_PX + gap * (visibleCols - 1) : CELL_WIDTH_PX;
  const gridHeightPx = activeGeometry.heightPx;
  const otherPanels = layoutsState.panels.filter((p) => p.id !== panel.id);
  const mergeTargetPanel =
    otherPanels.find((p) => !p.custom) ?? otherPanels[0] ?? null;
  const canCreateMorePanels =
    layoutsState.panels.filter((p) => p.custom).length < MAX_CUSTOM_PANELS;

  const activeSettingsMod = openSettingsKey
    ? panel.items.find((m) => getModuleIdentity(m) === openSettingsKey) ?? null
    : null;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="group/mod-panel relative flex w-full min-w-0 flex-col items-center"
    >
      {/* Pulsante discreto Modifica (zero ingombro verticale a riposo) */}
      {!editMode && (
        <button
          type="button"
          onClick={() => setEditMode(true)}
          title={t("focusLayout.editTitle")}
          aria-label={t("focusLayout.editAria")}
          className="absolute -top-[10px] right-0.5 z-30 flex h-[18px] items-center gap-1 rounded-full border border-black/12 bg-white/95 px-1.5 text-[9.5px] font-bold text-zinc-600 opacity-35 shadow-xs transition hover:border-[var(--wdi-accent)] hover:text-[var(--wdi-accent)] hover:opacity-100 group-hover/mod-panel:opacity-90 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--wdi-accent)] dark:border-white/14 dark:bg-zinc-900/95 dark:text-zinc-300 cursor-pointer"
        >
          <ModularPanelIcon id="grid" className="h-2.5 w-2.5 shrink-0" />
          <span>{t("focusLayout.editShort")}</span>
        </button>
      )}

      {/* Griglia libera quadrata 96x96 px — pannello vuoto minimale senza scrollbar */}
      {!editMode && panel.items.length === 0 && layoutsState.emptyPolicy === "collapse" ? (
        <div
          ref={gridRef}
          className="flex h-9 w-full items-center justify-center gap-1.5 overflow-hidden px-1"
        >
          <span className="min-w-0 truncate text-[10px] font-semibold opacity-55">
            {t("focusLayout.emptyPlaceholderRest")}
          </span>
          <button
            type="button"
            onClick={() => {
              setEditMode(true);
              setGalleryOpen(true);
            }}
            className="shrink-0 rounded-full bg-[var(--wdi-accent)]/16 px-2 py-0.5 text-[9.5px] font-bold text-[var(--wdi-accent)] transition hover:bg-[var(--wdi-accent)] hover:text-white cursor-pointer"
          >
            {t("gallery.addBtnShort")}
          </button>
        </div>
      ) : (
      <div
        className={`w-full ${
          activeGeometry.clampedToMax
            ? "overflow-x-auto"
            : editMode && moveMenuKey
            ? "overflow-visible"
            : "overflow-hidden"
        } ${
          editMode && gridHeightPx > 404 ? "max-h-[404px] overflow-y-auto pr-0.5" : ""
        }`}
      >
        <div
          ref={gridRef}
          style={{
            width: `${gridWidthPx}px`,
            height: `${gridHeightPx}px`,
            gap: `${gap}px`,
            gridTemplateColumns:
              visibleCols > 0
                ? `repeat(${visibleCols}, ${CELL_WIDTH_PX}px)`
                : `${CELL_WIDTH_PX}px`,
            gridTemplateRows: `repeat(${Math.max(1, visibleRows)}, ${CELL_HEIGHT_PX}px)`,
          }}
          className="relative mx-auto grid"
        >
          {/* Celle vuote tratteggiate magnetiche (visibili in Modifica) */}
          {editMode &&
            Array.from({ length: panel.rows }, (_, r) =>
              Array.from({ length: panel.cols }, (_, c) => (
                <div
                  key={`bg-${c}-${r}`}
                  style={{
                    gridColumn: `${c + 1} / span 1`,
                    gridRow: `${r + 1} / span 1`,
                  }}
                  className="pointer-events-none flex items-center justify-center rounded-2xl border border-dashed border-black/12 bg-black/2 dark:border-white/12 dark:bg-white/2"
                >
                  <span className="h-1 w-1 rounded-full bg-black/15 dark:bg-white/15" />
                </div>
              ))
            )}

          {/* Stato pannello completamente vuoto */}
          {panel.items.length === 0 && (
            <div
              style={{
                gridColumn: `1 / span ${Math.max(1, visibleCols)}`,
                gridRow: `1 / span ${Math.max(1, visibleRows)}`,
              }}
              className="pointer-events-none z-10 flex items-center justify-center rounded-2xl border border-dashed border-black/12 bg-black/2 px-4 text-center text-[10.5px] font-semibold opacity-55 dark:border-white/12 dark:bg-white/2"
            >
              {editMode
                ? t("focusLayout.dropEmptyPlaceholder")
                : t("focusLayout.emptyPlaceholderRest")}
            </div>
          )}

          {/* Anteprima calamita consapevole di (colSpan x rowSpan) */}
          {editMode && snapPreview && (
            <div
              style={{
                gridColumn: `${snapPreview.col + 1} / span ${snapPreview.colSpan}`,
                gridRow: `${snapPreview.row + 1} / span ${snapPreview.rowSpan}`,
              }}
              className={`pointer-events-none relative z-20 rounded-2xl border-2 border-dashed transition-all duration-75 ${
                snapPreview.moduleId === "pomodoro"
                  ? "border-[#f59e0b] bg-[#f59e0b]/12"
                  : "border-[var(--wdi-accent)] bg-[var(--wdi-accent)]/12"
              }`}
            >
              <span className="absolute left-1.5 top-1.5 h-2.5 w-2.5 rounded-tl-md border-l-2 border-t-2 border-current" />
              <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-tr-md border-r-2 border-t-2 border-current" />
              <span className="absolute bottom-1.5 left-1.5 h-2.5 w-2.5 rounded-bl-md border-b-2 border-l-2 border-current" />
              <span className="absolute bottom-1.5 right-1.5 h-2.5 w-2.5 rounded-br-md border-b-2 border-r-2 border-current" />
            </div>
          )}

          {/* Moduli posizionati (Card Sottili 16 px) */}
          {panel.items.map((mod) => {
            const modKey = getModuleIdentity(mod);
            const entry = getModuleRegistryEntry(mod.id, DEFAULT_MODULE_REGISTRY);
            const mappedCol = editMode ? mod.col : colIndexLookup.get(mod.col);
            const mappedRow = editMode ? mod.row : rowIndexLookup.get(mod.row);
            if (mappedCol === undefined || mappedRow === undefined) return null;

            const isPomodoro = mod.id === "pomodoro";
            const isDraggedSelf = draggingKey === modKey;
            const isShaking = shakeKey === modKey;
            const cardPadding = "p-0";

            const shrinkWTarget = entry
              ? stepModuleSpan(mod.id, mod.colSpan, mod.rowSpan, "col", -1, MAX_GRID_COLS, MAX_GRID_ROWS, DEFAULT_MODULE_REGISTRY)
              : null;
            const growWTarget = entry
              ? stepModuleSpan(mod.id, mod.colSpan, mod.rowSpan, "col", 1, MAX_GRID_COLS, MAX_GRID_ROWS, DEFAULT_MODULE_REGISTRY)
              : null;
            const shrinkHTarget = entry
              ? stepModuleSpan(mod.id, mod.colSpan, mod.rowSpan, "row", -1, MAX_GRID_COLS, MAX_GRID_ROWS, DEFAULT_MODULE_REGISTRY)
              : null;
            const growHTarget = entry
              ? stepModuleSpan(mod.id, mod.colSpan, mod.rowSpan, "row", 1, MAX_GRID_COLS, MAX_GRID_ROWS, DEFAULT_MODULE_REGISTRY)
              : null;
            const canShrinkW = Boolean(shrinkWTarget);
            const canGrowW = Boolean(growWTarget);
            const canShrinkH = Boolean(shrinkHTarget);
            const canGrowH = Boolean(growHTarget);

            return (
              <div
                key={modKey}
                data-module-card-key={modKey}
                style={{
                  gridColumn: `${mappedCol + 1} / span ${mod.colSpan}`,
                  gridRow: `${mappedRow + 1} / span ${mod.rowSpan}`,
                }}
                onPointerDown={(e) => {
                  if (!editMode || e.button !== 0) return;
                  if ((e.target as HTMLElement).closest("button")) return;
                  if ((e.target as HTMLElement).closest("input")) return;
                  e.stopPropagation();
                  dragSessionRef.current = {
                    source: "cell",
                    moduleId: mod.id,
                    moduleKey: modKey,
                    colSpan: mod.colSpan,
                    rowSpan: mod.rowSpan,
                    startX: e.clientX,
                    startY: e.clientY,
                    activated: false,
                    overDock: false,
                    hoverBarPanelId: null,
                    snapCol: null,
                    snapRow: null,
                    lastSnapKey: "",
                  };
                }}
                className={`relative flex h-full min-h-0 min-w-0 flex-col rounded-2xl border transition-all duration-150 ${
                  editMode && moveMenuKey === modKey ? "z-40 overflow-visible" : "z-10 overflow-hidden"
                } ${cardPadding} ${
                  editMode
                    ? isDraggedSelf
                      ? "scale-[0.96] border-dashed border-black/25 bg-black/2 opacity-35 dark:border-white/25 dark:bg-white/2"
                      : isPomodoro
                      ? "scale-[0.985] border-dashed border-[#f59e0b]/65 bg-black/4 cursor-grab active:cursor-grabbing dark:bg-white/5"
                      : "scale-[0.985] border-dashed border-[var(--wdi-accent)]/60 bg-black/4 cursor-grab active:cursor-grabbing dark:bg-white/5"
                    : mod.id === "clock"
                    ? "border-transparent bg-transparent"
                    : "border-black/10 bg-black/3 dark:border-white/10 dark:bg-white/4"
                } ${isShaking ? "translate-x-1 ring-2 ring-rose-500/70" : ""}`}
              >
                <div
                  className={`flex h-full min-h-0 w-full min-w-0 flex-col ${
                    editMode ? "pointer-events-none select-none opacity-65" : ""
                  }`}
                >
                  <Suspense
                    fallback={
                      <div className="h-full w-full animate-pulse rounded-2xl bg-black/5 dark:bg-white/5" />
                    }
                  >
                    {renderModuleBody(mod)}
                  </Suspense>
                </div>

                {/* Controlli inline: 2 righe compatte su 1C (96 px), 1 riga su 2C+ */}
                {editMode && (() => {
                  const isNarrowCard = mod.colSpan === 1;
                  const sizeControls = (
                    <div
                      className={`flex min-w-0 items-center justify-center font-bold tabular-nums ${
                        isNarrowCard ? "gap-0.5 text-[8px]" : "gap-0.5 text-[8.5px]"
                      }`}
                    >
                      <button
                        type="button"
                        disabled={!canShrinkW}
                        onClick={() => shrinkWTarget && handleResizeModuleSpan(modKey, shrinkWTarget.colSpan, shrinkWTarget.rowSpan)}
                        title={t("modGrid.shrinkW")}
                        className={`rounded bg-black/6 leading-tight hover:bg-black/14 disabled:opacity-25 dark:bg-white/10 cursor-pointer ${
                          isNarrowCard ? "px-1 py-px" : "px-1"
                        }`}
                      >
                        -
                      </button>
                      <span className="opacity-70">{mod.colSpan}</span>
                      <button
                        type="button"
                        disabled={!canGrowW}
                        onClick={() => growWTarget && handleResizeModuleSpan(modKey, growWTarget.colSpan, growWTarget.rowSpan)}
                        title={t("modGrid.growW")}
                        className={`rounded bg-black/6 leading-tight hover:bg-black/14 disabled:opacity-25 dark:bg-white/10 cursor-pointer ${
                          isNarrowCard ? "px-1 py-px" : "px-1"
                        }`}
                      >
                        +
                      </button>
                      <span className="opacity-40">×</span>
                      <button
                        type="button"
                        disabled={!canShrinkH}
                        onClick={() => shrinkHTarget && handleResizeModuleSpan(modKey, shrinkHTarget.colSpan, shrinkHTarget.rowSpan)}
                        title={t("modGrid.shrinkH")}
                        className={`rounded bg-black/6 leading-tight hover:bg-black/14 disabled:opacity-25 dark:bg-white/10 cursor-pointer ${
                          isNarrowCard ? "px-1 py-px" : "px-1"
                        }`}
                      >
                        -
                      </button>
                      <span className="opacity-70">{mod.rowSpan}</span>
                      <button
                        type="button"
                        disabled={!canGrowH}
                        onClick={() => growHTarget && handleResizeModuleSpan(modKey, growHTarget.colSpan, growHTarget.rowSpan)}
                        title={t("modGrid.growH")}
                        className={`rounded bg-black/6 leading-tight hover:bg-black/14 disabled:opacity-25 dark:bg-white/10 cursor-pointer ${
                          isNarrowCard ? "px-1 py-px" : "px-1"
                        }`}
                      >
                        +
                      </button>
                    </div>
                  );
                  const actionControls = (
                    <div className="flex shrink-0 items-center gap-0.5">
                      {otherPanels.length > 0 && (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setMoveMenuKey((cur) => (cur === modKey ? null : modKey))
                            }
                            title={t("modGrid.moveToPanelTitle")}
                            className="flex h-4 w-4 items-center justify-center rounded-full bg-black/8 text-[9px] font-bold leading-none hover:bg-black/16 dark:bg-white/12 cursor-pointer"
                          >
                            ▸
                          </button>
                          {moveMenuKey === modKey && (
                            <div className="absolute right-0 top-5 z-50 min-w-28 rounded-xl border border-black/12 bg-white/98 p-1 shadow-lg dark:border-white/14 dark:bg-zinc-900">
                              {otherPanels.map((op) => (
                                <button
                                  key={op.id}
                                  type="button"
                                  onClick={() => handleMoveToOtherPanel(mod, op.id)}
                                  className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left text-[9.5px] font-semibold hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
                                >
                                  <ModularPanelIcon id={op.icon} className="h-3 w-3 shrink-0" />
                                  <span className="truncate">{op.title}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const res = removeModuleFromPanel(layoutsState, panel.id, modKey);
                          if (res.ok) {
                            const compactedState: PanelLayoutsState = {
                              ...res.state,
                              panels: res.state.panels.map((p) =>
                                p.id === panel.id
                                  ? compactPanelTracks(p, { minCols: 2, minRows: 2 }).panel
                                  : p
                              ),
                            };
                            setLayouts(compactedState);
                            flashStatus(t("focusLayout.parkedToast"));
                          }
                        }}
                        title={t("focusLayout.parkTitle")}
                        aria-label={t("focusLayout.parkAria")}
                        className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-500/15 text-[10px] font-bold leading-none text-rose-600 transition hover:bg-rose-500 hover:text-white dark:text-rose-300 cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  );
                  return isNarrowCard ? (
                    <div data-no-panel-swipe="true" className="absolute inset-x-1 top-1 z-30 flex flex-col gap-0.5 rounded-xl border border-black/12 bg-white/94 px-1 py-0.5 shadow-sm backdrop-blur-sm dark:border-white/14 dark:bg-zinc-900/94">
                      <div className="flex items-center justify-between gap-0.5">
                        <span aria-hidden="true" className="shrink-0 text-[9.5px] font-bold leading-none opacity-55">
                          ⋮⋮
                        </span>
                        {actionControls}
                      </div>
                      {sizeControls}
                    </div>
                  ) : (
                    <div data-no-panel-swipe="true" className="absolute inset-x-1 top-1 z-30 flex items-center justify-between gap-0.5 rounded-xl border border-black/12 bg-white/94 px-1 py-0.5 shadow-sm backdrop-blur-sm dark:border-white/14 dark:bg-zinc-900/94">
                      <span aria-hidden="true" className="shrink-0 text-[9.5px] font-bold leading-none opacity-55">
                        ⋮⋮
                      </span>
                      {sizeControls}
                      {actionControls}
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* Feedback rapido */}
      {editMode && statusMsg && (
        <div
          role="status"
          className={`mt-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
            statusWarn
              ? "bg-rose-500/15 text-rose-600 dark:text-rose-300"
              : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
          }`}
        >
          {statusMsg}
        </div>
      )}

      {/* Toolbar & Dock (solo in Modifica) */}
      {editMode && (
        <div className="mt-2 w-full space-y-1.5">
          {/* Toolbar principale griglia libera + pannelli custom */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-black/10 bg-black/4 px-2 py-1 text-[10px] dark:border-white/10 dark:bg-white/4">
            <div className="flex flex-wrap items-center gap-1">
              {/* Controlli colonne (1..12) e righe (1..4) */}
              <div className="flex items-center gap-0.5 rounded-lg bg-black/6 px-1 py-0.5 font-bold tabular-nums dark:bg-white/10">
                <button
                  type="button"
                  disabled={panel.cols <= MIN_GRID_COLS}
                  onClick={() => handleChangeGridSize(-1, 0)}
                  title={t("modGrid.removeCol")}
                  className="rounded px-1 hover:bg-black/12 disabled:opacity-30 cursor-pointer"
                >
                  −
                </button>
                <span className="px-0.5 opacity-80">{panel.cols}C</span>
                <button
                  type="button"
                  disabled={panel.cols >= MAX_GRID_COLS}
                  onClick={() => handleChangeGridSize(1, 0)}
                  title={t("modGrid.addCol")}
                  className="rounded px-1 hover:bg-black/12 disabled:opacity-30 cursor-pointer"
                >
                  +
                </button>
              </div>

              <div className="flex items-center gap-0.5 rounded-lg bg-black/6 px-1 py-0.5 font-bold tabular-nums dark:bg-white/10">
                <button
                  type="button"
                  disabled={panel.rows <= MIN_GRID_ROWS}
                  onClick={() => handleChangeGridSize(0, -1)}
                  title={t("modGrid.removeRow")}
                  className="rounded px-1 hover:bg-black/12 disabled:opacity-30 cursor-pointer"
                >
                  −
                </button>
                <span className="px-0.5 opacity-80">{panel.rows}R</span>
                <button
                  type="button"
                  disabled={panel.rows >= MAX_GRID_ROWS}
                  onClick={() => handleChangeGridSize(0, 1)}
                  title={t("modGrid.addRow")}
                  className="rounded px-1 hover:bg-black/12 disabled:opacity-30 cursor-pointer"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  setLayouts({
                    ...layoutsState,
                    widthMode:
                      layoutsState.widthMode === "dynamic" ? "fixed" : "dynamic",
                  })
                }
                title={t("focusLayout.widthModeTitle")}
                className="rounded-lg bg-black/6 px-2 py-0.5 font-semibold hover:bg-black/12 dark:bg-white/10 cursor-pointer"
              >
                {layoutsState.widthMode === "dynamic"
                  ? t("focusLayout.widthDynamic")
                  : t("focusLayout.widthFixed")}
              </button>

              <button
                type="button"
                onClick={() =>
                  setLayouts({
                    ...layoutsState,
                    emptyPolicy:
                      layoutsState.emptyPolicy === "collapse" ? "keep" : "collapse",
                  })
                }
                title={t("focusLayout.emptyPolicyTitle")}
                className="rounded-lg bg-black/6 px-2 py-0.5 font-semibold hover:bg-black/12 dark:bg-white/10 cursor-pointer"
              >
                {layoutsState.emptyPolicy === "collapse"
                  ? t("focusLayout.emptyCollapse")
                  : t("focusLayout.emptyKeep")}
              </button>

              <label
                className="flex items-center gap-1 rounded-lg bg-black/6 px-1.5 py-0.5 font-semibold dark:bg-white/10"
                title={t("focusLayout.gapTitle")}
              >
                <span className="opacity-65">{t("focusLayout.gapLabel")}</span>
                <input
                  type="range"
                  min={MIN_MODULE_GAP_PX}
                  max={MAX_MODULE_GAP_PX}
                  value={layoutsState.gapPx}
                  onChange={(e) =>
                    setLayouts({
                      ...layoutsState,
                      gapPx: clampGapPx(Number(e.target.value)),
                    })
                  }
                  className="h-1 w-10 accent-[var(--wdi-accent)] cursor-pointer"
                />
                <span className="w-4 text-right tabular-nums opacity-80">
                  {layoutsState.gapPx}
                </span>
              </label>

              {onToggleSnapSound && (
                <button
                  type="button"
                  onClick={onToggleSnapSound}
                  aria-pressed={snapSoundEnabled}
                  title={
                    snapSoundEnabled
                      ? t("focusLayout.snapSoundOn")
                      : t("focusLayout.snapSoundOff")
                  }
                  className={`flex h-5 w-5 items-center justify-center rounded-lg cursor-pointer ${
                    snapSoundEnabled ? "wdi-accent-chip" : "bg-black/6 opacity-55 dark:bg-white/10"
                  }`}
                >
                  <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    {snapSoundEnabled ? (
                      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    ) : (
                      <path d="M22 9l-6 6M16 9l6 6" />
                    )}
                  </svg>
                </button>
              )}

              <button
                type="button"
                disabled={!canCreateMorePanels}
                onClick={handleCreateCustomPanel}
                title={t("modGrid.newPanelTitle")}
                className="rounded-lg bg-black/6 px-2 py-0.5 font-bold hover:bg-black/12 disabled:opacity-40 dark:bg-white/10 cursor-pointer"
              >
                {t("modGrid.newPanelBtn")}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {panel.custom && (
                <>
                  {isRenaming ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const res = renamePanel(layoutsState, panel.id, titleDraft);
                        if (res.ok) setLayouts(res.state);
                        setIsRenaming(false);
                      }}
                      className="flex items-center gap-0.5"
                    >
                      <input
                        type="text"
                        value={titleDraft}
                        maxLength={24}
                        autoFocus
                        onChange={(e) => setTitleDraft(e.target.value)}
                        className="w-20 rounded bg-black/8 px-1.5 py-0.5 text-[10px] outline-none dark:bg-white/12"
                      />
                      <button
                        type="submit"
                        className="rounded wdi-accent-solid px-1.5 py-0.5 text-[9px] font-bold cursor-pointer"
                      >
                        OK
                      </button>
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsRenaming(true)}
                        title={t("modGrid.renamePanelTitle")}
                        className="rounded-lg bg-black/6 px-1.5 py-0.5 font-semibold hover:bg-black/12 dark:bg-white/10 cursor-pointer"
                      >
                        {panel.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const idx = (CUSTOM_PANEL_ICONS as readonly string[]).indexOf(panel.icon);
                          const nextIcon = CUSTOM_PANEL_ICONS[(idx + 1) % CUSTOM_PANEL_ICONS.length];
                          const res = renamePanel(layoutsState, panel.id, panel.title, nextIcon);
                          if (res.ok) setLayouts(res.state);
                        }}
                        title={t("modGrid.cycleIconTitle")}
                        className="flex h-5 w-5 items-center justify-center rounded-lg bg-black/6 hover:bg-black/12 dark:bg-white/10 cursor-pointer"
                      >
                        <ModularPanelIcon id={panel.icon} className="h-3 w-3" />
                      </button>
                      {panel.items.length > 0 && mergeTargetPanel && (
                        <button
                          type="button"
                          onClick={() =>
                            handleMergeCurrentCustomPanel(mergeTargetPanel.id)
                          }
                          title={t("modGrid.mergeIntoPanelTitle", {
                            name: mergeTargetPanel.title,
                            count: panel.items.length,
                          })}
                          className="rounded-lg bg-[var(--wdi-accent)]/15 px-1.5 py-0.5 font-bold text-[var(--wdi-accent)] transition hover:bg-[var(--wdi-accent)] hover:text-white cursor-pointer"
                        >
                          {t("modGrid.mergeIntoPanelBtn", {
                            name: mergeTargetPanel.title,
                          })}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteCurrentCustomPanel(
                            mergeTargetPanel?.id ?? "focus"
                          )
                        }
                        title={
                          panel.items.length > 0
                            ? t("modGrid.dissolvePanelTitle", {
                                count: panel.items.length,
                              })
                            : t("modGrid.deleteEmptyPanelTitle")
                        }
                        className="rounded-lg bg-rose-500/15 px-1.5 py-0.5 font-bold text-rose-600 hover:bg-rose-500 hover:text-white dark:text-rose-300 cursor-pointer"
                      >
                        ×
                      </button>
                    </>
                  )}
                </>
              )}

              <span
                title={
                  restGeometry.clampedToMax
                    ? t("modGrid.scrollColsHint")
                    : undefined
                }
                className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-bold tabular-nums ${
                  restGeometry.clampedToMax
                    ? "bg-amber-500/18 text-amber-700 dark:text-amber-300"
                    : "bg-black/5 opacity-75 dark:bg-white/8"
                }`}
              >
                {restGeometry.clampedToMax
                  ? `${restGeometry.innerWidthPx}⇄×${restGeometry.heightPx}`
                  : `${restGeometry.widthPx}×${restGeometry.heightPx}`}
              </span>

              {!panel.custom && onResetCurrentPanel && (
                <button
                  type="button"
                  onClick={() => {
                    onResetCurrentPanel();
                    flashStatus(t("focusLayout.resetToast"));
                  }}
                  className="rounded-lg bg-black/6 px-2 py-0.5 font-semibold opacity-80 hover:bg-black/12 hover:opacity-100 dark:bg-white/10 cursor-pointer"
                >
                  {t("focusLayout.resetBtn")}
                </button>
              )}

              <button
                type="button"
                onClick={() => setGalleryOpen((v) => !v)}
                aria-pressed={galleryOpen}
                title={t("gallery.toggleTitle")}
                className={`rounded-lg px-2 py-0.5 font-bold transition cursor-pointer ${
                  galleryOpen
                    ? "bg-[var(--wdi-accent)]/20 text-[var(--wdi-accent)] ring-1 ring-inset ring-[var(--wdi-accent)]/40"
                    : "bg-black/6 opacity-80 hover:bg-black/12 hover:opacity-100 dark:bg-white/10"
                }`}
              >
                {t("gallery.toggleBtn")}
              </button>

              <button
                type="button"
                onClick={() => setEditMode(false)}
                className="rounded-lg wdi-accent-solid px-2.5 py-0.5 font-bold shadow-sm hover:opacity-90 cursor-pointer"
              >
                {t("focusLayout.doneBtn")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Galleria Widget staccata sotto il pannello (Fase 4 — anteprime statiche + drag cross-gap) */}
      {editMode && galleryOpen && (
        <WidgetGalleryOverlay
          panelId={panel.id}
          panelRect={galleryPanelRect}
          placedSingletonLocations={placedSingletonLocations}
          gapPx={galleryGapPx}
          isDraggingFromGrid={isDraggingFromGrid}
          isDraggingFromGallery={isDraggingFromDock}
          overDock={overDock}
          galleryRef={dockRef}
          getModuleLabel={(id) => getModuleDisplayName(id, t)}
          onChangeGapPx={(nextGap) => {
            setGalleryGapPx(nextGap);
            try {
              localStorage.setItem("wdi_gallery_gap_px_v1", String(nextGap));
            } catch {
              // Ignora errori storage
            }
          }}
          onStartCardDrag={(entry, e) => {
            e.stopPropagation();
            dragSessionRef.current = {
              source: "dock",
              moduleId: entry.id,
              moduleKey: entry.id,
              colSpan: entry.defaultColSpan,
              rowSpan: entry.defaultRowSpan,
              startX: e.clientX,
              startY: e.clientY,
              activated: false,
              overDock: false,
              hoverBarPanelId: null,
              snapCol: null,
              snapRow: null,
              lastSnapKey: "",
            };
          }}
          onQuickAdd={handleQuickAddFromDock}
          onClose={() => setGalleryOpen(false)}
        />
      )}

      {/* Popover flottante impostazioni widget (slot unico condiviso via FloatingWidgetPopover) */}
      <Suspense fallback={null}>
      {activeSettingsMod &&
        openSettingsKey &&
        activeSettingsMod.id === "clock" && (
          <ClockSettingsOverlay
            prefs={getClockPrefs(openSettingsKey)}
            colSpan={activeSettingsMod.colSpan}
            rowSpan={activeSettingsMod.rowSpan}
            anchorRect={settingsAnchorRect}
            panelRect={settingsPanelRect}
            onUpdatePrefs={(patch) => updateClockPrefs(openSettingsKey, patch)}
            onClose={() => setOpenSettingsKey(null)}
          />
        )}
      {activeSettingsMod &&
        openSettingsKey &&
        activeSettingsMod.id === "weather" && (
          <WeatherSettingsPopover
            weather={widgets.weather ?? null}
            prefs={
              widgets.weatherPrefs ?? {
                city: "",
                unit: "C",
                showMinMax: true,
                showHumidity: true,
                showWind: true,
              }
            }
            themeIconStyle={widgets.weatherIconStyle ?? "classic"}
            iconOverride={weatherIconOverride}
            anchorRect={settingsAnchorRect}
            panelRect={settingsPanelRect}
            onUpdatePrefs={(next) => widgets.onUpdateWeatherPrefs?.(next)}
            onSelectCity={(city) => widgets.onSelectWeatherCity?.(city)}
            onChangeIconOverride={(next) => {
              setWeatherIconOverride(next);
              saveWeatherCardIconOverride(next);
            }}
            onRefresh={() => widgets.onRefreshWeather?.()}
            onOpenFullSettings={widgets.onOpenWeatherSettings}
            onClose={() => setOpenSettingsKey(null)}
          />
        )}
      {activeSettingsMod &&
        openSettingsKey &&
        activeSettingsMod.id === "media" && (
          <MediaSettingsPopover
            cardPrefs={mediaCardPrefs}
            mediaPrefs={widgets.mediaPrefs}
            localMedia={widgets.localMedia}
            anchorRect={settingsAnchorRect}
            panelRect={settingsPanelRect}
            onChangeCardPrefs={(patch) => {
              setMediaCardPrefs((prev) => {
                const next: MediaCardPrefs = { ...prev, ...patch };
                saveMediaCardPrefs(next);
                return next;
              });
            }}
            onUpdateMediaPrefs={widgets.onUpdateMediaPrefs}
            onSelectSource={widgets.onSelectMediaSource}
            onOpenFullSettings={widgets.onOpenMediaSettings}
            onClose={() => setOpenSettingsKey(null)}
          />
        )}
      {activeSettingsMod &&
        openSettingsKey &&
        activeSettingsMod.id === "webradio" && (
          <WebRadioSettingsPopover
            webRadio={widgets.webRadio}
            cardPrefs={radioCardPrefs}
            anchorRect={settingsAnchorRect}
            panelRect={settingsPanelRect}
            onChangeCardPrefs={(patch) => {
              setRadioCardPrefs((prev) => {
                const next: WebRadioCardPrefs = { ...prev, ...patch };
                saveWebRadioCardPrefs(next);
                return next;
              });
            }}
            onPauseForRadio={widgets.onPauseForRadio}
            onOpenFullSettings={widgets.onOpenRadioSettings}
            onClose={() => setOpenSettingsKey(null)}
          />
        )}
      {activeSettingsMod &&
        openSettingsKey &&
        activeSettingsMod.id === "battery" && (
          <BatterySettingsPopover
            battery={widgets.battery ?? null}
            prefs={
              widgets.batteryPrefs ?? {
                lowBatteryThreshold: 20,
                autoSwitchProfiles: false,
                preferredAcProfile: "balanced",
                preferredBatteryProfile: "power-saver",
              }
            }
            cardPrefs={batteryCardPrefs}
            isRefreshingBt={widgets.isRefreshingBt}
            anchorRect={settingsAnchorRect}
            panelRect={settingsPanelRect}
            onUpdatePrefs={(patch) => widgets.onUpdateBatteryPrefs?.(patch)}
            onChangeCardPrefs={(patch) => {
              setBatteryCardPrefs((prev) => {
                const next: BatteryCardPrefs = { ...prev, ...patch };
                saveBatteryCardPrefs(next);
                return next;
              });
            }}
            onSelectPowerProfile={widgets.onSelectPowerProfile}
            onSetBrightness={widgets.onSetBrightness}
            onRefreshBt={widgets.onRefreshBt}
            onOpenFullSettings={
              widgets.onOpenSectionSettings
                ? () => widgets.onOpenSectionSettings?.("sysmon")
                : undefined
            }
            onClose={() => setOpenSettingsKey(null)}
          />
        )}
      {activeSettingsMod &&
        openSettingsKey &&
        activeSettingsMod.id === "sysmon" && (
          <SysMonSettingsPopover
            prefs={
              widgets.sysMonPrefs ?? {
                showCpuCompact: true,
                showRamCompact: true,
                showDiskSection: true,
                showTopProcesses: true,
              }
            }
            cardPrefs={sysMonCardPrefs}
            anchorRect={settingsAnchorRect}
            panelRect={settingsPanelRect}
            onUpdatePrefs={(patch) => widgets.onUpdateSysMonPrefs?.(patch)}
            onChangeCardPrefs={(patch) => {
              setSysMonCardPrefs((prev) => {
                const next: SysMonCardPrefs = { ...prev, ...patch };
                saveSysMonCardPrefs(next);
                return next;
              });
            }}
            onOpenFullSettings={
              widgets.onOpenSectionSettings
                ? () => widgets.onOpenSectionSettings?.("sysmon")
                : undefined
            }
            onClose={() => setOpenSettingsKey(null)}
          />
        )}
      {activeSettingsMod &&
        openSettingsKey &&
        activeSettingsMod.id === "volume" && (
          <VolumeSettingsPopover
            volume={widgets.volume ?? null}
            prefs={widgets.volumePrefs ?? { wheelStep: 5 }}
            cardPrefs={volumeCardPrefs}
            anchorRect={settingsAnchorRect}
            panelRect={settingsPanelRect}
            onUpdatePrefs={(patch) => widgets.onUpdateVolumePrefs?.(patch)}
            onChangeCardPrefs={(patch) => {
              setVolumeCardPrefs((prev) => {
                const next: VolumeCardPrefs = { ...prev, ...patch };
                saveVolumeCardPrefs(next);
                return next;
              });
            }}
            onSelectOutputDevice={widgets.onSelectOutputDevice}
            onToggleMute={widgets.onToggleMute}
            onOpenFullSettings={
              widgets.onOpenSectionSettings
                ? () => widgets.onOpenSectionSettings?.("volume")
                : undefined
            }
            onClose={() => setOpenSettingsKey(null)}
          />
        )}
      {activeSettingsMod &&
        openSettingsKey &&
        activeSettingsMod.id === "quicktoggles" && (
          <QuickTogglesSettingsPopover
            quickActions={widgets.quickActions ?? null}
            prefs={
              widgets.quickActionsPrefs ?? {
                enabledActions: [
                  "bluetooth",
                  "wifi",
                  "airplane",
                  "display_off",
                  "lock",
                  "recycle",
                  "sleep",
                  "restart",
                ],
              }
            }
            cardPrefs={quickTogglesCardPrefs}
            anchorRect={settingsAnchorRect}
            panelRect={settingsPanelRect}
            onUpdatePrefs={(patch) => widgets.onUpdateQuickActionsPrefs?.(patch)}
            onChangeCardPrefs={(patch) => {
              setQuickTogglesCardPrefs((prev) => {
                const next: QuickTogglesCardPrefs = { ...prev, ...patch };
                saveQuickTogglesCardPrefs(next);
                return next;
              });
            }}
            onRefreshQuickActions={widgets.onRefreshQuickActions}
            onEmptyRecycleBin={widgets.onEmptyRecycleBin}
            onOpenFullSettings={
              widgets.onOpenSectionSettings
                ? () => widgets.onOpenSectionSettings?.("quickactions")
                : undefined
            }
            onClose={() => setOpenSettingsKey(null)}
          />
        )}
      {activeSettingsMod &&
        openSettingsKey &&
        activeSettingsMod.id === "notes" && (
          <NotesSettingsPopover
            prefs={widgets.notesPrefs}
            cardPrefs={notesCardPrefs}
            completedCount={widgets.notes.items.filter((i) => i.done).length}
            anchorRect={settingsAnchorRect}
            panelRect={settingsPanelRect}
            onUpdatePrefs={(patch) => widgets.onUpdateNotesPrefs?.(patch)}
            onChangeCardPrefs={(patch) => {
              setNotesCardPrefs((prev) => {
                const next: NotesCardPrefs = { ...prev, ...patch };
                saveNotesCardPrefs(next);
                return next;
              });
            }}
            onClearCompleted={widgets.onClearCompletedNotes}
            onOpenFullSettings={
              widgets.onOpenSectionSettings
                ? () => widgets.onOpenSectionSettings?.("notes")
                : undefined
            }
            onClose={() => setOpenSettingsKey(null)}
          />
        )}
      {activeSettingsMod &&
        openSettingsKey &&
        activeSettingsMod.id === "pomodoro" && (
          <PomodoroSettingsPopover
            prefs={widgets.pomodoroPrefs}
            cardPrefs={pomodoroCardPrefs}
            eyeBreakEnabled={widgets.eyeBreakEnabled}
            onToggleEyeBreak={widgets.onToggleEyeBreak}
            anchorRect={settingsAnchorRect}
            panelRect={settingsPanelRect}
            onUpdatePrefs={(patch) => widgets.onUpdatePomodoroPrefs?.(patch)}
            onChangeCardPrefs={(patch) => {
              setPomodoroCardPrefs((prev) => {
                const next: PomodoroCardPrefs = { ...prev, ...patch };
                savePomodoroCardPrefs(next);
                return next;
              });
            }}
            onOpenFullSettings={
              widgets.onOpenSectionSettings
                ? () => widgets.onOpenSectionSettings?.("notes")
                : undefined
            }
            onClose={() => setOpenSettingsKey(null)}
          />
        )}
      {activeSettingsMod &&
        openSettingsKey &&
        activeSettingsMod.id === "colorpicker" && (
          <ColorPickerSettingsPopover
            defaultFormat={colorPickerDefaultFmt}
            cardPrefs={colorPickerCardPrefs}
            anchorRect={settingsAnchorRect}
            panelRect={settingsPanelRect}
            onChangeDefaultFormat={(fmt) => {
              setColorPickerDefaultFmt(fmt);
              try {
                localStorage.setItem(COLOR_PICKER_FORMAT_KEY, fmt);
              } catch {
                // Ignore
              }
            }}
            onChangeCardPrefs={(patch) => {
              setColorPickerCardPrefs((prev) => {
                const next: ColorPickerCardPrefs = { ...prev, ...patch };
                saveColorPickerCardPrefs(next);
                return next;
              });
            }}
            onClearHistory={() => setColorPickerClearSeq((s) => s + 1)}
            onClose={() => setOpenSettingsKey(null)}
          />
        )}
      {activeSettingsMod &&
        openSettingsKey &&
        activeSettingsMod.id === "karaoke" && (
          <KaraokeSettingsPopover
            mediaPrefs={widgets.mediaPrefs}
            cardPrefs={karaokeCardPrefs}
            anchorRect={settingsAnchorRect}
            panelRect={settingsPanelRect}
            onUpdateMediaPrefs={widgets.onUpdateMediaPrefs}
            onChangeCardPrefs={(patch) => {
              setKaraokeCardPrefs((prev) => {
                const next: KaraokeCardPrefs = { ...prev, ...patch };
                saveKaraokeCardPrefs(next);
                return next;
              });
            }}
            onOpenFullSettings={
              widgets.onOpenSectionSettings
                ? () => widgets.onOpenSectionSettings?.("media")
                : undefined
            }
            onClose={() => setOpenSettingsKey(null)}
          />
        )}
      {activeSettingsMod &&
        openSettingsKey &&
        activeSettingsMod.id === "launcher" && (
          <LauncherSettingsPopover
            cardPrefs={launcherCardPrefs}
            anchorRect={settingsAnchorRect}
            panelRect={settingsPanelRect}
            onChangeCardPrefs={(patch) => {
              setLauncherCardPrefs((prev) => {
                const next: LauncherCardPrefs = { ...prev, ...patch };
                saveLauncherCardPrefs(next);
                return next;
              });
            }}
            onOpenFullSettings={
              widgets.onOpenSectionSettings
                ? () => widgets.onOpenSectionSettings?.("dashboard")
                : undefined
            }
            onClose={() => setOpenSettingsKey(null)}
          />
        )}
      </Suspense>

      {/* Ghost fluttuante */}
      {editMode && draggingKey && ghostPos && (
        <div
          aria-hidden="true"
          style={{ left: ghostPos.x, top: ghostPos.y }}
          className={`pointer-events-none fixed z-50 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-bold text-white shadow-xl backdrop-blur-md ${
            overDock
              ? "border-rose-400 bg-rose-950/92"
              : draggingModId === "pomodoro"
              ? "border-[#f59e0b] bg-zinc-900/92"
              : "border-[var(--wdi-accent)] bg-zinc-900/92"
          }`}
        >
          <ModularPanelIcon id={draggingModId} className="h-3.5 w-3.5 shrink-0" />
          <span>{getModuleDisplayName(draggingModId, t)}</span>
          <span className="rounded bg-white/15 px-1 py-px text-[8.5px] tabular-nums">
            {overDock ? t("focusLayout.ghostPark") : `${draggingSpan.c}×${draggingSpan.r}`}
          </span>
        </div>
      )}
    </div>
  );
};
