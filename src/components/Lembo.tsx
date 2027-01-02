import React, { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  AppearancePreferences,
  BarBehaviorPreferences,
  CompactIndicatorsPreferences,
  LiveActivityPreferences,
  MediaPreferences,
  PluginId,
  PomodoroPreferences,
  WeatherPreferences,
} from "../types/plugins";
import {
  APPEARANCE_PREFS_KEY,
  BAR_BEHAVIOR_PREFS_KEY,
  DEFAULT_BAR_BEHAVIOR_PREFS,
  COMPACT_INDICATORS_PREFS_KEY,
  DASHBOARD_PREFS_KEY,
  DEFAULT_APPEARANCE_PREFS,
  DEFAULT_DASHBOARD_PREFS,
  DEFAULT_COMPACT_INDICATORS_PREFS,
  DEFAULT_LIVE_ACTIVITY_PREFS,
  DEFAULT_MEDIA_PREFS,
  LIVE_ACTIVITY_PREFS_KEY,
  DEFAULT_POMODORO_PREFS,
  DEFAULT_WEATHER_PREFS,
  loadSavedJson,
  MEDIA_PREFS_KEY,
  POMODORO_PREFS_KEY,
  savePrefJson,
  WEATHER_PREFS_KEY,
} from "../utils/preferences";
import { useWebRadio } from "../hooks/useWebRadio";
import { useLocalMedia } from "../hooks/useLocalMedia";
import { useVolume } from "../hooks/useVolume";
import { usePomodoro } from "../hooks/usePomodoro";
import { useDownloads } from "../hooks/useDownloads";
import { SystemSettingsPayload } from "../hooks/useSystemSettings";
import type { TelemetryTab } from "./plugins/SystemTelemetryWidget";
import {
  DEFAULT_WAKE_PLUGIN_ID,
  ULTRA_COMPACT_HEIGHT,
  ULTRA_WHEEL_COOLDOWN_MS,
  UltraMorphGeometry,
} from "./island/constants";
import type { SystemHudEvent } from "./island/SystemHudStrip";
import { UltraCompactPill } from "./island/UltraCompactPill";
import { useI18n } from "../i18n";
import { LemboActiveWorkspace } from "./island/LemboActiveWorkspace";
import {
  WORKSPACE_PROFILES_LOCAL_SYNC_EVENT,
  updateStoredProfileCompactIndicators,
} from "../utils/workspaceProfilesStorage";

export const Lembo: React.FC<{
  effectiveTheme?: "light" | "dark";
}> = ({ effectiveTheme }) => {
  const { t, isReady: i18nReady } = useI18n();
  const resolvedTheme: "light" | "dark" =
    effectiveTheme ??
    (typeof document !== "undefined" &&
    document.documentElement.classList.contains("dark")
      ? "dark"
      : "light");
  const [ultraCompact, setUltraCompact] = useState<boolean>(true);
  const [pendingPluginAfterWake, setPendingPluginAfterWake] =
    useState<PluginId | null>(null);
  const [pendingTelemetryTabAfterWake, setPendingTelemetryTabAfterWake] =
    useState<TelemetryTab | null>(null);
  const lastUltraWheelToggleRef = useRef<number>(0);
  const lastBarWidthRef = useRef<number>(420);
  const lastPillWidthRef = useRef<number>(112);
  const morphFromBarRef = useRef<UltraMorphGeometry | null>(null);
  const morphFromUltraRef = useRef<UltraMorphGeometry | null>(null);
  const expectedUltraRef = useRef<boolean | null>(null);
  const latestBackendUltraRef = useRef<boolean | null>(null);
  const expandOriginRef = useRef<"user" | "backend">("user");
  const collapseOriginRef = useRef<"user" | "backend">("user");
  const ultraCompactRef = useRef<boolean>(true);
  ultraCompactRef.current = ultraCompact;
  const [externalCollapseSeq, setExternalCollapseSeq] = useState<number>(0);
  const [externalExpandSeq, setExternalExpandSeq] = useState<number>(0);
  const [ultraPillMountSeq, setUltraPillMountSeq] = useState<number>(0);
  const [workspaceMountSeq, setWorkspaceMountSeq] = useState<number>(0);
  const [rootBarBehaviorPrefs, setRootBarBehaviorPrefs] =
    useState<BarBehaviorPreferences>(() =>
      loadSavedJson(BAR_BEHAVIOR_PREFS_KEY, DEFAULT_BAR_BEHAVIOR_PREFS)
    );
  const [appearancePrefs, setAppearancePrefs] = useState<AppearancePreferences>(
    () => loadSavedJson(APPEARANCE_PREFS_KEY, DEFAULT_APPEARANCE_PREFS)
  );
  const [compactPrefs, setCompactPrefs] = useState<CompactIndicatorsPreferences>(
    () =>
      loadSavedJson(
        COMPACT_INDICATORS_PREFS_KEY,
        DEFAULT_COMPACT_INDICATORS_PREFS
      )
  );
  const [mediaPrefs, setMediaPrefs] = useState<MediaPreferences>(() =>
    loadSavedJson(MEDIA_PREFS_KEY, DEFAULT_MEDIA_PREFS)
  );
  const [weatherPrefs, setWeatherPrefs] = useState<WeatherPreferences>(() =>
    loadSavedJson(WEATHER_PREFS_KEY, DEFAULT_WEATHER_PREFS)
  );
  const [pomodoroPrefs, setPomodoroPrefs] = useState<PomodoroPreferences>(() =>
    loadSavedJson(POMODORO_PREFS_KEY, DEFAULT_POMODORO_PREFS)
  );
  const [liveActivityPrefs, setLiveActivityPrefs] =
    useState<LiveActivityPreferences>(() =>
      loadSavedJson(LIVE_ACTIVITY_PREFS_KEY, DEFAULT_LIVE_ACTIVITY_PREFS)
    );
  const liveActivityPrefsRef = useRef(liveActivityPrefs);
  liveActivityPrefsRef.current = liveActivityPrefs;
  const tRef = useRef(t);
  tRef.current = t;

  // Timer Pomodoro, Web Radio, Volume e HUD sollevati qui così restano attivi anche in modalità Ultra-compatta
  const {
    pomodoro,
    focusTarget,
    eyeBreakEnabled,
    eyeBreakDue,
    eyeBreakSecondsLeft,
    toggleRunning,
    resetTimer,
    switchPhase,
    setCustomMinutes,
    selectFocusTarget,
    toggleEyeBreak,
    startEyeBreak,
    dismissEyeBreak,
  } = usePomodoro(pomodoroPrefs);
  const webRadio = useWebRadio({ enableAudio: true });
  const [lastActiveSource, setLastActiveSource] = useState<
    "local" | "radio" | "smtc" | null
  >(null);
  const suppressSmtcTakeoverUntilRef = useRef<number>(0);
  const webRadioStopRef = useRef(webRadio.stopRadio);
  webRadioStopRef.current = webRadio.stopRadio;
  const webRadioStationIdRef = useRef(webRadio.activeStationId);
  webRadioStationIdRef.current = webRadio.activeStationId;

  const pauseExternalForLocalMedia = useCallback(() => {
    setLastActiveSource("local");
    suppressSmtcTakeoverUntilRef.current = Date.now() + 1200;
    if (webRadioStationIdRef.current) {
      webRadioStopRef.current();
    }
    void invoke("media_pause").catch(() => {});
  }, []);

  const localMedia = useLocalMedia({
    onBeforeStartPlayback: pauseExternalForLocalMedia,
  });
  const localMediaPauseRef = useRef(localMedia.pauseForOtherSource);
  localMediaPauseRef.current = localMedia.pauseForOtherSource;

  const pauseOtherSourcesForRadio = useCallback(() => {
    setLastActiveSource("radio");
    suppressSmtcTakeoverUntilRef.current = Date.now() + 1200;
    localMediaPauseRef.current();
    void invoke("media_pause").catch(() => {});
  }, []);

  const handleSelectMediaSource = useCallback(
    (source: "local" | "radio" | "smtc") => {
      setLastActiveSource(source);
      if (source === "smtc") {
        localMediaPauseRef.current();
        if (webRadioStationIdRef.current) {
          webRadioStopRef.current();
        }
      } else if (source === "radio") {
        suppressSmtcTakeoverUntilRef.current = Date.now() + 1200;
        localMediaPauseRef.current();
        void invoke("media_pause").catch(() => {});
      } else if (source === "local") {
        suppressSmtcTakeoverUntilRef.current = Date.now() + 1200;
        if (webRadioStationIdRef.current) {
          webRadioStopRef.current();
        }
        void invoke("media_pause").catch(() => {});
      }
    },
    []
  );

  // Coordinamento globale SMTC -> interrompe audio locale e Web Radio anche a tendina chiusa o Ultra-compatta
  useEffect(() => {
    let prevPlaying = false;
    let unlisten: (() => void) | undefined;

    invoke<{ isPlaying?: boolean } | null>("get_media_state")
      .then((cur) => {
        prevPlaying = Boolean(cur?.isPlaying);
      })
      .catch(() => {});

    listen<{ isPlaying?: boolean } | null>("smtc:update", (event) => {
      const isNowPlaying = Boolean(event.payload?.isPlaying);
      const wasPlaying = prevPlaying;
      prevPlaying = isNowPlaying;
      if (!wasPlaying && isNowPlaying) {
        if (Date.now() < suppressSmtcTakeoverUntilRef.current) {
          return;
        }
        setLastActiveSource("smtc");
        localMediaPauseRef.current();
        if (webRadioStationIdRef.current) {
          webRadioStopRef.current();
        }
      }
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      if (unlisten) unlisten();
    };
  }, []);
  const volumeState = useVolume();
  const { volume } = volumeState;
  const [systemHud, setSystemHud] = useState<SystemHudEvent | null>(null);
  const systemHudTimerRef = useRef<number | null>(null);
  const systemHudSeqRef = useRef<number>(0);
  const volumeHudSuppressedRef = useRef<boolean>(false);
  const collapsingHudSuppressedRef = useRef<boolean>(false);

  useEffect(() => {
    return () => {
      if (systemHudTimerRef.current !== null) {
        window.clearTimeout(systemHudTimerRef.current);
        systemHudTimerRef.current = null;
      }
    };
  }, []);

  const triggerSystemHud = useCallback(
    (payload: Omit<SystemHudEvent, "id">, durationMs = 1750) => {
      if (collapsingHudSuppressedRef.current) return;
      if (systemHudTimerRef.current !== null) {
        window.clearTimeout(systemHudTimerRef.current);
        systemHudTimerRef.current = null;
      }
      const nextId = ++systemHudSeqRef.current;
      setSystemHud({ id: nextId, ...payload });
      systemHudTimerRef.current = window.setTimeout(() => {
        setSystemHud((cur) => (cur && cur.id === nextId ? null : cur));
        systemHudTimerRef.current = null;
      }, durationMs);
    },
    []
  );

  const handleDownloadCompleted = useCallback(
    (item: { name: string }) => {
      const prefs = liveActivityPrefsRef.current;
      if (!prefs.enabled || !(prefs.downloadAlert ?? true)) return;
      triggerSystemHud(
        {
          kind: "download",
          label: tRef.current("hud.downloadDone", { name: item.name }),
        },
        2600
      );
    },
    [triggerSystemHud]
  );

  const downloadsState = useDownloads({ onCompleted: handleDownloadCompleted });

  // HUD volume, mute e cambio dispositivo audio (attivo anche in modalità Ultra-compatta)
  const prevVolumeHudRef = useRef<{
    percent: number;
    muted: boolean;
    deviceId: string;
  } | null>(null);
  useEffect(() => {
    if (!volume) return;
    const prev = prevVolumeHudRef.current;
    prevVolumeHudRef.current = {
      percent: volume.volumePercent,
      muted: volume.isMuted,
      deviceId: volume.activeDeviceId,
    };
    if (!prev) return;
    if (volumeHudSuppressedRef.current) return;

    if (prev.deviceId && volume.activeDeviceId && prev.deviceId !== volume.activeDeviceId) {
      const devName = volume.activeDeviceName?.trim() || t("hud.audioOutput");
      triggerSystemHud({ kind: "audioDevice", label: devName }, 2200);
    } else if (prev.muted !== volume.isMuted) {
      triggerSystemHud(
        volume.isMuted
          ? { kind: "mute", label: t("hud.audio"), valuePercent: 0 }
          : { kind: "volume", label: t("hud.audio"), valuePercent: volume.volumePercent },
        1650
      );
    } else if (prev.percent !== volume.volumePercent) {
      triggerSystemHud(
        {
          kind: volume.isMuted || volume.volumePercent === 0 ? "mute" : "volume",
          label: t("hud.volume"),
          valuePercent: volume.volumePercent,
        },
        1550
      );
    }
  }, [volume, triggerSystemHud, t]);

  // HUD stato Bloc Maiusc (evento emesso dal thread hotkeys.rs, attivo anche in Ultra-compatta)
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    listen<boolean>("system:caps-lock", (event) => {
      const capsOn = Boolean(event.payload);
      triggerSystemHud(
        { kind: "capslock", label: t("hud.capsLock"), active: capsOn },
        1400
      );
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, [triggerSystemHud, t]);

  // Sincronizza lettura opzionale di total_bytes dai browser Chromium (default OFF)
  useEffect(() => {
    invoke("set_downloads_chromium_progress", {
      enabled: Boolean(liveActivityPrefs.chromiumDownloadProgress),
    }).catch(() => {});
  }, [liveActivityPrefs.chromiumDownloadProgress]);

    // Comunica al backend quali listener ultra-leggeri mantenere attivi in modalità Ultra-compatta
  useEffect(() => {
    invoke("set_ultra_compact_live_pills", {
      config: {
        meetings: Boolean(compactPrefs.enabled && compactPrefs.showPrivacyLeds),
        media: Boolean(compactPrefs.enabled && compactPrefs.showMedia),
        gmail: Boolean(compactPrefs.enabled && (compactPrefs.showUnreadMail ?? true)),
        calendar: Boolean(compactPrefs.enabled && compactPrefs.showCalendarEvent),
        whatsapp: Boolean(compactPrefs.enabled && compactPrefs.showWhatsApp),
        battery: Boolean(compactPrefs.enabled && compactPrefs.showBattery),
        volume: true,
        downloads: Boolean(compactPrefs.enabled && (compactPrefs.showDownloads ?? true)),
      },
    }).catch(() => {});
  }, [
    compactPrefs.enabled,
    compactPrefs.showPrivacyLeds,
    compactPrefs.showMedia,
    compactPrefs.showUnreadMail,
    compactPrefs.showCalendarEvent,
    compactPrefs.showWhatsApp,
    compactPrefs.showBattery,
    compactPrefs.showDownloads,
  ]);

  // Sincronizza stato Ultra-compatta con backend Rust (avvio in Ultra-compatta e toggle dal menu)
  useEffect(() => {
    let unlistenUltra: (() => void) | undefined;
    let unlistenHotkeyToggle: (() => void) | undefined;
    let unlistenHotkeyPlugin: (() => void) | undefined;
    let unlistenOutsideClick: (() => void) | undefined;

    invoke<SystemSettingsPayload>("get_system_settings")
      .then((sys) => {
        morphFromBarRef.current = null;
        morphFromUltraRef.current = null;
        expectedUltraRef.current = null;
        latestBackendUltraRef.current = sys.ultraCompactActive;
        ultraCompactRef.current = sys.ultraCompactActive;
        setUltraCompact(sys.ultraCompactActive);
      })
      .catch(console.error);

    listen<boolean>("system:ultra-compact", (event) => {
      const next = Boolean(event.payload);
      if (expectedUltraRef.current === next) {
        expectedUltraRef.current = null;
        latestBackendUltraRef.current = next;
        return;
      }
      expectedUltraRef.current = null;
      latestBackendUltraRef.current = next;
      if (next === ultraCompactRef.current) return;
      if (next) {
        collapseOriginRef.current = "backend";
        setExternalCollapseSeq((s) => s + 1);
      } else {
        expandOriginRef.current = "backend";
        setExternalExpandSeq((s) => s + 1);
      }
    }).then((fn) => {
      unlistenUltra = fn;
    });

    listen("hotkey:toggle-ultra-compact", () => {
      if (ultraCompactRef.current) {
        expandOriginRef.current = "user";
        setExternalExpandSeq((s) => s + 1);
      } else {
        collapseOriginRef.current = "user";
        setExternalCollapseSeq((s) => s + 1);
      }
    }).then((fn) => {
      unlistenHotkeyToggle = fn;
    });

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
      if (!target) return;
      if (ultraCompactRef.current) {
        morphFromUltraRef.current = {
          width: lastPillWidthRef.current,
          height: ULTRA_COMPACT_HEIGHT,
        };
        morphFromBarRef.current = null;
        expandOriginRef.current = "user";
        expectedUltraRef.current = false;
        latestBackendUltraRef.current = false;
        ultraCompactRef.current = false;
        setPendingPluginAfterWake(target);
        setUltraCompact(false);
        invoke("set_ultra_compact_mode", { enabled: false }).catch(
          console.error
        );
      }
    }).then((fn) => {
      unlistenHotkeyPlugin = fn;
    });

    listen("system:outside-click", () => {
      if (!ultraCompactRef.current) {
        collapseOriginRef.current = "user";
        setExternalCollapseSeq((s) => s + 1);
      }
    }).then((fn) => {
      unlistenOutsideClick = fn;
    });

    return () => {
      if (unlistenUltra) unlistenUltra();
      if (unlistenHotkeyToggle) unlistenHotkeyToggle();
      if (unlistenHotkeyPlugin) unlistenHotkeyPlugin();
      if (unlistenOutsideClick) unlistenOutsideClick();
    };
  }, []);

  useEffect(() => {
    const reloadSharedPrefs = () => {
      setAppearancePrefs(
        loadSavedJson(APPEARANCE_PREFS_KEY, DEFAULT_APPEARANCE_PREFS)
      );
      setCompactPrefs(
        loadSavedJson(
          COMPACT_INDICATORS_PREFS_KEY,
          DEFAULT_COMPACT_INDICATORS_PREFS
        )
      );
      setMediaPrefs(loadSavedJson(MEDIA_PREFS_KEY, DEFAULT_MEDIA_PREFS));
      setWeatherPrefs(loadSavedJson(WEATHER_PREFS_KEY, DEFAULT_WEATHER_PREFS));
      setPomodoroPrefs(
        loadSavedJson(POMODORO_PREFS_KEY, DEFAULT_POMODORO_PREFS)
      );
      setRootBarBehaviorPrefs(
        loadSavedJson(BAR_BEHAVIOR_PREFS_KEY, DEFAULT_BAR_BEHAVIOR_PREFS)
      );
      setLiveActivityPrefs(
        loadSavedJson(LIVE_ACTIVITY_PREFS_KEY, DEFAULT_LIVE_ACTIVITY_PREFS)
      );
    };
    let unlisten: (() => void) | undefined;
    listen("settings:prefs-updated", reloadSharedPrefs).then((fn) => {
      unlisten = fn;
    });
    window.addEventListener("storage", reloadSharedPrefs);
    window.addEventListener(WORKSPACE_PROFILES_LOCAL_SYNC_EVENT, reloadSharedPrefs);
    return () => {
      if (unlisten) unlisten();
      window.removeEventListener("storage", reloadSharedPrefs);
      window.removeEventListener(WORKSPACE_PROFILES_LOCAL_SYNC_EVENT, reloadSharedPrefs);
    };
  }, []);

  const handleUpdateMediaPrefs = useCallback((next: MediaPreferences) => {
    setMediaPrefs(next);
    savePrefJson(MEDIA_PREFS_KEY, next);
  }, []);

  const handleUpdateWeatherPrefs = useCallback((next: WeatherPreferences) => {
    setWeatherPrefs(next);
    savePrefJson(WEATHER_PREFS_KEY, next);
  }, []);

  const handleUpdateCompactPrefs = useCallback((next: CompactIndicatorsPreferences) => {
    setCompactPrefs(next);
    savePrefJson(COMPACT_INDICATORS_PREFS_KEY, next);
    const activeProfile = loadSavedJson(
      DASHBOARD_PREFS_KEY,
      DEFAULT_DASHBOARD_PREFS
    ).activeProfile;
    updateStoredProfileCompactIndicators(activeProfile, next);
  }, []);

  const handleReportBarWidth = useCallback((w: number) => {
    if (w > 0) lastBarWidthRef.current = w;
  }, []);

  const handleReportPillWidth = useCallback((w: number) => {
    if (w > 0) lastPillWidthRef.current = w;
  }, []);

  const handleNotifyWheelToggleAttempt = useCallback((): boolean => {
    const now = Date.now();
    if (now - lastUltraWheelToggleRef.current < ULTRA_WHEEL_COOLDOWN_MS) {
      return false;
    }
    lastUltraWheelToggleRef.current = now;
    return true;
  }, []);

  useEffect(() => {
    const desired = latestBackendUltraRef.current;
    if (desired === null || desired === ultraCompact) return;
    if (desired) {
      collapseOriginRef.current = "backend";
      setExternalCollapseSeq((s) => s + 1);
    } else {
      expandOriginRef.current = "backend";
      setExternalExpandSeq((s) => s + 1);
    }
  }, [ultraCompact]);

  const handleFinishCollapseToUltra = useCallback((finalWidth: number) => {
    const origin = collapseOriginRef.current;
    collapseOriginRef.current = "user";
    if (origin === "backend") {
      if (latestBackendUltraRef.current === false) {
        morphFromUltraRef.current = null;
        setWorkspaceMountSeq((k) => k + 1);
        return;
      }
      morphFromBarRef.current = {
        width: finalWidth,
        height: ULTRA_COMPACT_HEIGHT,
      };
      morphFromUltraRef.current = null;
      ultraCompactRef.current = true;
      setUltraCompact(true);
      return;
    }
    lastUltraWheelToggleRef.current = Date.now();
    morphFromBarRef.current = {
      width: finalWidth,
      height: ULTRA_COMPACT_HEIGHT,
    };
    morphFromUltraRef.current = null;
    expectedUltraRef.current = true;
    latestBackendUltraRef.current = true;
    ultraCompactRef.current = true;
    setUltraCompact(true);
    invoke("set_ultra_compact_mode", { enabled: true }).catch(console.error);
  }, []);

  const handleFinishExpandToNormal = useCallback(
    (from: UltraMorphGeometry, pluginId?: PluginId, tab?: TelemetryTab) => {
      const origin = expandOriginRef.current;
      expandOriginRef.current = "user";
      if (origin === "backend") {
        if (latestBackendUltraRef.current === true) {
          morphFromBarRef.current = null;
          setUltraPillMountSeq((k) => k + 1);
          return;
        }
        morphFromUltraRef.current = from;
        morphFromBarRef.current = null;
        ultraCompactRef.current = false;
        setUltraCompact(false);
        return;
      }
      lastUltraWheelToggleRef.current = Date.now();
      morphFromUltraRef.current = from;
      morphFromBarRef.current = null;
      if (pluginId) {
        setPendingTelemetryTabAfterWake(tab ?? null);
        setPendingPluginAfterWake(pluginId);
      } else {
        setPendingTelemetryTabAfterWake(null);
        setPendingPluginAfterWake(DEFAULT_WAKE_PLUGIN_ID);
      }
      expectedUltraRef.current = false;
      latestBackendUltraRef.current = false;
      ultraCompactRef.current = false;
      setUltraCompact(false);
      invoke("set_ultra_compact_mode", { enabled: false }).catch(console.error);
    },
    []
  );

  const handleConsumedInitialPlugin = useCallback(() => {
    setPendingPluginAfterWake(null);
    setPendingTelemetryTabAfterWake(null);
  }, []);

  if (!i18nReady) {
    return null;
  }

  if (ultraCompact) {
    return (
      <UltraCompactPill
        key={ultraPillMountSeq}
        effectiveTheme={resolvedTheme}
        appearancePrefs={appearancePrefs}
        compactPrefs={compactPrefs}
        barBehaviorPrefs={rootBarBehaviorPrefs}
        weatherPrefs={weatherPrefs}
        pomodoro={pomodoro}
        radioName={
          webRadio.nowPlaying?.title
            ? `${webRadio.nowPlaying.title}${
                webRadio.activeStation ? ` · ${webRadio.activeStation.name}` : ""
              }`
            : webRadio.activeStation?.name ?? null
        }
        radioPlaying={webRadio.isPlaying || webRadio.isBuffering}
        localTitle={
          localMedia.activeTrack?.title ||
          localMedia.activeTrack?.fileName ||
          null
        }
        localArtist={localMedia.activeTrack?.artist || null}
        localCoverUrl={
          localMedia.activeTrack
            ? localMedia.getCoverUrl(localMedia.activeTrack)
            : null
        }
        localPlaying={localMedia.isPlaying}
        localPositionMs={localMedia.positionMs}
        localDurationMs={localMedia.durationMs}
        radioIsFinite={webRadio.isFiniteActive}
        radioPositionMs={webRadio.finitePositionMs}
        radioDurationMs={webRadio.finiteDurationMs}
        showMediaEdgeProgress={Boolean(mediaPrefs.showEdgeProgressBar)}
        downloads={downloadsState.downloads}
        systemHud={systemHud}
        morphFromBar={morphFromBarRef.current}
        expandTargetWidth={lastBarWidthRef.current}
        externalExpandSeq={externalExpandSeq}
        onReportPillWidth={handleReportPillWidth}
        onFinishExpandToNormal={handleFinishExpandToNormal}
        onNotifyWheelToggleAttempt={handleNotifyWheelToggleAttempt}
        onUpdateCompactPrefs={handleUpdateCompactPrefs}
      />
    );
  }

  return (
    <LemboActiveWorkspace
      key={workspaceMountSeq}
      effectiveTheme={resolvedTheme}
      appearancePrefs={appearancePrefs}
      mediaPrefs={mediaPrefs}
      onUpdateMediaPrefs={handleUpdateMediaPrefs}
      weatherPrefs={weatherPrefs}
      onUpdateWeatherPrefs={handleUpdateWeatherPrefs}
      pomodoroPrefs={pomodoroPrefs}
      pomodoro={pomodoro}
      onPomodoroToggleRunning={toggleRunning}
      onPomodoroReset={resetTimer}
      onPomodoroSwitchPhase={switchPhase}
      onPomodoroSetCustomMinutes={setCustomMinutes}
      pomodoroFocusTarget={focusTarget}
      onPomodoroSelectTarget={selectFocusTarget}
      pomodoroEyeBreakEnabled={eyeBreakEnabled}
      onPomodoroToggleEyeBreak={toggleEyeBreak}
      pomodoroEyeBreakDue={eyeBreakDue}
      pomodoroEyeBreakSecondsLeft={eyeBreakSecondsLeft}
      onPomodoroStartEyeBreak={startEyeBreak}
      onPomodoroDismissEyeBreak={dismissEyeBreak}
      webRadio={webRadio}
      localMedia={localMedia}
      lastActiveSource={lastActiveSource}
      onSelectMediaSource={handleSelectMediaSource}
      onPauseForRadio={pauseOtherSourcesForRadio}
      volumeState={volumeState}
      downloadsState={downloadsState}
      systemHud={systemHud}
      triggerSystemHud={triggerSystemHud}
      volumeHudSuppressedRef={volumeHudSuppressedRef}
      collapsingHudSuppressedRef={collapsingHudSuppressedRef}
      initialOpenPlugin={pendingPluginAfterWake}
      initialTelemetryTab={pendingTelemetryTabAfterWake}
      onConsumedInitialPlugin={handleConsumedInitialPlugin}
      morphFromUltra={morphFromUltraRef.current}
      collapseTargetWidth={lastPillWidthRef.current}
      externalCollapseSeq={externalCollapseSeq}
      onReportBarWidth={handleReportBarWidth}
      onFinishCollapseToUltra={handleFinishCollapseToUltra}
      onNotifyWheelToggleAttempt={handleNotifyWheelToggleAttempt}
    />
  );
};
