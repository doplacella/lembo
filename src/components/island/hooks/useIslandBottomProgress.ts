import { useEffect, useMemo, useRef, useState } from "react";
import type { MediaPayload, PluginId } from "../../../types/plugins";
import type { ActiveWorkspaceProps } from "../lemboTypes";

interface UseIslandBottomProgressParams {
  showEdgeProgressBar: boolean;
  activePlugin: PluginId | null;
  media: MediaPayload | null | undefined;
  livePositionMs: number;
  localMedia: ActiveWorkspaceProps["localMedia"];
  webRadio: ActiveWorkspaceProps["webRadio"];
  pomodoro: ActiveWorkspaceProps["pomodoro"];
}

export function useIslandBottomProgress({
  showEdgeProgressBar,
  activePlugin,
  media,
  livePositionMs,
  localMedia,
  webRadio,
  pomodoro,
}: UseIslandBottomProgressParams): { pct: number; color: string } | null {
  // Barra progresso ambient lungo il bordo inferiore della notch (priorità: Locale → GR finito → SMTC → Pomodoro)
  const smtcDurMs = media
    ? media.durationMs > 0
      ? media.durationMs
      : media.durationSec * 1000
    : 0;
  const smtcBasePosMs = media
    ? livePositionMs > 0
      ? livePositionMs
      : media.positionMs > 0
      ? media.positionMs
      : media.positionSec * 1000
    : 0;
  const showAmbientLocal =
    showEdgeProgressBar &&
    activePlugin !== "media" &&
    localMedia.isPlaying &&
    localMedia.durationMs > 0;
  const showAmbientRadioFinite =
    showEdgeProgressBar &&
    !showAmbientLocal &&
    activePlugin !== "media" &&
    webRadio.isFiniteActive &&
    webRadio.isPlaying &&
    webRadio.finiteDurationMs > 0;
  const showAmbientSmtc =
    showEdgeProgressBar &&
    !showAmbientLocal &&
    !showAmbientRadioFinite &&
    activePlugin !== "media" &&
    Boolean(media?.isPlaying) &&
    smtcDurMs > 0;
  const hasAmbientMediaTicker =
    showAmbientLocal || showAmbientRadioFinite || showAmbientSmtc;
  const ambientAnchorKey = showAmbientLocal
    ? `local:${localMedia.activeTrack?.id ?? ""}:${localMedia.durationMs}`
    : showAmbientRadioFinite
    ? `radio:${webRadio.activeStationId ?? ""}:${webRadio.finiteDurationMs}`
    : showAmbientSmtc
    ? `smtc:${media?.title ?? ""}:${media?.artist ?? ""}:${smtcDurMs}`
    : "";
  const ambientBaseMs = showAmbientLocal
    ? localMedia.positionMs
    : showAmbientRadioFinite
    ? webRadio.finitePositionMs
    : showAmbientSmtc
    ? smtcBasePosMs
    : 0;
  const [ambientProgressTick, setAmbientProgressTick] = useState<number>(0);
  const ambientAnchorRef = useRef<{ key: string; baseMs: number; at: number } | null>(
    null
  );

  useEffect(() => {
    if (!hasAmbientMediaTicker) {
      ambientAnchorRef.current = null;
      return;
    }
    ambientAnchorRef.current = {
      key: ambientAnchorKey,
      baseMs: ambientBaseMs,
      at: Date.now(),
    };
    const id = window.setInterval(() => {
      setAmbientProgressTick((t) => (t + 1) % 100000);
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasAmbientMediaTicker, ambientAnchorKey, ambientBaseMs]);

  return useMemo<{
    pct: number;
    color: string;
  } | null>(() => {
    if (showAmbientLocal) {
      const anchor = ambientAnchorRef.current;
      const elapsed =
        anchor && anchor.key === ambientAnchorKey
          ? Math.max(0, Date.now() - anchor.at)
          : 0;
      const pos = Math.min(localMedia.durationMs, ambientBaseMs + elapsed);
      return {
        pct: (pos / localMedia.durationMs) * 100,
        color: "var(--wdi-accent)",
      };
    }
    if (showAmbientRadioFinite) {
      const anchor = ambientAnchorRef.current;
      const elapsed =
        anchor && anchor.key === ambientAnchorKey
          ? Math.max(0, Date.now() - anchor.at)
          : 0;
      const pos = Math.min(webRadio.finiteDurationMs, ambientBaseMs + elapsed);
      return {
        pct: (pos / webRadio.finiteDurationMs) * 100,
        color: webRadio.activeStation?.accentHex?.trim() || "var(--wdi-accent)",
      };
    }
    if (showAmbientSmtc) {
      const anchor = ambientAnchorRef.current;
      const elapsed =
        anchor && anchor.key === ambientAnchorKey
          ? Math.max(0, Date.now() - anchor.at)
          : 0;
      const pos = Math.min(smtcDurMs, ambientBaseMs + elapsed);
      return {
        pct: (pos / smtcDurMs) * 100,
        color: "var(--wdi-accent)",
      };
    }
    if (
      activePlugin !== "notes" &&
      pomodoro.isRunning &&
      pomodoro.totalSeconds > 0
    ) {
      const done = Math.max(0, pomodoro.totalSeconds - pomodoro.secondsLeft);
      return {
        pct: (done / pomodoro.totalSeconds) * 100,
        color: pomodoro.phase === "focus" ? "var(--wdi-accent)" : "#10b981",
      };
    }
    return null;
  }, [
    showAmbientLocal,
    showAmbientRadioFinite,
    showAmbientSmtc,
    ambientAnchorKey,
    ambientBaseMs,
    ambientProgressTick,
    localMedia.durationMs,
    webRadio.finiteDurationMs,
    webRadio.activeStation?.accentHex,
    smtcDurMs,
    activePlugin,
    pomodoro.isRunning,
    pomodoro.totalSeconds,
    pomodoro.secondsLeft,
    pomodoro.phase,
  ]);
}
