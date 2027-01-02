import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { type LocalePreference, type TranslationKey, useI18n } from "../../i18n";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../ui/FloatingWidgetPopover";
import {
  BAR_ZOOM_PRESETS,
  opacityToTransparencyPercent,
  transparencyPercentToOpacity,
} from "../../utils/themeSkins";
import type {
  AccentColorId,
  AppearancePreferences,
  BarBehaviorPreferences,
  BarSurfaceTheme,
  DashboardProfile,
  ThemeMode,
} from "../../types/plugins";

const BAR_POPOVER_POS_KEY = "wdi_bar_popover_pos_v1";

interface MonitorItem {
  id: string;
  label: string;
  isPrimary: boolean;
  width: number;
  height: number;
}

interface SystemSettingsPayload {
  autostart: boolean;
  startInUltraCompact: boolean;
  ultraCompactActive: boolean;
  hideInFullscreen: boolean;
  globalHotkeysEnabled: boolean;
  activeMonitorId: string;
  monitors: MonitorItem[];
  barZoom: number;
  barZoomAuto: boolean;
  effectiveBarZoom: number;
}

type BarPopoverTab = "appearance" | "bar" | "system";

const THEME_OPTIONS: readonly { id: ThemeMode; labelKey: TranslationKey }[] = [
  { id: "light", labelKey: "settings.appearance.theme.light" },
  { id: "dark", labelKey: "settings.appearance.theme.dark" },
  { id: "system", labelKey: "settings.appearance.theme.systemLabel" },
];

const SURFACE_OPTIONS: readonly {
  id: BarSurfaceTheme;
  labelKey: TranslationKey;
}[] = [
  { id: "adaptive", labelKey: "settings.appearance.skin.adaptive.label" },
  { id: "notch-oled", labelKey: "settings.appearance.skin.notch-oled.label" },
  { id: "frosted-glass", labelKey: "settings.appearance.skin.frosted-glass.label" },
  { id: "space-titanium", labelKey: "settings.appearance.skin.space-titanium.label" },
  { id: "midnight", labelKey: "settings.appearance.skin.midnight.label" },
  { id: "silver-aqua", labelKey: "settings.appearance.skin.silver-aqua.label" },
  { id: "liquid-glass", labelKey: "settings.appearance.skin.liquid-glass.label" },
];

const ACCENT_OPTIONS: readonly {
  id: AccentColorId;
  labelKey: TranslationKey;
  swatch: string;
}[] = [
  { id: "sky", labelKey: "settings.appearance.accent.sky", swatch: "#0ea5e9" },
  { id: "indigo", labelKey: "settings.appearance.accent.indigo", swatch: "#6366f1" },
  { id: "graphite", labelKey: "settings.appearance.accent.graphite", swatch: "#64748b" },
  { id: "emerald", labelKey: "settings.appearance.accent.emerald", swatch: "#10b981" },
  { id: "amber", labelKey: "settings.appearance.accent.amber", swatch: "#f59e0b" },
  { id: "rose", labelKey: "settings.appearance.accent.rose", swatch: "#f43f5e" },
];

const LOCALE_OPTIONS: readonly {
  id: LocalePreference;
  labelKey: TranslationKey;
}[] = [
  { id: "auto", labelKey: "settings.language.auto" },
  { id: "it", labelKey: "settings.language.it" },
  { id: "en", labelKey: "settings.language.en" },
];

export interface BarSettingsPopoverProps {
  appearancePrefs: AppearancePreferences;
  barBehaviorPrefs: BarBehaviorPreferences;
  anchorRect?: DOMRect | null;
  panelRect?: DOMRect | null;
  onUpdateAppearance: (patch: Partial<AppearancePreferences>) => void;
  onUpdateBarBehavior: (patch: Partial<BarBehaviorPreferences>) => void;
  onEnterUltraCompact: () => void;
  activeWorkspaceProfile?: DashboardProfile;
  onSwitchWorkspaceProfile?: (next: DashboardProfile) => void;
  onApplyWorkspaceProfilePreset?: (profile: DashboardProfile) => void;
  onCopyWorkspaceProfileToOther?: () => void;
  activeModulesCount?: number;
  totalModulesCount?: number;
  backendSyncActive?: boolean;
  onOpenFullSettings: (section?: string) => void;
  onClose: () => void;
}

export const BarSettingsPopover: React.FC<BarSettingsPopoverProps> = ({
  appearancePrefs,
  barBehaviorPrefs,
  activeModulesCount,
  totalModulesCount,
  backendSyncActive = false,
  anchorRect,
  panelRect,
  onUpdateAppearance,
  onUpdateBarBehavior,
  onEnterUltraCompact,
  activeWorkspaceProfile,
  onSwitchWorkspaceProfile,
  onApplyWorkspaceProfilePreset,
  onCopyWorkspaceProfileToOther,
  onOpenFullSettings,
  onClose,
}) => {
  const { localePref, setLocalePref, t } = useI18n();
  const [tab, setTab] = useState<BarPopoverTab>("appearance");
  const [sysSettings, setSysSettings] = useState<SystemSettingsPayload | null>(
    null
  );
  const [confirmPresetArmed, setConfirmPresetArmed] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    invoke<SystemSettingsPayload>("get_system_settings")
      .then((res) => {
        if (active) setSysSettings(res);
      })
      .catch(() => {});

    let unlisten: (() => void) | undefined;
    listen<SystemSettingsPayload>("system:settings", (event) => {
      if (active && event.payload) {
        setSysSettings(event.payload);
      }
    }).then((fn) => {
      if (active) {
        unlisten = fn;
      } else {
        fn();
      }
    });

    return () => {
      active = false;
      if (unlisten) unlisten();
    };
  }, []);

  const transparencyPct = opacityToTransparencyPercent(appearancePrefs.barOpacity);
  const currentZoom = sysSettings?.barZoom ?? appearancePrefs.barZoom ?? 1;
  const isZoomAuto = sysSettings?.barZoomAuto ?? appearancePrefs.barZoomAuto ?? false;

  const callSystemToggle = (cmd: string, enabled: boolean) => {
    invoke<SystemSettingsPayload>(cmd, { enabled })
      .then(setSysSettings)
      .catch(() => {});
  };

  const handleSetZoom = (zoom: number, autoMode: boolean) => {
    onUpdateAppearance({ barZoom: zoom, barZoomAuto: autoMode });
    invoke<SystemSettingsPayload>("set_bar_zoom", { zoom, autoMode })
      .then(setSysSettings)
      .catch(() => {});
  };

  return (
    <FloatingWidgetPopover
      title={t("barPopover.title")}
      storageKey={BAR_POPOVER_POS_KEY}
      anchorRect={anchorRect}
      panelRect={panelRect}
      narrowWidth={304}
      wideWidth={304}
      estNarrowHeight={430}
      forceSingleColumn
      triggerSelector="[data-bar-settings-trigger='true']"
      contentVersion={tab}
      onClose={onClose}
    >
      <div className="space-y-2.5">
        {/* Sotto-tab compatte */}
        <div
          role="tablist"
          aria-label={t("barPopover.title")}
          className="grid grid-cols-3 gap-1 rounded-xl bg-[#222224] p-1"
        >
          {(
            [
              { id: "appearance", labelKey: "barPopover.tabAppearance" },
              { id: "bar", labelKey: "barPopover.tabBar" },
              { id: "system", labelKey: "barPopover.tabSystem" },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                className={`rounded-lg py-1 text-[9.5px] font-bold leading-none transition cursor-pointer ${
                  active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                }`}
              >
                {t(item.labelKey)}
              </button>
            );
          })}
        </div>

        {/* TAB: ASPETTO */}
        {tab === "appearance" && (
          <div className="space-y-2.5">
            {/* Tema + Lingua */}
            <div className="space-y-1">
              <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                {t("settings.appearance.theme.heading")}
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#222224] p-1">
                {THEME_OPTIONS.map((opt) => {
                  const active = appearancePrefs.themeMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateAppearance({ themeMode: opt.id })}
                      style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                      className={`truncate rounded-lg px-1 py-1 text-[9px] font-bold leading-none transition cursor-pointer ${
                        active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                      }`}
                    >
                      {t(opt.labelKey)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Lingua Auto | IT | EN */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#222224] px-2.5 py-1.5">
              <span className="text-[10px] font-medium text-zinc-100">
                {t("settings.language.label")}
              </span>
              <div className="flex shrink-0 gap-0.5 rounded-lg bg-[#141416] p-0.5">
                {LOCALE_OPTIONS.map((opt) => {
                  const active = localePref === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLocalePref(opt.id)}
                      style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                      className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold leading-none transition cursor-pointer ${
                        active ? "text-white" : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      {t(opt.labelKey)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stile barra (7 finiture) */}
            <div className="space-y-1">
              <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                {t("settings.appearance.skin.heading")}
              </div>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#222224] p-1">
                {SURFACE_OPTIONS.map((skin) => {
                  const active = appearancePrefs.surfaceTheme === skin.id;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => onUpdateAppearance({ surfaceTheme: skin.id })}
                      style={active ? { borderColor: "var(--wdi-accent)" } : undefined}
                      className={`truncate rounded-lg border px-2 py-1 text-left text-[9px] font-semibold transition cursor-pointer ${
                        active
                          ? "bg-[var(--wdi-accent)]/20 text-white"
                          : "border-transparent bg-white/5 text-zinc-300 hover:bg-white/10"
                      }`}
                    >
                      {t(skin.labelKey)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Colore accento (6) */}
            <div className="space-y-1">
              <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                {t("settings.appearance.accent.heading")}
              </div>
              <div className="grid grid-cols-6 gap-1.5 rounded-xl bg-[#222224] p-1.5">
                {ACCENT_OPTIONS.map((acc) => {
                  const active = appearancePrefs.accentColor === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => onUpdateAppearance({ accentColor: acc.id })}
                      title={t(acc.labelKey)}
                      aria-label={t(acc.labelKey)}
                      style={{ backgroundColor: acc.swatch }}
                      className={`h-6 w-full rounded-lg transition cursor-pointer ${
                        active
                          ? "scale-105 ring-2 ring-white ring-offset-1 ring-offset-[#222224]"
                          : "opacity-80 hover:opacity-100"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Trasparenza */}
            <div className="space-y-1 rounded-xl bg-[#222224] px-2.5 py-2">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-medium text-zinc-100">
                  {t("settings.appearance.surface.transparencyHeading")}
                </span>
                <span className="font-bold tabular-nums text-zinc-300">
                  {transparencyPct}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={transparencyPct}
                aria-label={t("settings.appearance.surface.transparencyHeading")}
                onChange={(e) =>
                  onUpdateAppearance({
                    barOpacity: transparencyPercentToOpacity(Number(e.target.value)),
                  })
                }
                style={{ accentColor: "var(--wdi-accent)" }}
                className="h-1 w-full cursor-pointer"
              />
            </div>

            {/* Toggle effetti */}
            <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
              <button
                type="button"
                onClick={() =>
                  onUpdateAppearance({
                    nativeAcrylic: !(appearancePrefs.nativeAcrylic ?? true),
                  })
                }
                className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <span>{t("barPopover.nativeAcrylicShort")}</span>
                <PopoverToggleSwitch checked={appearancePrefs.nativeAcrylic ?? true} />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateAppearance({
                    glassEffects: !(appearancePrefs.glassEffects ?? true),
                  })
                }
                className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <span>{t("barPopover.glassEffectsShort")}</span>
                <PopoverToggleSwitch checked={appearancePrefs.glassEffects ?? true} />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateAppearance({
                    animationsEnabled: !appearancePrefs.animationsEnabled,
                  })
                }
                className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <span>{t("barPopover.animationsShort")}</span>
                <PopoverToggleSwitch checked={appearancePrefs.animationsEnabled} />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateAppearance({
                    adaptiveIconVisibility: !(
                      appearancePrefs.adaptiveIconVisibility ?? true
                    ),
                  })
                }
                className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <span>{t("barPopover.adaptiveIconsShort")}</span>
                <PopoverToggleSwitch
                  checked={appearancePrefs.adaptiveIconVisibility ?? true}
                />
              </button>
            </div>
          </div>
        )}

        {/* TAB: BARRA */}
        {tab === "bar" && (
          <div className="space-y-2.5">
            {sysSettings && sysSettings.monitors.length > 0 && (
              <div className="space-y-1">
                <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                  {t("settings.bar.anchorDisplay")}
                </div>
                <div className="space-y-1 rounded-xl bg-[#222224] p-1">
                  {sysSettings.monitors.map((mon) => {
                    const active = mon.id === sysSettings.activeMonitorId;
                    return (
                      <button
                        key={mon.id}
                        type="button"
                        onClick={() => {
                          invoke<SystemSettingsPayload>("set_target_monitor", {
                            monitorId: mon.id,
                          })
                            .then(setSysSettings)
                            .catch(() => {});
                        }}
                        style={active ? { borderColor: "var(--wdi-accent)" } : undefined}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2 py-1 text-left text-[9.5px] transition cursor-pointer ${
                          active
                            ? "bg-[var(--wdi-accent)]/20 font-bold text-white"
                            : "border-transparent text-zinc-300 hover:bg-white/8"
                        }`}
                      >
                        <span className="truncate">{mon.label}</span>
                        {active && <span className="text-[10px]">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                  {t("settings.appearance.surface.zoomHeading")}
                </span>
                <span className="text-[9px] font-semibold tabular-nums text-zinc-300">
                  {isZoomAuto
                    ? `${t("settings.appearance.surface.zoomAutoBtn")} (${Math.round(
                        (sysSettings?.effectiveBarZoom ?? currentZoom) * 100
                      )}%)`
                    : `${Math.round(currentZoom * 100)}%`}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#222224] p-1">
                <button
                  type="button"
                  onClick={() => handleSetZoom(currentZoom, true)}
                  style={isZoomAuto ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                  className={`rounded-lg py-1 text-[9px] font-bold leading-none transition cursor-pointer ${
                    isZoomAuto ? "text-white" : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {t("settings.appearance.surface.zoomAutoBtn")}
                </button>
                {BAR_ZOOM_PRESETS.slice(0, 7).map((preset) => {
                  const active =
                    !isZoomAuto && Math.abs(currentZoom - preset.value) < 0.005;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handleSetZoom(preset.value, false)}
                      style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                      className={`rounded-lg py-1 text-[9px] font-bold tabular-nums leading-none transition cursor-pointer ${
                        active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                {t("settings.bar.maxIconsTitle")}
              </div>
              <div className="grid grid-cols-5 gap-1 rounded-xl bg-[#222224] p-1">
                {([0, 6, 7, 8, 10] as const).map((limit) => {
                  const active = barBehaviorPrefs.maxVisibleBarIcons === limit;
                  return (
                    <button
                      key={limit}
                      type="button"
                      onClick={() =>
                        onUpdateBarBehavior({ maxVisibleBarIcons: limit })
                      }
                      style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                      className={`rounded-lg py-1 text-[9px] font-bold leading-none transition cursor-pointer ${
                        active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                      }`}
                    >
                      {limit === 0 ? t("settings.bar.allIcons") : limit}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
              <button
                type="button"
                onClick={() =>
                  callSystemToggle(
                    "set_hide_in_fullscreen_mode",
                    !(sysSettings?.hideInFullscreen ?? true)
                  )
                }
                className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <span>{t("settings.bar.hideFullscreenTitle")}</span>
                <PopoverToggleSwitch checked={sysSettings?.hideInFullscreen ?? true} />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateBarBehavior({
                    autoHideMeetingsWhenIdle:
                      !barBehaviorPrefs.autoHideMeetingsWhenIdle,
                  })
                }
                className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <span>{t("settings.bar.autoHideMeetingsTitle")}</span>
                <PopoverToggleSwitch
                  checked={barBehaviorPrefs.autoHideMeetingsWhenIdle}
                />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateBarBehavior({
                    wheelToggleUltraCompact: !(
                      barBehaviorPrefs.wheelToggleUltraCompact ?? true
                    ),
                  })
                }
                className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <span>{t("settings.bar.wheelToggleTitle")}</span>
                <PopoverToggleSwitch
                  checked={barBehaviorPrefs.wheelToggleUltraCompact ?? true}
                />
              </button>
            </div>
          </div>
        )}

        {/* TAB: SISTEMA */}
        {tab === "system" && (
          <div className="space-y-2.5">
            {activeWorkspaceProfile && onSwitchWorkspaceProfile && (
              <div className="space-y-2 rounded-xl bg-[#222224] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-zinc-100">
                    {t("profiles.heading")}
                  </span>
                  <span className="text-[8.5px] font-medium text-zinc-400">
                    {t("profiles.scopeHint")}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-black/30 p-0.5">
                  {(["work", "personal"] as const).map((pid) => {
                    const active = activeWorkspaceProfile === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => {
                          setConfirmPresetArmed(false);
                          if (!active) onSwitchWorkspaceProfile(pid);
                        }}
                        className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-bold transition cursor-pointer ${
                          active
                            ? "bg-white/15 text-white shadow-xs"
                            : "text-zinc-400 hover:text-zinc-100"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            pid === "work" ? "bg-sky-400" : "bg-emerald-400"
                          }`}
                        />
                        <span>
                          {pid === "work"
                            ? t("settings.dashboard.profileWork")
                            : t("settings.dashboard.profilePersonal")}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {(onApplyWorkspaceProfilePreset || onCopyWorkspaceProfileToOther) && (
                  <div className="flex items-center gap-1.5">
                    {onApplyWorkspaceProfilePreset && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!confirmPresetArmed) {
                            setConfirmPresetArmed(true);
                            window.setTimeout(() => setConfirmPresetArmed(false), 2600);
                            return;
                          }
                          setConfirmPresetArmed(false);
                          onApplyWorkspaceProfilePreset(activeWorkspaceProfile);
                        }}
                        className={`flex-1 rounded-lg px-2 py-1 text-[9.5px] font-semibold transition cursor-pointer ${
                          confirmPresetArmed
                            ? "bg-amber-500/25 text-amber-200"
                            : "bg-white/8 text-zinc-200 hover:bg-white/14"
                        }`}
                      >
                        {confirmPresetArmed
                          ? t("profiles.confirmPreset")
                          : t("profiles.applyPreset")}
                      </button>
                    )}
                    {onCopyWorkspaceProfileToOther && (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmPresetArmed(false);
                          onCopyWorkspaceProfileToOther();
                        }}
                        className="flex-1 rounded-lg bg-white/8 px-2 py-1 text-[9.5px] font-semibold text-zinc-200 transition hover:bg-white/14 cursor-pointer"
                      >
                        {t("profiles.copyToOther", {
                          target:
                            activeWorkspaceProfile === "work"
                              ? t("settings.dashboard.profilePersonal")
                              : t("settings.dashboard.profileWork"),
                        })}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
              <button
                type="button"
                onClick={() =>
                  callSystemToggle(
                    "toggle_autostart",
                    !(sysSettings?.autostart ?? false)
                  )
                }
                className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <span>{t("settings.system.autostartTitle")}</span>
                <PopoverToggleSwitch checked={sysSettings?.autostart ?? false} />
              </button>
              <button
                type="button"
                onClick={() =>
                  callSystemToggle(
                    "set_start_in_ultra_compact",
                    !(sysSettings?.startInUltraCompact ?? false)
                  )
                }
                className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <span>{t("settings.system.startUltraTitle")}</span>
                <PopoverToggleSwitch
                  checked={sysSettings?.startInUltraCompact ?? false}
                />
              </button>
              <button
                type="button"
                onClick={() =>
                  callSystemToggle(
                    "set_global_hotkeys_mode",
                    !(sysSettings?.globalHotkeysEnabled ?? true)
                  )
                }
                className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <span>{t("settings.automation.hotkeysHeading")}</span>
                <PopoverToggleSwitch
                  checked={sysSettings?.globalHotkeysEnabled ?? true}
                />
              </button>
            </div>

            {typeof activeModulesCount === "number" &&
              typeof totalModulesCount === "number" && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#222224] px-2.5 py-1.5 text-[9.5px]">
                  <span className="font-medium text-zinc-200 tabular-nums">
                    {t("barPopover.activeModulesLabel", {
                      active: activeModulesCount,
                      total: totalModulesCount,
                    })}
                  </span>
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[8px] font-bold leading-none ${
                      backendSyncActive
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-sky-500/18 text-sky-300"
                    }`}
                  >
                    {backendSyncActive
                      ? t("barPopover.syncRustReady")
                      : t("barPopover.syncFrontendOnly")}
                  </span>
                </div>
              )}

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEnterUltraCompact();
                }}
                className="w-full rounded-xl bg-white/8 py-1.5 text-[10px] font-bold text-zinc-100 transition hover:bg-white/15 cursor-pointer"
              >
                {t("bar.ultraCompact")}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullSettings("bar");
                }}
                className="w-full rounded-xl bg-white/8 py-1.5 text-[10px] font-semibold text-zinc-200 transition hover:bg-white/15 hover:text-white cursor-pointer"
              >
                {t("barPopover.openLegacySettings")}
              </button>
              <button
                type="button"
                onClick={() => {
                  void invoke("quit_app").catch(() => {});
                }}
                className="w-full rounded-xl bg-rose-500/15 py-1.5 text-[10px] font-bold text-rose-300 transition hover:bg-rose-500 hover:text-white cursor-pointer"
              >
                {t("barPopover.quitApp")}
              </button>
            </div>
          </div>
        )}
      </div>
    </FloatingWidgetPopover>
  );
};
