import { useEffect, useRef } from "react";
import type { WebRadioStation } from "../../types/plugins";
import type { RadioNowPlayingExtended } from "./radioTypes";

interface UseRadioMediaSessionParams {
  enableAudio: boolean;
  activeStation: WebRadioStation | null;
  activeStationId: string | null;
  nowPlaying: RadioNowPlayingExtended | null;
  isPlaying: boolean;
  isBuffering: boolean;
  togglePlayPauseRadio: () => void;
  pauseRadio: () => void;
  stopRadio: () => void;
  skipStation: (delta: -1 | 1) => void;
}

export function useRadioMediaSession({
  enableAudio,
  activeStation,
  activeStationId,
  nowPlaying,
  isPlaying,
  isBuffering,
  togglePlayPauseRadio,
  pauseRadio,
  stopRadio,
  skipStation,
}: UseRadioMediaSessionParams): void {
  const radioActionsRef = useRef({
    togglePlayPauseRadio,
    pauseRadio,
    stopRadio,
    skipStation,
  });
  radioActionsRef.current = {
    togglePlayPauseRadio,
    pauseRadio,
    stopRadio,
    skipStation,
  };

  useEffect(() => {
    if (!enableAudio || typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    const ms = navigator.mediaSession;
    if (!activeStation) {
      try {
        ms.metadata = null;
        ms.playbackState = "none";
      } catch {
        // Ignora se non supportato
      }
      return;
    }

    const title = nowPlaying?.title?.trim() || activeStation.name;
    const artist = nowPlaying?.title?.trim()
      ? nowPlaying.artist?.trim()
        ? `${nowPlaying.artist.trim()} · ${activeStation.name}`
        : activeStation.name
      : "Web Radio";
    const artwork =
      activeStation.iconUrl && activeStation.iconUrl.trim()
        ? [{ src: activeStation.iconUrl.trim() }]
        : [];

    try {
      ms.metadata = new MediaMetadata({
        title,
        artist,
        album: "Lembo",
        artwork,
      });
      ms.playbackState = isPlaying || isBuffering ? "playing" : "paused";
    } catch {
      // Ignora eventuali restrizioni WebView2
    }
  }, [enableAudio, activeStation, nowPlaying, isPlaying, isBuffering]);

  useEffect(() => {
    if (!enableAudio || typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    const ms = navigator.mediaSession;
    if (!activeStationId) {
      for (const action of ["play", "pause", "stop", "previoustrack", "nexttrack"] as const) {
        try {
          ms.setActionHandler(action, null);
        } catch {
          // Ignora azione non supportata
        }
      }
      return;
    }

    const bind = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Ignora azione non supportata
      }
    };

    bind("play", () => radioActionsRef.current.togglePlayPauseRadio());
    bind("pause", () => radioActionsRef.current.pauseRadio());
    bind("stop", () => radioActionsRef.current.stopRadio());
    bind("previoustrack", () => radioActionsRef.current.skipStation(-1));
    bind("nexttrack", () => radioActionsRef.current.skipStation(1));

    return () => {
      bind("play", null);
      bind("pause", null);
      bind("stop", null);
      bind("previoustrack", null);
      bind("nexttrack", null);
    };
  }, [enableAudio, activeStationId]);
}
