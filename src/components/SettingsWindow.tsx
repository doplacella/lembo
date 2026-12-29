import React, { useEffect, useState } from "react";
import { EtchedDivider } from "./ui/EtchedDivider";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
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
  HotkeyBindings,
  LiveActivityPreferences,
  MediaPreferences,
  NetworkPreferences,
  NewsPreferences,
  NotesPreferences,
  PluginConfig,
  PluginId,
  PomodoroPreferences,
  QuickActionsPreferences,
  RecentFilesPreferences,
  ScreenshotPreferences,
  SysMonPreferences,
  TranslatorConfigStatus,
  TranslatorPreferences,
  VolumePreferences,
  WeatherPreferences,
  WhatsAppPreferences,
} from "../types/plugins";
import {
  BAR_BEHAVIOR_PREFS_KEY,
  BATTERY_PREFS_KEY,
  CALENDAR_PREFS_KEY,
  CLIPBOARD_PREFS_KEY,
  COMPACT_INDICATORS_PREFS_KEY,
  CONTACTS_PREFS_KEY,
  DASHBOARD_PREFS_KEY,
  DEFAULT_BAR_BEHAVIOR_PREFS,
  DEFAULT_BATTERY_PREFS,
  DEFAULT_CALENDAR_PREFS,
  DEFAULT_CLIPBOARD_PREFS,
  DEFAULT_COMPACT_INDICATORS_PREFS,
  DEFAULT_CONTACTS_PREFS,
  DEFAULT_DASHBOARD_PREFS,
  DEFAULT_DRIVE_PREFS,
  DEFAULT_DROPSHELF_PREFS,
  DEFAULT_FILETOOLS_PREFS,
  DEFAULT_LIVE_ACTIVITY_PREFS,
  DEFAULT_MEDIA_PREFS,
  DEFAULT_NETWORK_PREFS,
  DEFAULT_NEWS_PREFS,
  DEFAULT_NOTES_PREFS,
  DEFAULT_PLUGINS,
  DEFAULT_POMODORO_PREFS,
  DEFAULT_QUICKACTIONS_PREFS,
  DEFAULT_RECENT_FILES_PREFS,
  DEFAULT_SCREENSHOT_PREFS,
  DEFAULT_SYSMON_PREFS,
  DEFAULT_TRANSLATOR_PREFS,
  DEFAULT_VOLUME_PREFS,
  DEFAULT_WEATHER_PREFS,
  DEFAULT_WHATSAPP_PREFS,
  DRIVE_PREFS_KEY,
  DROPSHELF_PREFS_KEY,
  FILETOOLS_PREFS_KEY,
  LIVE_ACTIVITY_PREFS_KEY,
  loadSavedJson,
  loadSavedPlugins,
  MEDIA_PREFS_KEY,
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
  WEATHER_PREFS_KEY,
  WHATSAPP_PREFS_KEY,
} from "../utils/preferences";
import { useWindowsTheme } from "../hooks/useWindowsTheme";
import { useSmtcMedia } from "../hooks/useSmtcMedia";
import { useVolume } from "../hooks/useVolume";
import { useWeather } from "../hooks/useWeather";
import { useWhatsApp } from "../hooks/useWhatsApp";
import { useGoogleWorkspace } from "../hooks/useGoogleWorkspace";
import { useGoogleContacts } from "../hooks/useGoogleContacts";
import { useRecentFiles } from "../hooks/useRecentFiles";
import { useDropShelf } from "../hooks/useDropShelf";
import { useSystemSettings } from "../hooks/useSystemSettings";
import { useQuickActions } from "../hooks/useQuickActions";
import { useMeetings } from "../hooks/useMeetings";
import { useScreenshots } from "../hooks/useScreenshots";
import { useClipboard } from "../hooks/useClipboard";
import { useNetwork } from "../hooks/useNetwork";
import { useNotes } from "../hooks/useNotes";
import { AboutSection } from "./AboutSection";
import { GuideSection } from "./GuideSection";
import {
  SettingsSection,
  SidebarStaticPluginIcon,
  type SystemSectionId,
} from "./settings/shared";
import {
  applyBackupLocalStorage,
  exportSettingsBackupJson,
  isValidSettingsBackupPayload,
  readHideGoogleAvatar,
  resolveInitialSettingsSection,
  writeHideGoogleAvatar,
} from "./settings/settingsWindowHelpers";
import { LOCALE_CHANGE_EVENT } from "../i18n/i18nCore";
import { translatePluginLabel, useI18n } from "../i18n";
import { SettingsSidebar } from "./settings/SettingsSidebar";
import type { SettingsSectionsContext } from "./settings/context";
import { BarSettingsSection } from "./settings/BarSettingsSection";
import { PillsSettingsSection } from "./settings/PillsSettingsSection";
import { AppearanceSettingsSection } from "./settings/AppearanceSettingsSection";
import { AutomationSettingsSection } from "./settings/AutomationSettingsSection";
import { SystemSettingsSection } from "./settings/SystemSettingsSection";
import { MediaProductivitySettings } from "./settings/MediaProductivitySettings";
import { RadioSettingsSection } from "./settings/RadioSettingsSection";
import { UtilitiesSystemSettings } from "./settings/UtilitiesSystemSettings";
import { TelemetrySettingsSection } from "./settings/TelemetrySettingsSection";
import { GoogleAccountModal } from "./settings/GoogleAccountModal";

export const SettingsWindow: React.FC = () => {
  const { t, isReady: i18nReady } = useI18n();
  const [activeSection, setActiveSection] = useState<SettingsSection>(
    resolveInitialSettingsSection
  );
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [filesSubmenu, setFilesSubmenu] = useState<"local" | "drive">("local");
  const [previewExpanded, setPreviewExpanded] = useState<boolean>(false);
  const [plugins, setPlugins] = useState<PluginConfig[]>(loadSavedPlugins);

  const { effectiveTheme, osTheme, appearance, updateAppearance } =
    useWindowsTheme();

  const [weatherPrefs, setWeatherPrefs] = useState<WeatherPreferences>(() =>
    loadSavedJson(WEATHER_PREFS_KEY, DEFAULT_WEATHER_PREFS)
  );
  const [cityDraft, setCityDraft] = useState(weatherPrefs.city);

  const [calendarPrefs, setCalendarPrefs] = useState<CalendarPreferences>(() =>
    loadSavedJson(CALENDAR_PREFS_KEY, DEFAULT_CALENDAR_PREFS)
  );
  const [mediaPrefs, setMediaPrefs] = useState<MediaPreferences>(() =>
    loadSavedJson(MEDIA_PREFS_KEY, DEFAULT_MEDIA_PREFS)
  );
  const [recentFilesPrefs, setRecentFilesPrefs] =
    useState<RecentFilesPreferences>(() =>
      loadSavedJson(RECENT_FILES_PREFS_KEY, DEFAULT_RECENT_FILES_PREFS)
    );
  const [liveActivityPrefs, setLiveActivityPrefs] =
    useState<LiveActivityPreferences>(() =>
      loadSavedJson(LIVE_ACTIVITY_PREFS_KEY, DEFAULT_LIVE_ACTIVITY_PREFS)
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
  const [pingHostDraft, setPingHostDraft] = useState(networkPrefs.pingHost);

  const [notesPrefs, setNotesPrefs] = useState<NotesPreferences>(() =>
    loadSavedJson(NOTES_PREFS_KEY, DEFAULT_NOTES_PREFS)
  );
  const [newNoteDraft, setNewNoteDraft] = useState("");
  const [newNoteIsTodo, setNewNoteIsTodo] = useState(notesPrefs.defaultIsTodo);

  const [sysMonPrefs, setSysMonPrefs] = useState<SysMonPreferences>(() =>
    loadSavedJson(SYSMON_PREFS_KEY, DEFAULT_SYSMON_PREFS)
  );
  const [volumePrefs, setVolumePrefs] = useState<VolumePreferences>(() =>
    loadSavedJson(VOLUME_PREFS_KEY, DEFAULT_VOLUME_PREFS)
  );
  const [pomodoroPrefs, setPomodoroPrefs] = useState<PomodoroPreferences>(() =>
    loadSavedJson(POMODORO_PREFS_KEY, DEFAULT_POMODORO_PREFS)
  );
  const [whatsappPrefs, setWhatsappPrefs] = useState<WhatsAppPreferences>(() =>
    loadSavedJson(WHATSAPP_PREFS_KEY, DEFAULT_WHATSAPP_PREFS)
  );
  const [contactsPrefs, setContactsPrefs] = useState<ContactsPreferences>(() =>
    loadSavedJson(CONTACTS_PREFS_KEY, DEFAULT_CONTACTS_PREFS)
  );
  const [barBehaviorPrefs, setBarBehaviorPrefs] = useState<BarBehaviorPreferences>(() =>
    loadSavedJson(BAR_BEHAVIOR_PREFS_KEY, DEFAULT_BAR_BEHAVIOR_PREFS)
  );
  const [dashboardPrefs, setDashboardPrefs] = useState<DashboardPreferences>(() =>
    loadSavedJson(DASHBOARD_PREFS_KEY, DEFAULT_DASHBOARD_PREFS)
  );
  const [quickActionsPrefs, setQuickActionsPrefs] = useState<QuickActionsPreferences>(() =>
    loadSavedJson(QUICKACTIONS_PREFS_KEY, DEFAULT_QUICKACTIONS_PREFS)
  );
  const [translatorPrefs, setTranslatorPrefs] = useState<TranslatorPreferences>(() =>
    loadSavedJson(TRANSLATOR_PREFS_KEY, DEFAULT_TRANSLATOR_PREFS)
  );
  const [translatorConfig, setTranslatorConfig] =
    useState<TranslatorConfigStatus | null>(null);
  const [newsPrefs, setNewsPrefs] = useState<NewsPreferences>(() =>
    loadSavedJson(NEWS_PREFS_KEY, DEFAULT_NEWS_PREFS)
  );
  const [batteryPrefs, setBatteryPrefs] = useState<BatteryPreferences>(() =>
    loadSavedJson(BATTERY_PREFS_KEY, DEFAULT_BATTERY_PREFS)
  );
  const [compactPrefs, setCompactPrefs] = useState<CompactIndicatorsPreferences>(() =>
    loadSavedJson(COMPACT_INDICATORS_PREFS_KEY, DEFAULT_COMPACT_INDICATORS_PREFS)
  );
  const [recordingHotkey, setRecordingHotkey] = useState<keyof HotkeyBindings | null>(null);

  const [oauthClientId, setOauthClientId] = useState("");
  const [oauthClientSecret, setOauthClientSecret] = useState("");
  const [editingOauth, setEditingOauth] = useState(false);
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [profileImgFailed, setProfileImgFailed] = useState(false);
  const [hideGoogleAvatar, setHideGoogleAvatar] = useState<boolean>(
    readHideGoogleAvatar
  );
  const toggleHideGoogleAvatar = () => {
    setHideGoogleAvatar((prev) => {
      const next = !prev;
      writeHideGoogleAvatar(next);
      return next;
    });
  };

  const { detectedApps, refreshDetectedApps, toggleAppAllowed } =
    useSmtcMedia({ positionTickMs: 0, skipLyrics: true });
  const { network, setPingTarget, resetSession: resetNetworkSession } =
    useNetwork(networkPrefs.pingHost);
  const {
    notes,
    addItem: addNoteItem,
    toggleDone: toggleNoteDone,
    togglePin: toggleNotePin,
    deleteItem: deleteNoteItem,
    clearCompleted: clearCompletedNotes,
  } = useNotes();
  const { volume, setVolumePercent, toggleMute } = useVolume();
  const { weather, setCity, refresh: refreshWeather } = useWeather(
    weatherPrefs.city
  );
  const {
    whatsapp,
    refreshWhatsApp,
    markAllAsRead: markAllWhatsAppRead,
    clearAll: clearAllWhatsApp,
    openWhatsApp,
  } = useWhatsApp();
  const {
    google,
    isSyncing: isGoogleSyncing,
    saveCredentialsAndConnect,
    connectGoogle,
    disconnectGoogle,
    resetLocalCredentials,
    refreshGoogle,
    syncSharedDriveFilter,
    syncCalendarFilter,
    openUrl,
  } = useGoogleWorkspace();
  const {
    contacts: googleContacts,
    isRefreshingContacts,
    refreshContacts,
  } = useGoogleContacts();

  useEffect(() => {
    setProfileImgFailed(false);
  }, [google.pictureUrl]);

  useEffect(() => {
    if (!i18nReady) return;
    document.title = t("settings.windowTitle");
  }, [i18nReady, t]);
  const { shelf: dropShelf, clearShelf: clearDropShelf } = useDropShelf();
  const {
    meetings,
    toggleMicMute,
    launchPlatform: launchMeetingPlatform,
  } = useMeetings();
  const {
    recentFiles,
    isRefreshing: isRefreshingRecentFiles,
    refreshRecentFiles,
    openRecentFolder,
  } = useRecentFiles();
  const {
    screenshots,
    folderError,
    refreshScreenshots,
    setCustomFolder,
    captureNow,
    openFolder: openScreenshotsFolder,
  } = useScreenshots();
  const {
    clipboard,
    setTracking: setClipboardTracking,
    setSaveImages: setClipboardSaveImages,
    setMaxItems: setClipboardMaxItems,
  } = useClipboard();

  const [folderDraft, setFolderDraft] = useState("");

  const {
    settings,
    setAutostart,
    setStartInUltraCompact,
    setHideInFullscreen,
    setGlobalHotkeys,
    updateHotkeyBindings,
    selectMonitor,
    refreshSettings,
  } = useSystemSettings();
  const {
    quickActions,
    actionError: quickActionError,
    busyAction: quickBusyAction,
    toggleBluetooth,
    toggleWifi,
    toggleAirplaneMode,
    emptyRecycleBin,
    runSystemAction,
  } = useQuickActions();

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
    listen("settings:prefs-updated", () => {
      setPlugins(loadSavedPlugins());
      setCompactPrefs(
        loadSavedJson(
          COMPACT_INDICATORS_PREFS_KEY,
          DEFAULT_COMPACT_INDICATORS_PREFS
        )
      );
      setContactsPrefs(loadSavedJson(CONTACTS_PREFS_KEY, DEFAULT_CONTACTS_PREFS));
      setBarBehaviorPrefs(loadSavedJson(BAR_BEHAVIOR_PREFS_KEY, DEFAULT_BAR_BEHAVIOR_PREFS));
      setDashboardPrefs(loadSavedJson(DASHBOARD_PREFS_KEY, DEFAULT_DASHBOARD_PREFS));
      setQuickActionsPrefs(loadSavedJson(QUICKACTIONS_PREFS_KEY, DEFAULT_QUICKACTIONS_PREFS));
      setBatteryPrefs(loadSavedJson(BATTERY_PREFS_KEY, DEFAULT_BATTERY_PREFS));
      setTranslatorPrefs(loadSavedJson(TRANSLATOR_PREFS_KEY, DEFAULT_TRANSLATOR_PREFS));
      setNewsPrefs(loadSavedJson(NEWS_PREFS_KEY, DEFAULT_NEWS_PREFS));
      setMediaPrefs(loadSavedJson(MEDIA_PREFS_KEY, DEFAULT_MEDIA_PREFS));
      setDropShelfPrefs(loadSavedJson(DROPSHELF_PREFS_KEY, DEFAULT_DROPSHELF_PREFS));
      setFileToolsPrefs(loadSavedJson(FILETOOLS_PREFS_KEY, DEFAULT_FILETOOLS_PREFS));
    }).then((fn) => {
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

  const togglePlugin = (id: PluginId) => {
    const next = plugins.map((p) =>
      p.id === id ? { ...p, enabled: !p.enabled } : p
    );
    setPlugins(next);
    savePluginsList(next);
  };

  const resetPluginOrder = () => {
    const reset = DEFAULT_PLUGINS.map((def) => {
      const existing = plugins.find((p) => p.id === def.id);
      return { ...def, enabled: existing ? existing.enabled : def.enabled };
    });
    setPlugins(reset);
    savePluginsList(reset);
  };

  const updateWeatherPrefs = (patch: Partial<WeatherPreferences>) => {
    setWeatherPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(WEATHER_PREFS_KEY, next);
      if (patch.city !== undefined) {
        setCity(patch.city.trim() || null);
      }
      return next;
    });
  };

  const updateCalendarPrefs = (patch: Partial<CalendarPreferences>) => {
    setCalendarPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(CALENDAR_PREFS_KEY, next);
      return next;
    });
  };

  const updateRecentFilesPrefs = (patch: Partial<RecentFilesPreferences>) => {
    setRecentFilesPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(RECENT_FILES_PREFS_KEY, next);
      return next;
    });
  };

  const updateLiveActivityPrefs = (patch: Partial<LiveActivityPreferences>) => {
    setLiveActivityPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(LIVE_ACTIVITY_PREFS_KEY, next);
      return next;
    });
  };

  const updateDropShelfPrefs = (patch: Partial<DropShelfPreferences>) => {
    setDropShelfPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(DROPSHELF_PREFS_KEY, next);
      return next;
    });
  };

  const updateMediaPrefs = (patch: Partial<MediaPreferences>) => {
    setMediaPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(MEDIA_PREFS_KEY, next);
      return next;
    });
  };

  const updateFileToolsPrefs = (patch: Partial<FileToolsPreferences>) => {
    setFileToolsPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(FILETOOLS_PREFS_KEY, next);
      return next;
    });
  };

  const updateDrivePrefs = (patch: Partial<DrivePreferences>) => {
    setDrivePrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(DRIVE_PREFS_KEY, next);
      if (
        patch.includeSharedDrives !== undefined ||
        patch.enabledSharedDriveIds !== undefined
      ) {
        syncSharedDriveFilter(
          next.includeSharedDrives,
          next.enabledSharedDriveIds
        );
      }
      return next;
    });
  };

  const toggleSingleCalendar = (calendarId: string) => {
    const allCals = google.calendars ?? [];
    if (allCals.length === 0) return;
    const defaultIds = allCals
      .filter((c) => c.selected || c.primary)
      .map((c) => (c.primary ? "primary" : c.id));
    const currentSet = new Set(
      google.enabledCalendarIds === null || google.enabledCalendarIds === undefined
        ? defaultIds.length > 0
          ? defaultIds
          : [allCals[0].primary ? "primary" : allCals[0].id]
        : google.enabledCalendarIds
    );
    if (currentSet.has(calendarId)) {
      if (currentSet.size <= 1) return;
      currentSet.delete(calendarId);
    } else {
      currentSet.add(calendarId);
    }
    const nextIds = Array.from(currentSet);
    syncCalendarFilter(nextIds);
  };

  const toggleSingleSharedDrive = (driveId: string) => {
    const allIds = google.sharedDrives.map((d) => d.id);
    const currentSet = new Set(
      drivePrefs.enabledSharedDriveIds === null
        ? allIds
        : drivePrefs.enabledSharedDriveIds
    );
    if (currentSet.has(driveId)) {
      currentSet.delete(driveId);
    } else {
      currentSet.add(driveId);
    }
    const nextIds = Array.from(currentSet);
    updateDrivePrefs({
      enabledSharedDriveIds:
        nextIds.length === allIds.length ? null : nextIds,
    });
  };

  const handleExportBackup = async () => {
    try {
      await exportSettingsBackupJson({
        activeMonitorId: settings.activeMonitorId,
        startInUltraCompact: settings.startInUltraCompact,
        hideInFullscreen: settings.hideInFullscreen,
        globalHotkeysEnabled: settings.globalHotkeysEnabled,
      });
      setBackupStatus(t("settings.backup.exported"));
    } catch (err) {
      setBackupStatus(t("settings.backup.exportError", { error: String(err) }));
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
      setPlugins(loadSavedPlugins());
      setLiveActivityPrefs(
        loadSavedJson(LIVE_ACTIVITY_PREFS_KEY, DEFAULT_LIVE_ACTIVITY_PREFS)
      );
      const importedWeather = loadSavedJson(
        WEATHER_PREFS_KEY,
        DEFAULT_WEATHER_PREFS
      );
      setWeatherPrefs(importedWeather);
      setCityDraft(importedWeather.city);
      setCity(importedWeather.city.trim() || null);
      setCalendarPrefs(loadSavedJson(CALENDAR_PREFS_KEY, DEFAULT_CALENDAR_PREFS));
      setMediaPrefs(loadSavedJson(MEDIA_PREFS_KEY, DEFAULT_MEDIA_PREFS));
      const importedDrive = loadSavedJson(DRIVE_PREFS_KEY, DEFAULT_DRIVE_PREFS);
      const importedRecent = loadSavedJson(
        RECENT_FILES_PREFS_KEY,
        DEFAULT_RECENT_FILES_PREFS
      );
      const unifiedFilesMax = importedRecent.maxItems || importedDrive.maxItems || 4;
      const nextIncludeShared = importedDrive.includeSharedDrives ?? true;
      const nextEnabledSharedIds = Array.isArray(importedDrive.enabledSharedDriveIds)
        ? importedDrive.enabledSharedDriveIds
        : null;
      setDrivePrefs({
        maxItems: unifiedFilesMax,
        includeSharedDrives: nextIncludeShared,
        enabledSharedDriveIds: nextEnabledSharedIds,
      });
      syncSharedDriveFilter(nextIncludeShared, nextEnabledSharedIds);
      setRecentFilesPrefs({ maxItems: unifiedFilesMax });
      setDropShelfPrefs(
        loadSavedJson(DROPSHELF_PREFS_KEY, DEFAULT_DROPSHELF_PREFS)
      );
      setFileToolsPrefs(
        loadSavedJson(FILETOOLS_PREFS_KEY, DEFAULT_FILETOOLS_PREFS)
      );
      setScreenshotPrefs(
        loadSavedJson(SCREENSHOT_PREFS_KEY, DEFAULT_SCREENSHOT_PREFS)
      );
      setClipboardPrefs(
        loadSavedJson(CLIPBOARD_PREFS_KEY, DEFAULT_CLIPBOARD_PREFS)
      );
      const importedNetwork = loadSavedJson(
        NETWORK_PREFS_KEY,
        DEFAULT_NETWORK_PREFS
      );
      setNetworkPrefs(importedNetwork);
      setPingHostDraft(importedNetwork.pingHost);
      if (importedNetwork.pingHost.trim()) {
        setPingTarget(importedNetwork.pingHost.trim());
      }
      const importedNotes = loadSavedJson(NOTES_PREFS_KEY, DEFAULT_NOTES_PREFS);
      setNotesPrefs(importedNotes);
      setNewNoteIsTodo(importedNotes.defaultIsTodo);
      setSysMonPrefs(loadSavedJson(SYSMON_PREFS_KEY, DEFAULT_SYSMON_PREFS));
      setVolumePrefs(loadSavedJson(VOLUME_PREFS_KEY, DEFAULT_VOLUME_PREFS));
      setPomodoroPrefs(loadSavedJson(POMODORO_PREFS_KEY, DEFAULT_POMODORO_PREFS));
      setWhatsappPrefs(loadSavedJson(WHATSAPP_PREFS_KEY, DEFAULT_WHATSAPP_PREFS));
      setContactsPrefs(loadSavedJson(CONTACTS_PREFS_KEY, DEFAULT_CONTACTS_PREFS));
      setBarBehaviorPrefs(loadSavedJson(BAR_BEHAVIOR_PREFS_KEY, DEFAULT_BAR_BEHAVIOR_PREFS));
      setDashboardPrefs(loadSavedJson(DASHBOARD_PREFS_KEY, DEFAULT_DASHBOARD_PREFS));
      setQuickActionsPrefs(loadSavedJson(QUICKACTIONS_PREFS_KEY, DEFAULT_QUICKACTIONS_PREFS));
      setBatteryPrefs(loadSavedJson(BATTERY_PREFS_KEY, DEFAULT_BATTERY_PREFS));
      setCompactPrefs(
        loadSavedJson(
          COMPACT_INDICATORS_PREFS_KEY,
          DEFAULT_COMPACT_INDICATORS_PREFS
        )
      );
      setTranslatorPrefs(loadSavedJson(TRANSLATOR_PREFS_KEY, DEFAULT_TRANSLATOR_PREFS));
      setNewsPrefs(loadSavedJson(NEWS_PREFS_KEY, DEFAULT_NEWS_PREFS));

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

  const updateScreenshotPrefs = (patch: Partial<ScreenshotPreferences>) => {
    setScreenshotPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(SCREENSHOT_PREFS_KEY, next);
      return next;
    });
  };

  const updateClipboardPrefs = (patch: Partial<ClipboardPreferences>) => {
    setClipboardPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(CLIPBOARD_PREFS_KEY, next);
      return next;
    });
  };

  const updateNetworkPrefs = (patch: Partial<NetworkPreferences>) => {
    setNetworkPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(NETWORK_PREFS_KEY, next);
      if (patch.pingHost !== undefined && patch.pingHost.trim()) {
        setPingTarget(patch.pingHost.trim());
      }
      return next;
    });
  };

  const updateNotesPrefs = (patch: Partial<NotesPreferences>) => {
    setNotesPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(NOTES_PREFS_KEY, next);
      return next;
    });
  };

  const updateSysMonPrefs = (patch: Partial<SysMonPreferences>) => {
    setSysMonPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(SYSMON_PREFS_KEY, next);
      return next;
    });
  };

  const updateVolumePrefs = (patch: Partial<VolumePreferences>) => {
    setVolumePrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(VOLUME_PREFS_KEY, next);
      return next;
    });
  };

  const updatePomodoroPrefs = (patch: Partial<PomodoroPreferences>) => {
    setPomodoroPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(POMODORO_PREFS_KEY, next);
      return next;
    });
  };

  const updateWhatsAppPrefs = (patch: Partial<WhatsAppPreferences>) => {
    setWhatsappPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(WHATSAPP_PREFS_KEY, next);
      return next;
    });
  };

  const updateContactsPrefs = (patch: Partial<ContactsPreferences>) => {
    setContactsPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(CONTACTS_PREFS_KEY, next);
      return next;
    });
  };

  const updateBarBehaviorPrefs = (patch: Partial<BarBehaviorPreferences>) => {
    setBarBehaviorPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(BAR_BEHAVIOR_PREFS_KEY, next);
      return next;
    });
  };

  const updateDashboardPrefs = (patch: Partial<DashboardPreferences>) => {
    setDashboardPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(DASHBOARD_PREFS_KEY, next);
      return next;
    });
  };

  const updateQuickActionsPrefs = (patch: Partial<QuickActionsPreferences>) => {
    setQuickActionsPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(QUICKACTIONS_PREFS_KEY, next);
      return next;
    });
  };

  const updateTranslatorPrefs = (patch: Partial<TranslatorPreferences>) => {
    setTranslatorPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(TRANSLATOR_PREFS_KEY, next);
      return next;
    });
  };

  const updateNewsPrefs = (patch: Partial<NewsPreferences>) => {
    setNewsPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(NEWS_PREFS_KEY, next);
      return next;
    });
  };

  const updateBatteryPrefs = (patch: Partial<BatteryPreferences>) => {
    setBatteryPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(BATTERY_PREFS_KEY, next);
      return next;
    });
  };

  const updateCompactPrefs = (patch: Partial<CompactIndicatorsPreferences>) => {
    setCompactPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(COMPACT_INDICATORS_PREFS_KEY, next);
      return next;
    });
  };

  const handleCaptureHotkey = (
    keyField: keyof HotkeyBindings,
    e: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return;

    const parts: string[] = [];
    if (e.ctrlKey) parts.push("Ctrl");
    if (e.altKey) parts.push("Alt");
    if (e.shiftKey) parts.push("Shift");
    if (e.metaKey) parts.push("Win");
    if (parts.length === 0) return;

    let mainKey = e.key === " " ? "Space" : e.key.toUpperCase();
    if (mainKey.startsWith("ARROW")) mainKey = mainKey.replace("ARROW", "");
    parts.push(mainKey);

    const combo = parts.join("+");
    updateHotkeyBindings({
      ...settings.hotkeyBindings,
      [keyField]: combo,
    });
    setRecordingHotkey(null);
  };

  const isSystemSection = (sec: SettingsSection): sec is SystemSectionId =>
    sec === "bar" ||
    sec === "pills" ||
    sec === "radio" ||
    sec === "appearance" ||
    sec === "automation" ||
    sec === "system" ||
    sec === "about" ||
    sec === "guide";

  const selectedPluginObj = !isSystemSection(activeSection)
    ? plugins.find((p) => p.id === activeSection) ?? null
    : null;
  const selectedPluginLabel = selectedPluginObj
    ? translatePluginLabel(selectedPluginObj.id, selectedPluginObj.label, t)
    : "";

  const activeWidgetsCount = plugins.filter((p) => p.enabled).length;

  const sectionsCtx: SettingsSectionsContext = {
    activeSection,
    selectedPluginObj,
    plugins,
    activeWidgetsCount,
    resetPluginOrder,
    settings,
    selectMonitor,
    setHideInFullscreen,
    setAutostart,
    setStartInUltraCompact,
    setGlobalHotkeys,
    updateHotkeyBindings,
    recordingHotkey,
    setRecordingHotkey,
    handleCaptureHotkey,
    backupStatus,
    handleExportBackup,
    handleImportBackup,
    barBehaviorPrefs,
    updateBarBehaviorPrefs,
    compactPrefs,
    updateCompactPrefs,
    appearance,
    updateAppearance,
    effectiveTheme,
    osTheme,
    previewExpanded,
    setPreviewExpanded,
    liveActivityPrefs,
    updateLiveActivityPrefs,
    mediaPrefs,
    updateMediaPrefs,
    detectedApps,
    refreshDetectedApps,
    toggleAppAllowed,
    volume,
    volumePrefs,
    updateVolumePrefs,
    setVolumePercent,
    toggleMute,
    meetings,
    toggleMicMute,
    launchMeetingPlatform,
    calendarPrefs,
    updateCalendarPrefs,
    toggleSingleCalendar,
    drivePrefs,
    updateDrivePrefs,
    recentFiles,
    recentFilesPrefs,
    updateRecentFilesPrefs,
    isRefreshingRecentFiles,
    refreshRecentFiles,
    openRecentFolder,
    filesSubmenu,
    setFilesSubmenu,
    toggleSingleSharedDrive,
    fileToolsPrefs,
    updateFileToolsPrefs,
    screenshots,
    screenshotPrefs,
    updateScreenshotPrefs,
    folderError,
    folderDraft,
    setFolderDraft,
    setCustomFolder,
    captureNow,
    openScreenshotsFolder,
    clipboard,
    clipboardPrefs,
    updateClipboardPrefs,
    setClipboardTracking,
    setClipboardSaveImages,
    setClipboardMaxItems,
    dropShelf,
    dropShelfPrefs,
    updateDropShelfPrefs,
    clearDropShelf,
    notes,
    notesPrefs,
    updateNotesPrefs,
    newNoteDraft,
    setNewNoteDraft,
    newNoteIsTodo,
    setNewNoteIsTodo,
    addNoteItem,
    toggleNoteDone,
    toggleNotePin,
    deleteNoteItem,
    clearCompletedNotes,
    pomodoroPrefs,
    updatePomodoroPrefs,
    weather,
    weatherPrefs,
    updateWeatherPrefs,
    cityDraft,
    setCityDraft,
    refreshWeather,
    google,
    googleContacts,
    isGoogleSyncing,
    isRefreshingContacts,
    refreshGoogle,
    refreshContacts,
    connectGoogle,
    disconnectGoogle,
    resetLocalCredentials,
    saveCredentialsAndConnect,
    openUrl,
    showGoogleModal,
    setShowGoogleModal,
    profileImgFailed,
    setProfileImgFailed,
    oauthClientId,
    setOauthClientId,
    oauthClientSecret,
    setOauthClientSecret,
    editingOauth,
    setEditingOauth,
    whatsapp,
    whatsappPrefs,
    updateWhatsAppPrefs,
    refreshWhatsApp,
    markAllWhatsAppRead,
    clearAllWhatsApp,
    openWhatsApp,
    contactsPrefs,
    updateContactsPrefs,
    quickActions,
    quickActionsPrefs,
    updateQuickActionsPrefs,
    quickActionError,
    quickBusyAction,
    toggleBluetooth,
    toggleWifi,
    toggleAirplaneMode,
    emptyRecycleBin,
    runSystemAction,
    sysMonPrefs,
    updateSysMonPrefs,
    network,
    networkPrefs,
    updateNetworkPrefs,
    pingHostDraft,
    setPingHostDraft,
    resetNetworkSession,
    batteryPrefs,
    updateBatteryPrefs,
    dashboardPrefs,
    updateDashboardPrefs,
    translatorPrefs,
    updateTranslatorPrefs,
    translatorConfig,
    setTranslatorConfig,
    newsPrefs,
    updateNewsPrefs,
    handleSelectSection,
  };

  if (!i18nReady) {
    return <div className="wdi-settings-root h-screen w-screen" />;
  }

  return (
    <div className="wdi-settings-root flex h-screen w-screen overflow-hidden text-zinc-900 dark:text-zinc-100">
      {/* MENU LATERALE SINISTRO RIORGANIZZATO PER CATEGORIE LOGICHE (ICONE STATICHE E MONOCROMATICHE) */}
      <SettingsSidebar
        activeSection={activeSection}
        plugins={plugins}
        google={google}
        profileImgFailed={profileImgFailed}
        setProfileImgFailed={setProfileImgFailed}
        hideGoogleAvatar={hideGoogleAvatar}
        toggleHideGoogleAvatar={toggleHideGoogleAvatar}
        setEditingOauth={setEditingOauth}
        setShowGoogleModal={setShowGoogleModal}
        connectGoogle={connectGoogle}
        handleSelectSection={handleSelectSection}
        togglePlugin={togglePlugin}
      />

      <EtchedDivider orientation="vertical" />

      {/* AREA CONTENUTO PRINCIPALE A DESTRA */}

      <main className="wdi-settings-main flex-1 overflow-y-auto p-4 md:p-6 lg:p-7">
        <BarSettingsSection ctx={sectionsCtx} />
        <PillsSettingsSection ctx={sectionsCtx} />
        <AppearanceSettingsSection ctx={sectionsCtx} />
        <AutomationSettingsSection ctx={sectionsCtx} />
        <SystemSettingsSection ctx={sectionsCtx} />
        <RadioSettingsSection ctx={sectionsCtx} />
        {selectedPluginObj && !selectedPluginObj.enabled ? (
          <div className="flex h-full min-h-60 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300/80 bg-white/60 p-8 text-center dark:border-zinc-700/80 dark:bg-zinc-900/50">
            <SidebarStaticPluginIcon
              id={selectedPluginObj.id}
              className="mb-3 h-7 w-7 opacity-45"
            />
            <h2 className="text-sm font-bold opacity-80">
              {t("settings.widget.disabledTitle", { label: selectedPluginLabel })}
            </h2>
            <p className="mt-1 max-w-sm text-xs opacity-60">
              {t("settings.widget.disabledHintBefore")}
              <span className="font-semibold">{selectedPluginLabel}</span>
              {t("settings.widget.disabledHintAfter")}
            </p>
          </div>
        ) : (
          <>
            <MediaProductivitySettings ctx={sectionsCtx} />
            <UtilitiesSystemSettings ctx={sectionsCtx} />
            <TelemetrySettingsSection ctx={sectionsCtx} />
          </>
        )}
        {activeSection === "guide" && (
          <GuideSection
            hotkeyBindings={settings.hotkeyBindings}
            onNavigateSection={(sec) => handleSelectSection(sec as SettingsSection)}
          />
        )}
        {activeSection === "about" && (
          <AboutSection
            onNavigateSection={(sec) => handleSelectSection(sec as SettingsSection)}
            onOpenExternalUrl={(url) => openUrl(url)}
          />
        )}
      </main>

      <GoogleAccountModal ctx={sectionsCtx} />
    </div>
  );
};
