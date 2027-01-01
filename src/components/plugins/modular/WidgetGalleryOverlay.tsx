import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { invoke } from "@tauri-apps/api/core";
import { type TranslationKey, useI18n } from "../../../i18n";
import {
  DEFAULT_MODULE_REGISTRY,
  GALLERY_GAP_OPTIONS,
  type GalleryGapPx,
  type ModuleRegistryEntry,
  type PlacedSingletonLocation,
} from "../../../utils/panelLayoutCore";
import {
  type GalleryCategory,
  WIDGET_GALLERY_META,
  WidgetGalleryIconBadge,
  WidgetGalleryMiniPreview,
  getWidgetGalleryCategory,
} from "./WidgetGalleryPreviews";

const CATEGORY_TABS: readonly {
  id: GalleryCategory;
  labelKey: TranslationKey;
}[] = [
  { id: "all", labelKey: "gallery.catAll" },
  { id: "productivity", labelKey: "gallery.catProductivity" },
  { id: "system", labelKey: "gallery.catSystem" },
  { id: "media", labelKey: "gallery.catMedia" },
];

export interface WidgetGalleryOverlayProps {
  panelId: string;
  panelRect: DOMRect | null;
  placedSingletonLocations: Map<string, PlacedSingletonLocation>;
  gapPx: GalleryGapPx;
  isDraggingFromGrid: boolean;
  isDraggingFromGallery: boolean;
  overDock: boolean;
  galleryRef: React.RefObject<HTMLDivElement | null>;
  getModuleLabel: (moduleId: string) => string;
  onChangeGapPx: (gap: GalleryGapPx) => void;
  onStartCardDrag: (
    entry: ModuleRegistryEntry,
    e: React.PointerEvent<HTMLElement>
  ) => void;
  onQuickAdd: (moduleId: string) => void;
  onClose: () => void;
}

export const WidgetGalleryOverlay: React.FC<WidgetGalleryOverlayProps> = ({
  panelId,
  panelRect,
  placedSingletonLocations,
  gapPx,
  isDraggingFromGrid,
  isDraggingFromGallery,
  overDock,
  galleryRef,
  getModuleLabel,
  onChangeGapPx,
  onStartCardDrag,
  onQuickAdd,
  onClose,
}) => {
  const { t } = useI18n();
  const [category, setCategory] = useState<GalleryCategory>("all");
  const [search, setSearch] = useState<string>("");
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 960,
    h: typeof window !== "undefined" ? window.innerHeight : 560,
  }));
  const searchRef = useRef<HTMLInputElement | null>(null);
  const lastSentRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Escape chiude prima la ricerca, poi la galleria (senza uscire subito da Modifica)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (search.trim().length > 0) {
        setSearch("");
      } else {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [search, onClose]);

  const placement = useMemo(() => {
    const vw = Math.max(320, viewport.w);
    const vh = Math.max(240, viewport.h);
    const preferredW = vw >= 1160 ? 1120 : 920;
    const panelW = panelRect ? Math.round(panelRect.width) : 640;
    const width = Math.min(Math.max(440, panelW, preferredW), Math.max(300, vw - 20));
    const anchorCenterX = panelRect ? panelRect.left + panelRect.width / 2 : vw / 2;
    const left = Math.round(
      Math.max(10, Math.min(vw - width - 10, anchorCenterX - width / 2))
    );
    const top = Math.round(
      Math.max(44, (panelRect ? panelRect.bottom : 140) + gapPx)
    );
    const maxHeight = Math.max(148, vh - top - 10);
    return { left, top, width, maxHeight };
  }, [viewport, panelRect, gapPx]);

  const reportBounds = useCallback(
    (force = false) => {
      const el = galleryRef.current;
      if (!el) return;
      const er = el.getBoundingClientRect();
      if (er.width <= 0 || er.height <= 0) return;

      let x = er.left;
      let y = er.top;
      let right = er.right;
      let bottom = er.bottom;

      // Durante il drag oltre il gap trasparente unifichiamo il rettangolo pannello + galleria
      // per evitare click-through attraversando il gap (slot nativo `SharedGalleryHitBox` 4B).
      if ((isDraggingFromGallery || isDraggingFromGrid) && panelRect) {
        x = Math.min(x, panelRect.left);
        y = Math.min(y, panelRect.top);
        right = Math.max(right, panelRect.right);
        bottom = Math.max(bottom, panelRect.bottom);
      }

      const next = {
        x: Math.round(x),
        y: Math.round(y),
        w: Math.round(right - x),
        h: Math.round(bottom - y),
      };
      const prev = lastSentRef.current;
      if (
        !force &&
        prev &&
        Math.abs(prev.x - next.x) < 1 &&
        Math.abs(prev.y - next.y) < 1 &&
        Math.abs(prev.w - next.w) < 1 &&
        Math.abs(prev.h - next.h) < 1
      ) {
        return;
      }
      lastSentRef.current = next;
      invoke("update_gallery_interactive_bounds", {
        rect: {
          x: next.x,
          y: next.y,
          width: next.w,
          height: next.h,
          earWidth: 0,
        },
      }).catch(() => {});
    },
    [galleryRef, isDraggingFromGallery, isDraggingFromGrid, panelRect]
  );

  useLayoutEffect(() => {
    reportBounds(false);
    // Ri-afferma dopo un frame per allineare la geometria dopo il primo paint del portal
    const rafId = window.requestAnimationFrame(() => reportBounds(true));
    const el = galleryRef.current;
    if (!el || typeof ResizeObserver === "undefined") {
      return () => window.cancelAnimationFrame(rafId);
    }
    const ro = new ResizeObserver(() => reportBounds(false));
    ro.observe(el);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [placement, category, search, overDock, galleryRef, reportBounds]);

  useEffect(() => {
    return () => {
      lastSentRef.current = null;
      invoke("update_gallery_interactive_bounds", { rect: null }).catch(() => {});
    };
  }, []);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DEFAULT_MODULE_REGISTRY.filter((entry) => {
      const cat = getWidgetGalleryCategory(entry.id);
      if (category !== "all" && cat !== category) return false;
      if (!q) return true;
      const title = getModuleLabel(entry.id).toLowerCase();
      const desc = t(
        WIDGET_GALLERY_META[entry.id]?.descKey ?? "gallery.desc.default"
      ).toLowerCase();
      return title.includes(q) || desc.includes(q) || entry.id.toLowerCase().includes(q);
    });
  }, [category, search, getModuleLabel, t]);

  const node = (
    <div
      ref={galleryRef}
      data-widget-gallery="true"
      role="dialog"
      aria-label={t("gallery.title")}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        left: `${placement.left}px`,
        top: `${placement.top}px`,
        width: `${placement.width}px`,
        maxHeight: `${placement.maxHeight}px`,
      }}
      className={`fixed z-50 flex flex-col overflow-hidden rounded-2xl border text-white shadow-[0_20px_54px_rgba(0,0,0,0.68)] backdrop-blur-2xl transition-colors duration-150 ${
        overDock
          ? "border-rose-400/90 bg-rose-950/92"
          : "border-white/14 bg-[#101016]/94"
      }`}
    >
      {/* Barra superiore: Categorie · Ricerca · Stacco · Chiudi */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/8 px-3 py-2">
        <div
          role="tablist"
          aria-label={t("gallery.categoriesAria")}
          className="flex flex-wrap items-center gap-1 rounded-full bg-white/6 p-0.5"
        >
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(tab.id)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold leading-none transition cursor-pointer ${
                  active
                    ? "bg-white text-zinc-950 shadow-xs"
                    : "text-zinc-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                {t(tab.labelKey)}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Controllo stacco verticale tra pannello e galleria */}
          <div
            title={t("gallery.gapTitle")}
            className="hidden items-center gap-0.5 rounded-full bg-white/6 p-0.5 sm:flex"
          >
            {GALLERY_GAP_OPTIONS.map((g) => {
              const active = gapPx === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => onChangeGapPx(g)}
                  className={`rounded-full px-1.5 py-0.5 text-[8.5px] font-bold tabular-nums leading-none transition cursor-pointer ${
                    active
                      ? "bg-[var(--wdi-accent)] text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {g}px
                </button>
              );
            })}
          </div>

          <div className="relative flex items-center">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute left-2 h-3 w-3 text-zinc-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("gallery.searchPlaceholder")}
              aria-label={t("gallery.searchPlaceholder")}
              className="h-6 w-36 rounded-full border border-white/10 bg-white/6 pl-6 pr-5 text-[10px] text-white outline-none placeholder:text-zinc-400 focus:border-[var(--wdi-accent)]"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  searchRef.current?.focus();
                }}
                aria-label={t("common.clear")}
                className="absolute right-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white/15 text-[9px] text-white hover:bg-white/25 cursor-pointer"
              >
                ×
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            title={t("common.close")}
            aria-label={t("common.close")}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/8 text-[13px] font-semibold leading-none text-zinc-300 transition hover:bg-white/18 hover:text-white cursor-pointer"
          >
            ×
          </button>
        </div>
      </div>

      {/* Zona parcheggio quando si trascina una card dalla griglia */}
      {overDock ? (
        <div className="flex min-h-[120px] flex-1 flex-col items-center justify-center gap-1.5 px-4 py-6 text-center">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-500/25 text-lg font-bold text-rose-200">
            ↓
          </span>
          <span className="text-[12px] font-bold text-rose-100">
            {t("focusLayout.dropToPark")}
          </span>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-3 pt-2">
          <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold tracking-tight text-white">
                {t("gallery.heading")}
              </span>
              <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] font-bold tabular-nums text-zinc-200">
                {filteredEntries.length}
              </span>
            </div>
            <span className="truncate text-[9.5px] font-medium text-zinc-400">
              {t("gallery.hint")}
            </span>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="flex h-24 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-white/12 bg-white/3 text-center">
              <span className="text-[11px] font-semibold text-zinc-300">
                {t("gallery.noResults")}
              </span>
              <button
                type="button"
                onClick={() => {
                  setCategory("all");
                  setSearch("");
                }}
                className="rounded-full bg-white/10 px-2.5 py-0.5 text-[9.5px] font-semibold text-white hover:bg-white/20 cursor-pointer"
              >
                {t("common.clear")}
              </button>
            </div>
          ) : (
            <div
              style={{
                gridTemplateColumns: "repeat(auto-fill, minmax(172px, 1fr))",
              }}
              className="grid gap-2"
            >
              {filteredEntries.map((entry) => {
                const singletonLoc = entry.singleton
                  ? placedSingletonLocations.get(entry.id) ?? null
                  : null;
                const isInCurrentPanel = Boolean(
                  singletonLoc && singletonLoc.panelId === panelId
                );
                const isInOtherPanel = Boolean(
                  singletonLoc && singletonLoc.panelId !== panelId
                );
                const label = getModuleLabel(entry.id);
                const desc = t(
                  WIDGET_GALLERY_META[entry.id]?.descKey ?? "gallery.desc.default"
                );

                return (
                  <div
                    key={entry.id}
                    onPointerDown={(e) => {
                      if (e.button !== 0 || isInCurrentPanel || isInOtherPanel) return;
                      onStartCardDrag(entry, e);
                    }}
                    title={
                      isInCurrentPanel
                        ? t("focusLayout.alreadyPlaced")
                        : isInOtherPanel && singletonLoc
                        ? t("modGrid.pullFromPanelTitle", {
                            name: label,
                            panel: singletonLoc.panelTitle,
                          })
                        : t("focusLayout.dockItemTitle", { name: label })
                    }
                    className={`group/gcard flex flex-col gap-2 rounded-2xl border p-2 transition select-none touch-none ${
                      isInCurrentPanel
                        ? "border-white/6 bg-white/3 opacity-60 cursor-default"
                        : isInOtherPanel
                        ? "border-dashed border-[var(--wdi-accent)]/60 bg-[var(--wdi-accent)]/8 hover:border-[var(--wdi-accent)] hover:bg-[var(--wdi-accent)]/14 cursor-pointer"
                        : "border-white/10 bg-[#181821]/92 hover:border-[var(--wdi-accent)]/75 hover:bg-[#1e1e29] cursor-grab active:cursor-grabbing"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <WidgetGalleryIconBadge moduleId={entry.id} className="h-7 w-7" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[10.5px] font-bold leading-tight text-white">
                          {label}
                        </div>
                        <div className="mt-0.5 truncate text-[8.5px] leading-tight text-zinc-400">
                          {desc}
                        </div>
                      </div>

                      {isInCurrentPanel ? (
                        <span
                          aria-label={t("modGrid.inCurrentPanelTag")}
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/25 text-[10px] font-bold text-indigo-300"
                        >
                          ✓
                        </span>
                      ) : isInOtherPanel && singletonLoc ? (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onQuickAdd(entry.id);
                          }}
                          className="flex h-5 shrink-0 items-center gap-0.5 rounded-full bg-[var(--wdi-accent)]/22 px-1.5 text-[8px] font-bold text-sky-200 transition hover:bg-[var(--wdi-accent)] hover:text-white cursor-pointer"
                        >
                          <span className="max-w-14 truncate">
                            {t("modGrid.onPanelBadge", {
                              name: singletonLoc.panelTitle,
                            })}
                          </span>
                          <span aria-hidden="true">↙</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onQuickAdd(entry.id);
                          }}
                          aria-label={t("focusLayout.dockItemTitle", { name: label })}
                          title={t("focusLayout.dockItemTitle", { name: label })}
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-[12px] font-bold leading-none text-zinc-200 transition hover:bg-[var(--wdi-accent)] hover:text-white cursor-pointer"
                        >
                          +
                        </button>
                      )}
                    </div>

                    <WidgetGalleryMiniPreview moduleId={entry.id} />

                    <div className="flex items-center justify-between text-[8px] font-semibold leading-none text-zinc-500">
                      <span className="tabular-nums">
                        {entry.defaultColSpan}×{entry.defaultRowSpan}
                      </span>
                      <span className="uppercase tracking-wider">
                        {t(
                          getWidgetGalleryCategory(entry.id) === "media"
                            ? "gallery.catMedia"
                            : getWidgetGalleryCategory(entry.id) === "system"
                            ? "gallery.catSystem"
                            : "gallery.catProductivity"
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (typeof document === "undefined") {
    return node;
  }
  return createPortal(node, document.body);
};
