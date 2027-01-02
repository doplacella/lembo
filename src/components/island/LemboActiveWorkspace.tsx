import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  BarBehaviorPreferences,
  BatteryPreferences,
  CalendarPreferences,
  ClipboardPreferences,
  ContactsPreferences,
  DashboardPreferences,
  DrivePreferences,
  DropShelfPreferences,
  FileToolsPreferences,
  LiveActivityPreferences,
  NetworkPreferences,
  NewsPreferences,
  NotesPreferences,
  PluginConfig,
  PluginId,
  QuickActionsPreferences,
  RecentFilesPreferences,
  ScreenshotPreferences,
  SysMonPreferences,
  TranslatorPreferences,
  VolumePreferences,
  WhatsAppPreferences,
} from "../../types/plugins";
import {
  APPEARANCE_PREFS_KEY,
  BAR_BEHAVIOR_PREFS_KEY,
  DEFAULT_BAR_BEHAVIOR_PREFS,
  BATTERY_PREFS_KEY,
  CALENDAR_PREFS_KEY,
  CLIPBOARD_PREFS_KEY,
  COMPACT_INDICATORS_PREFS_KEY,
  DEFAULT_BATTERY_PREFS,
  DEFAULT_COMPACT_INDICATORS_PREFS,
  DEFAULT_CALENDAR_PREFS,
  DEFAULT_CLIPBOARD_PREFS,
  CONTACTS_PREFS_KEY,
  DASHBOARD_PREFS_KEY,
  DEFAULT_CONTACTS_PREFS,
  DEFAULT_DASHBOARD_PREFS,
  DEFAULT_DRIVE_PREFS,
  DEFAULT_DROPSHELF_PREFS,
  DEFAULT_FILETOOLS_PREFS,
  DEFAULT_LIVE_ACTIVITY_PREFS,
  DEFAULT_NETWORK_PREFS,
  DEFAULT_NEWS_PREFS,
  DEFAULT_NOTES_PREFS,
  DEFAULT_QUICKACTIONS_PREFS,
  DEFAULT_RECENT_FILES_PREFS,
  DEFAULT_SCREENSHOT_PREFS,
  DEFAULT_SYSMON_PREFS,
  DEFAULT_TRANSLATOR_PREFS,
  DEFAULT_VOLUME_PREFS,
  DRIVE_PREFS_KEY,
  DROPSHELF_PREFS_KEY,
  FILETOOLS_PREFS_KEY,
  LIVE_ACTIVITY_PREFS_KEY,
  loadSavedJson,
  loadSavedPlugins,
  NETWORK_PREFS_KEY,
  NEWS_PREFS_KEY,
  NOTES_PREFS_KEY,
  POMODORO_PREFS_KEY,
  QUICKACTIONS_PREFS_KEY,
  RECENT_FILES_PREFS_KEY,
  savePluginsList,
  savePrefJson,
  SCREENSHOT_PREFS_KEY,
  SYSMON_PREFS_KEY,
  TRANSLATOR_PREFS_KEY,
  VOLUME_PREFS_KEY,
  WHATSAPP_PREFS_KEY,
  DEFAULT_WHATSAPP_PREFS,
} from "../../utils/preferences";
import {
  getContainerTransition,
  getContentMotionProps,
  getPanelSwitchMotionProps,
  getUltraMorphTransition,
} from "../../utils/motionPresets";
import {
  buildNotchSCurveGeometry,
  interpolateNotchFootInset,
  interpolateNotchWingWidth,
} from "../../utils/notchGeometry";
import {
  getAccentMeta,
  hexToRgba,
  opacityToTransparencyPercent,
  resolveBarShadowFilter,
  resolveIconVisibility,
  resolveScrollbarVars,
  resolveSurfaceVisuals,
} from "../../utils/themeSkins";
import { PluginIcon } from "../PluginIcon";
import { useSmtcMedia } from "../../hooks/useSmtcMedia";
import { useSysMon } from "../../hooks/useSysMon";
import { pickTodayCalendarEvents } from "../../utils/pomodoroCore";
import { useWeather } from "../../hooks/useWeather";
import { useMeetings } from "../../hooks/useMeetings";
import { useWhatsApp } from "../../hooks/useWhatsApp";
import { useGoogleWorkspace } from "../../hooks/useGoogleWorkspace";
import { useGoogleContacts } from "../../hooks/useGoogleContacts";
import { useRecentFiles } from "../../hooks/useRecentFiles";
import { useDropShelf } from "../../hooks/useDropShelf";
import { useLanShare } from "../../hooks/useLanShare";
import { useFileTools } from "../../hooks/useFileTools";
import { useScreenshots } from "../../hooks/useScreenshots";
import { useClipboard } from "../../hooks/useClipboard";
import { useNetwork } from "../../hooks/useNetwork";
import { useBattery } from "../../hooks/useBattery";
import { useBluetoothBattery } from "../../hooks/useBluetoothBattery";
import {
  detectSensitiveClipboardText,
  findExpiredSensitiveItemIds,
} from "../../utils/clipboardCore";
import { useQuickActions } from "../../hooks/useQuickActions";
import { useNotes } from "../../hooks/useNotes";
import { useTranslator } from "../../hooks/useTranslator";
import { useNews } from "../../hooks/useNews";
import { useBarDragReorder } from "../../hooks/useBarDragReorder";
import { usePanelLayoutState } from "../../hooks/usePanelLayoutState";
import { useActiveModulesSync } from "../../hooks/useActiveModulesSync";
import { ModularPanelIcon } from "../plugins/modular/ModularPanelIcon";
import type { ModularWidgetsBundle } from "../plugins/modular/ModularPanelGrid";

const LazyModularPanelGrid = lazy(() =>
  import("../plugins/modular/ModularPanelGrid").then((m) => ({
    default: m.ModularPanelGrid,
  }))
);
import { EtchedDivider } from "../ui/EtchedDivider";
import {
  type PanelLayoutsState,
  clonePanelLayoutsState,
  computePanelGeometry,
  createDefaultPanelLayoutsState,
  sanitizePanelLayoutsState,
} from "../../utils/panelLayoutCore";
import {
  type WorkspaceProfileId,
  type WorkspaceProfileSnapshot,
  applyPluginEntriesToCurrent,
  buildRecommendedProfilePreset,
  copyProfileInStore,
  getOppositeWorkspaceProfile,
  saveSnapshotIntoStore,
  switchProfileInStore,
  toProfilePluginEntries,
} from "../../utils/workspaceProfilesCore";
import {
  dispatchLocalPrefsSync,
  loadWorkspaceProfilesStore,
  saveWorkspaceProfilesStore,
} from "../../utils/workspaceProfilesStorage";
import type { TelemetryTab } from "../plugins/SystemTelemetryWidget";
import {
  BOTTOM_RADIUS,
  COLLAPSED_HEIGHT,
  EAR_RADIUS,
  ULTRA_COLLAPSE_COMMIT_MS,
  ULTRA_COMPACT_HEIGHT,
  ULTRA_WHEEL_THRESHOLD,
  UNIFIED_PANEL_HEIGHT_PX,
  getPluginTabWidth,
  normalizeWheelDeltaY,
} from "./constants";
import {
  NotchBackdropSvg,
  type NotchBackdropDomGeom,
  type NotchBackdropDomHandle,
} from "./NotchBackdropSvg";
import { IslandOverflowDrawer } from "./IslandOverflowDrawer";
import { BarSettingsPopover } from "./BarSettingsPopover";
import { IslandExpandedPanel } from "./IslandExpandedPanel";
import { SystemHudStrip } from "./SystemHudStrip";
import { NotchBottomProgress } from "./NotchBottomProgress";
import { translatePluginLabel, useI18n } from "../../i18n";
import type { ActiveWorkspaceProps } from "./lemboTypes";
import { useIslandSystemHuds } from "./hooks/useIslandSystemHuds";
import { useIslandLiveActivities } from "./hooks/useIslandLiveActivities";
import { useIslandActiveTelemetry } from "./hooks/useIslandActiveTelemetry";
import { useIslandMorphEngine } from "./hooks/useIslandMorphEngine";
import { useIslandBottomProgress } from "./hooks/useIslandBottomProgress";

const DETACHED_PANEL_TOP_PAD_PX = 8;
const DETACHED_DOCK_GAP_PX = 12;
const DETACHED_DOCK_HEIGHT_PX = 40;

function resolveWakePlugin(
  requested: PluginId,
  available: readonly PluginConfig[]
): PluginId | null {
  if (available.some((p) => p.id === requested && p.enabled)) return requested;
  if (available.some((p) => p.id === "notes" && p.enabled)) return "notes";
  return available.find((p) => p.enabled)?.id ?? null;
}

export const LemboActiveWorkspace: React.FC<ActiveWorkspaceProps> = ({
  effectiveTheme,
  appearancePrefs,
  mediaPrefs,
  onUpdateMediaPrefs,
  weatherPrefs,
  onUpdateWeatherPrefs,
  pomodoroPrefs,
  pomodoro,
  onPomodoroToggleRunning,
  onPomodoroReset,
  onPomodoroSwitchPhase,
  onPomodoroSetCustomMinutes,
  pomodoroFocusTarget,
  onPomodoroSelectTarget,
  pomodoroEyeBreakEnabled,
  onPomodoroToggleEyeBreak,
  pomodoroEyeBreakDue,
  pomodoroEyeBreakSecondsLeft,
  onPomodoroStartEyeBreak,
  onPomodoroDismissEyeBreak,
  webRadio,
  localMedia,
  lastActiveSource,
  onSelectMediaSource,
  onPauseForRadio,
  volumeState,
  downloadsState,
  systemHud,
  triggerSystemHud,
  volumeHudSuppressedRef,
  collapsingHudSuppressedRef,
  initialOpenPlugin,
  initialTelemetryTab = null,
  onConsumedInitialPlugin,
  morphFromUltra,
  collapseTargetWidth,
  externalCollapseSeq,
  onReportBarWidth,
  onFinishCollapseToUltra,
  onNotifyWheelToggleAttempt,
}) => {
  const { t } = useI18n();
  const [plugins, setPlugins] = useState<PluginConfig[]>(loadSavedPlugins);
  const [hoveredPlugin, setHoveredPlugin] = useState<PluginId | null>(null);
  const [pinnedPlugin, setPinnedPlugin] = useState<PluginId | null>(() =>
    initialOpenPlugin ? resolveWakePlugin(initialOpenPlugin, plugins) : null
  );
  const pinnedPluginRef = useRef<PluginId | null>(pinnedPlugin);
  pinnedPluginRef.current = pinnedPlugin;
  const [liveActivityPlugin, setLiveActivityPlugin] = useState<PluginId | null>(
    null
  );


  const [iconsRowWidth, setIconsRowWidth] = useState<number>(420);
  const [liveWidth, setLiveWidth] = useState<number>(
    morphFromUltra ? morphFromUltra.width : 420
  );
  const [contentHeight, setContentHeight] = useState<number>(0);
  const [contentMinWidth, setContentMinWidth] = useState<number>(0);
  const baseTargetWidthRef = useRef<number>(420);
  const maxInnerWRef = useRef<number>(900);
  const [liveHeight, setLiveHeight] = useState<number>(
    morphFromUltra ? morphFromUltra.height : COLLAPSED_HEIGHT
  );
  const [overflowOpen, setOverflowOpen] = useState<boolean>(false);
  const [isCollapsingToUltra, setIsCollapsingToUltra] = useState<boolean>(false);
  const [isEnteringFromUltra, setIsEnteringFromUltra] = useState<boolean>(
    Boolean(morphFromUltra)
  );
  const [telemetryTab, setTelemetryTab] = useState<TelemetryTab>("sysmon");
  const [calendarExpandedView, setCalendarExpandedView] = useState<boolean>(false);
  const [focusEditMode, setFocusEditMode] = useState<boolean>(false);
  const [activeCustomPanelId, setActiveCustomPanelId] = useState<string | null>(null);
  const [dragHoverBarPanelId, setDragHoverBarPanelId] = useState<string | null>(null);
  const focusEditModeRef = useRef<boolean>(false);
  focusEditModeRef.current = focusEditMode;
  const [widgetSettingsOpen, setWidgetSettingsOpen] = useState<boolean>(false);
  const [readingMode, setReadingMode] = useState<boolean>(false);
  useEffect(() => {
    invoke<boolean>("get_reading_mode")
      .then((active) => setReadingMode(Boolean(active)))
      .catch(() => {});
  }, []);
  const widgetSettingsOpenRef = useRef<boolean>(false);
  widgetSettingsOpenRef.current = widgetSettingsOpen;
  const [barSettingsOpen, setBarSettingsOpen] = useState<boolean>(false);
  const barSettingsOpenRef = useRef<boolean>(false);
  barSettingsOpenRef.current = barSettingsOpen;
  const [barAnchorRect, setBarAnchorRect] = useState<DOMRect | null>(null);
  const [barPanelRect, setBarPanelRect] = useState<DOMRect | null>(null);
  const [forceClosePopoverSeq, setForceClosePopoverSeq] = useState<number>(0);
  const panelLayouts = usePanelLayoutState();
  const [barBehaviorPrefs, setBarBehaviorPrefs] =
    useState<BarBehaviorPreferences>(() =>
      loadSavedJson(BAR_BEHAVIOR_PREFS_KEY, DEFAULT_BAR_BEHAVIOR_PREFS)
    );

  const [liveActivityPrefs, setLiveActivityPrefs] =
    useState<LiveActivityPreferences>(() =>
      loadSavedJson(LIVE_ACTIVITY_PREFS_KEY, DEFAULT_LIVE_ACTIVITY_PREFS)
    );
  const [calendarPrefs, setCalendarPrefs] = useState<CalendarPreferences>(() =>
    loadSavedJson(CALENDAR_PREFS_KEY, DEFAULT_CALENDAR_PREFS)
  );
  const [recentFilesPrefs, setRecentFilesPrefs] =
    useState<RecentFilesPreferences>(() =>
      loadSavedJson(RECENT_FILES_PREFS_KEY, DEFAULT_RECENT_FILES_PREFS)
    );
  const [drivePrefs, setDrivePrefs] = useState<DrivePreferences>(() =>
    loadSavedJson(DRIVE_PREFS_KEY, DEFAULT_DRIVE_PREFS)
  );
  const [dropShelfPrefs, setDropShelfPrefs] = useState<DropShelfPreferences>(() =>
    loadSavedJson(DROPSHELF_PREFS_KEY, DEFAULT_DROPSHELF_PREFS)
  );
  const [fileToolsPrefs, setFileToolsPrefs] = useState<FileToolsPreferences>(() =>
    loadSavedJson(FILETOOLS_PREFS_KEY, DEFAULT_FILETOOLS_PREFS)
  );
  const [screenshotPrefs, setScreenshotPrefs] = useState<ScreenshotPreferences>(
    () => loadSavedJson(SCREENSHOT_PREFS_KEY, DEFAULT_SCREENSHOT_PREFS)
  );
  const [clipboardPrefs, setClipboardPrefs] = useState<ClipboardPreferences>(
    () => loadSavedJson(CLIPBOARD_PREFS_KEY, DEFAULT_CLIPBOARD_PREFS)
  );
  const [networkPrefs, setNetworkPrefs] = useState<NetworkPreferences>(() =>
    loadSavedJson(NETWORK_PREFS_KEY, DEFAULT_NETWORK_PREFS)
  );
  const [batteryPrefs, setBatteryPrefs] = useState<BatteryPreferences>(() =>
    loadSavedJson(BATTERY_PREFS_KEY, DEFAULT_BATTERY_PREFS)
  );
  const [notesPrefs, setNotesPrefs] = useState<NotesPreferences>(() =>
    loadSavedJson(NOTES_PREFS_KEY, DEFAULT_NOTES_PREFS)
  );
  const [volumePrefs, setVolumePrefs] = useState<VolumePreferences>(() =>
    loadSavedJson(VOLUME_PREFS_KEY, DEFAULT_VOLUME_PREFS)
  );
  const [sysMonPrefs, setSysMonPrefs] = useState<SysMonPreferences>(() =>
    loadSavedJson(SYSMON_PREFS_KEY, DEFAULT_SYSMON_PREFS)
  );
  const [whatsappPrefs, setWhatsappPrefs] = useState<WhatsAppPreferences>(() =>
    loadSavedJson(WHATSAPP_PREFS_KEY, DEFAULT_WHATSAPP_PREFS)
  );
  const [contactsPrefs, setContactsPrefs] = useState<ContactsPreferences>(() =>
    loadSavedJson(CONTACTS_PREFS_KEY, DEFAULT_CONTACTS_PREFS)
  );
  const [dashboardPrefs, setDashboardPrefs] = useState<DashboardPreferences>(
    () => loadSavedJson(DASHBOARD_PREFS_KEY, DEFAULT_DASHBOARD_PREFS)
  );
  const [profileToast, setProfileToast] = useState<string | null>(null);
  const pluginsRef = useRef<PluginConfig[]>(plugins);
  pluginsRef.current = plugins;
  const dashboardPrefsRef = useRef<DashboardPreferences>(dashboardPrefs);
  dashboardPrefsRef.current = dashboardPrefs;
  const layoutsStateRef = useRef<PanelLayoutsState>(panelLayouts.layoutsState);
  layoutsStateRef.current = panelLayouts.layoutsState;
  const isApplyingProfileRef = useRef<boolean>(false);
  const profileToastTimerRef = useRef<number | null>(null);
  const switchWorkspaceProfileRef = useRef<
    (target: WorkspaceProfileId, skipDashSave?: boolean) => void
  >(() => {});
  const [quickActionsPrefs, setQuickActionsPrefs] =
    useState<QuickActionsPreferences>(() =>
      loadSavedJson(QUICKACTIONS_PREFS_KEY, DEFAULT_QUICKACTIONS_PREFS)
    );
  const [translatorPrefs, setTranslatorPrefs] =
    useState<TranslatorPreferences>(() =>
      loadSavedJson(TRANSLATOR_PREFS_KEY, DEFAULT_TRANSLATOR_PREFS)
    );
  const [newsPrefs, setNewsPrefs] = useState<NewsPreferences>(() =>
    loadSavedJson(NEWS_PREFS_KEY, DEFAULT_NEWS_PREFS)
  );

  const activePlugin: PluginId | null =
    pinnedPlugin ?? hoveredPlugin ?? liveActivityPlugin;

  const customPanels = useMemo(
    () => panelLayouts.layoutsState.panels.filter((p) => p.custom),
    [panelLayouts.layoutsState.panels]
  );

  const visibleModularPanelForMedia = activeCustomPanelId
    ? customPanels.find((p) => p.id === activeCustomPanelId) ?? null
    : activePlugin === "notes"
    ? panelLayouts.layoutsState.panels.find((p) => p.id === "focus") ?? null
    : null;
  const hasModularMediaVisible = Boolean(
    visibleModularPanelForMedia?.items.some((m) => m.id === "media")
  );
  const hasModularRadioVisible = Boolean(
    visibleModularPanelForMedia?.items.some((m) => m.id === "webradio")
  );
  const hasModularMediaVisibleRef = useRef<boolean>(false);
  hasModularMediaVisibleRef.current = hasModularMediaVisible;
  const hasModularRadioVisibleRef = useRef<boolean>(false);
  hasModularRadioVisibleRef.current = hasModularRadioVisible;

  useEffect(() => {
    if (activeCustomPanelId && !customPanels.some((p) => p.id === activeCustomPanelId)) {
      setActiveCustomPanelId(null);
      setFocusEditMode(false);
    }
  }, [activeCustomPanelId, customPanels]);

  useEffect(() => {
    if (activePlugin !== "notes" && !activeCustomPanelId && focusEditModeRef.current) {
      setFocusEditMode(false);
    }
  }, [activePlugin, activeCustomPanelId]);

  useEffect(() => {
    if (!focusEditMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setFocusEditMode(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [focusEditMode]);

  const {
    media,
    lyrics,
    livePositionMs,
    togglePlayPause,
    nextTrack,
    prevTrack,
    stopPlayback,
    toggleShuffle,
    isShuffleActive,
    seekToMs,
    retryLyrics,
  } = useSmtcMedia({
    positionTickMs: activePlugin === "media" || hasModularMediaVisible ? 250 : 0,
    skipApps: true,
  });
  const { sysmon, cpuHistory, ramHistory, killError, terminateProcess } = useSysMon();
  const { network, dlHistory, ulHistory, resetSession: resetNetworkSession } =
    useNetwork(networkPrefs.pingHost);
  const {
    battery,
    profileError,
    brightnessError,
    selectPowerProfile,
    setBrightnessPercent,
  } = useBattery();
  const { btDevices, btLoaded, isRefreshingBt, refreshBt } = useBluetoothBattery();
  const {
    quickActions,
    actionError: quickActionError,
    busyAction: quickBusyAction,
    refreshQuickActions,
    toggleBluetooth,
    toggleWifi,
    toggleAirplaneMode,
    emptyRecycleBin,
    runSystemAction,
  } = useQuickActions();
  const {
    notes,
    addItem: addNoteItem,
    toggleDone: toggleNoteDone,
    togglePin: toggleNotePin,
    setItemTag: setNoteTag,
    deleteItem: deleteNoteItem,
    clearCompleted: clearCompletedNotes,
  } = useNotes();
  const {
    volume,
    spectrum,
    setVolumePercent,
    toggleMute,
    selectOutputDevice,
    setAppVolumePercent,
    toggleAppMute,
  } = volumeState;

  const { weather, setCity, refresh } = useWeather(weatherPrefs.city);
  const {
    meetings,
    refreshMeetings,
    toggleMicMute,
    setMicVolume,
    launchPlatform: launchMeetingPlatform,
  } = useMeetings();
  const {
    whatsapp,
    isRefreshing: isRefreshingWhatsApp,
    refreshWhatsApp,
    markAsRead: markWhatsAppRead,
    markAllAsRead: markAllWhatsAppRead,
    clearAll: clearAllWhatsApp,
    openWhatsApp,
    sendQuickMessage,
  } = useWhatsApp();
  const {
    contacts: googleContacts,
    isRefreshingContacts,
    refreshContacts,
    openContactAction,
  } = useGoogleContacts();
  const {
    google,
    isSyncing: isGoogleSyncing,
    saveCredentialsAndConnect,
    connectGoogle,
    refreshGoogle,
    createCalendarEvent,
    updateCalendarEvent,
    deleteCalendarEvent,
    createGoogleTask,
    updateGoogleTask,
    deleteGoogleTask,
    openUrl,
  } = useGoogleWorkspace();
  const {
    recentFiles,
    isRefreshing: isRefreshingRecentFiles,
    refreshRecentFiles,
    openFile: openRecentLocalFile,
    openFileLocation: openRecentLocalFileLocation,
  } = useRecentFiles();
  const isClipboardEnabledRef = useRef<boolean>(true);
  isClipboardEnabledRef.current = plugins.some(
    (p) => p.id === "clipboard" && p.enabled
  );

  const dragOpenedClipboardRef = useRef<boolean>(false);

  const handleDropDragEnterBar = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (
      dropShelfPrefs.autoOpenOnDrag &&
      isClipboardEnabledRef.current &&
      !pinnedPluginRef.current
    ) {
      dragOpenedClipboardRef.current = true;
      setHoveredPlugin("clipboard");
    }
  }, [dropShelfPrefs.autoOpenOnDrag]);
  const handleDropDragLeaveBar = useCallback(() => {
    if (!dragOpenedClipboardRef.current) return;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      if (!dragOpenedClipboardRef.current) return;
      dragOpenedClipboardRef.current = false;
      setHoveredPlugin((prev) => (prev === "clipboard" ? null : prev));
    }, 120);
  }, []);
  const handleDropFilesDropped = useCallback(() => {
    dragOpenedClipboardRef.current = false;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (isClipboardEnabledRef.current) {
      setHoveredPlugin(null);
      setPinnedPlugin("clipboard");
    }
  }, []);
  const handleFileToolsDropped = useCallback(() => {
    dragOpenedClipboardRef.current = false;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setHoveredPlugin(null);
    setPinnedPlugin("filetools");
  }, []);
  const {
    shelf: dropShelf,
    isDragOverBar,
    isBusy: isDropShelfBusy,
    feedbackMsg: dropShelfFeedback,
    errorMsg: dropShelfError,
    pickFiles: pickFilesForDropShelf,
    addPaths: addPathsToDropShelf,
    removeItem: removeDropShelfItem,
    clearShelf: clearDropShelf,
    openItem: openDropShelfItem,
    revealItem: revealDropShelfItem,
    copyFilesToClipboard: copyDropShelfToClipboard,
    createZipArchive: createDropShelfZip,
    setClearOnExit: setDropShelfClearOnExit,
  } = useDropShelf({
    onDragEnterBar: handleDropDragEnterBar,
    onDragLeaveBar: handleDropDragLeaveBar,
    onFilesDropped: handleDropFilesDropped,
  });
  const fileTools = useFileTools({
    onFilesDroppedOnTool: handleFileToolsDropped,
  });
  const {
    screenshots,
    copiedId,
    ocrBusy,
    ocrFeedback,
    refreshScreenshots,
    captureNow,
    openFile: openScreenshotFile,
    deleteFile: deleteScreenshotFile,
    openFolder: openScreenshotsFolder,
    copyToClipboard: copyScreenshotToClipboard,
    extractTextFromScreenshot,
  } = useScreenshots();
  const {
    clipboard,
    feedbackId: clipboardFeedbackId,
    triggerItem: triggerClipboardItem,
    togglePin: togglePinClipboardItem,
    deleteItem: deleteClipboardItem,
    clearHistory: clearClipboardHistory,
  } = useClipboard();
  const handleLanFileReceivedRef = useRef<(fileName: string) => void>(() => {});
  const {
    lanShareStatus,
    lanShareBusy,
    lanShareError,
    lanShareRemainingSec,
    startLanShare,
    stopLanShare,
  } = useLanShare({
    onFileReceived: (fileName) => handleLanFileReceivedRef.current(fileName),
  });
  const handleUpdateTranslatorPrefs = useCallback(
    (patch: Partial<TranslatorPreferences>) => {
      setTranslatorPrefs((prev) => {
        const next = { ...prev, ...patch };
        savePrefJson(TRANSLATOR_PREFS_KEY, next);
        return next;
      });
    },
    []
  );
  const translator = useTranslator(translatorPrefs, handleUpdateTranslatorPrefs);
  const news = useNews(newsPrefs);

  const notchRef = useRef<HTMLDivElement>(null);
  const iconsRowRef = useRef<HTMLDivElement>(null);
  const [expandedInnerEl, setExpandedInnerEl] = useState<HTMLDivElement | null>(
    null
  );
  const closeTimerRef = useRef<number | null>(null);
  const liveActivityTimerRef = useRef<number | null>(null);
  const isPointerInsideRef = useRef<boolean>(false);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== "undefined" ? window.innerWidth : 960
  );
  const notchSpotlightRef = useRef<SVGCircleElement>(null);
  const notchRimGradRef = useRef<SVGRadialGradientElement>(null);
  const notchRimPathRef = useRef<SVGPathElement>(null);
  const notchSpotlightRafRef = useRef<number | null>(null);
  const activeEarRRef = useRef<number>(EAR_RADIUS);
  const backdropDomRef = useRef<NotchBackdropDomHandle | null>(null);
  const expandedClipRef = useRef<HTMLDivElement>(null);
  const panelDragTrackRef = useRef<HTMLDivElement>(null);
  const detachedDockWrapperRef = useRef<HTMLDivElement>(null);
  const isDockDetachedRef = useRef<boolean>(false);
  const lastSentDockBoundsRef = useRef<string>("");
  const reportDetachedDockBoundsRef = useRef<() => void>(() => {});
  const panelSwipeCooldownRef = useRef<number>(0);
  const panelDragSnapTimerRef = useRef<number | null>(null);
  const suppressSwipeClickRef = useRef<boolean>(false);
  const suppressSwipeClickTimerRef = useRef<number | null>(null);
  const activePanelDragCleanupRef = useRef<(() => void) | null>(null);
  const panelNavEntriesRef = useRef<
    ({ kind: "plugin"; id: PluginId } | { kind: "custom"; id: string })[]
  >([]);
  const activeNavKeyRef = useRef<string | null>(null);
  const stepActivePanelRef = useRef<(delta: -1 | 1) => void>(() => {});
  const lastLiveGeomRef = useRef<NotchBackdropDomGeom | null>(null);
  const isAnimatingGeomRef = useRef<boolean>(false);
  const didHideBackdropForMotionRef = useRef<boolean>(false);
  const blurSettledFramesRef = useRef<number>(0);
  const syncLiveFrameRef = useRef<((forceCommitState?: boolean) => boolean) | null>(null);
  const prevActivePluginRef = useRef<PluginId | null>(initialOpenPlugin);
  const switchedWhileOpenRef = useRef<boolean>(false);
  const prevCollapsedWidthRef = useRef<number>(420);
  const [isBarWidthResizing, setIsBarWidthResizing] = useState<boolean>(false);
  const barWidthResizeTimerRef = useRef<number | null>(null);

  const lastContactsRetryRef = useRef<number>(0);
  const suppressHoverUntilRef = useRef<number>(
    initialOpenPlugin ? Date.now() + 750 : 0
  );
  const isCollapsingRef = useRef<boolean>(false);
  const collapseTimerRef = useRef<number | null>(null);
  const enterMorphTimerRef = useRef<number | null>(null);
  const wheelAccumRef = useRef<number>(0);
  const wheelResetTimerRef = useRef<number | null>(null);
  const wheelSqueezeActiveRef = useRef<boolean>(false);
  const wheelTransformResetTimerRef = useRef<number | null>(null);
  const lastExternalCollapseSeqRef = useRef<number>(externalCollapseSeq);
  const finishCollapseRef = useRef(onFinishCollapseToUltra);
  finishCollapseRef.current = onFinishCollapseToUltra;
  const reportBarWidthRef = useRef(onReportBarWidth);
  reportBarWidthRef.current = onReportBarWidth;
  const collapseTargetWidthRef = useRef(collapseTargetWidth);
  collapseTargetWidthRef.current = collapseTargetWidth;
  const animationsEnabledRef = useRef(appearancePrefs.animationsEnabled);
  animationsEnabledRef.current = appearancePrefs.animationsEnabled;

  const clearLiveActivityTimer = useCallback(() => {
    if (liveActivityTimerRef.current !== null) {
      window.clearTimeout(liveActivityTimerRef.current);
      liveActivityTimerRef.current = null;
    }
  }, []);

  const resetWheelSqueeze = useCallback((animated: boolean) => {
    wheelAccumRef.current = 0;
    wheelSqueezeActiveRef.current = false;
    if (wheelResetTimerRef.current !== null) {
      window.clearTimeout(wheelResetTimerRef.current);
      wheelResetTimerRef.current = null;
    }
    if (wheelTransformResetTimerRef.current !== null) {
      window.clearTimeout(wheelTransformResetTimerRef.current);
      wheelTransformResetTimerRef.current = null;
    }
    const el = notchRef.current;
    if (el) {
      el.style.transition = animated
        ? "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)"
        : "";
      el.style.transform = "";
      if (animated) {
        wheelTransformResetTimerRef.current = window.setTimeout(() => {
          wheelTransformResetTimerRef.current = null;
          if (notchRef.current && !wheelSqueezeActiveRef.current) {
            notchRef.current.style.transition = "";
            syncLiveFrameRef.current?.(true);
          }
        }, 230);
      }
    }
  }, []);

  const beginSmoothCollapseToUltra = useCallback(() => {
    if (isCollapsingRef.current) return;
    isCollapsingRef.current = true;
    collapsingHudSuppressedRef.current = true;
    resetWheelSqueeze(false);
    if (enterMorphTimerRef.current !== null) {
      window.clearTimeout(enterMorphTimerRef.current);
      enterMorphTimerRef.current = null;
    }
    setIsEnteringFromUltra(false);
    dragOpenedClipboardRef.current = false;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    clearLiveActivityTimer();
    setFocusEditMode(false);
    setWidgetSettingsOpen(false);
    setBarSettingsOpen(false);
    setOverflowOpen(false);
    setHoveredPlugin(null);
    setPinnedPlugin(null);
    setActiveCustomPanelId(null);
    setLiveActivityPlugin(null);
    if (notchSpotlightRafRef.current !== null) {
      window.cancelAnimationFrame(notchSpotlightRafRef.current);
      notchSpotlightRafRef.current = null;
    }
    activePanelDragCleanupRef.current?.();
    if (panelDragSnapTimerRef.current !== null) {
      window.clearTimeout(panelDragSnapTimerRef.current);
      panelDragSnapTimerRef.current = null;
    }
    if (panelDragTrackRef.current) {
      panelDragTrackRef.current.style.transition = "";
      panelDragTrackRef.current.style.transform = "";
      panelDragTrackRef.current.style.opacity = "";
      panelDragTrackRef.current.style.willChange = "";
    }
    if (expandedClipRef.current) {
      expandedClipRef.current.style.cursor = "";
    }
    notchSpotlightRef.current?.setAttribute("opacity", "0");
    notchRimPathRef.current?.setAttribute("opacity", "0");

    const finalTargetW = Math.max(74, Math.min(720, collapseTargetWidthRef.current));
    if (!animationsEnabledRef.current) {
      finishCollapseRef.current(finalTargetW);
      return;
    }

    setIsCollapsingToUltra(true);
    if (collapseTimerRef.current !== null) {
      window.clearTimeout(collapseTimerRef.current);
    }
    collapseTimerRef.current = window.setTimeout(() => {
      collapseTimerRef.current = null;
      finishCollapseRef.current(finalTargetW);
    }, ULTRA_COLLAPSE_COMMIT_MS);
  }, [clearLiveActivityTimer, resetWheelSqueeze]);

  useEffect(() => {
    if (!morphFromUltra) return;
    if (!appearancePrefs.animationsEnabled) {
      setIsEnteringFromUltra(false);
      return;
    }
    setIsEnteringFromUltra(true);
    enterMorphTimerRef.current = window.setTimeout(() => {
      enterMorphTimerRef.current = null;
      setIsEnteringFromUltra(false);
    }, 430);
    return () => {
      if (enterMorphTimerRef.current !== null) {
        window.clearTimeout(enterMorphTimerRef.current);
        enterMorphTimerRef.current = null;
      }
    };
  }, [morphFromUltra, appearancePrefs.animationsEnabled]);

  useEffect(() => {
    if (externalCollapseSeq !== lastExternalCollapseSeqRef.current) {
      lastExternalCollapseSeqRef.current = externalCollapseSeq;
      beginSmoothCollapseToUltra();
    }
  }, [externalCollapseSeq, beginSmoothCollapseToUltra]);

  useEffect(() => {
    return () => {
      if (collapseTimerRef.current !== null) {
        window.clearTimeout(collapseTimerRef.current);
      }
      if (enterMorphTimerRef.current !== null) {
        window.clearTimeout(enterMorphTimerRef.current);
      }
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
      if (wheelTransformResetTimerRef.current !== null) {
        window.clearTimeout(wheelTransformResetTimerRef.current);
      }
    };
  }, []);

  useIslandSystemHuds({
    handleLanFileReceivedRef,
    volumeHudSuppressedRef,
    collapsingHudSuppressedRef,
    battery,
    btDevices,
    btLoaded,
    activePlugin,
    telemetryTab,
    triggerSystemHud,
  });

  // Auto-rimozione opzionale delle voci sensibili (OTP, chiavi, password) dagli Appunti
  useEffect(() => {
    const ttlMinutes = clipboardPrefs.autoClearSensitiveMinutes ?? 0;
    if (ttlMinutes <= 0 || clipboard.items.length === 0) return;

    const sweep = () => {
      const sensMap = new Map(
        clipboard.items.map((it) => [
          it.id,
          it.itemType === "image" ? null : detectSensitiveClipboardText(it.text),
        ])
      );
      const nowSec = Math.floor(Date.now() / 1000);
      const expired = findExpiredSensitiveItemIds(
        clipboard.items,
        nowSec,
        ttlMinutes,
        sensMap
      );
      for (const id of expired) {
        deleteClipboardItem(id);
      }
    };

    sweep();
    const timer = window.setInterval(sweep, 15_000);
    return () => window.clearInterval(timer);
  }, [clipboardPrefs.autoClearSensitiveMinutes, clipboard.items, deleteClipboardItem]);


  const triggerLiveActivity = useCallback(
    (pluginId: PluginId) => {
      if (!liveActivityPrefs.enabled) return;
      if (!plugins.some((p) => p.id === pluginId && p.enabled)) return;

      clearLiveActivityTimer();
      setLiveActivityPlugin(pluginId);

      const durationMs = Math.max(3, liveActivityPrefs.autoCloseSeconds) * 1000;
      liveActivityTimerRef.current = window.setTimeout(() => {
        if (!isPointerInsideRef.current) {
          setLiveActivityPlugin(null);
        }
      }, durationMs);
    },
    [
      liveActivityPrefs.enabled,
      liveActivityPrefs.autoCloseSeconds,
      plugins,
      clearLiveActivityTimer,
    ]
  );

  // Apertura automatica se invocata da pillola Ultra-compatta o scorciatoia globale
  useEffect(() => {
    if (initialOpenPlugin) {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      clearLiveActivityTimer();
      setLiveActivityPlugin(null);
      setHoveredPlugin(null);
      if (initialTelemetryTab) {
        setTelemetryTab(initialTelemetryTab);
      }
      setPinnedPlugin(resolveWakePlugin(initialOpenPlugin, pluginsRef.current));
      // Evita che l'hover immediato sulla nuova riga icone sovrascriva il pannello della pillola selezionata
      suppressHoverUntilRef.current = Date.now() + 750;
      onConsumedInitialPlugin();
    }
  }, [initialOpenPlugin, initialTelemetryTab, onConsumedInitialPlugin, clearLiveActivityTimer]);

  // Ascolta scorciatoie da tastiera globali Win32 (Alt+V Appunti, Alt+N Note)
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    listen<string>("hotkey:open-plugin", (event) => {
      const raw = event.payload;
      const target = (
        raw === "dropshelf"
          ? "clipboard"
          : raw === "pomodoro"
          ? "notes"
          : raw === "network" || raw === "battery"
          ? "sysmon"
          : raw
      ) as PluginId;
      if (raw === "network" || raw === "battery") {
        setTelemetryTab(raw);
      }
      if (target) {
        setOverflowOpen(false);
        setActiveCustomPanelId(null);
        clearLiveActivityTimer();
        setLiveActivityPlugin(null);
        setHoveredPlugin(null);
        setPinnedPlugin((prev) => (prev === target ? null : target));
      }
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, [clearLiveActivityTimer]);

  const showProfileToast = useCallback((msg: string) => {
    setProfileToast(msg);
    if (profileToastTimerRef.current !== null) {
      window.clearTimeout(profileToastTimerRef.current);
    }
    profileToastTimerRef.current = window.setTimeout(() => {
      profileToastTimerRef.current = null;
      setProfileToast(null);
    }, 2000);
  }, []);

  const captureLiveProfileSnapshot = useCallback((): WorkspaceProfileSnapshot => {
    return {
      panelLayouts: clonePanelLayoutsState(layoutsStateRef.current),
      plugins: toProfilePluginEntries(pluginsRef.current),
      compactIndicators: loadSavedJson(
        COMPACT_INDICATORS_PREFS_KEY,
        DEFAULT_COMPACT_INDICATORS_PREFS
      ),
      updatedAtMs: Date.now(),
    };
  }, []);

  const syncLiveIntoActiveProfile = useCallback(
    (overrides?: Partial<WorkspaceProfileSnapshot>) => {
      if (isApplyingProfileRef.current) return;
      const curProfile = dashboardPrefsRef.current.activeProfile;
      const store = loadWorkspaceProfilesStore(curProfile);
      const snap: WorkspaceProfileSnapshot = {
        ...captureLiveProfileSnapshot(),
        ...overrides,
      };
      const nextStore = saveSnapshotIntoStore(store, curProfile, snap);
      nextStore.activeProfile = curProfile;
      saveWorkspaceProfilesStore(nextStore);
    },
    [captureLiveProfileSnapshot]
  );

  const applyProfileSnapshot = useCallback(
    (
      targetProfile: WorkspaceProfileId,
      snapshot: WorkspaceProfileSnapshot,
      toastText: string,
      skipDashSave = false
    ) => {
      isApplyingProfileRef.current = true;
      try {
        const sanitizedPanels = sanitizePanelLayoutsState(snapshot.panelLayouts);
        layoutsStateRef.current = sanitizedPanels;
        panelLayouts.updateLayoutsState(sanitizedPanels);

        const nextPlugins = applyPluginEntriesToCurrent(
          snapshot.plugins,
          pluginsRef.current
        );
        pluginsRef.current = nextPlugins;
        setPlugins(nextPlugins);
        savePluginsList(nextPlugins);

        savePrefJson(COMPACT_INDICATORS_PREFS_KEY, snapshot.compactIndicators);
        dispatchLocalPrefsSync();

        if (!skipDashSave) {
          const nextDash: DashboardPreferences = {
            ...dashboardPrefsRef.current,
            activeProfile: targetProfile,
          };
          dashboardPrefsRef.current = nextDash;
          setDashboardPrefs(nextDash);
          savePrefJson(DASHBOARD_PREFS_KEY, nextDash);
        }

        setFocusEditMode(false);
        setHoveredPlugin((cur) =>
          cur && !nextPlugins.some((p) => p.id === cur && p.enabled) ? null : cur
        );
        setPinnedPlugin((cur) =>
          cur && !nextPlugins.some((p) => p.id === cur && p.enabled) ? null : cur
        );
        setActiveCustomPanelId((cur) =>
          cur && !sanitizedPanels.panels.some((p) => p.id === cur) ? null : cur
        );
        setIsBarWidthResizing(true);
        if (barWidthResizeTimerRef.current !== null) {
          window.clearTimeout(barWidthResizeTimerRef.current);
        }
        barWidthResizeTimerRef.current = window.setTimeout(() => {
          barWidthResizeTimerRef.current = null;
          setIsBarWidthResizing(false);
        }, 280);

        panelLayouts.playSnapTick();
        showProfileToast(toastText);
      } finally {
        isApplyingProfileRef.current = false;
      }
    },
    [panelLayouts.updateLayoutsState, panelLayouts.playSnapTick, showProfileToast]
  );

  const switchWorkspaceProfile = useCallback(
    (targetProfile: WorkspaceProfileId, skipDashSave = false) => {
      const prevProfile = dashboardPrefsRef.current.activeProfile;
      if (targetProfile === prevProfile) return;
      const store = loadWorkspaceProfilesStore(prevProfile);
      const { store: nextStore, targetSnapshot, createdFresh } =
        switchProfileInStore(
          store,
          prevProfile,
          targetProfile,
          captureLiveProfileSnapshot()
        );
      saveWorkspaceProfilesStore(nextStore);
      const label =
        targetProfile === "work"
          ? t("settings.dashboard.profileWork")
          : t("settings.dashboard.profilePersonal");
      applyProfileSnapshot(
        targetProfile,
        targetSnapshot,
        createdFresh
          ? t("profiles.createdToast", { name: label })
          : t("profiles.switchedToast", { name: label }),
        skipDashSave
      );
    },
    [applyProfileSnapshot, captureLiveProfileSnapshot, t]
  );
  switchWorkspaceProfileRef.current = switchWorkspaceProfile;

  const handleApplyWorkspacePreset = useCallback(
    (profileId: WorkspaceProfileId) => {
      const preset = buildRecommendedProfilePreset(profileId);
      const store = loadWorkspaceProfilesStore(dashboardPrefsRef.current.activeProfile);
      const nextStore = saveSnapshotIntoStore(store, profileId, preset);
      saveWorkspaceProfilesStore(nextStore);
      const label =
        profileId === "work"
          ? t("settings.dashboard.profileWork")
          : t("settings.dashboard.profilePersonal");
      if (profileId === dashboardPrefsRef.current.activeProfile) {
        applyProfileSnapshot(
          profileId,
          preset,
          t("profiles.presetAppliedToast", { name: label })
        );
      } else {
        showProfileToast(t("profiles.presetAppliedToast", { name: label }));
      }
    },
    [applyProfileSnapshot, showProfileToast, t]
  );

  const handleCopyWorkspaceProfileToOther = useCallback(() => {
    const curProfile = dashboardPrefsRef.current.activeProfile;
    const otherProfile = getOppositeWorkspaceProfile(curProfile);
    const store = loadWorkspaceProfilesStore(curProfile);
    const nextStore = copyProfileInStore(
      store,
      curProfile,
      otherProfile,
      captureLiveProfileSnapshot()
    );
    saveWorkspaceProfilesStore(nextStore);
    const targetLabel =
      otherProfile === "work"
        ? t("settings.dashboard.profileWork")
        : t("settings.dashboard.profilePersonal");
    panelLayouts.playSnapTick();
    showProfileToast(t("profiles.copiedToast", { name: targetLabel }));
  }, [captureLiveProfileSnapshot, panelLayouts.playSnapTick, showProfileToast, t]);

  const handleUpdateLayoutsStateWithProfile = useCallback(
    (next: PanelLayoutsState) => {
      const clean = sanitizePanelLayoutsState(next);
      layoutsStateRef.current = clean;
      panelLayouts.updateLayoutsState(clean);
      syncLiveIntoActiveProfile({ panelLayouts: clean });
    },
    [panelLayouts.updateLayoutsState, syncLiveIntoActiveProfile]
  );

  const handleResetFocusLayoutWithProfile = useCallback(() => {
    const defaults = createDefaultPanelLayoutsState();
    const next = clonePanelLayoutsState(layoutsStateRef.current);
    next.gapPx = defaults.gapPx;
    next.widthMode = defaults.widthMode;
    next.emptyPolicy = defaults.emptyPolicy;
    const idx = next.panels.findIndex((p) => p.id === "focus");
    if (idx !== -1) {
      next.panels[idx] = defaults.panels[0];
    } else {
      next.panels.unshift(defaults.panels[0]);
    }
    handleUpdateLayoutsStateWithProfile(next);
  }, [handleUpdateLayoutsStateWithProfile]);

  const handleSavePluginsWithProfile = useCallback(
    (nextPlugins: PluginConfig[]) => {
      pluginsRef.current = nextPlugins;
      savePluginsList(nextPlugins);
      syncLiveIntoActiveProfile({ plugins: toProfilePluginEntries(nextPlugins) });
    },
    [syncLiveIntoActiveProfile]
  );

  // Ricarica preferenze quando cambiano nella finestra Impostazioni
  useEffect(() => {
    const reloadAllPrefs = () => {
      if (isApplyingProfileRef.current) return;
      const nextDash = loadSavedJson(DASHBOARD_PREFS_KEY, DEFAULT_DASHBOARD_PREFS);
      if (nextDash.activeProfile !== dashboardPrefsRef.current.activeProfile) {
        dashboardPrefsRef.current = nextDash;
        setDashboardPrefs(nextDash);
        switchWorkspaceProfileRef.current(nextDash.activeProfile, true);
        return;
      }

      const nextPlugins = loadSavedPlugins();
      pluginsRef.current = nextPlugins;
      setPlugins(nextPlugins);
      setHoveredPlugin((cur) =>
        cur && !nextPlugins.some((p) => p.id === cur && p.enabled) ? null : cur
      );
      setPinnedPlugin((cur) =>
        cur && !nextPlugins.some((p) => p.id === cur && p.enabled) ? null : cur
      );
      setIsBarWidthResizing(true);
      if (barWidthResizeTimerRef.current !== null) {
        window.clearTimeout(barWidthResizeTimerRef.current);
      }
      barWidthResizeTimerRef.current = window.setTimeout(() => {
        barWidthResizeTimerRef.current = null;
        setIsBarWidthResizing(false);
      }, 280);
      setLiveActivityPrefs(
        loadSavedJson(LIVE_ACTIVITY_PREFS_KEY, DEFAULT_LIVE_ACTIVITY_PREFS)
      );
      setCalendarPrefs(loadSavedJson(CALENDAR_PREFS_KEY, DEFAULT_CALENDAR_PREFS));
      setRecentFilesPrefs(
        loadSavedJson(RECENT_FILES_PREFS_KEY, DEFAULT_RECENT_FILES_PREFS)
      );
      setDrivePrefs(loadSavedJson(DRIVE_PREFS_KEY, DEFAULT_DRIVE_PREFS));
      setDropShelfPrefs(loadSavedJson(DROPSHELF_PREFS_KEY, DEFAULT_DROPSHELF_PREFS));
      setFileToolsPrefs(loadSavedJson(FILETOOLS_PREFS_KEY, DEFAULT_FILETOOLS_PREFS));
      setScreenshotPrefs(
        loadSavedJson(SCREENSHOT_PREFS_KEY, DEFAULT_SCREENSHOT_PREFS)
      );
      setClipboardPrefs(
        loadSavedJson(CLIPBOARD_PREFS_KEY, DEFAULT_CLIPBOARD_PREFS)
      );
      setNetworkPrefs(loadSavedJson(NETWORK_PREFS_KEY, DEFAULT_NETWORK_PREFS));
      setBatteryPrefs(loadSavedJson(BATTERY_PREFS_KEY, DEFAULT_BATTERY_PREFS));
      setNotesPrefs(loadSavedJson(NOTES_PREFS_KEY, DEFAULT_NOTES_PREFS));
      setVolumePrefs(loadSavedJson(VOLUME_PREFS_KEY, DEFAULT_VOLUME_PREFS));
      setSysMonPrefs(loadSavedJson(SYSMON_PREFS_KEY, DEFAULT_SYSMON_PREFS));
      setWhatsappPrefs(loadSavedJson(WHATSAPP_PREFS_KEY, DEFAULT_WHATSAPP_PREFS));
      setContactsPrefs(loadSavedJson(CONTACTS_PREFS_KEY, DEFAULT_CONTACTS_PREFS));
      setBarBehaviorPrefs(
        loadSavedJson(BAR_BEHAVIOR_PREFS_KEY, DEFAULT_BAR_BEHAVIOR_PREFS)
      );
      dashboardPrefsRef.current = nextDash;
      setDashboardPrefs(nextDash);
      setQuickActionsPrefs(
        loadSavedJson(QUICKACTIONS_PREFS_KEY, DEFAULT_QUICKACTIONS_PREFS)
      );
      setTranslatorPrefs(
        loadSavedJson(TRANSLATOR_PREFS_KEY, DEFAULT_TRANSLATOR_PREFS)
      );
      setNewsPrefs(loadSavedJson(NEWS_PREFS_KEY, DEFAULT_NEWS_PREFS));
      const store = loadWorkspaceProfilesStore(nextDash.activeProfile);
      const synced = saveSnapshotIntoStore(store, nextDash.activeProfile, {
        panelLayouts: clonePanelLayoutsState(layoutsStateRef.current),
        plugins: toProfilePluginEntries(nextPlugins),
        compactIndicators: loadSavedJson(
          COMPACT_INDICATORS_PREFS_KEY,
          DEFAULT_COMPACT_INDICATORS_PREFS
        ),
        updatedAtMs: Date.now(),
      });
      synced.activeProfile = nextDash.activeProfile;
      saveWorkspaceProfilesStore(synced);
    };

    let unlisten: (() => void) | undefined;
    listen("settings:prefs-updated", reloadAllPrefs).then((fn) => {
      unlisten = fn;
    });

    window.addEventListener("storage", reloadAllPrefs);
    return () => {
      if (unlisten) unlisten();
      window.removeEventListener("storage", reloadAllPrefs);
    };
  }, []);

  useIslandLiveActivities({
    media,
    pomodoro,
    google,
    calendarPrefs,
    whatsapp,
    battery,
    batteryPrefs,
    liveActivityPrefs,
    selectPowerProfile,
    setTelemetryTab,
    triggerLiveActivity,
  });

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const {
    draggingPluginId,
    dragOffsetX,
    registerIconButton,
    beginDragPointerDown,
    isDragActivated,
    consumeSuppressedClick,
  } = useBarDragReorder({
    plugins,
    onSetPlugins: setPlugins,
    onSavePlugins: handleSavePluginsWithProfile,
    onDragActivated: () => {
      clearCloseTimer();
      clearLiveActivityTimer();
      setLiveActivityPlugin(null);
      setHoveredPlugin(null);
    },
  });

  const handleIconEnter = (id: PluginId) => {
    if (isCollapsingRef.current) return;
    if (isDragActivated()) return;
    if (Date.now() < suppressHoverUntilRef.current) return;
    clearCloseTimer();
    // Se un pannello è aperto e fissato, il passaggio del mouse sulle altre icone non deve chiuderlo né aprirle
    if (pinnedPluginRef.current || activeCustomPanelId) return;
    clearLiveActivityTimer();
    setLiveActivityPlugin(null);
    setHoveredPlugin(id);
  };

  const openSettings = (section = "bar") => {
    clearCloseTimer();
    clearLiveActivityTimer();
    setHoveredPlugin(null);
    setPinnedPlugin(null);
    setLiveActivityPlugin(null);
    invoke("open_settings_window", { section }).catch(console.error);
  };

  const handleTriggerCapture = () => {
    clearCloseTimer();
    setHoveredPlugin(null);
    setPinnedPlugin(null);
    setLiveActivityPlugin(null);
    window.setTimeout(() => {
      captureNow();
    }, 140);
  };

  const handleIconContextAction = (pluginId: PluginId) => {
    switch (pluginId) {
      case "volume":
        if (volume) toggleMute();
        break;
      case "media":
        if (localMedia.isPlaying) {
          localMedia.togglePlayPause();
        } else if (webRadio.activeStation) {
          if (!webRadio.isPlaying && !webRadio.isBuffering) {
            onPauseForRadio();
          }
          webRadio.togglePlayPauseRadio();
        } else if (localMedia.activeTrack && !media?.isPlaying) {
          localMedia.togglePlayPause();
        } else {
          if (!media?.isPlaying) {
            onSelectMediaSource("smtc");
          }
          togglePlayPause();
        }
        break;
      case "meetings":
        toggleMicMute();
        break;
      case "notes":
        onPomodoroToggleRunning();
        break;
      case "screenshot":
        handleTriggerCapture();
        break;
      case "clipboard":
        if (clipboard.items.length > 0) {
          handleTriggerClipboard(clipboard.items[0].id, true);
        }
        break;
      case "weather":
        refresh();
        break;
      case "drive":
        refreshRecentFiles();
        if (google.authenticated) refreshGoogle();
        break;
      case "calendar":
        if (google.authenticated) refreshGoogle();
        break;
      case "whatsapp":
        refreshWhatsApp();
        break;
      case "dashboard":
        refresh();
        if (google.authenticated) refreshGoogle();
        refreshWhatsApp();
        refreshQuickActions();
        break;
      case "quickactions":
        refreshQuickActions();
        break;
      case "news":
        void news.refresh(true);
        break;
      default:
        setHoveredPlugin(null);
        setPinnedPlugin((prev) => (prev === pluginId ? null : pluginId));
        break;
    }
  };

  const handleTriggerClipboard = (id: string, autoPaste: boolean) => {
    triggerClipboardItem(id, autoPaste);
    if (autoPaste) {
      clearCloseTimer();
      setHoveredPlugin(null);
      setPinnedPlugin(null);
      setLiveActivityPlugin(null);
    }
  };

  const enabledPlugins = useMemo(() => plugins.filter((p) => p.enabled), [plugins]);
  const enabledBarPluginIds = useMemo(
    () => enabledPlugins.map((p) => p.id),
    [enabledPlugins]
  );
  const activeModulesSync = useActiveModulesSync({
    panels: panelLayouts.layoutsState.panels,
    enabledBarPluginIds,
    activePluginId: activePlugin,
    activeCustomPanelId,
    isLocalMediaPlaying: Boolean(localMedia.isPlaying),
    isRadioPlaying: Boolean(webRadio.isPlaying || webRadio.isBuffering),
    isSmtcPlaying: Boolean(media?.isPlaying),
  });
  const visibleEnabledPlugins = enabledPlugins.filter((p) => {
    if (
      p.id === "meetings" &&
      barBehaviorPrefs.autoHideMeetingsWhenIdle &&
      !meetings.micInUse &&
      !meetings.cameraInUse &&
      activePlugin !== "meetings"
    ) {
      return false;
    }
    return true;
  });

  const maxVisibleIcons = barBehaviorPrefs.maxVisibleBarIcons;
  const hasOverflowIcons =
    maxVisibleIcons > 0 && visibleEnabledPlugins.length > maxVisibleIcons;
  const primaryBarPlugins = hasOverflowIcons
    ? visibleEnabledPlugins.slice(0, maxVisibleIcons)
    : visibleEnabledPlugins;
  const overflowBarPlugins = hasOverflowIcons
    ? visibleEnabledPlugins.slice(maxVisibleIcons)
    : [];
  const isOverflowDrawerVisible =
    hasOverflowIcons && overflowOpen && !activePlugin;
  volumeHudSuppressedRef.current = activePlugin === "volume";
  collapsingHudSuppressedRef.current = isCollapsingToUltra;

  // Misura larghezza della riga icone indipendentemente dal cambio pannello in hover
  useEffect(() => {
    const measureIconsRow = () => {
      if (isCollapsingRef.current || wheelSqueezeActiveRef.current) return;
      if (iconsRowRef.current) {
        const w = Math.ceil(iconsRowRef.current.scrollWidth);
        if (w > 0) {
          // Ignora micro-variazioni da 1px (es. cambio cifre badge/orologio) per mantenere ferma la barra
          setIconsRowWidth((prev) => (Math.abs(prev - w) >= 2 ? w : prev));
          reportBarWidthRef.current(Math.max(96, w));
        }
      }
    };

    measureIconsRow();
    const ro = new ResizeObserver(measureIconsRow);
    if (iconsRowRef.current) ro.observe(iconsRowRef.current);

    return () => ro.disconnect();
  }, [primaryBarPlugins.length, hasOverflowIcons, plugins, customPanels.length]);

  // Azzera l'allargamento dinamico quando cambia pannello o configurazione
  useEffect(() => {
    setContentMinWidth((prev) => (prev === 0 ? prev : 0));
  }, [
    activePlugin,
    activeCustomPanelId,
    isOverflowDrawerVisible,
    focusEditMode,
    calendarExpandedView,
    panelLayouts.layoutsState.gapPx,
    panelLayouts.layoutsState.panels,
  ]);

  // Misura altezza e larghezza naturale del pannello espanso attivo (zero scrollbar)
  useEffect(() => {
    const hasExpandedPanel = Boolean(activePlugin || activeCustomPanelId || isOverflowDrawerVisible);
    const measureExpanded = () => {
      if (isCollapsingRef.current || wheelSqueezeActiveRef.current) return;
      if (hasExpandedPanel && expandedInnerEl) {
        const h = Math.ceil(expandedInnerEl.offsetHeight);
        if (h > 0) {
          setContentHeight((prev) => (prev !== h ? h : prev));
        }
        const sw = Math.ceil(expandedInnerEl.scrollWidth);
        const floorW = baseTargetWidthRef.current;
        if (floorW > 0 && sw > floorW + 1) {
          const desiredW = Math.min(maxInnerWRef.current, sw);
          setContentMinWidth((prev) => (desiredW > prev ? desiredW : prev));
        }
      } else if (!hasExpandedPanel) {
        setContentHeight((prev) => (prev === 0 ? prev : 0));
        setContentMinWidth((prev) => (prev === 0 ? prev : 0));
      }
    };

    measureExpanded();
    if (!expandedInnerEl || !hasExpandedPanel) {
      return;
    }
    const ro = new ResizeObserver(measureExpanded);
    ro.observe(expandedInnerEl);

    return () => ro.disconnect();
  }, [activePlugin, activeCustomPanelId, isOverflowDrawerVisible, expandedInnerEl]);

  useEffect(() => {
    const prev = prevActivePluginRef.current;
    if (!activePlugin) {
      switchedWhileOpenRef.current = false;
    } else if (prev && prev !== activePlugin) {
      switchedWhileOpenRef.current = true;
    } else if (!prev) {
      switchedWhileOpenRef.current = false;
    }
    prevActivePluginRef.current = activePlugin;
  }, [activePlugin]);

  useEffect(() => {
    return () => {
      if (notchSpotlightRafRef.current !== null) {
        window.cancelAnimationFrame(notchSpotlightRafRef.current);
        notchSpotlightRafRef.current = null;
      }
      if (barWidthResizeTimerRef.current !== null) {
        window.clearTimeout(barWidthResizeTimerRef.current);
        barWidthResizeTimerRef.current = null;
      }
      if (profileToastTimerRef.current !== null) {
        window.clearTimeout(profileToastTimerRef.current);
        profileToastTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (activePlugin === "calendar" && google.authenticated) {
      refreshGoogle();
    }
    if (activePlugin === "drive") {
      refreshRecentFiles();
      if (google.authenticated) {
        refreshGoogle();
      }
    }
    if (activePlugin === "whatsapp") {
      refreshWhatsApp();
      if (google.authenticated && googleContacts.hasContactsAccess) {
        const needsInitial = googleContacts.lastSyncUnix === 0;
        const canRetryError =
          Boolean(googleContacts.contactsError) &&
          Date.now() - lastContactsRetryRef.current >= 20_000;
        if (needsInitial && (!googleContacts.contactsError || canRetryError)) {
          lastContactsRetryRef.current = Date.now();
          refreshContacts();
        }
      }
    }
    if (activePlugin === "quickactions") {
      refreshQuickActions();
    }
    if (activePlugin === "meetings") {
      refreshMeetings();
    }
  }, [
    activePlugin,
    google.authenticated,
    refreshGoogle,
    refreshMeetings,
    refreshQuickActions,
    refreshRecentFiles,
    refreshWhatsApp,
    refreshContacts,
    googleContacts.hasContactsAccess,
    googleContacts.lastSyncUnix,
    googleContacts.contactsError,
  ]);

  const { refreshConfigStatus: refreshTranslatorConfigStatus } = translator;
  useEffect(() => {
    if (activePlugin === "translator") {
      void refreshTranslatorConfigStatus();
    }
  }, [activePlugin, refreshTranslatorConfigStatus]);

  const { refresh: refreshNews } = news;
  useEffect(() => {
    if (activePlugin === "news") {
      void refreshNews(false);
    }
  }, [activePlugin, refreshNews]);


  const focusPanelLayout = useMemo(
    () =>
      panelLayouts.layoutsState.panels.find((p) => p.id === "focus") ??
      createDefaultPanelLayoutsState().panels[0],
    [panelLayouts.layoutsState.panels]
  );

  const maxInnerW = Math.max(260, viewportWidth - EAR_RADIUS * 2 - 8);
  const getTabWidth = (pluginId: PluginId): number => {
    if (pluginId === "calendar" && calendarExpandedView) {
      return Math.min(820, maxInnerW);
    }
    if (pluginId === "notes") {
      return computePanelGeometry(focusPanelLayout, {
        gapPx: panelLayouts.layoutsState.gapPx,
        widthMode: panelLayouts.layoutsState.widthMode,
        emptyPolicy: panelLayouts.layoutsState.emptyPolicy,
        editMode: focusEditMode,
        maxInnerWidth: maxInnerW,
      }).widthPx;
    }
    return getPluginTabWidth(pluginId, mediaPrefs, maxInnerW);
  };

  // Larghezza adattiva: da chiusa occupa solo la riga icone reale, espandendosi orizzontalmente solo quando serve
  const collapsedWidth = Math.max(96, iconsRowWidth);

  useEffect(() => {
    const prevW = prevCollapsedWidthRef.current;
    prevCollapsedWidthRef.current = collapsedWidth;
    if (prevW === collapsedWidth) return;
    if (isCollapsingToUltra || isEnteringFromUltra) return;
    if (activePlugin) return;
    setIsBarWidthResizing(true);
    if (barWidthResizeTimerRef.current !== null) {
      window.clearTimeout(barWidthResizeTimerRef.current);
    }
    barWidthResizeTimerRef.current = window.setTimeout(() => {
      barWidthResizeTimerRef.current = null;
      setIsBarWidthResizing(false);
    }, 240);
  }, [collapsedWidth, activePlugin, isCollapsingToUltra, isEnteringFromUltra]);
  const safeCollapseW = Math.max(74, Math.min(720, collapseTargetWidth));
  const activeCustomPanelObj = activeCustomPanelId
    ? customPanels.find((p) => p.id === activeCustomPanelId) ?? null
    : null;
  const customPanelWidth = activeCustomPanelObj
    ? computePanelGeometry(activeCustomPanelObj, {
        gapPx: panelLayouts.layoutsState.gapPx,
        widthMode: panelLayouts.layoutsState.widthMode,
        emptyPolicy: panelLayouts.layoutsState.emptyPolicy,
        editMode: focusEditMode,
        maxInnerWidth: maxInnerW,
      }).widthPx
    : collapsedWidth;
  const hasExpandedPanelNow = Boolean(
    activePlugin || activeCustomPanelObj || isOverflowDrawerVisible
  );
  const isDockDetached =
    hasExpandedPanelNow && !isCollapsingToUltra && !isEnteringFromUltra;
  isDockDetachedRef.current = isDockDetached;
  const expandedTopOffsetPx = isDockDetached
    ? DETACHED_PANEL_TOP_PAD_PX
    : COLLAPSED_HEIGHT;
  const overlayTopOffsetCss = isDockDetached
    ? `calc(100% + ${DETACHED_DOCK_GAP_PX + DETACHED_DOCK_HEIGHT_PX + 10}px)`
    : "calc(100% + 10px)";
  const dropBadgeTopOffsetCss = isDockDetached
    ? `calc(100% + ${DETACHED_DOCK_GAP_PX + DETACHED_DOCK_HEIGHT_PX + 8}px)`
    : "calc(100% + 8px)";

  const baseTargetWidth = isCollapsingToUltra
    ? safeCollapseW
    : activePlugin
    ? isDockDetached
      ? Math.max(260, getTabWidth(activePlugin))
      : Math.max(collapsedWidth, getTabWidth(activePlugin))
    : activeCustomPanelObj
    ? isDockDetached
      ? Math.max(124, customPanelWidth)
      : Math.max(collapsedWidth, customPanelWidth)
    : isOverflowDrawerVisible
    ? isDockDetached
      ? 300
      : Math.max(collapsedWidth, 300)
    : collapsedWidth;
  baseTargetWidthRef.current = baseTargetWidth;
  maxInnerWRef.current = maxInnerW;
  const targetWidth =
    !isCollapsingToUltra && hasExpandedPanelNow && contentMinWidth > 0
      ? Math.min(maxInnerW, Math.max(baseTargetWidth, contentMinWidth))
      : baseTargetWidth;
  const isCollapsedEmptyCustomPanel = Boolean(
    !activePlugin &&
      activeCustomPanelObj &&
      !focusEditMode &&
      activeCustomPanelObj.items.length === 0 &&
      panelLayouts.layoutsState.emptyPolicy === "collapse"
  );
  const isUniformHeightActive =
    hasExpandedPanelNow &&
    !focusEditMode &&
    !(activePlugin === "calendar" && calendarExpandedView) &&
    !isCollapsedEmptyCustomPanel;
  const uniformHeightPx = isUniformHeightActive ? UNIFIED_PANEL_HEIGHT_PX : null;
  const minPanelHeightPx = uniformHeightPx ?? 0;
  const effectiveContentHeight =
    contentHeight > 0 ? Math.max(minPanelHeightPx, contentHeight) : minPanelHeightPx;
  const targetHeight = isCollapsingToUltra
    ? ULTRA_COMPACT_HEIGHT
    : hasExpandedPanelNow && effectiveContentHeight > 0
    ? Math.max(COLLAPSED_HEIGHT, expandedTopOffsetPx + effectiveContentHeight)
    : COLLAPSED_HEIGHT;

  reportDetachedDockBoundsRef.current = () => {
    if (!isDockDetachedRef.current) {
      if (lastSentDockBoundsRef.current !== "") {
        lastSentDockBoundsRef.current = "";
        invoke("update_dock_interactive_bounds", { rect: null }).catch(() => {});
      }
      return;
    }
    const dockEl = detachedDockWrapperRef.current;
    if (!dockEl) return;
    const r = dockEl.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    const next = {
      x: Math.round(r.left),
      y: Math.round(r.top),
      width: Math.round(r.width),
      height: Math.round(r.height),
      earWidth: 0,
    };
    const key = `${next.x},${next.y},${next.width},${next.height}`;
    if (lastSentDockBoundsRef.current === key) return;
    lastSentDockBoundsRef.current = key;
    invoke("update_dock_interactive_bounds", { rect: next }).catch(() => {});
  };

  useLayoutEffect(() => {
    reportDetachedDockBoundsRef.current();
  }, [isDockDetached, iconsRowWidth, viewportWidth, targetHeight]);

  useEffect(() => {
    return () => {
      lastSentDockBoundsRef.current = "";
      invoke("update_dock_interactive_bounds", { rect: null }).catch(() => {});
    };
  }, []);

  const handleTelemetryRadioMeta = useCallback(
    (active: boolean) => {
      webRadio.setMetadataPanelActive(
        active || hasModularRadioVisibleRef.current || hasModularMediaVisibleRef.current
      );
    },
    [webRadio.setMetadataPanelActive]
  );

  const handleTelemetryLocalMediaTick = useCallback(
    (active: boolean) => {
      localMedia.setTickActive(active || hasModularMediaVisibleRef.current);
    },
    [localMedia.setTickActive]
  );

  useIslandActiveTelemetry({
    activePlugin,
    telemetryTab,
    dropShelfClearOnExit: dropShelfPrefs.clearOnExit,
    setDropShelfClearOnExit,
    autoSyncIconsIfNeeded: webRadio.autoSyncIconsIfNeeded,
    setMetadataPanelActive: handleTelemetryRadioMeta,
    setLocalMediaTickActive: handleTelemetryLocalMediaTick,
  });

  useEffect(() => {
    webRadio.setMetadataPanelActive(
      activePlugin === "media" || hasModularRadioVisible || hasModularMediaVisible
    );
    localMedia.setTickActive(activePlugin === "media" || hasModularMediaVisible);
    if (hasModularRadioVisible) {
      webRadio.autoSyncIconsIfNeeded();
    }
  }, [
    activePlugin,
    hasModularMediaVisible,
    hasModularRadioVisible,
    localMedia.setTickActive,
    webRadio.autoSyncIconsIfNeeded,
    webRadio.setMetadataPanelActive,
  ]);

  const { lastSentBackdropRef, nativeAcrylicVisible } =
    useIslandMorphEngine({
      notchRef,
      backdropDomRef,
      expandedClipRef,
      activeEarRRef,
      lastLiveGeomRef,
      isAnimatingGeomRef,
      didHideBackdropForMotionRef,
      blurSettledFramesRef,
      wheelSqueezeActiveRef,
      syncLiveFrameRef,
      appearancePrefs,
      activePlugin: activePlugin ?? (activeCustomPanelObj ? ("notes" as PluginId) : null),
      targetWidth,
      targetHeight,
      viewportWidth,
      isCollapsingToUltra,
      isEnteringFromUltra,
      expandedTopOffsetPx,
      onSyncFrame: () => {
        reportDetachedDockBoundsRef.current();
      },
      setViewportWidth,
      setLiveHeight,
      setLiveWidth,
    });

  const todayIsoStr = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(d.getDate()).padStart(2, "0")}`;
  })();

  const calendarHasUpcoming =
    google.authenticated &&
    google.events.some((e) => {
      const start = e.dateIso;
      const end = e.endDateIso || e.dateIso;
      return Boolean(
        start && todayIsoStr >= start && todayIsoStr <= end && !e.isPast
      );
    });

  const upcomingMeetEvent = google.authenticated
    ? google.events.find(
        (e) => !e.isPast && Boolean(e.meetLink) && e.dateIso >= todayIsoStr
      ) ??
      google.events.find((e) => !e.isPast && e.dateIso === todayIsoStr) ??
      null
    : null;

  const todayPomodoroEvents = useMemo(
    () =>
      google.authenticated
        ? pickTodayCalendarEvents(google.events, todayIsoStr, 8)
        : [],
    [google.authenticated, google.events, todayIsoStr]
  );

  const pendingNotesCount = notes.items.filter(
    (i) => i.isTodo && !i.done
  ).length;
  const gmailUnreadCount =
    google.authenticated && google.hasGmailAccess
      ? google.unreadMailCount ?? 0
      : 0;
  const gmailBadgeLabel =
    gmailUnreadCount > 99 ? "99+" : gmailUnreadCount > 9 ? "9+" : String(gmailUnreadCount);

  const isSwitchingOpenPanels =
    Boolean(activePlugin && prevActivePluginRef.current && prevActivePluginRef.current !== activePlugin) ||
    Boolean(activePlugin && switchedWhileOpenRef.current);

  const containerTransition = isCollapsingToUltra
    ? getUltraMorphTransition(appearancePrefs.animationsEnabled, "collapse")
    : isEnteringFromUltra
    ? getUltraMorphTransition(appearancePrefs.animationsEnabled, "expand")
    : isBarWidthResizing && !activePlugin
    ? appearancePrefs.animationsEnabled
      ? ({ duration: 0.18, ease: [0.22, 1, 0.36, 1] } as const)
      : ({ duration: 0 } as const)
    : isSwitchingOpenPanels
    ? appearancePrefs.animationsEnabled
      ? ({ type: "spring", stiffness: 520, damping: 44, mass: 0.7 } as const)
      : ({ duration: 0 } as const)
    : getContainerTransition(
        appearancePrefs.animationsEnabled,
        appearancePrefs.motionPreset
      );

  const contentMotion = getContentMotionProps(
    appearancePrefs.animationsEnabled,
    appearancePrefs.motionPreset
  );
  const panelSwitchMotion = getPanelSwitchMotionProps(
    appearancePrefs.animationsEnabled
  );

  const minNotchH =
    isCollapsingToUltra || isEnteringFromUltra || liveHeight < COLLAPSED_HEIGHT
      ? ULTRA_COMPACT_HEIGHT
      : COLLAPSED_HEIGHT;
  const safeW = Math.max(74, liveWidth);
  const safeH = Math.max(minNotchH, liveHeight);
  const activeEarR = interpolateNotchWingWidth(safeH);
  activeEarRRef.current = activeEarR;
  const activeFootInset = interpolateNotchFootInset(safeH);
  const svgH = safeH;
  const notchGeom = buildNotchSCurveGeometry(
    safeW,
    svgH,
    activeEarR,
    BOTTOM_RADIUS,
    activeFootInset
  );
  const svgW = notchGeom.svgW;
  const activeBotR = notchGeom.activeBottomRadius;
  const notchFillPath = notchGeom.fillPath;
  const notchStrokePath = notchGeom.strokePath;
  const innerNotchRimPath = notchGeom.innerRimPath;

  const accentMeta = getAccentMeta(appearancePrefs.accentColor);
  const surfaceVisuals = resolveSurfaceVisuals(
    appearancePrefs.surfaceTheme,
    effectiveTheme,
    appearancePrefs.barOpacity
  );
  const baseNotchShadowFilter = resolveBarShadowFilter(
    appearancePrefs.barShadowIntensity,
    appearancePrefs.barShadowBlur,
    surfaceVisuals.fillOpacity,
    "main"
  );
  const notchShadowFilter = isDragOverBar
    ? `${baseNotchShadowFilter ? `${baseNotchShadowFilter} ` : ""}drop-shadow(0 6px 18px ${hexToRgba(
        accentMeta.hex,
        0.52
      )})`
    : baseNotchShadowFilter;
  const barTransparencyPct = opacityToTransparencyPercent(
    appearancePrefs.barOpacity
  );
  const isMidTransparency = barTransparencyPct >= 20 && barTransparencyPct < 50;
  const isHighTransparency = barTransparencyPct >= 50;
  const iconVisibility = useMemo(
    () =>
      resolveIconVisibility(
        appearancePrefs.barOpacity,
        surfaceVisuals.isDarkSurface,
        appearancePrefs.adaptiveIconVisibility ?? true
      ),
    [
      appearancePrefs.barOpacity,
      surfaceVisuals.isDarkSurface,
      appearancePrefs.adaptiveIconVisibility,
    ]
  );
  const iconVisibilityStyle = useMemo(
    () =>
      ({
        height: COLLAPSED_HEIGHT,
        "--wdi-bar-icon-stroke": String(iconVisibility.strokeWidth),
        "--wdi-bar-icon-stroke-bold": String(iconVisibility.strokeWidthBold),
        "--wdi-bar-icon-stroke-heavy": String(iconVisibility.strokeWidthHeavy),
        "--wdi-bar-icon-fill-opacity": String(iconVisibility.duotoneFillOpacity ?? 0.18),
        "--wdi-bar-icon-filter": iconVisibility.dropShadow ?? "none",
        "--wdi-bar-chip-bg": iconVisibility.chipBg ?? "transparent",
        "--wdi-bar-chip-border": iconVisibility.chipBorder ?? "transparent",
        "--wdi-bar-divider-color":
          iconVisibility.dividerColor ??
          (surfaceVisuals.isDarkSurface ? "rgba(255, 255, 255, 0.15)" : "rgba(0, 0, 0, 0.15)"),
      }) as React.CSSProperties,
    [iconVisibility, surfaceVisuals.isDarkSurface]
  );
  const notchScrollVars = resolveScrollbarVars(
    appearancePrefs.surfaceTheme,
    effectiveTheme,
    appearancePrefs.accentColor,
    "surface"
  );

  const notchBottomProgress = useIslandBottomProgress({
    showEdgeProgressBar: Boolean(mediaPrefs.showEdgeProgressBar),
    activePlugin,
    media,
    livePositionMs,
    localMedia,
    webRadio,
    pomodoro,
  });

  const handleSwitchModularPanel = (targetPanelId: string) => {
    clearCloseTimer();
    clearLiveActivityTimer();
    setLiveActivityPlugin(null);
    setHoveredPlugin(null);
    setOverflowOpen(false);
    if (targetPanelId === "focus") {
      setActiveCustomPanelId(null);
      setPinnedPlugin("notes");
    } else {
      setPinnedPlugin(null);
      setActiveCustomPanelId(targetPanelId);
    }
  };

  panelNavEntriesRef.current = [
    ...visibleEnabledPlugins.map((p) => ({ kind: "plugin" as const, id: p.id })),
    ...customPanels.map((cp) => ({ kind: "custom" as const, id: cp.id })),
  ];
  activeNavKeyRef.current =
    !activePlugin && activeCustomPanelId
      ? `custom:${activeCustomPanelId}`
      : activePlugin
      ? `plugin:${activePlugin}`
      : null;

  stepActivePanelRef.current = (delta: -1 | 1) => {
    if (focusEditModeRef.current || widgetSettingsOpenRef.current || barSettingsOpenRef.current) {
      return;
    }
    const entries = panelNavEntriesRef.current;
    const curKey = activeNavKeyRef.current;
    if (!curKey || entries.length <= 1) return;
    const now = Date.now();
    if (now - panelSwipeCooldownRef.current < 280) return;

    const curIdx = entries.findIndex((e) => `${e.kind}:${e.id}` === curKey);
    if (curIdx === -1) return;
    const nextIdx = Math.max(0, Math.min(entries.length - 1, curIdx + delta));
    if (nextIdx === curIdx) return;

    panelSwipeCooldownRef.current = now;
    const target = entries[nextIdx];
    clearCloseTimer();
    clearLiveActivityTimer();
    setLiveActivityPlugin(null);
    setHoveredPlugin(null);
    setOverflowOpen(false);
    if (target.kind === "plugin") {
      setActiveCustomPanelId(null);
      setPinnedPlugin(target.id);
    } else {
      setPinnedPlugin(null);
      setActiveCustomPanelId(target.id);
    }
    panelLayouts.playSnapTick();
  };

  useEffect(() => {
    const el = expandedClipRef.current;
    if (!el) return;

    const isInteractiveSwipeBlocked = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      return Boolean(
        target.closest(
          "button, input, textarea, select, option, label, a, [role='slider'], [role='spinbutton'], [contenteditable='true'], [data-no-panel-swipe='true']"
        )
      );
    };

    const hasScrollableXAncestor = (target: EventTarget | null, dxHint: number): boolean => {
      let node: HTMLElement | null = target instanceof HTMLElement ? target : null;
      while (node && node !== el) {
        if (node.scrollWidth > node.clientWidth + 2) {
          const style = window.getComputedStyle(node);
          if (style.overflowX === "auto" || style.overflowX === "scroll") {
            if (dxHint === 0) return true;
            if (dxHint > 0 && node.scrollLeft + node.clientWidth < node.scrollWidth - 2) {
              return true;
            }
            if (dxHint < 0 && node.scrollLeft > 2) {
              return true;
            }
          }
        }
        node = node.parentElement;
      }
      return false;
    };

    const canGrabPanel = (target: EventTarget | null): boolean => {
      if (focusEditModeRef.current || widgetSettingsOpenRef.current || barSettingsOpenRef.current) {
        return false;
      }
      if (!activeNavKeyRef.current || panelNavEntriesRef.current.length <= 1) {
        return false;
      }
      if (isInteractiveSwipeBlocked(target) || hasScrollableXAncestor(target, 0)) {
        return false;
      }
      return true;
    };

    const getNavNeighborFlags = (): { hasPrev: boolean; hasNext: boolean } => {
      const entries = panelNavEntriesRef.current;
      const curKey = activeNavKeyRef.current;
      if (!curKey || entries.length <= 1) {
        return { hasPrev: false, hasNext: false };
      }
      const curIdx = entries.findIndex((entry) => `${entry.kind}:${entry.id}` === curKey);
      if (curIdx === -1) {
        return { hasPrev: false, hasNext: false };
      }
      return { hasPrev: curIdx > 0, hasNext: curIdx < entries.length - 1 };
    };

    const clearSnapTimer = () => {
      if (panelDragSnapTimerRef.current !== null) {
        window.clearTimeout(panelDragSnapTimerRef.current);
        panelDragSnapTimerRef.current = null;
      }
    };

    const resetDragTrackVisual = (animated: boolean) => {
      const track = panelDragTrackRef.current;
      if (!track) return;
      clearSnapTimer();
      if (!animated || !animationsEnabledRef.current) {
        track.style.transition = "";
        track.style.transform = "";
        track.style.opacity = "";
        track.style.willChange = "";
        return;
      }
      track.style.transition =
        "transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease";
      track.style.transform = "";
      track.style.opacity = "";
      panelDragSnapTimerRef.current = window.setTimeout(() => {
        panelDragSnapTimerRef.current = null;
        if (panelDragTrackRef.current) {
          panelDragTrackRef.current.style.transition = "";
          panelDragTrackRef.current.style.willChange = "";
        }
      }, 190);
    };

    const armSuppressClick = () => {
      suppressSwipeClickRef.current = true;
      if (suppressSwipeClickTimerRef.current !== null) {
        window.clearTimeout(suppressSwipeClickTimerRef.current);
      }
      suppressSwipeClickTimerRef.current = window.setTimeout(() => {
        suppressSwipeClickRef.current = false;
        suppressSwipeClickTimerRef.current = null;
      }, 90);
    };

    let isPointerDragging = false;

    const handleHoverPointerMove = (e: PointerEvent) => {
      if (isPointerDragging || e.pointerType === "touch") return;
      el.style.cursor = canGrabPanel(e.target) ? "grab" : "";
    };

    const handleHoverPointerLeave = () => {
      if (!isPointerDragging) {
        el.style.cursor = "";
      }
    };

    const handleClickCapture = (e: MouseEvent) => {
      if (suppressSwipeClickRef.current) {
        suppressSwipeClickRef.current = false;
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || !canGrabPanel(e.target)) return;
      activePanelDragCleanupRef.current?.();
      clearSnapTimer();

      const startX = e.clientX;
      const startY = e.clientY;
      const pointerId = e.pointerId;
      const pressedOverPointer =
        e.target instanceof Element &&
        window.getComputedStyle(e.target).cursor === "pointer";
      const prevBodyCursor = document.body.style.cursor;
      const prevBodyUserSelect = document.body.style.userSelect;
      let dragActivated = false;
      let lastDx = 0;

      if (!pressedOverPointer) {
        el.style.cursor = "grabbing";
      }

      const restoreEnvironment = () => {
        isPointerDragging = false;
        activePanelDragCleanupRef.current = null;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("blur", onCancel);
        document.body.style.cursor = prevBodyCursor;
        document.body.style.userSelect = prevBodyUserSelect;
        el.style.userSelect = "";
        el.style.cursor = canGrabPanel(e.target) ? "grab" : "";
      };

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        if (ev.buttons === 0) {
          onCancel();
          return;
        }
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        lastDx = dx;

        if (!dragActivated) {
          if (Math.abs(dy) >= 24 && Math.abs(dy) > Math.abs(dx) * 1.2) {
            restoreEnvironment();
            return;
          }
          if (Math.abs(dx) < 6 || Math.abs(dx) <= Math.abs(dy) * 1.15) {
            return;
          }
          dragActivated = true;
          isPointerDragging = true;
          el.style.cursor = "grabbing";
          el.style.userSelect = "none";
          document.body.style.cursor = "grabbing";
          document.body.style.userSelect = "none";
          const activeTag = document.activeElement?.tagName;
          if (activeTag !== "INPUT" && activeTag !== "TEXTAREA") {
            window.getSelection()?.removeAllRanges();
          }
        }

        const { hasPrev, hasNext } = getNavNeighborFlags();
        const canMove = dx < 0 ? hasNext : hasPrev;
        const visualX = canMove
          ? Math.max(-120, Math.min(120, dx * 0.65))
          : Math.max(-36, Math.min(36, dx * 0.22));
        const visualOpacity = canMove
          ? Math.max(0.76, 1 - Math.min(0.24, Math.abs(dx) / 260))
          : 1;

        const track = panelDragTrackRef.current;
        if (track) {
          track.style.transition = "none";
          track.style.willChange = "transform, opacity";
          track.style.transform = `translateX(${visualX.toFixed(1)}px)`;
          track.style.opacity = visualOpacity.toFixed(3);
        }
      };

      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const didDrag = dragActivated;
        const finalDx = lastDx;
        const { hasPrev, hasNext } = getNavNeighborFlags();
        const canMove = finalDx < 0 ? hasNext : hasPrev;
        restoreEnvironment();

        if (!didDrag) return;
        armSuppressClick();

        // Drag verso sinistra (dx < 0) avanza al pannello successivo; verso destra torna indietro
        if (Math.abs(finalDx) >= 56 && canMove) {
          resetDragTrackVisual(false);
          stepActivePanelRef.current(finalDx < 0 ? 1 : -1);
        } else {
          resetDragTrackVisual(true);
        }
      };

      const onCancel = () => {
        const didDrag = dragActivated;
        restoreEnvironment();
        if (didDrag) {
          armSuppressClick();
          resetDragTrackVisual(true);
        }
      };

      activePanelDragCleanupRef.current = onCancel;
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("blur", onCancel);
    };

    el.addEventListener("pointermove", handleHoverPointerMove);
    el.addEventListener("pointerleave", handleHoverPointerLeave);
    el.addEventListener("pointerdown", handlePointerDown);
    el.addEventListener("click", handleClickCapture, true);
    return () => {
      activePanelDragCleanupRef.current?.();
      clearSnapTimer();
      if (suppressSwipeClickTimerRef.current !== null) {
        window.clearTimeout(suppressSwipeClickTimerRef.current);
        suppressSwipeClickTimerRef.current = null;
      }
      el.style.cursor = "";
      el.removeEventListener("pointermove", handleHoverPointerMove);
      el.removeEventListener("pointerleave", handleHoverPointerLeave);
      el.removeEventListener("pointerdown", handlePointerDown);
      el.removeEventListener("click", handleClickCapture, true);
    };
  }, []);

  useEffect(() => {
    if (
      focusEditMode ||
      widgetSettingsOpen ||
      barSettingsOpen ||
      !(activePlugin || activeCustomPanelId)
    ) {
      if (expandedClipRef.current) {
        expandedClipRef.current.style.cursor = "";
      }
    }
  }, [focusEditMode, widgetSettingsOpen, barSettingsOpen, activePlugin, activeCustomPanelId]);

  const modularWidgetsBundle: ModularWidgetsBundle = {
    notes,
    notesPrefs,
    onAddNote: addNoteItem,
    onToggleNoteDone: toggleNoteDone,
    onToggleNotePin: toggleNotePin,
    onSetNoteTag: setNoteTag,
    onDeleteNote: deleteNoteItem,
    onClearCompletedNotes: clearCompletedNotes,
    pomodoro,
    pomodoroPrefs,
    onPomodoroToggleRunning,
    onPomodoroReset,
    onPomodoroSwitchPhase,
    onPomodoroSetCustomMinutes,
    onPomodoroToggleSound: () => {
      savePrefJson(POMODORO_PREFS_KEY, {
        ...pomodoroPrefs,
        soundEnabled: !pomodoroPrefs.soundEnabled,
      });
    },
    todayEvents: todayPomodoroEvents,
    googleAuthenticated: google.authenticated,
    pomodoroTarget: pomodoroFocusTarget,
    onPomodoroSelectTarget,
    eyeBreakEnabled: pomodoroEyeBreakEnabled,
    onToggleEyeBreak: onPomodoroToggleEyeBreak,
    eyeBreakDue: pomodoroEyeBreakDue,
    eyeBreakSecondsLeft: pomodoroEyeBreakSecondsLeft,
    onStartEyeBreak: onPomodoroStartEyeBreak,
    onDismissEyeBreak: onPomodoroDismissEyeBreak,
    weather,
    weatherPrefs,
    weatherIconStyle: appearancePrefs.weatherIconStyle,
    onRefreshWeather: refresh,
    onUpdateWeatherPrefs,
    onSelectWeatherCity: (cityName) => {
      setCity(cityName);
      onUpdateWeatherPrefs({ ...weatherPrefs, city: cityName });
    },
    onOpenWeatherSettings: () => openSettings("weather"),
    battery,
    btDevices,
    sysmon,
    volume,
    volumeSpectrum: spectrum,
    animationsEnabled: appearancePrefs.animationsEnabled,
    onSetVolumePercent: setVolumePercent,
    onToggleMute: toggleMute,
    quickActions,
    effectiveTheme,
    readingMode,
    onToggleReadingMode: () => {
      const next = !readingMode;
      setReadingMode(next);
      invoke<boolean>("set_reading_mode", { enabled: next })
        .then((res) => setReadingMode(Boolean(res)))
        .catch(() => setReadingMode(!next));
    },
    onToggleTheme: () => {
      const nextTheme = effectiveTheme === "dark" ? "light" : "dark";
      savePrefJson(APPEARANCE_PREFS_KEY, {
        ...appearancePrefs,
        themeMode: nextTheme,
      });
    },
    onToggleWifi: toggleWifi,
    onToggleBluetooth: toggleBluetooth,
    onToggleAirplaneMode: toggleAirplaneMode,
    onRunSystemAction: runSystemAction,
    media,
    mediaLyrics: lyrics,
    mediaLivePositionMs: livePositionMs,
    mediaPrefs,
    mediaIsShuffleActive: isShuffleActive,
    lastActiveMediaSource: lastActiveSource,
    localMedia,
    onMediaTogglePlayPause: togglePlayPause,
    onMediaNext: nextTrack,
    onMediaPrev: prevTrack,
    onMediaSeekMs: seekToMs,
    onMediaToggleShuffle: toggleShuffle,
    onMediaStop: stopPlayback,
    onUpdateMediaPrefs,
    onSelectMediaSource,
    onOpenMediaSettings: () => openSettings("media"),
    webRadio,
    onPauseForRadio,
    onOpenRadioSettings: () => openSettings("radio"),
    batteryPrefs,
    isRefreshingBt,
    onUpdateBatteryPrefs: (patch) => {
      setBatteryPrefs((prev) => {
        const next = { ...prev, ...patch };
        savePrefJson(BATTERY_PREFS_KEY, next);
        return next;
      });
    },
    onSelectPowerProfile: selectPowerProfile,
    onSetBrightness: setBrightnessPercent,
    onRefreshBt: refreshBt,
    sysMonPrefs,
    onUpdateSysMonPrefs: (patch) => {
      setSysMonPrefs((prev) => {
        const next = { ...prev, ...patch };
        savePrefJson(SYSMON_PREFS_KEY, next);
        return next;
      });
    },
    volumePrefs,
    onUpdateVolumePrefs: (patch) => {
      setVolumePrefs((prev) => {
        const next = { ...prev, ...patch };
        savePrefJson(VOLUME_PREFS_KEY, next);
        return next;
      });
    },
    onSelectOutputDevice: selectOutputDevice,
    onSetAppVolumePercent: setAppVolumePercent,
    onToggleAppMute: toggleAppMute,
    quickActionsPrefs,
    onUpdateQuickActionsPrefs: (patch) => {
      setQuickActionsPrefs((prev) => {
        const next = { ...prev, ...patch };
        savePrefJson(QUICKACTIONS_PREFS_KEY, next);
        return next;
      });
    },
    quickActionError,
    quickBusyAction,
    onRefreshQuickActions: refreshQuickActions,
    onEmptyRecycleBin: emptyRecycleBin,
    onUpdateNotesPrefs: (patch) => {
      setNotesPrefs((prev) => {
        const next = { ...prev, ...patch };
        savePrefJson(NOTES_PREFS_KEY, next);
        return next;
      });
    },
    onUpdatePomodoroPrefs: (patch) => {
      savePrefJson(POMODORO_PREFS_KEY, {
        ...pomodoroPrefs,
        ...patch,
      });
    },
    customLauncherItems: dashboardPrefs.customLauncherItems,
    onLaunchCustomTarget: (targetPath) => {
      invoke("launch_custom_target", { targetPath }).catch(console.error);
    },
    google,
    isGoogleSyncing,
    onRefreshGoogle: refreshGoogle,
    onConnectGoogle: connectGoogle,
    onOpenUrl: openUrl,
    whatsapp,
    whatsappPrefs,
    isRefreshingWhatsApp,
    onRefreshWhatsApp: refreshWhatsApp,
    onOpenWhatsApp: (msgId) => openWhatsApp(msgId),
    onMarkWhatsAppRead: markWhatsAppRead,
    onMarkAllWhatsAppRead: markAllWhatsAppRead,
    onSendQuickMessage: sendQuickMessage,
    onOpenSectionSettings: (sec) => openSettings(sec),
  };

  return (
    <div
      className="relative flex h-screen w-screen items-start justify-center pt-0 m-0"
      onClick={(e) => {
        // Ignora i clic provenienti dai portal (popover impostazioni / galleria widget)
        if (e.target !== e.currentTarget) return;
        beginSmoothCollapseToUltra();
      }}
    >
      <motion.div
        ref={notchRef}
        data-wdi-notch-root="true"
        initial={
          morphFromUltra && appearancePrefs.animationsEnabled
            ? { width: morphFromUltra.width, height: morphFromUltra.height }
            : false
        }
        style={
          {
            "--wdi-bar-fill-opacity": String(surfaceVisuals.fillOpacity),
            "--wdi-scroll-track": notchScrollVars.track,
            "--wdi-scroll-track-border": notchScrollVars.trackBorder,
            "--wdi-scroll-thumb": notchScrollVars.thumb,
            "--wdi-scroll-thumb-hover": notchScrollVars.thumbHover,
            "--wdi-scroll-thumb-active": notchScrollVars.thumbActive,
            transformOrigin: "top center",
          } as React.CSSProperties
        }
        animate={{
          width: targetWidth,
          height: targetHeight,
        }}
        transition={containerTransition}
        onUpdate={() => {
          syncLiveFrameRef.current?.(false);
        }}
        onMouseEnter={() => {
          isPointerInsideRef.current = true;
          clearCloseTimer();
        }}
        onPointerMove={(e) => {
          if (!(appearancePrefs.glassEffects ?? true)) return;
          const el = notchRef.current;
          const circle = notchSpotlightRef.current;
          if (!el || !circle) return;
          const clientX = e.clientX;
          const clientY = e.clientY;
          if (notchSpotlightRafRef.current !== null) return;
          notchSpotlightRafRef.current = window.requestAnimationFrame(() => {
            notchSpotlightRafRef.current = null;
            const rect = el.getBoundingClientRect();
            const cx = clientX - rect.left + activeEarRRef.current;
            const cy = clientY - rect.top;
            circle.setAttribute("cx", cx.toFixed(1));
            circle.setAttribute("cy", cy.toFixed(1));
            circle.setAttribute("opacity", "0.42");
            if (notchRimGradRef.current && notchRimPathRef.current) {
              notchRimGradRef.current.setAttribute("cx", cx.toFixed(1));
              notchRimGradRef.current.setAttribute("cy", cy.toFixed(1));
              notchRimPathRef.current.setAttribute("opacity", "0.35");
            }
          });
        }}
        onMouseLeave={() => {
          isPointerInsideRef.current = false;
          if (notchSpotlightRafRef.current !== null) {
            window.cancelAnimationFrame(notchSpotlightRafRef.current);
            notchSpotlightRafRef.current = null;
          }
          notchSpotlightRef.current?.setAttribute("opacity", "0");
          notchRimPathRef.current?.setAttribute("opacity", "0");
          clearCloseTimer();
        }}
        onWheel={(e) => {
          if (activePlugin === "volume" && volume) {
            e.stopPropagation();
            const delta =
              e.deltaY < 0 ? volumePrefs.wheelStep : -volumePrefs.wheelStep;
            setVolumePercent(volume.volumePercent + delta);
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          beginSmoothCollapseToUltra();
        }}
        onClick={(e) => e.stopPropagation()}
        className={`relative z-30 flex flex-col items-center overflow-visible ${
          surfaceVisuals.isDarkSurface
            ? "dark wdi-surface-dark text-zinc-50"
            : "wdi-surface-light text-zinc-900"
        } ${isMidTransparency ? "wdi-surface-mid-transparency" : ""} ${
          isHighTransparency ? "wdi-surface-high-transparency" : ""
        } ${surfaceVisuals.isLiquidGlass ? "wdi-surface-liquid" : ""}`}
      >
        <NotchBackdropSvg
          svgW={svgW}
          svgH={svgH}
          safeW={safeW}
          activeEarR={activeEarR}
          activeBotR={activeBotR}
          notchShadowFilter={notchShadowFilter}
          notchFillPath={notchFillPath}
          notchStrokePath={notchStrokePath}
          innerNotchRimPath={innerNotchRimPath}
          surfaceVisuals={surfaceVisuals}
          appearancePrefs={appearancePrefs}
          isCollapsingToUltra={isCollapsingToUltra}
          isEnteringFromUltra={isEnteringFromUltra}
          activePlugin={activePlugin}
          isOverflowDrawerVisible={isOverflowDrawerVisible || Boolean(activeCustomPanelObj)}
          suppressCaustic={isBarWidthResizing}
          domHandleRef={backdropDomRef}
          notchSpotlightRef={notchSpotlightRef}
          notchRimGradRef={notchRimGradRef}
          notchRimPathRef={notchRimPathRef}
        />


        {/* RIGA ICONE: ancorata in alto a riposo, staccata sotto il pannello quando espanso */}
        <div
          ref={detachedDockWrapperRef}
          data-wdi-detached-dock={isDockDetached ? "true" : undefined}
          className={
            isDockDetached
              ? `absolute left-1/2 z-40 flex w-max -translate-x-1/2 items-center justify-center rounded-full border backdrop-blur-xl transition-shadow duration-200 ${
                  iconsRowWidth > Math.max(200, viewportWidth - 24)
                    ? "overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    : "overflow-visible"
                } ${isDragOverBar ? "ring-2 ring-[var(--wdi-accent)]" : ""}`
              : `relative flex w-full shrink-0 items-center justify-center ${
                  isCollapsingToUltra || isEnteringFromUltra ? "overflow-hidden" : ""
                }`
          }
          style={
            isDockDetached
              ? {
                  top: `calc(100% + ${DETACHED_DOCK_GAP_PX}px)`,
                  height: `${DETACHED_DOCK_HEIGHT_PX}px`,
                  maxWidth: `${Math.max(200, viewportWidth - 24)}px`,
                  backgroundColor: hexToRgba(
                    surfaceVisuals.fillColor,
                    Math.max(0.86, surfaceVisuals.fillOpacity)
                  ),
                  borderColor: hexToRgba(
                    surfaceVisuals.strokeColor,
                    surfaceVisuals.isDarkSurface ? 0.24 : 0.22
                  ),
                  boxShadow: surfaceVisuals.isDarkSurface
                    ? "0 12px 30px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.08)"
                    : "0 10px 26px rgba(15,23,42,0.18), inset 0 1px 0 rgba(255,255,255,0.65)",
                }
              : { height: safeH < COLLAPSED_HEIGHT ? safeH : COLLAPSED_HEIGHT }
          }
        >
          <motion.div
            ref={iconsRowRef}
            initial={
              morphFromUltra && appearancePrefs.animationsEnabled
                ? { opacity: 0, scale: 0.92, y: -2, filter: "blur(1.5px)" }
                : false
            }
            animate={
              isCollapsingToUltra
                ? { opacity: 0, scale: 0.88, y: -3, filter: "blur(2px)" }
                : {
                    opacity: 1,
                    scale: 1,
                    y: 0,
                    filter: "blur(0px)",
                    transitionEnd: { filter: "none", transform: "none" },
                  }
            }
            transition={
              !appearancePrefs.animationsEnabled
                ? { duration: 0 }
                : isCollapsingToUltra
                ? { duration: 0.16, ease: [0.4, 0, 1, 1] }
                : { duration: 0.24, delay: isEnteringFromUltra ? 0.05 : 0, ease: [0.22, 1, 0.36, 1] }
            }
            onWheel={(e) => {
              if (!(barBehaviorPrefs.wheelToggleUltraCompact ?? true)) return;
              if (isCollapsingRef.current) return;
              const dy = normalizeWheelDeltaY(e);
              if (dy >= 0) {
                if (wheelAccumRef.current < 0) {
                  resetWheelSqueeze(true);
                }
                return;
              }
              e.stopPropagation();
              wheelAccumRef.current = Math.min(0, wheelAccumRef.current + dy);
              const progress = Math.min(1, Math.abs(wheelAccumRef.current) / ULTRA_WHEEL_THRESHOLD);

              if (progress >= 1) {
                if (onNotifyWheelToggleAttempt()) {
                  beginSmoothCollapseToUltra();
                } else {
                  resetWheelSqueeze(true);
                }
                return;
              }

              if (appearancePrefs.animationsEnabled && notchRef.current) {
                wheelSqueezeActiveRef.current = true;
                const scaleY = 1 - progress * 0.12;
                const scaleX = 1 - progress * 0.035;
                const shiftY = -progress * 1.5;
                notchRef.current.style.transition = "transform 70ms linear";
                notchRef.current.style.transform = `translateY(${shiftY.toFixed(2)}px) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
                if (nativeAcrylicVisible && lastSentBackdropRef.current.visible) {
                  didHideBackdropForMotionRef.current = true;
                  lastSentBackdropRef.current = {
                    ...lastSentBackdropRef.current,
                    visible: false,
                  };
                  invoke("update_notch_backdrop_geometry", {
                    geom: {
                      x: lastSentBackdropRef.current.x,
                      y: 0,
                      width: lastSentBackdropRef.current.width,
                      height: lastSentBackdropRef.current.height,
                      earRadius: activeEarR,
                      bottomRadius: activeBotR,
                      opacity: 0,
                      fadeIn: false,
                      visible: false,
                    },
                  }).catch(() => {});
                }
              }

              if (wheelResetTimerRef.current !== null) {
                window.clearTimeout(wheelResetTimerRef.current);
              }
              wheelResetTimerRef.current = window.setTimeout(() => {
                resetWheelSqueeze(true);
              }, 160);
            }}
            style={iconVisibilityStyle}
            className={`wdi-bar-icons flex shrink-0 items-center justify-center gap-2 px-4 ${
              iconVisibility.duotoneFillOpacity !== undefined ? "wdi-duotone-boosted" : ""
            }`}
          >
          {primaryBarPlugins.length === 0 ? (
            <span className="wdi-icon-glyph px-1.5 text-[11px] font-semibold opacity-80">
              Lembo
            </span>
          ) : (
            primaryBarPlugins.map((plugin) => {
              const isActive = activePlugin === plugin.id;
              const isPinned = pinnedPlugin === plugin.id;
              const isDraggingThis = draggingPluginId === plugin.id;

              return (
                <button
                  key={plugin.id}
                  data-panel-drop-id={plugin.id === "notes" ? "focus" : undefined}
                  ref={(el) => registerIconButton(plugin.id, el)}
                  type="button"
                  title={
                    plugin.id === "sysmon" && battery
                      ? battery.hasBattery
                        ? `${translatePluginLabel(plugin.id, plugin.label, t)} · ${t("bar.batteryShort", { pct: battery.percent, charging: battery.isCharging ? "⚡" : "" })}`
                        : `${translatePluginLabel(plugin.id, plugin.label, t)} · ${t("bar.acPowerShort")}`
                      : translatePluginLabel(plugin.id, plugin.label, t)
                  }
                  aria-label={translatePluginLabel(plugin.id, plugin.label, t)}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    beginDragPointerDown(plugin.id, e.clientX);
                  }}
                  onMouseEnter={() => handleIconEnter(plugin.id)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleIconContextAction(plugin.id);
                  }}
                  onWheel={(e) => {
                    if (plugin.id === "volume" && volume) {
                      e.stopPropagation();
                      const delta =
                        e.deltaY < 0
                          ? volumePrefs.wheelStep
                          : -volumePrefs.wheelStep;
                      setVolumePercent(volume.volumePercent + delta);
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (consumeSuppressedClick()) {
                      return;
                    }
                    suppressHoverUntilRef.current = 0;
                    clearLiveActivityTimer();
                    setLiveActivityPlugin(null);
                    setActiveCustomPanelId(null);
                    setHoveredPlugin(null);
                    setPinnedPlugin((prev) =>
                      prev === plugin.id ? null : plugin.id
                    );
                  }}
                  style={
                    isDraggingThis
                      ? {
                          transform: `translateX(${dragOffsetX}px) scale(1.14)`,
                          zIndex: 50,
                        }
                      : isPinned
                      ? {
                          boxShadow: `0 0 0 1.5px ${accentMeta.hex}`,
                        }
                      : undefined
                  }
                  className={`wdi-icon-chip group relative flex h-7 w-7 select-none items-center justify-center rounded-full
                    ${
                      isDraggingThis
                        ? "wdi-chip-active bg-black/15 shadow-md ring-1 ring-current/40 cursor-grabbing transition-none dark:bg-white/20"
                        : plugin.id === "notes" && dragHoverBarPanelId === "focus"
                        ? "wdi-chip-active ring-2 ring-[var(--wdi-accent)] scale-110 transition-all duration-150 cursor-pointer"
                        : isActive
                        ? "wdi-chip-active transition-colors duration-150 cursor-pointer"
                        : "transition-colors duration-150 cursor-pointer hover:bg-black/6 dark:hover:bg-white/10"
                    }`}
                >
                  {!isDraggingThis && isActive && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full bg-black/10 transition-opacity duration-150 dark:bg-white/15"
                    />
                  )}
                  <span className="wdi-icon-glyph relative flex items-center justify-center">
                    <PluginIcon
                      id={plugin.id}
                      media={media}
                      volume={volume}
                      pomodoro={pomodoro}
                      weather={weather}
                      sysmon={sysmon}
                      network={network}
                      battery={battery}
                      calendarHasUpcoming={calendarHasUpcoming}
                      isHighlighted={isActive}
                      screenshotCount={screenshots.items.length}
                      clipboardCount={clipboard.items.length}
                      pendingNotesCount={pendingNotesCount}
                      whatsappUnreadCount={whatsapp.unreadCount}
                      dropshelfCount={dropShelf.items.length}
                      isDropTargetOver={isDragOverBar}
                      micInUse={meetings.micInUse}
                      cameraInUse={meetings.cameraInUse}
                      micMuted={meetings.micMuted}
                      weatherIconStyle={appearancePrefs.weatherIconStyle}
                      radioIsPlaying={webRadio.isPlaying}
                      radioIsBuffering={webRadio.isBuffering}
                    />
                  </span>
                </button>
              );
            })
          )}

          {/* Pulsante Overflow `⋯` per icone secondarie */}
          {hasOverflowIcons && (
            <button
              type="button"
              title={t("bar.overflowTitle", { count: overflowBarPlugins.length })}
              aria-label={t("bar.overflowAria")}
              onMouseEnter={() => {
                clearCloseTimer();
              }}
              onClick={(e) => {
                e.stopPropagation();
                clearLiveActivityTimer();
                setLiveActivityPlugin(null);
                setHoveredPlugin(null);
                setPinnedPlugin(null);
                setOverflowOpen((v) => !v);
              }}
              className={`wdi-icon-chip flex h-7 w-7 items-center justify-center rounded-full text-sm font-extrabold transition cursor-pointer ${
                isOverflowDrawerVisible
                  ? "wdi-chip-active bg-black/12 dark:bg-white/18"
                  : "text-zinc-900 hover:bg-black/10 dark:text-white dark:hover:bg-white/15"
              }`}
            >
              <span className="wdi-icon-glyph leading-none">⋯</span>
            </button>
          )}

          {/* Icone pannelli personalizzati (+) */}
          {customPanels.length > 0 && (
            <div className="ml-0.5 flex items-center gap-1 border-l border-black/12 pl-1.5 dark:border-white/15">
              {customPanels.map((cp) => {
                const isActiveCp = activeCustomPanelId === cp.id && !activePlugin;
                const isDragTargetCp = dragHoverBarPanelId === cp.id;
                return (
                  <button
                    key={cp.id}
                    type="button"
                    data-panel-drop-id={cp.id}
                    title={cp.title}
                    aria-label={cp.title}
                    onMouseEnter={() => {
                      if (pinnedPluginRef.current || activeCustomPanelId) return;
                      clearCloseTimer();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      clearLiveActivityTimer();
                      setLiveActivityPlugin(null);
                      setHoveredPlugin(null);
                      setPinnedPlugin(null);
                      setOverflowOpen(false);
                      setActiveCustomPanelId((prev) => (prev === cp.id ? null : cp.id));
                    }}
                    style={
                      isActiveCp
                        ? { boxShadow: `0 0 0 1.5px ${accentMeta.hex}` }
                        : undefined
                    }
                    className={`wdi-icon-chip flex h-7 w-7 items-center justify-center rounded-full transition cursor-pointer ${
                      isDragTargetCp
                        ? "wdi-chip-active scale-110 ring-2 ring-[var(--wdi-accent)]"
                        : isActiveCp
                        ? "wdi-chip-active bg-black/10 dark:bg-white/15"
                        : "opacity-80 hover:bg-black/8 hover:opacity-100 dark:hover:bg-white/12"
                    }`}
                  >
                    <ModularPanelIcon id={cp.icon} className="h-4 w-4" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Separatore verticale */}
          <div className="wdi-bar-divider mx-1.5 h-4.5 w-px" />

          {/* Icona Modalità riposo Ultra-compatta (spegne i widget per risparmiare memoria) */}
          <button
            type="button"
            title={t("bar.ultraCompact")}
            aria-label={t("bar.ultraCompact")}
            onMouseEnter={() => {
              clearCloseTimer();
            }}
            onClick={(e) => {
              e.stopPropagation();
              beginSmoothCollapseToUltra();
            }}
            className="wdi-icon-chip group flex h-7 w-7 items-center justify-center rounded-full text-zinc-900 transition-all cursor-pointer hover:bg-black/10 dark:text-white dark:hover:bg-white/15"
          >
            <span className="wdi-icon-glyph flex items-center justify-center">
              <svg
                className="wdi-group-hover-accent h-5 w-5 transition-colors duration-200"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"
                />
              </svg>
            </span>
          </button>

          {/* Icona busta Gmail / notifiche email non lette */}
          <button
            type="button"
            title={
              !google.authenticated
                ? t("bar.gmail.connect")
                : !google.hasGmailAccess
                ? t("bar.gmail.missingScope")
                : gmailUnreadCount > 0
                ? t("bar.gmail.unreadTitle", { count: gmailUnreadCount })
                : t("bar.gmail.open")
            }
            aria-label={
              gmailUnreadCount > 0
                ? t("bar.gmail.unreadAria", { count: gmailUnreadCount })
                : t("bar.gmail.open")
            }
            onMouseEnter={() => {
              clearCloseTimer();
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (!google.authenticated || !google.hasGmailAccess) {
                openSettings("pills");
                return;
              }
              openUrl("https://mail.google.com");
            }}
            className="wdi-icon-chip group relative flex h-7 w-7 items-center justify-center rounded-full text-zinc-900 transition-all cursor-pointer hover:bg-black/10 dark:text-white dark:hover:bg-white/15"
          >
            <span className="wdi-icon-glyph relative flex items-center justify-center">
              <svg
                className="wdi-group-hover-accent h-5 w-5 transition-colors duration-200"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                viewBox="0 0 24 24"
              >
                <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="m21.5 7.5-9.5 6-9.5-6"
                />
              </svg>
              {gmailUnreadCount > 0 && (
                <span className="absolute -top-1 -right-1.5 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white ring-1 ring-white/85 dark:ring-zinc-900">
                  {gmailBadgeLabel}
                </span>
              )}
            </span>
          </button>

          {/* Icona ingranaggio Impostazioni (clic: BarSettingsPopover · Shift+clic: finestra legacy) */}
          <button
            type="button"
            data-bar-settings-trigger="true"
            title={t("barPopover.gearTitle")}
            aria-label={t("barPopover.title")}
            onMouseEnter={() => {
              clearCloseTimer();
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (e.shiftKey) {
                setBarSettingsOpen(false);
                openSettings("bar");
                return;
              }
              if (barSettingsOpen) {
                setBarSettingsOpen(false);
                return;
              }
              clearCloseTimer();
              setForceClosePopoverSeq((s) => s + 1);
              setBarAnchorRect(e.currentTarget.getBoundingClientRect());
              const panelRectNow = notchRef.current?.getBoundingClientRect() ?? null;
              const dockRectNow = isDockDetached
                ? detachedDockWrapperRef.current?.getBoundingClientRect() ?? null
                : null;
              if (panelRectNow && dockRectNow && dockRectNow.width > 0 && dockRectNow.height > 0) {
                const left = Math.min(panelRectNow.left, dockRectNow.left);
                const top = Math.min(panelRectNow.top, dockRectNow.top);
                const right = Math.max(panelRectNow.right, dockRectNow.right);
                const bottom = Math.max(panelRectNow.bottom, dockRectNow.bottom);
                setBarPanelRect(new DOMRect(left, top, right - left, bottom - top));
              } else {
                setBarPanelRect(panelRectNow);
              }
              setBarSettingsOpen(true);
            }}
            className="wdi-icon-chip group flex h-7 w-7 items-center justify-center rounded-full text-zinc-900 transition-all cursor-pointer hover:bg-black/10 dark:text-white dark:hover:bg-white/15"
          >
            <span className="wdi-icon-glyph flex items-center justify-center">
              <svg
                className="wdi-group-hover-accent h-5 w-5 transition-all duration-300 group-hover:rotate-45"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                viewBox="0 0 24 24"
              >
                <circle cx="12" cy="12" r="3" />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
                />
              </svg>
            </span>
          </button>
          </motion.div>
          {isCollapsingToUltra && (
            <motion.span
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 0.85, scale: 1 }}
              transition={
                appearancePrefs.animationsEnabled
                  ? { duration: 0.22, delay: 0.12, ease: [0.22, 1, 0.36, 1] }
                  : { duration: 0 }
              }
              className="pointer-events-none absolute h-1.5 w-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500"
            />
          )}
        </div>

        {isDragOverBar && !isCollapsingToUltra && !isEnteringFromUltra && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={
              appearancePrefs.animationsEnabled
                ? { opacity: 0, y: -6, scale: 0.94 }
                : false
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={
              appearancePrefs.animationsEnabled
                ? { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
                : { duration: 0 }
            }
            style={{
              top: dropBadgeTopOffsetCss,
              borderColor: hexToRgba(accentMeta.hex, 0.85),
            }}
            className="pointer-events-none absolute left-1/2 z-40 flex w-max max-w-68 -translate-x-1/2 items-center gap-1.5 rounded-full border border-dashed bg-white/95 px-3 py-1 text-[10px] font-bold text-zinc-900 shadow-lg dark:bg-zinc-900/95 dark:text-zinc-100"
          >
            <svg
              aria-hidden="true"
              className="wdi-accent-icon h-3.5 w-3.5 shrink-0 animate-bounce"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
            >
              <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </svg>
            <span className="truncate">
              {activePlugin === "filetools"
                ? "Rilascia in Strumenti File"
                : "Rilascia nell'Area di Appoggio"}
            </span>
          </motion.div>
        )}

        {systemHud &&
          !isDragOverBar &&
          activePlugin !== "volume" &&
          !isCollapsingToUltra &&
          !isEnteringFromUltra && (
            <SystemHudStrip
              hud={systemHud}
              variant="overlay"
              topOffsetCss={overlayTopOffsetCss}
              animationsEnabled={appearancePrefs.animationsEnabled}
            />
          )}

        {profileToast &&
          !systemHud &&
          !isDragOverBar &&
          !isCollapsingToUltra &&
          !isEnteringFromUltra && (
            <div
              role="status"
              aria-live="polite"
              data-no-panel-swipe="true"
              style={{ top: overlayTopOffsetCss }}
              className="pointer-events-none absolute left-1/2 z-40 flex w-max max-w-72 -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-black/10 bg-white/95 px-3 py-1 text-[10px] font-bold text-zinc-900 shadow-lg backdrop-blur-md dark:border-white/15 dark:bg-zinc-900/95 dark:text-zinc-100"
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  dashboardPrefs.activeProfile === "work"
                    ? "bg-sky-500"
                    : "bg-emerald-500"
                }`}
              />
              <span className="truncate">{profileToast}</span>
            </div>
          )}

        {isDockDetached && (
          <div
            aria-hidden="true"
            style={{ height: `${DETACHED_PANEL_TOP_PAD_PX}px` }}
            className="w-full shrink-0"
          />
        )}

        {/* CONTENUTO DEL PLUGIN ESPANSO SINCRONIZZATO ALL'APERTURA DELLA LINGUETTA */}
        <div
          ref={expandedClipRef}
          style={{
            maxHeight: Math.max(0, liveHeight - expandedTopOffsetPx),
          }}
          className="w-full overflow-hidden rounded-b-[28px]"
        >
          <div ref={panelDragTrackRef} className="w-full">
          {isOverflowDrawerVisible && (
            <IslandOverflowDrawer
              overflowBarPlugins={overflowBarPlugins}
              contentMotion={contentMotion}
              setExpandedInnerEl={setExpandedInnerEl}
              hideTopDivider={isDockDetached}
              uniformHeightPx={uniformHeightPx}
              onSelectPlugin={(pluginId) => {
                setOverflowOpen(false);
                clearLiveActivityTimer();
                setLiveActivityPlugin(null);
                setHoveredPlugin(null);
                setPinnedPlugin(pluginId);
              }}
              iconData={{
                media,
                volume,
                pomodoro,
                weather,
                sysmon,
                network,
                battery,
                calendarHasUpcoming,
                screenshotCount: screenshots.items.length,
                clipboardCount: clipboard.items.length,
                pendingNotesCount,
                whatsappUnreadCount: whatsapp.unreadCount,
                dropshelfCount: dropShelf.items.length,
                isDropTargetOver: isDragOverBar,
                micInUse: meetings.micInUse,
                cameraInUse: meetings.cameraInUse,
                micMuted: meetings.micMuted,
                weatherIconStyle: appearancePrefs.weatherIconStyle,
                radioIsPlaying: webRadio.isPlaying,
                radioIsBuffering: webRadio.isBuffering,
              }}
            />
          )}
          {!activePlugin && activeCustomPanelObj && (
            <motion.div
              key={`custom-panel-${activeCustomPanelObj.id}`}
              ref={setExpandedInnerEl}
              initial={panelSwitchMotion.initial}
              animate={panelSwitchMotion.animate}
              transition={panelSwitchMotion.transition}
              style={uniformHeightPx !== null ? { minHeight: `${uniformHeightPx}px` } : undefined}
              className={`w-full px-3.5 pt-0.5 ${
                uniformHeightPx !== null
                  ? "flex flex-col pb-3.5"
                  : !focusEditMode &&
                    activeCustomPanelObj.items.length === 0 &&
                    panelLayouts.layoutsState.emptyPolicy === "collapse"
                  ? "pb-1.5"
                  : "pb-3.5"
              }`}
            >
              <div className={uniformHeightPx !== null ? "my-auto w-full shrink-0" : "w-full"}>
                {!isDockDetached && <EtchedDivider className="mb-2" />}
                <Suspense
                  fallback={
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex h-24 w-full items-center justify-center"
                    >
                      <span className="wdi-accent-spinner h-4 w-4 animate-spin rounded-full border-2 border-black/15 dark:border-white/20" />
                    </div>
                  }
                >
                  <LazyModularPanelGrid
                    panelId={activeCustomPanelObj.id}
                    widgets={modularWidgetsBundle}
                    layoutsState={panelLayouts.layoutsState}
                    onChangeLayoutsState={handleUpdateLayoutsStateWithProfile}
                    onSwitchToPanel={handleSwitchModularPanel}
                    onDragHoverBarPanel={setDragHoverBarPanelId}
                    forceClosePopoverSeq={forceClosePopoverSeq}
                    onWidgetSettingsOpenChange={(open) => {
                      setWidgetSettingsOpen(open);
                      if (open) {
                        setBarSettingsOpen(false);
                        clearCloseTimer();
                        setHoveredPlugin(null);
                      }
                    }}
                    editMode={focusEditMode}
                    onEditModeChange={(next) => {
                      setFocusEditMode(next);
                      if (next) {
                        clearCloseTimer();
                        setHoveredPlugin(null);
                        setPinnedPlugin(null);
                      }
                    }}
                    snapSoundEnabled={panelLayouts.snapSoundEnabled}
                    onToggleSnapSound={panelLayouts.toggleSnapSound}
                    onPlaySnapTick={panelLayouts.playSnapTick}
                  />
                </Suspense>
              </div>
            </motion.div>
          )}
          {activePlugin && (
            <IslandExpandedPanel
              activePlugin={activePlugin}
              contentMotion={panelSwitchMotion}
              setExpandedInnerEl={setExpandedInnerEl}
              hideTopDivider={isDockDetached}
              uniformHeightPx={uniformHeightPx}
              dashboardProps={{
                prefs: dashboardPrefs,
                onUpdatePrefs: (patch) => {
                  if (
                    patch.activeProfile &&
                    patch.activeProfile !== dashboardPrefsRef.current.activeProfile
                  ) {
                    const { activeProfile: targetProf, ...rest } = patch;
                    if (Object.keys(rest).length > 0) {
                      const merged = { ...dashboardPrefsRef.current, ...rest };
                      dashboardPrefsRef.current = merged;
                      setDashboardPrefs(merged);
                      savePrefJson(DASHBOARD_PREFS_KEY, merged);
                    }
                    switchWorkspaceProfile(targetProf);
                    return;
                  }
                  setDashboardPrefs((prev) => {
                    const next = { ...prev, ...patch };
                    dashboardPrefsRef.current = next;
                    savePrefJson(DASHBOARD_PREFS_KEY, next);
                    return next;
                  });
                },
                google,
                notes,
                weather,
                weatherPrefs,
                weatherIconStyle: appearancePrefs.weatherIconStyle,
                whatsapp,
                meetings,
                quickActions,
                onOpenPlugin: (pluginId) => {
                  clearLiveActivityTimer();
                  setLiveActivityPlugin(null);
                  setHoveredPlugin(null);
                  setPinnedPlugin(pluginId);
                },
                onLaunchCustomTarget: (targetPath) => {
                  invoke("launch_custom_target", { targetPath }).catch(console.error);
                },
                onOpenUrl: openUrl,
                onOpenSettings: openSettings,
                onToggleNoteDone: toggleNoteDone,
                onMarkMessageRead: markWhatsAppRead,
                onOpenWhatsApp: (msgId) => {
                  clearCloseTimer();
                  setHoveredPlugin(null);
                  setPinnedPlugin(null);
                  setLiveActivityPlugin(null);
                  openWhatsApp(msgId ?? null);
                },
                onToggleMicMute: toggleMicMute,
                onToggleWifi: toggleWifi,
                onToggleBluetooth: toggleBluetooth,
                onRunSystemAction: runSystemAction,
                onRefreshWeather: refresh,
              }}
              mediaProps={{
                media,
                lyrics,
                livePositionMs,
                karaokeHighlightMode: mediaPrefs.karaokeHighlightMode,
                karaokeFontSize: mediaPrefs.karaokeFontSize,
                lyricsOffsetMs: mediaPrefs.lyricsOffsetMs,
                dynamicMediaBackground: appearancePrefs.dynamicMediaBackground ?? true,
                animationsEnabled: appearancePrefs.animationsEnabled,
                isShuffleActive,
                onToggleShuffle: toggleShuffle,
                onStopMedia: stopPlayback,
                onTogglePlayPause: togglePlayPause,
                onNext: nextTrack,
                onPrev: prevTrack,
                onSeekMs: seekToMs,
                onChangeOffsetMs: (nextOffset) => {
                  onUpdateMediaPrefs({
                    ...mediaPrefs,
                    lyricsOffsetMs: nextOffset,
                  });
                },
                onRetryLyrics: retryLyrics,
                radioStations: webRadio.enabledStations,
                radioActiveStation: webRadio.activeStation,
                radioIsPlaying: webRadio.isPlaying,
                radioIsBuffering: webRadio.isBuffering,
                radioError: webRadio.errorMsg,
                radioNowPlaying: webRadio.nowPlaying,
                radioLyrics: webRadio.radioLyrics,
                radioLivePositionMs: webRadio.radioLivePositionMs,
                radioIsFinite: webRadio.isFiniteActive,
                radioPositionMs: webRadio.finitePositionMs,
                radioDurationMs: webRadio.finiteDurationMs,
                radioCanSeek: webRadio.finiteCanSeek,
                onSeekRadioMs: webRadio.seekFiniteMs,
                onSelectRadioStation: (station) => {
                  onPauseForRadio();
                  webRadio.selectStation(station);
                },
                onTogglePlayPauseRadio: () => {
                  if (!webRadio.isPlaying && !webRadio.isBuffering) {
                    onPauseForRadio();
                  }
                  webRadio.togglePlayPauseRadio();
                },
                lastActiveSource,
                onSelectSource: onSelectMediaSource,
                localMedia,
                onSkipRadioStation: (delta) => {
                  onPauseForRadio();
                  webRadio.skipStation(delta);
                },
                onShuffleRadioStation: () => {
                  onPauseForRadio();
                  webRadio.shuffleStation();
                },
                onSeekRadioLyricsMs: webRadio.seekRadioLyricsMs,
                onRetryRadioLyrics: webRadio.retryRadioLyrics,
                onStopRadio: webRadio.stopRadio,
              }}
              spotlightProps={{
                clipboard,
                notes,
                recentFiles,
                dropShelf,
                google,
                drivePrefs,
                whatsapp,
                onTriggerClipboard: handleTriggerClipboard,
                onToggleNoteDone: toggleNoteDone,
                onOpenRecentFile: openRecentLocalFile,
                onOpenUrl: openUrl,
                onOpenWhatsApp: (msgId) => {
                  clearCloseTimer();
                  setHoveredPlugin(null);
                  setPinnedPlugin(null);
                  setLiveActivityPlugin(null);
                  openWhatsApp(msgId);
                },
                onRunSystemAction: runSystemAction,
                onToggleMicMute: toggleMicMute,
                onLaunchMeetingPlatform: launchMeetingPlatform,
                onCaptureScreenshot: handleTriggerCapture,
                onOcrPickImage: () => {
                  invoke<{ lineCount: number; text: string } | null>(
                    "ocr_from_picked_image",
                    { copyToClipboard: true }
                  )
                    .then((res) => {
                      if (!res) return;
                      triggerSystemHud(
                        {
                          kind: "ocr",
                          label: res.text.trim()
                            ? t(res.lineCount === 1 ? "hud.ocrOne" : "hud.ocrMany", { count: res.lineCount })
                            : t("hud.ocrEmpty"),
                          active: Boolean(res.text.trim()),
                        },
                        2400
                      );
                    })
                    .catch(console.error);
                },
                onOpenSettings: openSettings,
                onCloseSpotlight: () => {
                  clearCloseTimer();
                  setHoveredPlugin(null);
                  setPinnedPlugin(null);
                  setLiveActivityPlugin(null);
                },
              }}
              volumeProps={{
                volume,
                spectrum,
                wheelStep: volumePrefs.wheelStep,
                dynamicCanvasEffects: appearancePrefs.dynamicCanvasEffects ?? true,
                animationsEnabled: appearancePrefs.animationsEnabled,
                onSetVolumePercent: setVolumePercent,
                onToggleMute: toggleMute,
                onSelectOutputDevice: selectOutputDevice,
                onSetAppVolumePercent: setAppVolumePercent,
                onToggleAppMute: toggleAppMute,
              }}
              meetingsProps={{
                meetings,
                upcomingMeetEvent,
                onOpenCalendar: () => {
                  clearLiveActivityTimer();
                  setLiveActivityPlugin(null);
                  setHoveredPlugin(null);
                  setPinnedPlugin("calendar");
                },
                onToggleMicMute: toggleMicMute,
                onSetMicVolume: setMicVolume,
                onLaunchPlatform: launchMeetingPlatform,
                onRefresh: refreshMeetings,
              }}
              calendarProps={{
                google,
                prefs: calendarPrefs,
                isSyncing: isGoogleSyncing,
                animationsEnabled: appearancePrefs.animationsEnabled,
                isExpandedView: calendarExpandedView,
                onToggleExpandedView: () => {
                  setCalendarExpandedView((prev) => {
                    const next = !prev;
                    if (next) {
                      setPinnedPlugin("calendar");
                    }
                    return next;
                  });
                },
                onConnect: connectGoogle,
                onRefresh: refreshGoogle,
                onSaveCredentialsAndConnect: saveCredentialsAndConnect,
                onCreateEvent: createCalendarEvent,
                onUpdateEvent: updateCalendarEvent,
                onDeleteEvent: deleteCalendarEvent,
                onCreateTask: createGoogleTask,
                onUpdateTask: updateGoogleTask,
                onDeleteTask: deleteGoogleTask,
                onOpenUrl: openUrl,
              }}
              fileToolsProps={{
                prefs: fileToolsPrefs,
                onUpdatePrefs: (patch) => {
                  setFileToolsPrefs((prev) => {
                    const next = { ...prev, ...patch };
                    savePrefJson(FILETOOLS_PREFS_KEY, next);
                    return next;
                  });
                },
                activeTool: fileTools.activeTool,
                filePaths: fileTools.filePaths,
                isDragOver: fileTools.isDragOver,
                isBusy: fileTools.isBusy,
                progress: fileTools.progress,
                result: fileTools.result,
                errorMsg: fileTools.errorMsg,
                pdfPageCount: fileTools.pdfPageCount,
                onSelectTool: fileTools.selectTool,
                onPickFiles: fileTools.pickFiles,
                onRemoveFileAt: fileTools.removeFileAt,
                onMoveFile: fileTools.moveFile,
                onClearFiles: fileTools.clearFiles,
                onOpenFolder: fileTools.openFolder,
                onSendToShelf: (paths) => {
                  addPathsToDropShelf(paths);
                  setHoveredPlugin(null);
                  setPinnedPlugin("clipboard");
                },
                onRunResizeCompress: fileTools.runResizeCompress,
                onRunConvertFormat: fileTools.runConvertFormat,
                onRunImagesToPdf: fileTools.runImagesToPdf,
                onRunBatchRename: fileTools.runBatchRename,
                onRunMergePdfs: fileTools.runMergePdfs,
                onRunExtractPdfPages: fileTools.runExtractPdfPages,
                onRunCreateZipArchive: fileTools.runCreateZipArchive,
                onRunExtractArchives: fileTools.runExtractArchives,
              }}
              driveProps={{
                recentFiles,
                recentPrefs: recentFilesPrefs,
                isRefreshingRecent: isRefreshingRecentFiles,
                onRefreshRecent: refreshRecentFiles,
                onOpenRecentFile: openRecentLocalFile,
                onOpenRecentLocation: openRecentLocalFileLocation,
                onAddToShelf: (fp) => {
                  addPathsToDropShelf([fp]);
                },
                google,
                drivePrefs,
                isSyncingGoogle: isGoogleSyncing,
                onConnectGoogle: connectGoogle,
                onRefreshGoogle: refreshGoogle,
                onOpenUrl: openUrl,
                onOpenDriveSettings: () => openSettings("drive:google"),
                downloads: downloadsState.downloads,
                isRefreshingDownloads: downloadsState.isRefreshing,
                onRefreshDownloads: downloadsState.refreshDownloads,
                onOpenDownloadedFile: downloadsState.openDownloadedFile,
                onRevealDownloadedFile: downloadsState.revealDownloadedFile,
                onClearCompletedDownloads: downloadsState.clearCompletedDownloads,
                chromiumProgressEnabled: Boolean(
                  liveActivityPrefs.chromiumDownloadProgress
                ),
                onToggleChromiumProgress: () => {
                  const next: LiveActivityPreferences = {
                    ...liveActivityPrefs,
                    chromiumDownloadProgress: !(
                      liveActivityPrefs.chromiumDownloadProgress ?? false
                    ),
                  };
                  setLiveActivityPrefs(next);
                  savePrefJson(LIVE_ACTIVITY_PREFS_KEY, next);
                },
                animationsEnabled: appearancePrefs.animationsEnabled,
              }}
              screenshotProps={{
                screenshots,
                prefs: screenshotPrefs,
                copiedId,
                onCaptureNow: handleTriggerCapture,
                onRefresh: refreshScreenshots,
                onOpenFolder: openScreenshotsFolder,
                onOpenFile: openScreenshotFile,
                onDeleteFile: deleteScreenshotFile,
                onCopyToClipboard: copyScreenshotToClipboard,
                ocrBusy,
                ocrFeedback,
                onExtractText: extractTextFromScreenshot,
              }}
              clipboardProps={{
                clipboard,
                clipboardPrefs,
                clipboardFeedbackId,
                onTriggerClipboardItem: handleTriggerClipboard,
                onTogglePinClipboard: togglePinClipboardItem,
                onDeleteClipboardItem: deleteClipboardItem,
                onClearClipboardHistory: () => clearClipboardHistory(false),
                onSendClipboardToNotes: (text) => {
                  addNoteItem(text, true);
                  setHoveredPlugin(null);
                  setPinnedPlugin("notes");
                },
                onSendClipboardImageToShelf: (fp) => {
                  addPathsToDropShelf([fp]);
                },
                shelf: dropShelf,
                isDragOverBar,
                isDropShelfBusy,
                dropShelfFeedbackMsg: dropShelfFeedback,
                dropShelfErrorMsg: dropShelfError,
                onPickFiles: pickFilesForDropShelf,
                onRemoveShelfItem: removeDropShelfItem,
                onClearShelf: clearDropShelf,
                onOpenShelfItem: openDropShelfItem,
                onRevealShelfItem: revealDropShelfItem,
                onCopyFilesToClipboard: copyDropShelfToClipboard,
                onCreateZipArchive: createDropShelfZip,
                lanShareStatus,
                lanShareBusy,
                lanShareError,
                lanShareRemainingSec,
                onStartLanShare: startLanShare,
                onStopLanShare: stopLanShare,
              }}
              notesProps={{
                ...modularWidgetsBundle,
                layoutsState: panelLayouts.layoutsState,
                onChangeLayoutsState: handleUpdateLayoutsStateWithProfile,
                onResetFocusLayout: handleResetFocusLayoutWithProfile,
                onSwitchToPanel: handleSwitchModularPanel,
                onDragHoverBarPanel: setDragHoverBarPanelId,
                forceClosePopoverSeq,
                onWidgetSettingsOpenChange: (open) => {
                  setWidgetSettingsOpen(open);
                  if (open) {
                    setBarSettingsOpen(false);
                    clearCloseTimer();
                    setHoveredPlugin(null);
                    setPinnedPlugin("notes");
                    setActiveCustomPanelId(null);
                  }
                },
                editMode: focusEditMode,
                onEditModeChange: (next) => {
                  setFocusEditMode(next);
                  if (next) {
                    clearCloseTimer();
                    setHoveredPlugin(null);
                    setPinnedPlugin("notes");
                    setActiveCustomPanelId(null);
                  }
                },
                snapSoundEnabled: panelLayouts.snapSoundEnabled,
                onToggleSnapSound: panelLayouts.toggleSnapSound,
                onPlaySnapTick: panelLayouts.playSnapTick,
              }}
              translatorProps={{
                prefs: translatorPrefs,
                configStatus: translator.configStatus,
                sourceText: translator.sourceText,
                translatedText: translator.translatedText,
                detectedLang: translator.detectedLang,
                resolvedTargetLang: translator.resolvedTargetLang,
                effectiveTargetLang: translator.effectiveTargetLang,
                autoFlipped: translator.autoFlipped,
                engineUsed: translator.engineUsed,
                warning: translator.warning,
                errorMsg: translator.errorMsg,
                isTranslating: translator.isTranslating,
                isExtractingOcr: translator.isExtractingOcr,
                copiedFeedback: translator.copiedFeedback,
                onChangeSourceText: translator.setSourceText,
                onChangeSourceLang: (lang) =>
                  handleUpdateTranslatorPrefs({ sourceLang: lang }),
                onChangeTargetLang: (lang) =>
                  handleUpdateTranslatorPrefs({ targetLang: lang }),
                onTranslate: () => void translator.translateNow(),
                onClear: translator.clearAll,
                onSwap: translator.swapLanguages,
                onCopy: () => void translator.copyTranslation(),
                onVoiceDictation: (el) =>
                  void translator.triggerVoiceDictation(el),
                onOcrImage: () => void translator.pickImageAndOcr(),
                onOpenSettings: () => openSettings("translator"),
                history: translator.history,
                copiedHistoryId: translator.copiedHistoryId,
                onRestoreHistoryItem: translator.restoreHistoryItem,
                onCopyHistoryItem: (entry) =>
                  void translator.copyHistoryItem(entry),
                onRemoveHistoryItem: translator.removeHistoryItem,
                onClearHistory: translator.clearHistory,
              }}
              newsProps={{
                prefs: newsPrefs,
                bundle: news.bundle,
                isLoading: news.isLoading,
                errorMsg: news.errorMsg,
                radioActiveStationId: webRadio.activeStationId,
                radioIsPlaying: webRadio.isPlaying,
                radioIsBuffering: webRadio.isBuffering,
                radioError: webRadio.errorMsg,
                tvItaliaIcons: webRadio.iconsCache?.icons ?? [],
                radioStations: webRadio.prefs.stations,
                onRefresh: (force) => void news.refresh(Boolean(force)),
                onOpenUrl: openUrl,
                onPlayNewsAudio: (station, opts) => {
                  const isSameLive =
                    webRadio.activeStationId === station.id &&
                    (webRadio.isPlaying || webRadio.isBuffering);
                  if (!isSameLive) {
                    onPauseForRadio();
                  }
                  webRadio.playNewsAudio(station, opts);
                },
                onOpenSettings: () => openSettings("news"),
              }}
              weatherProps={{
                weather,
                prefs: weatherPrefs,
                iconStyle: appearancePrefs.weatherIconStyle,
                dynamicCanvasEffects: appearancePrefs.dynamicCanvasEffects ?? true,
                animationsEnabled: appearancePrefs.animationsEnabled,
                onRefresh: refresh,
                onSelectCity: (cityName) => {
                  setCity(cityName);
                  onUpdateWeatherPrefs({ ...weatherPrefs, city: cityName });
                },
              }}
              contactsProps={{
                contacts: googleContacts,
                contactsPrefs,
                googleAuthenticated: google.authenticated,
                hasGoogleCredentials: google.hasClientCredentials,
                isRefreshingContacts,
                onRefreshContacts: refreshContacts,
                onConnectGoogle: connectGoogle,
                onOpenGoogleSettings: () => openSettings("whatsapp"),
                onUpdateContactsPrefs: (patch) => {
                  setContactsPrefs((prev) => {
                    const next = { ...prev, ...patch };
                    savePrefJson(CONTACTS_PREFS_KEY, next);
                    return next;
                  });
                },
                onContactAction: (scheme, value) => {
                  openContactAction(scheme, value);
                },
                whatsapp,
                whatsappPrefs,
                isRefreshingWhatsApp,
                onRefreshWhatsApp: refreshWhatsApp,
                onOpenWhatsApp: (msgId) => {
                  clearCloseTimer();
                  setHoveredPlugin(null);
                  setPinnedPlugin(null);
                  setLiveActivityPlugin(null);
                  openWhatsApp(msgId);
                },
                onMarkAsRead: markWhatsAppRead,
                onMarkAllAsRead: markAllWhatsAppRead,
                onClearAll: clearAllWhatsApp,
                onSendQuickMessage: sendQuickMessage,
              }}
              quickActionsProps={{
                quickActions,
                enabledActions: quickActionsPrefs.enabledActions,
                actionError: quickActionError,
                busyAction: quickBusyAction,
                onToggleBluetooth: toggleBluetooth,
                onToggleWifi: toggleWifi,
                onToggleAirplaneMode: toggleAirplaneMode,
                onEmptyRecycleBin: emptyRecycleBin,
                onRunSystemAction: runSystemAction,
                btDevices,
                animationsEnabled: appearancePrefs.animationsEnabled,
              }}
              telemetryProps={{
                activeTab: telemetryTab,
                onSelectTab: setTelemetryTab,
                sysmon,
                sysMonPrefs,
                cpuHistory,
                ramHistory,
                killError,
                onTerminateProcess: terminateProcess,
                network,
                networkPrefs,
                dlHistory,
                ulHistory,
                onResetNetworkSession: resetNetworkSession,
                battery,
                profileError,
                brightnessError,
                onSelectPowerProfile: selectPowerProfile,
                onSetBrightness: setBrightnessPercent,
                btDevices,
                isRefreshingBt,
                onRefreshBt: refreshBt,
              }}
              supportProps={{
                effectiveTheme,
                surfaceTheme: appearancePrefs.surfaceTheme,
                accentColor: appearancePrefs.accentColor,
                onOpenSettings: openSettings,
              }}
            />
          )}
          </div>
        </div>

        {!isCollapsingToUltra && !isEnteringFromUltra && notchBottomProgress && (
          <NotchBottomProgress
            progressPct={notchBottomProgress.pct}
            accentColor={notchBottomProgress.color}
            insetX={activeBotR > 0 ? Math.max(16, Math.round(activeBotR + 2)) : 14}
            heightPx={2.5}
            bottomOffsetPx={2}
            animationsEnabled={appearancePrefs.animationsEnabled}
            variant="default"
          />
        )}
      </motion.div>

      {barSettingsOpen && (
        <BarSettingsPopover
          appearancePrefs={appearancePrefs}
          barBehaviorPrefs={barBehaviorPrefs}
          anchorRect={barAnchorRect}
          panelRect={barPanelRect}
          onUpdateAppearance={(patch) => {
            savePrefJson(APPEARANCE_PREFS_KEY, {
              ...appearancePrefs,
              ...patch,
            });
          }}
          onUpdateBarBehavior={(patch) => {
            setBarBehaviorPrefs((prev) => {
              const next = { ...prev, ...patch };
              savePrefJson(BAR_BEHAVIOR_PREFS_KEY, next);
              return next;
            });
          }}
          activeModulesCount={activeModulesSync.activeCount}
          totalModulesCount={activeModulesSync.totalCount}
          backendSyncActive={activeModulesSync.backendSyncActive}
          onEnterUltraCompact={() => beginSmoothCollapseToUltra()}
          activeWorkspaceProfile={dashboardPrefs.activeProfile}
          onSwitchWorkspaceProfile={(nextProfile) => {
            switchWorkspaceProfile(nextProfile);
          }}
          onApplyWorkspaceProfilePreset={(prof) => {
            handleApplyWorkspacePreset(prof);
          }}
          onCopyWorkspaceProfileToOther={handleCopyWorkspaceProfileToOther}
          onOpenFullSettings={(sec) => openSettings(sec ?? "bar")}
          onClose={() => setBarSettingsOpen(false)}
        />
      )}
    </div>
  );
};
