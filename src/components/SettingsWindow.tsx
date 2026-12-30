import React, { useEffect, useState } from "react";
import { EtchedDivider } from "./ui/EtchedDivider";
import type {
  HotkeyBindings,
  PluginConfig,
  PluginId,
  TranslatorConfigStatus,
} from "../types/plugins";
import {
  BAR_BEHAVIOR_PREFS_KEY,
  BATTERY_PREFS_KEY,
  CALENDAR_PREFS_KEY,
  CLIPBOARD_PREFS_KEY,
  COMPACT_INDICATORS_PREFS_KEY,
  CONTACTS_PREFS_KEY,
  DASHBOARD_PREFS_KEY,
  DEFAULT_PLUGINS,
  DRIVE_PREFS_KEY,
  DROPSHELF_PREFS_KEY,
  FILETOOLS_PREFS_KEY,
  LIVE_ACTIVITY_PREFS_KEY,
  MEDIA_PREFS_KEY,
  NETWORK_PREFS_KEY,
  NEWS_PREFS_KEY,
  NOTES_PREFS_KEY,
  POMODORO_PREFS_KEY,
  QUICKACTIONS_PREFS_KEY,
  RECENT_FILES_PREFS_KEY,
  savePluginsList,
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
  readHideGoogleAvatar,
  resolveInitialSettingsSection,
  writeHideGoogleAvatar,
} from "./settings/settingsWindowHelpers";
import {
  buildHotkeyComboFromEvent,
  computeNextCalendarIds,
  computeNextSharedDriveIds,
  createPrefUpdater,
} from "./settings/settingsPrefHelpers";
import { useSettingsPrefsState } from "./settings/hooks/useSettingsPrefsState";
import { useSettingsEvents } from "./settings/hooks/useSettingsEvents";
import { useSettingsBackup } from "./settings/hooks/useSettingsBackup";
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
  const [filesSubmenu, setFilesSubmenu] = useState<"local" | "drive">("local");
  const [previewExpanded, setPreviewExpanded] = useState<boolean>(false);

  const { effectiveTheme, osTheme, appearance, updateAppearance } =
    useWindowsTheme();

  const {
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
  } = useSettingsPrefsState();

  const [translatorConfig, setTranslatorConfig] =
    useState<TranslatorConfigStatus | null>(null);
  const [recordingHotkey, setRecordingHotkey] = useState<
    keyof HotkeyBindings | null
  >(null);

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

  const { handleSelectSection } = useSettingsEvents({
    setActiveSection,
    setFilesSubmenu,
    setTranslatorConfig,
    reloadPartialOnPrefsUpdated,
    refreshGoogle,
    refreshRecentFiles,
    refreshDetectedApps,
    refreshScreenshots,
    refreshSettings,
  });

  const { backupStatus, handleExportBackup, handleImportBackup } =
    useSettingsBackup({
      activeMonitorId: settings.activeMonitorId,
      startInUltraCompact: settings.startInUltraCompact,
      hideInFullscreen: settings.hideInFullscreen,
      globalHotkeysEnabled: settings.globalHotkeysEnabled,
      restoreAllFromBackup,
      setCity,
      syncSharedDriveFilter,
      setPingTarget,
      setStartInUltraCompact,
      setHideInFullscreen,
      setGlobalHotkeys,
    });

  const togglePlugin = (id: PluginId) => {
    const next = plugins.map((p) =>
      p.id === id ? { ...p, enabled: !p.enabled } : p
    );
    setPlugins(next);
    savePluginsList(next);
  };

  const updatePluginsList = (next: PluginConfig[]) => {
    setPlugins(next);
    savePluginsList(next);
  };

  const resetPluginOrder = () => {
    const reset = DEFAULT_PLUGINS.map((def) => {
      const existing = plugins.find((p) => p.id === def.id);
      return {
        ...def,
        enabled: existing ? existing.enabled : def.enabled,
        placement: "bar" as const,
      };
    });
    updatePluginsList(reset);
  };

  const updateWeatherPrefs = createPrefUpdater(
    setWeatherPrefs,
    WEATHER_PREFS_KEY,
    (patch) => {
      if (patch.city !== undefined) {
        setCity(patch.city.trim() || null);
      }
    }
  );
  const updateCalendarPrefs = createPrefUpdater(
    setCalendarPrefs,
    CALENDAR_PREFS_KEY
  );
  const updateRecentFilesPrefs = createPrefUpdater(
    setRecentFilesPrefs,
    RECENT_FILES_PREFS_KEY
  );
  const updateLiveActivityPrefs = createPrefUpdater(
    setLiveActivityPrefs,
    LIVE_ACTIVITY_PREFS_KEY
  );
  const updateDropShelfPrefs = createPrefUpdater(
    setDropShelfPrefs,
    DROPSHELF_PREFS_KEY
  );
  const updateMediaPrefs = createPrefUpdater(setMediaPrefs, MEDIA_PREFS_KEY);
  const updateFileToolsPrefs = createPrefUpdater(
    setFileToolsPrefs,
    FILETOOLS_PREFS_KEY
  );
  const updateDrivePrefs = createPrefUpdater(
    setDrivePrefs,
    DRIVE_PREFS_KEY,
    (patch, next) => {
      if (
        patch.includeSharedDrives !== undefined ||
        patch.enabledSharedDriveIds !== undefined
      ) {
        syncSharedDriveFilter(
          next.includeSharedDrives,
          next.enabledSharedDriveIds
        );
      }
    }
  );
  const updateScreenshotPrefs = createPrefUpdater(
    setScreenshotPrefs,
    SCREENSHOT_PREFS_KEY
  );
  const updateClipboardPrefs = createPrefUpdater(
    setClipboardPrefs,
    CLIPBOARD_PREFS_KEY
  );
  const updateNetworkPrefs = createPrefUpdater(
    setNetworkPrefs,
    NETWORK_PREFS_KEY,
    (patch) => {
      if (patch.pingHost !== undefined && patch.pingHost.trim()) {
        setPingTarget(patch.pingHost.trim());
      }
    }
  );
  const updateNotesPrefs = createPrefUpdater(setNotesPrefs, NOTES_PREFS_KEY);
  const updateSysMonPrefs = createPrefUpdater(
    setSysMonPrefs,
    SYSMON_PREFS_KEY
  );
  const updateVolumePrefs = createPrefUpdater(
    setVolumePrefs,
    VOLUME_PREFS_KEY
  );
  const updatePomodoroPrefs = createPrefUpdater(
    setPomodoroPrefs,
    POMODORO_PREFS_KEY
  );
  const updateWhatsAppPrefs = createPrefUpdater(
    setWhatsappPrefs,
    WHATSAPP_PREFS_KEY
  );
  const updateContactsPrefs = createPrefUpdater(
    setContactsPrefs,
    CONTACTS_PREFS_KEY
  );
  const updateBarBehaviorPrefs = createPrefUpdater(
    setBarBehaviorPrefs,
    BAR_BEHAVIOR_PREFS_KEY
  );
  const updateDashboardPrefs = createPrefUpdater(
    setDashboardPrefs,
    DASHBOARD_PREFS_KEY
  );
  const updateQuickActionsPrefs = createPrefUpdater(
    setQuickActionsPrefs,
    QUICKACTIONS_PREFS_KEY
  );
  const updateTranslatorPrefs = createPrefUpdater(
    setTranslatorPrefs,
    TRANSLATOR_PREFS_KEY
  );
  const updateNewsPrefs = createPrefUpdater(setNewsPrefs, NEWS_PREFS_KEY);
  const updateBatteryPrefs = createPrefUpdater(
    setBatteryPrefs,
    BATTERY_PREFS_KEY
  );
  const updateCompactPrefs = createPrefUpdater(
    setCompactPrefs,
    COMPACT_INDICATORS_PREFS_KEY
  );

  const toggleSingleCalendar = (calendarId: string) => {
    const nextIds = computeNextCalendarIds(
      google.calendars ?? [],
      google.enabledCalendarIds,
      calendarId
    );
    if (nextIds) {
      syncCalendarFilter(nextIds);
    }
  };

  const toggleSingleSharedDrive = (driveId: string) => {
    updateDrivePrefs({
      enabledSharedDriveIds: computeNextSharedDriveIds(
        google.sharedDrives,
        drivePrefs.enabledSharedDriveIds,
        driveId
      ),
    });
  };

  const handleCaptureHotkey = (
    keyField: keyof HotkeyBindings,
    e: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const combo = buildHotkeyComboFromEvent(e);
    if (!combo) return;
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
    updatePluginsList,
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
