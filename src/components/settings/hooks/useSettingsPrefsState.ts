import { useCallback, useState } from "react";
import type {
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
  PomodoroPreferences,
  QuickActionsPreferences,
  RecentFilesPreferences,
  ScreenshotPreferences,
  SysMonPreferences,
  TranslatorPreferences,
  VolumePreferences,
  WeatherPreferences,
  WhatsAppPreferences,
} from "../../../types/plugins";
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
  SCREENSHOT_PREFS_KEY,
  SYSMON_PREFS_KEY,
  TRANSLATOR_PREFS_KEY,
  VOLUME_PREFS_KEY,
  WEATHER_PREFS_KEY,
  WHATSAPP_PREFS_KEY,
} from "../../../utils/preferences";

export interface BackupRestoreSummary {
  importedWeather: WeatherPreferences;
  nextIncludeShared: boolean;
  nextEnabledSharedIds: string[] | null;
  importedNetwork: NetworkPreferences;
}

export function useSettingsPrefsState() {
  const [plugins, setPlugins] = useState<PluginConfig[]>(loadSavedPlugins);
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
  const [barBehaviorPrefs, setBarBehaviorPrefs] =
    useState<BarBehaviorPreferences>(() =>
      loadSavedJson(BAR_BEHAVIOR_PREFS_KEY, DEFAULT_BAR_BEHAVIOR_PREFS)
    );
  const [dashboardPrefs, setDashboardPrefs] = useState<DashboardPreferences>(
    () => loadSavedJson(DASHBOARD_PREFS_KEY, DEFAULT_DASHBOARD_PREFS)
  );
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
  const [batteryPrefs, setBatteryPrefs] = useState<BatteryPreferences>(() =>
    loadSavedJson(BATTERY_PREFS_KEY, DEFAULT_BATTERY_PREFS)
  );
  const [compactPrefs, setCompactPrefs] =
    useState<CompactIndicatorsPreferences>(() =>
      loadSavedJson(
        COMPACT_INDICATORS_PREFS_KEY,
        DEFAULT_COMPACT_INDICATORS_PREFS
      )
    );
  const [folderDraft, setFolderDraft] = useState("");

  const reloadPartialOnPrefsUpdated = useCallback(() => {
    setPlugins(loadSavedPlugins());
    setCompactPrefs(
      loadSavedJson(
        COMPACT_INDICATORS_PREFS_KEY,
        DEFAULT_COMPACT_INDICATORS_PREFS
      )
    );
    setContactsPrefs(loadSavedJson(CONTACTS_PREFS_KEY, DEFAULT_CONTACTS_PREFS));
    setBarBehaviorPrefs(
      loadSavedJson(BAR_BEHAVIOR_PREFS_KEY, DEFAULT_BAR_BEHAVIOR_PREFS)
    );
    setDashboardPrefs(
      loadSavedJson(DASHBOARD_PREFS_KEY, DEFAULT_DASHBOARD_PREFS)
    );
    setQuickActionsPrefs(
      loadSavedJson(QUICKACTIONS_PREFS_KEY, DEFAULT_QUICKACTIONS_PREFS)
    );
    setBatteryPrefs(loadSavedJson(BATTERY_PREFS_KEY, DEFAULT_BATTERY_PREFS));
    setTranslatorPrefs(
      loadSavedJson(TRANSLATOR_PREFS_KEY, DEFAULT_TRANSLATOR_PREFS)
    );
    setNewsPrefs(loadSavedJson(NEWS_PREFS_KEY, DEFAULT_NEWS_PREFS));
    setMediaPrefs(loadSavedJson(MEDIA_PREFS_KEY, DEFAULT_MEDIA_PREFS));
    setDropShelfPrefs(
      loadSavedJson(DROPSHELF_PREFS_KEY, DEFAULT_DROPSHELF_PREFS)
    );
    setFileToolsPrefs(
      loadSavedJson(FILETOOLS_PREFS_KEY, DEFAULT_FILETOOLS_PREFS)
    );
    setPomodoroPrefs(
      loadSavedJson(POMODORO_PREFS_KEY, DEFAULT_POMODORO_PREFS)
    );
  }, []);

  const restoreAllFromBackup = useCallback((): BackupRestoreSummary => {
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
    setCalendarPrefs(loadSavedJson(CALENDAR_PREFS_KEY, DEFAULT_CALENDAR_PREFS));
    setMediaPrefs(loadSavedJson(MEDIA_PREFS_KEY, DEFAULT_MEDIA_PREFS));
    const importedDrive = loadSavedJson(DRIVE_PREFS_KEY, DEFAULT_DRIVE_PREFS);
    const importedRecent = loadSavedJson(
      RECENT_FILES_PREFS_KEY,
      DEFAULT_RECENT_FILES_PREFS
    );
    const unifiedFilesMax =
      importedRecent.maxItems || importedDrive.maxItems || 4;
    const nextIncludeShared = importedDrive.includeSharedDrives ?? true;
    const nextEnabledSharedIds = Array.isArray(
      importedDrive.enabledSharedDriveIds
    )
      ? importedDrive.enabledSharedDriveIds
      : null;
    setDrivePrefs({
      maxItems: unifiedFilesMax,
      includeSharedDrives: nextIncludeShared,
      enabledSharedDriveIds: nextEnabledSharedIds,
    });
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
    const importedNotes = loadSavedJson(NOTES_PREFS_KEY, DEFAULT_NOTES_PREFS);
    setNotesPrefs(importedNotes);
    setNewNoteIsTodo(importedNotes.defaultIsTodo);
    setSysMonPrefs(loadSavedJson(SYSMON_PREFS_KEY, DEFAULT_SYSMON_PREFS));
    setVolumePrefs(loadSavedJson(VOLUME_PREFS_KEY, DEFAULT_VOLUME_PREFS));
    setPomodoroPrefs(loadSavedJson(POMODORO_PREFS_KEY, DEFAULT_POMODORO_PREFS));
    setWhatsappPrefs(loadSavedJson(WHATSAPP_PREFS_KEY, DEFAULT_WHATSAPP_PREFS));
    setContactsPrefs(loadSavedJson(CONTACTS_PREFS_KEY, DEFAULT_CONTACTS_PREFS));
    setBarBehaviorPrefs(
      loadSavedJson(BAR_BEHAVIOR_PREFS_KEY, DEFAULT_BAR_BEHAVIOR_PREFS)
    );
    setDashboardPrefs(
      loadSavedJson(DASHBOARD_PREFS_KEY, DEFAULT_DASHBOARD_PREFS)
    );
    setQuickActionsPrefs(
      loadSavedJson(QUICKACTIONS_PREFS_KEY, DEFAULT_QUICKACTIONS_PREFS)
    );
    setBatteryPrefs(loadSavedJson(BATTERY_PREFS_KEY, DEFAULT_BATTERY_PREFS));
    setCompactPrefs(
      loadSavedJson(
        COMPACT_INDICATORS_PREFS_KEY,
        DEFAULT_COMPACT_INDICATORS_PREFS
      )
    );
    setTranslatorPrefs(
      loadSavedJson(TRANSLATOR_PREFS_KEY, DEFAULT_TRANSLATOR_PREFS)
    );
    setNewsPrefs(loadSavedJson(NEWS_PREFS_KEY, DEFAULT_NEWS_PREFS));

    return {
      importedWeather,
      nextIncludeShared,
      nextEnabledSharedIds,
      importedNetwork,
    };
  }, []);

  return {
    plugins,
    setPlugins,
    weatherPrefs,
    setWeatherPrefs,
    cityDraft,
    setCityDraft,
    calendarPrefs,
    setCalendarPrefs,
    mediaPrefs,
    setMediaPrefs,
    recentFilesPrefs,
    setRecentFilesPrefs,
    liveActivityPrefs,
    setLiveActivityPrefs,
    drivePrefs,
    setDrivePrefs,
    dropShelfPrefs,
    setDropShelfPrefs,
    fileToolsPrefs,
    setFileToolsPrefs,
    screenshotPrefs,
    setScreenshotPrefs,
    clipboardPrefs,
    setClipboardPrefs,
    networkPrefs,
    setNetworkPrefs,
    pingHostDraft,
    setPingHostDraft,
    notesPrefs,
    setNotesPrefs,
    newNoteDraft,
    setNewNoteDraft,
    newNoteIsTodo,
    setNewNoteIsTodo,
    sysMonPrefs,
    setSysMonPrefs,
    volumePrefs,
    setVolumePrefs,
    pomodoroPrefs,
    setPomodoroPrefs,
    whatsappPrefs,
    setWhatsappPrefs,
    contactsPrefs,
    setContactsPrefs,
    barBehaviorPrefs,
    setBarBehaviorPrefs,
    dashboardPrefs,
    setDashboardPrefs,
    quickActionsPrefs,
    setQuickActionsPrefs,
    translatorPrefs,
    setTranslatorPrefs,
    newsPrefs,
    setNewsPrefs,
    batteryPrefs,
    setBatteryPrefs,
    compactPrefs,
    setCompactPrefs,
    folderDraft,
    setFolderDraft,
    reloadPartialOnPrefsUpdated,
    restoreAllFromBackup,
  };
}
