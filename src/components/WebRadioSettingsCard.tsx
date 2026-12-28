import React, { useEffect, useMemo, useRef, useState } from "react";
import { EtchedDivider } from "./ui/EtchedDivider";
import { WebRadioStation } from "../types/plugins";
import { useWebRadio } from "../hooks/useWebRadio";
import {
  RADIO_ACCENT_PALETTE,
  formatCatalogCacheAge,
  makeStationShortCode,
  normalizeStationName,
} from "../utils/webRadio";
import { StationIcon } from "./StationIcon";
import { useI18n } from "../i18n";
import { ToggleSwitch } from "./settings/shared";

export const WebRadioSettingsCard: React.FC = () => {
  const { t } = useI18n();
  const {
    prefs,
    commitPrefs,
    iconsCache,
    catalogCache,
    catalogResults,
    isSearchingCatalog,
    catalogError,
    isSyncingIcons,
    isRefreshingStreams,
    syncMessage,
    syncIconsFromTvItalia,
    refreshStreamsFromDirectory,
    searchCatalog,
    addStationFromCatalog,
    applyCatalogUrlToStation,
  } = useWebRadio({ enableAudio: false });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStreamDraft, setEditStreamDraft] = useState("");
  const [editIconDraft, setEditIconDraft] = useState("");
  const [iconFilter, setIconFilter] = useState("");

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newStreamUrl, setNewStreamUrl] = useState("");
  const [newIconUrl, setNewIconUrl] = useState("");

  const [showCatalogExplorer, setShowCatalogExplorer] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogItalyOnly, setCatalogItalyOnly] = useState(true);

  // Stato e riferimenti per riordino stazioni tramite Pointer Events (compatibile WebView2)
  const [draggingStationId, setDraggingStationId] = useState<string | null>(null);
  const [dragOrderIds, setDragOrderIds] = useState<string[] | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const commitPrefsRef = useRef(commitPrefs);
  commitPrefsRef.current = commitPrefs;
  const dragOrderIdsRef = useRef<string[] | null>(null);
  dragOrderIdsRef.current = dragOrderIds;
  const dragSessionRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    activated: boolean;
    didReorder: boolean;
  } | null>(null);

  const displayedStations = useMemo(() => {
    if (!dragOrderIds) return prefs.stations;
    const byId = new Map(prefs.stations.map((s) => [s.id, s]));
    const ordered: WebRadioStation[] = [];
    for (const id of dragOrderIds) {
      const st = byId.get(id);
      if (st) {
        ordered.push(st);
        byId.delete(id);
      }
    }
    for (const rest of byId.values()) {
      ordered.push(rest);
    }
    return ordered;
  }, [prefs.stations, dragOrderIds]);

  useEffect(() => {
    const commitDraggedOrder = () => {
      const order = dragOrderIdsRef.current;
      if (!order) return;
      const current = prefsRef.current;
      const byId = new Map(current.stations.map((s) => [s.id, s]));
      const nextStations: WebRadioStation[] = [];
      for (const id of order) {
        const st = byId.get(id);
        if (st) {
          nextStations.push(st);
          byId.delete(id);
        }
      }
      for (const rest of byId.values()) {
        nextStations.push(rest);
      }
      commitPrefsRef.current({ ...current, stations: nextStations });
    };

    const handlePointerMove = (e: PointerEvent) => {
      const sess = dragSessionRef.current;
      if (!sess) return;

      if (e.buttons === 0) {
        if (sess.didReorder) {
          commitDraggedOrder();
        }
        dragSessionRef.current = null;
        dragOrderIdsRef.current = null;
        setDraggingStationId(null);
        setDragOrderIds(null);
        return;
      }

      if (!sess.activated) {
        const dx = e.clientX - sess.startX;
        const dy = e.clientY - sess.startY;
        if (Math.hypot(dx, dy) < 5) return;
        sess.activated = true;
        const seedIds = prefsRef.current.stations.map((s) => s.id);
        dragOrderIdsRef.current = seedIds;
        setDragOrderIds(seedIds);
        setDraggingStationId(sess.id);
      }

      // Auto-scroll leggero quando si trascina vicino ai bordi dell'elenco
      const container = listRef.current;
      if (container) {
        const cRect = container.getBoundingClientRect();
        if (e.clientY < cRect.top + 28) {
          container.scrollTop = Math.max(0, container.scrollTop - 8);
        } else if (e.clientY > cRect.bottom - 28) {
          container.scrollTop += 8;
        }
      }

      const currentIds =
        dragOrderIdsRef.current ?? prefsRef.current.stations.map((s) => s.id);
      const fromIdx = currentIds.indexOf(sess.id);
      if (fromIdx === -1) return;

      let targetIdx = -1;
      for (let i = 0; i < currentIds.length; i++) {
        const candidateId = currentIds[i];
        if (candidateId === sess.id) continue;
        const el = rowRefs.current[candidateId];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
          targetIdx = i;
          break;
        }
      }

      if (targetIdx !== -1 && targetIdx !== fromIdx) {
        const nextIds = [...currentIds];
        const [moved] = nextIds.splice(fromIdx, 1);
        nextIds.splice(targetIdx, 0, moved);
        sess.didReorder = true;
        dragOrderIdsRef.current = nextIds;
        setDragOrderIds(nextIds);
      }
    };

    const handlePointerEnd = () => {
      const sess = dragSessionRef.current;
      if (!sess) return;
      if (sess.activated && sess.didReorder) {
        commitDraggedOrder();
      }
      dragSessionRef.current = null;
      dragOrderIdsRef.current = null;
      setDraggingStationId(null);
      setDragOrderIds(null);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerEnd);
    window.addEventListener("pointercancel", handlePointerEnd);
    window.addEventListener("blur", handlePointerEnd);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerEnd);
      window.removeEventListener("pointercancel", handlePointerEnd);
      window.removeEventListener("blur", handlePointerEnd);
    };
  }, []);

  const enabledCount = prefs.stations.filter((s) => s.enabled).length;

  const toggleStationEnabled = (id: string) => {
    commitPrefs({
      ...prefs,
      stations: prefs.stations.map((s) =>
        s.id === id ? { ...s, enabled: !s.enabled } : s
      ),
    });
  };

  const deleteCustomStation = (id: string) => {
    commitPrefs({
      ...prefs,
      stations: prefs.stations.filter((s) => s.id !== id),
    });
    if (editingId === id) setEditingId(null);
  };

  const setAllEnabled = (mode: "all" | "none" | "top10") => {
    commitPrefs({
      ...prefs,
      stations: prefs.stations.map((s, idx) => ({
        ...s,
        enabled: mode === "all" ? true : mode === "none" ? false : idx < 10,
      })),
    });
  };

  const openEditor = (station: WebRadioStation) => {
    if (editingId === station.id) {
      setEditingId(null);
      return;
    }
    setEditingId(station.id);
    setEditStreamDraft(station.streamUrl);
    setEditIconDraft(station.iconUrl ?? "");
    setIconFilter(station.name.split(" ")[0] || "");
  };

  const saveEditor = (id: string) => {
    const trimmedStream = editStreamDraft.trim();
    commitPrefs({
      ...prefs,
      stations: prefs.stations.map((s) => {
        if (s.id !== id) return s;
        const streamChanged = trimmedStream !== s.streamUrl.trim();
        return {
          ...s,
          streamUrl: trimmedStream,
          iconUrl: editIconDraft.trim() || null,
          isCustomStream: !trimmedStream
            ? false
            : streamChanged
            ? true
            : s.isCustomStream,
        };
      }),
    });
    setEditingId(null);
  };

  // Ricerca con debounce nel catalogo Radio-Browser quando il pannello Esplora è aperto
  useEffect(() => {
    if (!showCatalogExplorer) return;
    const timer = window.setTimeout(() => {
      void searchCatalog(catalogQuery, catalogItalyOnly, false);
    }, catalogQuery.trim() ? 320 : 0);
    return () => window.clearTimeout(timer);
  }, [showCatalogExplorer, catalogQuery, catalogItalyOnly, searchCatalog]);

  const handleAddStation = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    if (!cleanName) return;
    const slug =
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "radio";
    const id = `custom-${slug}-${Date.now().toString(36)}`;
    const color =
      RADIO_ACCENT_PALETTE[prefs.stations.length % RADIO_ACCENT_PALETTE.length];
    const cleanUrl = newStreamUrl.trim();

    const created: WebRadioStation = {
      id,
      name: cleanName,
      shortCode: makeStationShortCode(cleanName),
      accentHex: color,
      streamUrl: cleanUrl,
      iconUrl: newIconUrl.trim() || null,
      enabled: true,
      aliases: [cleanName.toLowerCase().replace(/[^a-z0-9]/g, "")],
      isCustom: true,
      isCustomStream: Boolean(cleanUrl),
    };

    commitPrefs({
      ...prefs,
      stations: [created, ...prefs.stations],
    });
    setNewName("");
    setNewStreamUrl("");
    setNewIconUrl("");
    setShowAddForm(false);
  };

  const filteredRepoIcons =
    iconsCache?.icons
      .filter((ic) => {
        const q = iconFilter.trim().toLowerCase();
        if (!q) return true;
        return (
          ic.name.toLowerCase().includes(q) || ic.path.toLowerCase().includes(q)
        );
      })
      .slice(0, 36) ?? [];

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3.5 dark:border-zinc-800 dark:bg-zinc-900">
      {/* Intestazione */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
            {t("settings.webradio.heading")}
          </h2>
          <p className="text-[11px] opacity-60">
            {t("settings.webradio.subtitleBefore")}{" "}
            <span className="font-mono font-semibold">TVITALIA</span>.
          </p>
        </div>
      </div>

      {/* Azioni rapide: Sync TVITALIA, Aggiorna flussi live, Aggiungi */}
      <EtchedDivider />
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={isSyncingIcons}
            onClick={() => syncIconsFromTvItalia(false)}
            style={{
              backgroundColor: "var(--wdi-accent-soft)",
              color: "var(--wdi-accent)",
            }}
            className="rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition hover:opacity-85 disabled:opacity-45 cursor-pointer"
          >
            {isSyncingIcons
              ? t("settings.webradio.syncingIcons")
              : t("settings.webradio.syncIcons")}
          </button>

          <button
            type="button"
            disabled={isRefreshingStreams}
            onClick={() => refreshStreamsFromDirectory(false, true)}
            className="rounded-xl border wdi-accent-tile border px-2.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-45 cursor-pointer"
          >
            {isRefreshingStreams
              ? t("settings.webradio.refreshingStreams")
              : t("settings.webradio.refreshStreams")}
          </button>

          <button
            type="button"
            onClick={() => {
              setShowCatalogExplorer((v) => !v);
              setShowAddForm(false);
            }}
            aria-pressed={showCatalogExplorer}
            className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
              showCatalogExplorer
                ? "wdi-accent-border-strong wdi-accent-soft wdi-accent-text"
                : "border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800"
            }`}
          >
            {showCatalogExplorer ? t("settings.webradio.closeCatalog") : t("settings.webradio.exploreCatalog")}
          </button>

          <button
            type="button"
            onClick={() => {
              setShowAddForm((v) => !v);
              setShowCatalogExplorer(false);
            }}
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-[11px] font-semibold transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 cursor-pointer"
          >
            {showAddForm ? t("common.cancel") : t("settings.webradio.addBtn")}
          </button>
        </div>

        <span className="rounded-full wdi-accent-chip px-2.5 py-0.5 text-[10.5px] font-bold tabular-nums">
          {t("settings.webradio.visibleCount", { active: enabledCount, total: prefs.stations.length })}
        </span>
      </div>

      {/* Messaggio di stato sync / cache */}
      {syncMessage && (
        <div className="rounded-xl bg-zinc-100 px-3 py-2 text-[11px] font-medium text-zinc-800 dark:bg-zinc-800/80 dark:text-zinc-200">
          {syncMessage}
        </div>
      )}

      {!syncMessage && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] opacity-60">
          {iconsCache && iconsCache.icons.length > 0 && (
            <span>
              {t("settings.webradio.iconsCacheStatus", { count: iconsCache.icons.length, branch: iconsCache.branch })}
            </span>
          )}
          {catalogCache && catalogCache.stationCount > 0 && (
            <span>
              {t("settings.webradio.catalogCacheStatus", { count: catalogCache.stationCount })}{" "}
              {formatCatalogCacheAge(catalogCache.updatedAtUnix)}
            </span>
          )}
        </div>
      )}

      {/* Esplora / Cerca nel catalogo pubblico Radio-Browser (cache 48h) */}
      {showCatalogExplorer && (
        <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] font-bold">
              {t("settings.webradio.catalogHeading", { hours: catalogCache?.ttlHours ?? 48 })}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCatalogItalyOnly((v) => !v)}
                aria-pressed={catalogItalyOnly}
                className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                  catalogItalyOnly
                    ? "wdi-accent-border-strong wdi-accent-soft wdi-accent-text"
                    : "border-zinc-300 bg-white opacity-75 hover:opacity-100 dark:border-zinc-700 dark:bg-zinc-900"
                }`}
              >
                {catalogItalyOnly ? t("settings.webradio.italyOnly") : t("settings.webradio.allCountries")}
              </button>
              <button
                type="button"
                disabled={isSearchingCatalog}
                onClick={() => void searchCatalog(catalogQuery, catalogItalyOnly, true)}
                className="rounded-lg border border-zinc-300 bg-white px-2 py-0.5 text-[10px] font-semibold transition hover:bg-zinc-100 disabled:opacity-45 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {isSearchingCatalog ? t("settings.webradio.searching") : t("settings.webradio.refreshCache")}
              </button>
            </div>
          </div>

          <input
            type="text"
            value={catalogQuery}
            onChange={(e) => setCatalogQuery(e.target.value)}
            placeholder={
              catalogItalyOnly
                ? t("settings.webradio.searchItPlaceholder")
                : t("settings.webradio.searchIntlPlaceholder")
            }
            className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs outline-none wdi-accent-border-focus dark:border-zinc-700 dark:bg-zinc-900"
          />

          {catalogError && (
            <div className="rounded-lg bg-rose-500/12 px-2.5 py-1.5 text-[10.5px] font-medium text-rose-700 dark:text-rose-300">
              {catalogError}
            </div>
          )}

          {isSearchingCatalog && catalogResults.length === 0 ? (
            <div className="py-4 text-center text-[11px] opacity-60">
              {t("settings.webradio.searchingBrowser")}
            </div>
          ) : catalogResults.length === 0 ? (
            <div className="py-4 text-center text-[11px] opacity-60">
              {t("settings.webradio.noCatalogResults")}
            </div>
          ) : (
            <div className="max-h-60 space-y-1.5 overflow-y-auto pr-0.5">
              {catalogResults.map((item) => {
                const lowUrl = item.streamUrl.trim().toLowerCase();
                const normName = normalizeStationName(item.name);
                const exactMatch = prefs.stations.find(
                  (s) => s.streamUrl.trim().toLowerCase() === lowUrl
                );
                const emptyNameMatch = !exactMatch
                  ? prefs.stations.find(
                      (s) =>
                        !s.streamUrl.trim() &&
                        normalizeStationName(s.name) === normName
                    )
                  : undefined;

                return (
                  <div
                    key={item.streamUrl}
                    className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200/80 bg-white px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md bg-zinc-100 text-[9px] font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        {item.favicon ? (
                          <img
                            src={item.favicon}
                            alt=""
                            loading="lazy"
                            className="h-6 w-6 object-contain"
                          />
                        ) : (
                          makeStationShortCode(item.name)
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11.5px] font-semibold leading-tight">
                          {item.name}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[9px] opacity-65">
                          {item.codec && (
                            <span className="rounded bg-zinc-200/80 px-1 font-bold dark:bg-zinc-800">
                              {item.codec}
                            </span>
                          )}
                          {item.bitrate > 0 && <span>{item.bitrate} kbps</span>}
                          {item.isHls && (
                            <span className="rounded wdi-accent-chip px-1 font-bold">
                              HLS
                            </span>
                          )}
                          {item.countryCode && <span>{item.countryCode}</span>}
                          {item.tags && (
                            <span className="truncate max-w-44">{item.tags}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {exactMatch ? (
                      <span className="shrink-0 rounded-lg bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        {t("settings.webradio.presentBadge")}
                      </span>
                    ) : emptyNameMatch ? (
                      <button
                        type="button"
                        onClick={() =>
                          applyCatalogUrlToStation(emptyNameMatch.id, item)
                        }
                        className="shrink-0 rounded-lg border wdi-accent-tile border px-2 py-1 text-[10px] font-bold transition cursor-pointer"
                      >
                        {t("settings.webradio.useUrlBtn")}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addStationFromCatalog(item)}
                        style={{ backgroundColor: "var(--wdi-accent)" }}
                        className="shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold text-white transition hover:opacity-90 cursor-pointer"
                      >
                        {t("settings.webradio.addBtn")}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Form aggiunta stazione personalizzata */}
      {showAddForm && (
        <form
          onSubmit={handleAddStation}
          className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950"
        >
          <div className="text-[11px] font-bold">{t("settings.webradio.newStationHeading")}</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder={t("settings.webradio.newNamePlaceholder")}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-900"
            />
            <input
              type="url"
              placeholder={t("settings.webradio.newStreamPlaceholder")}
              value={newStreamUrl}
              onChange={(e) => setNewStreamUrl(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
          <input
            type="url"
            placeholder={t("settings.webradio.newIconPlaceholder")}
            value={newIconUrl}
            onChange={(e) => setNewIconUrl(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-900"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              style={{ backgroundColor: "var(--wdi-accent)" }}
              className="rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              {t("settings.webradio.addToListBtn")}
            </button>
          </div>
        </form>
      )}

      {/* Scorciatoie selezione + suggerimento trascinamento */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
        <div className="flex items-center gap-1.5">
          <span className="opacity-60 mr-0.5">{t("settings.webradio.quickSelect")}</span>
          <button
            type="button"
            onClick={() => setAllEnabled("all")}
            className="rounded-lg border border-zinc-200 px-2 py-0.5 font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800 cursor-pointer"
          >
            {t("settings.webradio.allCountries")}
          </button>
          <button
            type="button"
            onClick={() => setAllEnabled("top10")}
            className="rounded-lg border border-zinc-200 px-2 py-0.5 font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800 cursor-pointer"
          >
            {t("settings.webradio.top10")}
          </button>
          <button
            type="button"
            onClick={() => setAllEnabled("none")}
            className="rounded-lg border border-zinc-200 px-2 py-0.5 font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800 cursor-pointer"
          >
            {t("settings.webradio.none")}
          </button>
        </div>

        <span className="opacity-60">{t("settings.webradio.dragHint")}</span>
      </div>

      {/* Elenco stazioni draggabili (Pointer Events) senza frecce su/giù */}
      <div ref={listRef} className="max-h-77.5 space-y-1.5 overflow-y-auto pr-1">
        {displayedStations.map((station) => {
          const isEditing = editingId === station.id;
          const isDragging = draggingStationId === station.id;
          const hasStream = Boolean(station.streamUrl.trim());
          return (
            <div
              key={station.id}
              ref={(el) => {
                rowRefs.current[station.id] = el;
              }}
              style={
                isDragging
                  ? {
                      borderColor: "var(--wdi-accent)",
                      boxShadow: "0 0 0 2px var(--wdi-accent-soft)",
                    }
                  : undefined
              }
              className={`rounded-xl border transition ${
                isDragging
                  ? "relative z-20 scale-101 bg-white shadow-md dark:bg-zinc-800"
                  : "border-zinc-200/80 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/60"
              }`}
            >
              <div
                onPointerDown={(e) => {
                  if (e.button !== 0 || isEditing) return;
                  if (
                    (e.target as HTMLElement).closest(
                      "button, input, textarea, select, form, a"
                    )
                  ) {
                    return;
                  }
                  e.preventDefault();
                  dragSessionRef.current = {
                    id: station.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    activated: false,
                    didReorder: false,
                  };
                }}
                title={
                  isEditing
                    ? undefined
                    : t("settings.webradio.rowDragTitle", { name: station.name })
                }
                className={`flex items-center justify-between gap-2 px-3 py-2 select-none ${
                  isEditing
                    ? ""
                    : isDragging
                    ? "cursor-grabbing touch-none"
                    : "cursor-grab touch-none"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <StationIcon
                    station={station}
                    sizeClass="h-7 w-7"
                    textClass="text-[8.5px]"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold">
                        {station.name}
                      </span>
                      {station.isCustom && (
                        <span className="rounded wdi-accent-chip px-1 py-0.2 text-[8.5px] font-bold">
                          {t("settings.webradio.customBadge")}
                        </span>
                      )}
                      {!station.isCustom && station.isCustomStream && hasStream && (
                        <span
                          title={t("settings.webradio.manualTitle")}
                          className="rounded wdi-accent-chip px-1 py-0.2 text-[8.5px] font-bold"
                        >
                          {t("settings.webradio.manualBadge")}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] opacity-65">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          hasStream ? "bg-emerald-500" : "bg-amber-500"
                        }`}
                      />
                      <span className="truncate">
                        {hasStream
                          ? t("settings.webradio.streamReady")
                          : t("settings.webradio.streamAuto")}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditor(station)}
                    title={t("settings.webradio.editTitle")}
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer ${
                      isEditing
                        ? "wdi-accent-border-strong wdi-accent-soft wdi-accent-text"
                        : "border-zinc-200 bg-white opacity-75 hover:opacity-100 dark:border-zinc-700 dark:bg-zinc-800"
                    }`}
                  >
                    ✎
                  </button>
                  {station.isCustom && (
                    <button
                      type="button"
                      onClick={() => deleteCustomStation(station.id)}
                      title={t("settings.webradio.deleteTitle")}
                      className="rounded-md px-1.5 py-0.5 text-xs font-bold text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                    >
                      ×
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleStationEnabled(station.id)}
                    aria-label={t("settings.webradio.toggleAria", { name: station.name })}
                    className="ml-0.5 cursor-pointer"
                  >
                    <ToggleSwitch checked={station.enabled} />
                  </button>
                </div>
              </div>

              {isEditing && (
                <>
                <EtchedDivider />
                <div className="space-y-2 bg-white/80 p-3 dark:bg-zinc-900/70">
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-semibold opacity-70">
                      {t("settings.webradio.editStreamLabel")}
                    </label>
                    <input
                      type="text"
                      value={editStreamDraft}
                      onChange={(e) => setEditStreamDraft(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-1 text-[11px] outline-none dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-semibold opacity-70">
                      {t("settings.webradio.editIconLabel")}
                    </label>
                    <input
                      type="text"
                      value={editIconDraft}
                      onChange={(e) => setEditIconDraft(e.target.value)}
                      placeholder="https://raw.githubusercontent.com/maginetweb-arch/TVITALIA/..."
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-1 text-[11px] outline-none dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>

                  {iconsCache && iconsCache.icons.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold opacity-70">
                          {t("settings.webradio.pickIconLabel")}
                        </span>
                        <input
                          type="text"
                          value={iconFilter}
                          onChange={(e) => setIconFilter(e.target.value)}
                          placeholder={t("settings.webradio.filterNamePlaceholder")}
                          className="w-36 rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-[10px] outline-none dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                      <div className="grid max-h-24 grid-cols-6 gap-1.5 overflow-y-auto rounded-lg border border-zinc-200 bg-zinc-50 p-1.5 dark:border-zinc-800 dark:bg-zinc-950">
                        {filteredRepoIcons.map((ic) => (
                          <button
                            key={ic.path}
                            type="button"
                            onClick={() => setEditIconDraft(ic.url)}
                            title={ic.path}
                            className={`flex flex-col items-center rounded-md border p-1 transition cursor-pointer ${
                              editIconDraft === ic.url
                                ? "wdi-accent-border-strong wdi-accent-soft"
                                : "border-transparent bg-white hover:border-zinc-300 dark:bg-zinc-900"
                            }`}
                          >
                            <img
                              src={ic.url}
                              alt={ic.name}
                              loading="lazy"
                              className="h-6 w-6 object-contain"
                            />
                            <span className="mt-0.5 w-full truncate text-center text-[7.5px] opacity-65">
                              {ic.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold opacity-75 hover:opacity-100 dark:border-zinc-700 cursor-pointer"
                    >
                      {t("common.cancel")}
                    </button>
                    <button
                      type="button"
                      onClick={() => saveEditor(station.id)}
                      style={{ backgroundColor: "var(--wdi-accent)" }}
                      className="rounded-lg px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
                    >
                      {t("common.save")}
                    </button>
                  </div>
                </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
