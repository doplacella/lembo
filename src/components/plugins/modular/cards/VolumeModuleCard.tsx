import React from "react";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../../../i18n";
import { SpectrumCanvas } from "../../volume/SpectrumCanvas";
import type {
  VolumePayload,
  VolumePreferences,
  VolumeSpectrumPayload,
} from "../../../../types/plugins";
import {
  CardGearButton,
  DEFAULT_VOLUME_CARD_PREFS,
  type VolumeCardPrefs,
} from "../../utility/utilityCardTypes";

export const VolumeModuleCard: React.FC<{
  colSpan: number;
  rowSpan: number;
  volume: VolumePayload | null;
  spectrum?: VolumeSpectrumPayload;
  animationsEnabled?: boolean;
  volumePrefs?: VolumePreferences;
  cardPrefs?: VolumeCardPrefs;
  editMode?: boolean;
  onSetVolumePercent: (pct: number) => void;
  onToggleMute: () => void;
  onSetAppVolumePercent?: (pid: number, pct: number) => void;
  onToggleAppMute?: (pid: number) => void;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}> = ({
  colSpan,
  rowSpan,
  volume,
  spectrum,
  animationsEnabled = true,
  volumePrefs,
  cardPrefs = DEFAULT_VOLUME_CARD_PREFS,
  editMode = false,
  onSetVolumePercent,
  onToggleMute,
  onSetAppVolumePercent,
  onToggleAppMute,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const padCls = colSpan === 1 || rowSpan === 1 ? "p-1.5" : "p-2";
  const wheelStep = volumePrefs?.wheelStep ?? 5;
  const wantSpectrum = Boolean(volume) && colSpan >= 2 && rowSpan === 1 && cardPrefs.showSpectrum;

  React.useEffect(() => {
    if (!wantSpectrum) return;
    invoke("set_volume_spectrum_active", { active: true }).catch(() => {});
    return () => {
      invoke("set_volume_spectrum_active", { active: false }).catch(() => {});
    };
  }, [wantSpectrum]);
  const gear = !editMode && onOpenSettings && (
    <CardGearButton
      title={t("volumePopover.title")}
      hoverGroupClass="group-hover/volume:opacity-100"
      onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
    />
  );

  if (!volume) {
    return (
      <div
        ref={rootRef}
        className={`group/volume relative flex h-full w-full items-center justify-center ${padCls} text-[11px] font-semibold opacity-55`}
      >
        {gear}
        --%
      </div>
    );
  }

  const pct = volume.isMuted
    ? 0
    : Math.max(0, Math.min(100, Math.round(volume.volumePercent)));

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (editMode) return;
    e.stopPropagation();
    const delta = e.deltaY < 0 ? wheelStep : -wheelStep;
    onSetVolumePercent(Math.max(0, Math.min(100, Math.round(volume.volumePercent + delta))));
  };

  if (colSpan === 1 && rowSpan >= 2) {
    return (
      <div
        ref={rootRef}
        onWheel={handleWheel}
        className={`group/volume relative flex h-full min-h-0 w-full flex-col items-center justify-between gap-2 ${padCls}`}
      >
        {gear}
        <span className="pr-2 text-[11px] font-extrabold tabular-nums">
          {volume.isMuted ? "MUTE" : `${pct}%`}
        </span>
        <div className="flex min-h-0 w-full flex-1 items-center justify-center">
          <input
            data-no-panel-swipe="true"
            type="range"
            min={0}
            max={100}
            value={pct}
            aria-label={t("volume.masterAria")}
            onChange={(e) => onSetVolumePercent(Number(e.target.value))}
            className="h-1.5 w-24 -rotate-90 accent-[var(--wdi-accent)] cursor-pointer"
          />
        </div>
        <button
          type="button"
          onClick={onToggleMute}
          className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold transition cursor-pointer ${
            volume.isMuted ? "bg-rose-500 text-white" : "wdi-accent-solid shadow-xs"
          }`}
          title={t("volume.muteTitle")}
          aria-label={t("volume.muteTitle")}
        >
          {volume.isMuted ? "🔇" : "🔊"}
        </button>
      </div>
    );
  }

  const showMixer =
    cardPrefs.showAppMixer && colSpan >= 2 && rowSpan >= 2 && volume.appSessions.length > 0;
  const shownApps = showMixer ? volume.appSessions.slice(0, colSpan >= 3 ? 4 : 3) : [];

  return (
    <div
      ref={rootRef}
      onWheel={handleWheel}
      className={`group/volume relative flex h-full min-h-0 w-full flex-col justify-between ${wantSpectrum ? "gap-1" : "gap-1.5"} ${padCls}`}
    >
      {gear}
      <div className="flex items-center justify-between gap-1.5 pr-5">
        <span className="truncate text-[9.5px] font-bold uppercase tracking-wider opacity-60">
          {colSpan >= 2 && cardPrefs.showDeviceName
            ? volume.activeDeviceName || t("plugins.volume")
            : t("plugins.volume")}
        </span>
        <button
          type="button"
          onClick={onToggleMute}
          title={t("volume.muteTitle")}
          aria-label={t("volume.muteTitle")}
          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none transition cursor-pointer ${
            volume.isMuted ? "bg-rose-500 text-white" : "wdi-accent-chip hover:opacity-90"
          }`}
        >
          {volume.isMuted ? "MUTE" : `${pct}%`}
        </button>
      </div>

      <div className="flex items-center gap-2">
        <input
          data-no-panel-swipe="true"
          type="range"
          min={0}
          max={100}
          value={pct}
          aria-label={t("volume.masterAria")}
          onChange={(e) => onSetVolumePercent(Number(e.target.value))}
          className="h-1.5 w-full accent-[var(--wdi-accent)] cursor-pointer"
        />
      </div>

      {wantSpectrum && (
        <div className="flex h-[44px] w-full items-end overflow-hidden rounded-lg bg-black/5 px-1 pt-0.5 dark:bg-white/[0.04]">
          <SpectrumCanvas
            bands={spectrum?.bands ?? []}
            muted={volume.isMuted}
            volumePercent={pct}
            animationsEnabled={animationsEnabled}
          />
        </div>
      )}

      {shownApps.length > 0 && (
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto border-t border-black/8 pt-1.5 dark:border-white/8">
          {shownApps.map((sess) => {
            const appPct = sess.isMuted
              ? 0
              : Math.max(0, Math.min(100, Math.round(sess.volumePercent)));
            return (
              <div key={sess.pid} className="space-y-0.5">
                <div className="flex items-center justify-between gap-1 text-[8.5px]">
                  <span className="truncate font-semibold opacity-80">{sess.name}</span>
                  {onToggleAppMute && (
                    <button
                      type="button"
                      onClick={() => onToggleAppMute(sess.pid)}
                      className={`shrink-0 rounded px-1 font-bold leading-tight cursor-pointer ${
                        sess.isMuted ? "bg-rose-500/20 text-rose-400" : "opacity-60 hover:opacity-100"
                      }`}
                    >
                      {sess.isMuted ? "M" : `${appPct}%`}
                    </button>
                  )}
                </div>
                {onSetAppVolumePercent && (
                  <input
                    data-no-panel-swipe="true"
                    type="range"
                    min={0}
                    max={100}
                    value={appPct}
                    aria-label={sess.name}
                    onChange={(e) =>
                      onSetAppVolumePercent(sess.pid, Number(e.target.value))
                    }
                    className="h-1 w-full accent-[var(--wdi-accent)] cursor-pointer"
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {!showMixer && !wantSpectrum && cardPrefs.showDeviceName && (
        <div className="truncate text-[9px] font-medium opacity-50">
          {volume.activeDeviceName || "--"}
        </div>
      )}
    </div>
  );
};
