import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import type {
  BatteryPayload,
  BatteryPreferences,
  CalendarPreferences,
  GoogleWorkspacePayload,
  LiveActivityPreferences,
  MediaPayload,
  PluginId,
  PomodoroState,
  PowerProfileId,
  WhatsAppStatePayload,
} from "../../../types/plugins";
import type { TelemetryTab } from "../../plugins/SystemTelemetryWidget";

interface UseIslandLiveActivitiesParams {
  media: MediaPayload | null | undefined;
  pomodoro: PomodoroState;
  google: GoogleWorkspacePayload;
  calendarPrefs: CalendarPreferences;
  whatsapp: WhatsAppStatePayload;
  battery: BatteryPayload | null | undefined;
  batteryPrefs: BatteryPreferences;
  liveActivityPrefs: LiveActivityPreferences;
  selectPowerProfile: (profileId: PowerProfileId) => void;
  setTelemetryTab: Dispatch<SetStateAction<TelemetryTab>>;
  triggerLiveActivity: (pluginId: PluginId) => void;
}

export function useIslandLiveActivities({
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
}: UseIslandLiveActivitiesParams): void {
  // --- LIVE ACTIVITIES TRIGGERS ---
  // 1. Cambio brano su Media Player
  const lastTrackRef = useRef<string | null>(null);
  useEffect(() => {
    if (!media || !media.isPlaying || !media.title) return;
    const key = `${media.appId}::${media.title}::${media.artist}`;
    if (lastTrackRef.current === null) {
      lastTrackRef.current = key;
      return;
    }
    if (lastTrackRef.current !== key) {
      lastTrackRef.current = key;
      if (liveActivityPrefs.mediaTrackChange) {
        triggerLiveActivity("media");
      }
    }
  }, [
    media,
    liveActivityPrefs.mediaTrackChange,
    triggerLiveActivity,
  ]);

  // 2. Completamento ciclo Timer Pomodoro
  const prevPomodoroSessionsRef = useRef<number>(pomodoro.completedSessions);
  const prevPomodoroRunningRef = useRef<boolean>(pomodoro.isRunning);
  useEffect(() => {
    const justFinished =
      prevPomodoroRunningRef.current &&
      !pomodoro.isRunning &&
      pomodoro.secondsLeft === pomodoro.totalSeconds;
    const sessionsIncreased =
      pomodoro.completedSessions > prevPomodoroSessionsRef.current;

    prevPomodoroRunningRef.current = pomodoro.isRunning;
    prevPomodoroSessionsRef.current = pomodoro.completedSessions;

    if ((justFinished || sessionsIncreased) && liveActivityPrefs.pomodoroComplete) {
      triggerLiveActivity("pomodoro");
    }
  }, [
    pomodoro.isRunning,
    pomodoro.secondsLeft,
    pomodoro.totalSeconds,
    pomodoro.completedSessions,
    liveActivityPrefs.pomodoroComplete,
    triggerLiveActivity,
  ]);

  // 3. Riunione/Evento Google Calendar imminente (promemoria per-evento o soglia globale)
  const alertedEventsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!google.authenticated || !liveActivityPrefs.calendarAlert) return;
    const defaultLeadMins = calendarPrefs.reminderMinutes ?? 2;
    for (const ev of google.events) {
      if (ev.isPast || ev.isAllDay || ev.startsInMinutes === null) continue;
      if (ev.useDefaultReminder === false && ev.reminderMinutes == null) continue;
      const effectiveLeadMins =
        ev.reminderMinutes != null && ev.reminderMinutes >= 0
          ? ev.reminderMinutes
          : defaultLeadMins;
      const alertKey = `${ev.id}:${effectiveLeadMins}`;
      if (
        ev.startsInMinutes >= 0 &&
        ev.startsInMinutes <= effectiveLeadMins &&
        !alertedEventsRef.current.has(alertKey)
      ) {
        alertedEventsRef.current.add(alertKey);
        triggerLiveActivity("calendar");
        break;
      }
    }
  }, [
    google.authenticated,
    google.events,
    calendarPrefs.reminderMinutes,
    liveActivityPrefs.calendarAlert,
    triggerLiveActivity,
  ]);

  // 4. Nuovi messaggi WhatsApp in arrivo
  const prevWhatsAppUnreadRef = useRef<number | null>(null);
  useEffect(() => {
    if (prevWhatsAppUnreadRef.current === null) {
      prevWhatsAppUnreadRef.current = whatsapp.unreadCount;
      return;
    }
    const increased = whatsapp.unreadCount > prevWhatsAppUnreadRef.current;
    prevWhatsAppUnreadRef.current = whatsapp.unreadCount;
    if (increased && liveActivityPrefs.whatsappAlert) {
      triggerLiveActivity("whatsapp");
    }
  }, [whatsapp.unreadCount, liveActivityPrefs.whatsappAlert, triggerLiveActivity]);

  // 4B. Switch automatico profilo energetico al cambio alimentazione CA / Batteria
  const lastPluggedStateRef = useRef<boolean | null>(null);
  useEffect(() => {
    if (!battery || !battery.hasBattery) return;
    const isPlugged = Boolean(battery.isPluggedIn || battery.isCharging);
    if (lastPluggedStateRef.current === null) {
      lastPluggedStateRef.current = isPlugged;
      return;
    }
    if (lastPluggedStateRef.current !== isPlugged) {
      lastPluggedStateRef.current = isPlugged;
      if (batteryPrefs.autoSwitchProfiles) {
        const desired = isPlugged
          ? batteryPrefs.preferredAcProfile
          : batteryPrefs.preferredBatteryProfile;
        if (desired && desired !== battery.powerProfile) {
          selectPowerProfile(desired);
        }
      }
    }
  }, [
    battery,
    batteryPrefs.autoSwitchProfiles,
    batteryPrefs.preferredAcProfile,
    batteryPrefs.preferredBatteryProfile,
    selectPowerProfile,
  ]);

  // 5. Batteria scarica sotto la soglia configurata
  const lowBatteryAlertedRef = useRef<boolean>(false);
  useEffect(() => {
    if (!battery || !battery.hasBattery) return;
    if (battery.isCharging || battery.isPluggedIn) {
      lowBatteryAlertedRef.current = false;
      return;
    }
    if (
      battery.percent <= batteryPrefs.lowBatteryThreshold &&
      !lowBatteryAlertedRef.current &&
      liveActivityPrefs.batteryLow
    ) {
      lowBatteryAlertedRef.current = true;
      setTelemetryTab("battery");
      triggerLiveActivity("sysmon");
    }
  }, [
    battery,
    batteryPrefs.lowBatteryThreshold,
    liveActivityPrefs.batteryLow,
    setTelemetryTab,
    triggerLiveActivity,
  ]);
}
