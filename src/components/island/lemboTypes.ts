import React from "react";
import {
  AppearancePreferences,
  MediaPreferences,
  PluginId,
  PomodoroFocusTarget,
  PomodoroPreferences,
  PomodoroState,
  WeatherPreferences,
} from "../../types/plugins";
import { useWebRadio } from "../../hooks/useWebRadio";
import { useLocalMedia } from "../../hooks/useLocalMedia";
import { useVolume } from "../../hooks/useVolume";
import { useDownloads } from "../../hooks/useDownloads";
import type { TelemetryTab } from "../plugins/SystemTelemetryWidget";
import { UltraMorphGeometry } from "./constants";
import type { SystemHudEvent } from "./SystemHudStrip";

export interface ActiveWorkspaceProps {
  effectiveTheme: "light" | "dark";
  appearancePrefs: AppearancePreferences;
  mediaPrefs: MediaPreferences;
  onUpdateMediaPrefs: (next: MediaPreferences) => void;
  weatherPrefs: WeatherPreferences;
  onUpdateWeatherPrefs: (next: WeatherPreferences) => void;
  pomodoroPrefs: PomodoroPreferences;
  pomodoro: PomodoroState;
  onPomodoroToggleRunning: () => void;
  onPomodoroReset: () => void;
  onPomodoroSwitchPhase: (phase: PomodoroState["phase"]) => void;
  onPomodoroSetCustomMinutes: (minutes: number) => void;
  pomodoroFocusTarget: PomodoroFocusTarget;
  onPomodoroSelectTarget: (target: PomodoroFocusTarget) => void;
  pomodoroEyeBreakEnabled: boolean;
  onPomodoroToggleEyeBreak: () => void;
  pomodoroEyeBreakDue: boolean;
  pomodoroEyeBreakSecondsLeft: number | null;
  onPomodoroStartEyeBreak: () => void;
  onPomodoroDismissEyeBreak: () => void;
  webRadio: ReturnType<typeof useWebRadio>;
  localMedia: ReturnType<typeof useLocalMedia>;
  lastActiveSource: "local" | "radio" | "smtc" | null;
  onSelectMediaSource: (source: "local" | "radio" | "smtc") => void;
  onPauseForRadio: () => void;
  volumeState: ReturnType<typeof useVolume>;
  downloadsState: ReturnType<typeof useDownloads>;
  systemHud: SystemHudEvent | null;
  triggerSystemHud: (
    payload: Omit<SystemHudEvent, "id">,
    durationMs?: number
  ) => void;
  volumeHudSuppressedRef: React.MutableRefObject<boolean>;
  collapsingHudSuppressedRef: React.MutableRefObject<boolean>;
  initialOpenPlugin: PluginId | null;
  initialTelemetryTab?: TelemetryTab | null;
  onConsumedInitialPlugin: () => void;
  morphFromUltra: UltraMorphGeometry | null;
  collapseTargetWidth: number;
  externalCollapseSeq: number;
  onReportBarWidth: (width: number) => void;
  onFinishCollapseToUltra: (finalWidth: number) => void;
  onNotifyWheelToggleAttempt: () => boolean;
}
