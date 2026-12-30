import React, { useEffect, useRef, useState } from "react";
import { EtchedDivider } from "../ui/EtchedDivider";
import { translatePluginLabel, useI18n } from "../../i18n";
import type { PluginConfig, PluginId, PluginPlacement } from "../../types/plugins";
import {
  applyQuickMaxVisibleLimit,
  getPluginPlacement,
  movePluginToPlacement,
  partitionPluginsByPlacement,
} from "../../utils/preferences";
import { SidebarStaticPluginIcon, ToggleSwitch } from "./shared";
import type { SettingsSectionsContext } from "./context";

interface SettingsDragState {
  id: PluginId;
  source: PluginPlacement;
  startX: number;
  startY: number;
  activated: boolean;
  targetZone: PluginPlacement;
  beforeId: PluginId | null;
}

export const BarSettingsSection: React.FC<{ ctx: SettingsSectionsContext }> = ({ ctx }) => {
  const { t } = useI18n();
  const {
    activeSection,
    plugins,
    activeWidgetsCount,
    resetPluginOrder,
    updatePluginsList,
    settings,
    selectMonitor,
    setHideInFullscreen,
    barBehaviorPrefs,
    updateBarBehaviorPrefs,
  } = ctx;

  const [draggingId, setDraggingId] = useState<PluginId | null>(null);
  const [dragPointer, setDragPointer] = useState<{ x: number; y: number } | null>(null);
  const [dropZone, setDropZone] = useState<PluginPlacement | null>(null);
  const [dropBeforeId, setDropBeforeId] = useState<PluginId | null>(null);
  const [dropAtEndZone, setDropAtEndZone] = useState<PluginPlacement | null>(null);

  const zoneRefs = useRef<Record<PluginPlacement, HTMLDivElement | null>>({
    bar: null,
    menu: null,
  });
  const rowRefs = useRef<Partial<Record<PluginId, HTMLDivElement | null>>>({});
  const dragRef = useRef<SettingsDragState | null>(null);
  const pluginsRef = useRef<PluginConfig[]>(plugins);
  pluginsRef.current = plugins;
  const updatePluginsListRef = useRef(updatePluginsList);
  updatePluginsListRef.current = updatePluginsList;

  useEffect(() => {
    const clearDrag = () => {
      dragRef.current = null;
      setDraggingId(null);
      setDragPointer(null);
      setDropZone(null);
      setDropBeforeId(null);
      setDropAtEndZone(null);
    };

    const resolveZoneAndBefore = (
      x: number,
      y: number,
      draggedId: PluginId,
      fallbackZone: PluginPlacement
    ): { zone: PluginPlacement; beforeId: PluginId | null } => {
      let zone: PluginPlacement | null = null;
      for (const candidate of ["bar", "menu"] as const) {
        const el = zoneRefs.current[candidate];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 8 && y <= r.bottom + 8) {
          zone = candidate;
          break;
        }
      }
      if (!zone) {
        const menuEl = zoneRefs.current.menu;
        const barEl = zoneRefs.current.bar;
        if (menuEl && barEl) {
          const mr = menuEl.getBoundingClientRect();
          const br = barEl.getBoundingClientRect();
          const dMenu = Math.hypot(
            Math.max(mr.left - x, 0, x - mr.right),
            Math.max(mr.top - y, 0, y - mr.bottom)
          );
          const dBar = Math.hypot(
            Math.max(br.left - x, 0, x - br.right),
            Math.max(br.top - y, 0, y - br.bottom)
          );
          zone = dMenu < dBar ? "menu" : "bar";
        } else {
          zone = fallbackZone;
        }
      }

      const items = pluginsRef.current.filter(
        (p) => getPluginPlacement(p) === zone && p.id !== draggedId
      );
      for (const item of items) {
        const row = rowRefs.current[item.id];
        if (!row) continue;
        const rect = row.getBoundingClientRect();
        if (y < rect.top + rect.height / 2) {
          return { zone, beforeId: item.id };
        }
      }
      return { zone, beforeId: null };
    };

    const onMove = (e: PointerEvent) => {
      const ds = dragRef.current;
      if (!ds) return;
      if (e.buttons === 0) {
        clearDrag();
        return;
      }
      if (!ds.activated) {
        if (Math.hypot(e.clientX - ds.startX, e.clientY - ds.startY) < 4) return;
        ds.activated = true;
        setDraggingId(ds.id);
      }

      const hit = resolveZoneAndBefore(e.clientX, e.clientY, ds.id, ds.source);
      ds.targetZone = hit.zone;
      ds.beforeId = hit.beforeId;
      setDragPointer({ x: e.clientX, y: e.clientY });
      setDropZone(hit.zone);
      setDropBeforeId(hit.beforeId);
      setDropAtEndZone(hit.beforeId === null ? hit.zone : null);
    };

    const onUp = () => {
      const ds = dragRef.current;
      if (!ds) return;
      if (ds.activated) {
        const next = movePluginToPlacement(
          pluginsRef.current,
          ds.id,
          ds.targetZone,
          ds.beforeId
        );
        updatePluginsListRef.current(next);
      }
      clearDrag();
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("blur", clearDrag);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", clearDrag);
    };
  }, []);

  const { bar: barPlugins, menu: menuPlugins } = partitionPluginsByPlacement(plugins);
  const enabledBarCount = barPlugins.filter((p) => p.enabled).length;
  const enabledMenuCount = menuPlugins.filter((p) => p.enabled).length;
  const activePresetLimit: number | null =
    enabledMenuCount === 0
      ? 0
      : ([6, 7, 8, 10] as const).includes(enabledBarCount as 6 | 7 | 8 | 10)
      ? enabledBarCount
      : null;

  const draggingObj = draggingId ? plugins.find((p) => p.id === draggingId) ?? null : null;

  const renderZone = (zone: PluginPlacement, list: PluginConfig[]) => {
    const isBar = zone === "bar";
    const isZoneActive = dropZone === zone;
    const enabledCount = list.filter((p) => p.enabled).length;

    return (
      <div
        ref={(el) => {
          zoneRefs.current[zone] = el;
        }}
        className={`flex min-h-48 flex-col rounded-xl border p-2.5 transition ${
          isZoneActive
            ? "wdi-accent-border-strong wdi-accent-soft/40 ring-1 ring-[var(--wdi-accent)]"
            : "border-zinc-200/80 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/60"
        }`}
      >
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="truncate text-[11px] font-bold uppercase tracking-wider opacity-75">
              {isBar ? t("settings.bar.zoneBar") : t("settings.bar.zoneMenu")}
            </span>
          </div>
          <span className="shrink-0 rounded-full bg-black/6 px-2 py-0.5 text-[10px] font-bold tabular-nums opacity-75 dark:bg-white/10">
            {enabledCount}/{list.length}
          </span>
        </div>

        <div className="flex-1 space-y-1">
          {list.length === 0 ? (
            <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-zinc-300/90 px-3 text-center text-[11px] opacity-60 dark:border-zinc-700/80">
              {isBar ? t("settings.bar.emptyBarZone") : t("settings.bar.emptyMenuZone")}
            </div>
          ) : (
            list.map((plugin) => {
              const label = translatePluginLabel(plugin.id, plugin.label, t);
              const isDragged = draggingId === plugin.id;
              const showLineBefore = isZoneActive && dropBeforeId === plugin.id;
              const targetOther: PluginPlacement = isBar ? "menu" : "bar";

              return (
                <React.Fragment key={plugin.id}>
                  {showLineBefore && (
                    <div
                      aria-hidden="true"
                      className="h-0.5 w-full rounded-full bg-[var(--wdi-accent)]"
                    />
                  )}
                  <div
                    ref={(el) => {
                      rowRefs.current[plugin.id] = el;
                    }}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      if ((e.target as HTMLElement).closest("button")) return;
                      dragRef.current = {
                        id: plugin.id,
                        source: zone,
                        startX: e.clientX,
                        startY: e.clientY,
                        activated: false,
                        targetZone: zone,
                        beforeId: null,
                      };
                    }}
                    className={`flex touch-none select-none items-center gap-2 rounded-lg border px-2 py-1.5 text-xs transition ${
                      isDragged
                        ? "border-dashed border-[var(--wdi-accent)] bg-white/50 opacity-40 dark:bg-zinc-900/50"
                        : "border-zinc-200/80 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 cursor-grab active:cursor-grabbing"
                    } ${plugin.enabled ? "" : "opacity-55"}`}
                  >
                    <svg
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 opacity-40"
                      fill="currentColor"
                      viewBox="0 0 16 16"
                    >
                      <circle cx="5" cy="4" r="1.2" />
                      <circle cx="11" cy="4" r="1.2" />
                      <circle cx="5" cy="8" r="1.2" />
                      <circle cx="11" cy="8" r="1.2" />
                      <circle cx="5" cy="12" r="1.2" />
                      <circle cx="11" cy="12" r="1.2" />
                    </svg>
                    <SidebarStaticPluginIcon id={plugin.id} className="h-3.5 w-3.5 shrink-0 opacity-85" />
                    <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
                    {!plugin.enabled && (
                      <span className="shrink-0 rounded bg-zinc-200/80 px-1 py-px text-[9px] font-bold uppercase opacity-75 dark:bg-zinc-800">
                        off
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updatePluginsList(
                          movePluginToPlacement(plugins, plugin.id, targetOther, null)
                        );
                      }}
                      title={
                        isBar
                          ? t("settings.bar.moveToMenuTitle")
                          : t("settings.bar.moveToBarTitle")
                      }
                      aria-label={
                        isBar
                          ? t("settings.bar.moveToMenuTitle")
                          : t("settings.bar.moveToBarTitle")
                      }
                      className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold opacity-65 transition hover:bg-black/8 hover:opacity-100 dark:hover:bg-white/12 cursor-pointer"
                    >
                      {isBar ? "⋯ →" : "← ↑"}
                    </button>
                  </div>
                </React.Fragment>
              );
            })
          )}
          {dropAtEndZone === zone && list.length > 0 && (
            <div
              aria-hidden="true"
              className="h-0.5 w-full rounded-full bg-[var(--wdi-accent)]"
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* 1. SEZIONE: BARRA & MONITOR */}
      {activeSection === "bar" && (
        <div className="w-full space-y-5">
          <div className="flex items-center justify-end">
            <span className="shrink-0 rounded-full wdi-accent-chip px-2.5 py-1 text-[11px] font-bold">
              {t("settings.bar.activeCount", { active: activeWidgetsCount, total: plugins.length })}
            </span>
          </div>

          {/* Card Ordine e Posizionamento (Barra <-> Menu elenco `⋯`) */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
                  {t("settings.bar.orderTitle")}
                </h2>
                <p className="text-[11px] opacity-60">
                  {t("settings.bar.orderDesc")}
                </p>
              </div>
              <button
                type="button"
                onClick={resetPluginOrder}
                className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold opacity-80 transition hover:bg-zinc-100 hover:opacity-100 dark:border-zinc-700 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {t("settings.bar.resetOrder")}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {renderZone("bar", barPlugins)}
              {renderZone("menu", menuPlugins)}
            </div>
          </section>

          {/* Card Schermo & Comportamento Finestra */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
            {settings.monitors.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-medium opacity-75">
                  {t("settings.bar.anchorDisplay")}
                </div>
                <div
                  className={`grid grid-cols-1 gap-1.5 ${
                    settings.monitors.length > 1 ? "md:grid-cols-2" : ""
                  }`}
                >
                  {settings.monitors.map((mon) => {
                    const active = mon.id === settings.activeMonitorId;
                    return (
                      <button
                        key={mon.id}
                        type="button"
                        onClick={() => selectMonitor(mon.id)}
                        title={mon.label}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition cursor-pointer ${
                          active
                            ? "wdi-accent-border-strong wdi-accent-soft wdi-accent-text font-semibold"
                            : "border-zinc-200 hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800"
                        }`}
                      >
                        <span className="truncate">{mon.label}</span>
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                            active ? "wdi-accent-bg" : "border border-zinc-400"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <EtchedDivider />
            <div className="flex items-center justify-between pt-3">
              <div>
                <div className="text-xs font-semibold">
                  {t("settings.bar.hideFullscreenTitle")}
                </div>
                <div className="text-[11px] opacity-60">
                  {t("settings.bar.hideFullscreenDesc")}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setHideInFullscreen(!settings.hideInFullscreen)
                }
                className="cursor-pointer"
              >
                <ToggleSwitch checked={settings.hideInFullscreen} />
              </button>
            </div>
          </section>

          {/* Card Preset rapidi distribuzione & Visibilità Contestuale Barra */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3.5 dark:border-zinc-800 dark:bg-zinc-900">
            <div>
              <p className="text-[11px] opacity-60">
                {t("settings.bar.overflowHint")}
              </p>
            </div>

            <EtchedDivider />
            <div className="space-y-2 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">
                  {t("settings.bar.maxIconsTitle")}
                </span>
                <span className="text-[11px] font-bold opacity-75">
                  {enabledMenuCount === 0
                    ? t("settings.bar.allIcons")
                    : `${enabledBarCount} + ${enabledMenuCount} ⋯`}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {([0, 6, 7, 8, 10] as const).map((limit) => {
                  const active = activePresetLimit === limit;
                  return (
                    <button
                      key={limit}
                      type="button"
                      onClick={() => {
                        updateBarBehaviorPrefs({ maxVisibleBarIcons: limit });
                        updatePluginsList(applyQuickMaxVisibleLimit(plugins, limit));
                      }}
                      style={
                        active
                          ? { backgroundColor: "var(--wdi-accent)" }
                          : undefined
                      }
                      className={`rounded-xl py-1.5 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "text-white shadow-sm"
                          : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                      }`}
                    >
                      {limit === 0 ? t("settings.bar.allIcons") : limit}
                    </button>
                  );
                })}
              </div>
            </div>

            <EtchedDivider />
            <div className="flex items-center justify-between gap-3 pt-3">
              <div>
                <div className="text-xs font-semibold">
                  {t("settings.bar.autoHideMeetingsTitle")}
                </div>
                <div className="text-[11px] opacity-60">
                  {t("settings.bar.autoHideMeetingsDesc")}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateBarBehaviorPrefs({
                    autoHideMeetingsWhenIdle:
                      !barBehaviorPrefs.autoHideMeetingsWhenIdle,
                  })
                }
                className="cursor-pointer"
              >
                <ToggleSwitch
                  checked={barBehaviorPrefs.autoHideMeetingsWhenIdle}
                />
              </button>
            </div>
          </section>

          {/* Card Rotella Mouse & Tasto Destro */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold">
                  {t("settings.bar.wheelToggleTitle")}
                </div>
                <div className="text-[11px] opacity-60">
                  {t("settings.bar.wheelToggleDesc")}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateBarBehaviorPrefs({
                    wheelToggleUltraCompact: !(
                      barBehaviorPrefs.wheelToggleUltraCompact ?? true
                    ),
                  })
                }
                className="shrink-0 cursor-pointer"
              >
                <ToggleSwitch
                  checked={barBehaviorPrefs.wheelToggleUltraCompact ?? true}
                />
              </button>
            </div>

            <EtchedDivider />
            <div className="pt-3 text-[11px] opacity-70">
              <span className="font-semibold">{t("settings.bar.rightClickLabel")}</span>
              {t("settings.bar.rightClickDesc")}
            </div>
          </section>

          {draggingObj && dragPointer && (
            <div
              aria-hidden="true"
              style={{ left: dragPointer.x, top: dragPointer.y }}
              className="pointer-events-none fixed z-50 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full border border-[var(--wdi-accent)] bg-zinc-900/92 px-3 py-1 text-xs font-bold text-white shadow-xl backdrop-blur-md"
            >
              <SidebarStaticPluginIcon id={draggingObj.id} className="h-3.5 w-3.5" />
              <span>{translatePluginLabel(draggingObj.id, draggingObj.label, t)}</span>
            </div>
          )}
        </div>
      )}
    </>
  );
};
