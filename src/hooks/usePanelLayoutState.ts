import { useCallback, useEffect, useState } from "react";
import {
  PANEL_LAYOUTS_STORAGE_KEY,
  type PanelLayoutsState,
  clonePanelLayoutsState,
  createDefaultPanelLayoutsState,
  parsePanelLayoutsJson,
  sanitizePanelLayoutsState,
  serializePanelLayoutsState,
} from "../utils/panelLayoutCore";

const PANEL_SNAP_SOUND_KEY = "wdi_panel_snap_sound_v1";
const MIN_SNAP_TICK_INTERVAL_MS = 38;

let sharedSnapAudioCtx: AudioContext | null = null;
let lastSnapTickMs = 0;

function loadPanelLayouts(): PanelLayoutsState {
  try {
    const raw = localStorage.getItem(PANEL_LAYOUTS_STORAGE_KEY);
    return parsePanelLayoutsJson(raw);
  } catch {
    return createDefaultPanelLayoutsState();
  }
}

function savePanelLayouts(next: PanelLayoutsState): void {
  try {
    localStorage.setItem(
      PANEL_LAYOUTS_STORAGE_KEY,
      serializePanelLayoutsState(next)
    );
  } catch {
    // Ignora errori quota/storage
  }
}

function loadSnapSoundEnabled(): boolean {
  try {
    const raw = localStorage.getItem(PANEL_SNAP_SOUND_KEY);
    if (raw === "0") return false;
    return true;
  } catch {
    return true;
  }
}

function saveSnapSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(PANEL_SNAP_SOUND_KEY, enabled ? "1" : "0");
  } catch {
    // Ignora errori quota/storage
  }
}

export function playMagneticSnapTick(): void {
  const nowMs =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  if (nowMs - lastSnapTickMs < MIN_SNAP_TICK_INTERVAL_MS) return;
  lastSnapTickMs = nowMs;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedSnapAudioCtx || sharedSnapAudioCtx.state === "closed") {
      sharedSnapAudioCtx = new AudioCtx();
    }
    const ctx = sharedSnapAudioCtx;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1180, t0);
    osc.frequency.exponentialRampToValueAtTime(420, t0 + 0.018);
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.exponentialRampToValueAtTime(0.045, t0 + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.022);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.024);
  } catch {
    // Ignora se Web Audio non e' disponibile
  }
}

export function usePanelLayoutState() {
  const [layoutsState, setLayoutsState] = useState<PanelLayoutsState>(
    loadPanelLayouts
  );
  const [snapSoundEnabled, setSnapSoundEnabled] = useState<boolean>(
    loadSnapSoundEnabled
  );

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === PANEL_LAYOUTS_STORAGE_KEY || e.key === null) {
        setLayoutsState(loadPanelLayouts());
      }
      if (e.key === PANEL_SNAP_SOUND_KEY || e.key === null) {
        setSnapSoundEnabled(loadSnapSoundEnabled());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const updateLayoutsState = useCallback((next: PanelLayoutsState) => {
    const clean = sanitizePanelLayoutsState(next);
    setLayoutsState(clean);
    savePanelLayouts(clean);
  }, []);

  const resetFocusPanelLayout = useCallback(() => {
    setLayoutsState((prev) => {
      const defaults = createDefaultPanelLayoutsState();
      const defaultFocus = defaults.panels[0];
      const next = clonePanelLayoutsState(prev);
      next.gapPx = defaults.gapPx;
      next.widthMode = defaults.widthMode;
      next.emptyPolicy = defaults.emptyPolicy;
      const idx = next.panels.findIndex((p) => p.id === "focus");
      if (idx !== -1) {
        next.panels[idx] = defaultFocus;
      } else {
        next.panels.unshift(defaultFocus);
      }
      const clean = sanitizePanelLayoutsState(next);
      savePanelLayouts(clean);
      return clean;
    });
  }, []);

  const toggleSnapSound = useCallback(() => {
    setSnapSoundEnabled((prev) => {
      const next = !prev;
      saveSnapSoundEnabled(next);
      return next;
    });
  }, []);

  const playSnapTick = useCallback(() => {
    if (snapSoundEnabled) {
      playMagneticSnapTick();
    }
  }, [snapSoundEnabled]);

  return {
    layoutsState,
    updateLayoutsState,
    resetFocusPanelLayout,
    snapSoundEnabled,
    toggleSnapSound,
    playSnapTick,
  };
}
