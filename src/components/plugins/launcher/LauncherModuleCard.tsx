import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../../i18n";
import { useLauncherIcons } from "../../../hooks/useLauncherIcons";
import { playMagneticSnapTick } from "../../../hooks/usePanelLayoutState";
import type { CustomLauncherItem, SuggestedLauncherApp } from "../../../types/plugins";
import {
  CardGearButton,
  DEFAULT_LAUNCHER_CARD_PREFS,
  type LauncherCardPrefs,
} from "../utility/utilityCardTypes";

export interface LauncherModuleCardProps {
  colSpan: number;
  rowSpan: number;
  items?: CustomLauncherItem[];
  editMode?: boolean;
  cardPrefs?: LauncherCardPrefs;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
  onLaunch?: (targetPath: string) => void;
}

function modIndex(idx: number, len: number): number {
  if (len <= 0) return 0;
  return ((idx % len) + len) % len;
}

const WHEEL_ICON_PX = 44;
const WHEEL_PITCH_PX = 50;

export const LauncherModuleCard: React.FC<LauncherModuleCardProps> = ({
  colSpan,
  items,
  editMode = false,
  cardPrefs = DEFAULT_LAUNCHER_CARD_PREFS,
  onOpenSettings,
  onLaunch,
}) => {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [suggested, setSuggested] = useState<CustomLauncherItem[]>([]);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [windowStart, setWindowStart] = useState<number>(0);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const [dragOffsetPx, setDragOffsetPx] = useState<number>(0);
  const draggingRef = useRef<{
    startX: number;
    startIdx: number;
    moved: boolean;
  } | null>(null);
  const lastSnapRef = useRef<number>(0);
  const wheelAccumRef = useRef<number>(0);

  const hasCustom = Boolean(items && items.length > 0);

  useEffect(() => {
    if (hasCustom || !cardPrefs.showSuggestedFallback) return;
    let alive = true;
    invoke<SuggestedLauncherApp[]>("list_suggested_launcher_apps")
      .then((res) => {
        if (!alive || !Array.isArray(res)) return;
        setSuggested(
          res.slice(0, 12).map((app) => ({
            id: app.id,
            label: app.label,
            path: app.path,
            kind: app.kind,
          }))
        );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [hasCustom, cardPrefs.showSuggestedFallback]);

  const effectiveItems = useMemo(
    () => (hasCustom ? items ?? [] : cardPrefs.showSuggestedFallback ? suggested : []),
    [hasCustom, items, cardPrefs.showSuggestedFallback, suggested]
  );

  const iconPaths = useMemo(
    () => effectiveItems.map((it) => it.path),
    [effectiveItems]
  );
  const iconsMap = useLauncherIcons(iconPaths);

  const triggerLaunch = useCallback(
    (path: string) => {
      if (editMode) return;
      if (onLaunch) {
        onLaunch(path);
        return;
      }
      invoke("launch_custom_target", { targetPath: path }).catch(console.error);
    },
    [editMode, onLaunch]
  );

  const safeIdx = modIndex(activeIdx, effectiveItems.length);
  const stepCarousel = useCallback(
    (delta: number) => {
      if (effectiveItems.length <= 1) return;
      setActiveIdx((prev) => modIndex(prev + delta, effectiveItems.length));
      if (cardPrefs.enableScrollTick) playMagneticSnapTick();
    },
    [effectiveItems.length, cardPrefs.enableScrollTick]
  );

  const gearBtn = !editMode && onOpenSettings && (
    <CardGearButton
      title={t("launcherPopover.title")}
      hoverGroupClass="group-hover/launcher:opacity-100"
      onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
    />
  );

  if (effectiveItems.length === 0) {
    return (
      <div
        ref={rootRef}
        className="group/launcher relative flex h-full w-full flex-col items-center justify-center rounded-2xl p-2 text-center"
      >
        {gearBtn}
        <span className="text-[9px] font-semibold opacity-60">
          {t("dashboard.noLauncherItems")}
        </span>
      </div>
    );
  }

  // 1x1 (96x96 px): 1 icona completa (44 px) + 2 parziali ai lati (pitch 50 px), piatto orizzontale
  if (colSpan === 1) {
    const activeItem = effectiveItems[safeIdx];
    const renderWheelTile = (rel: -1 | 0 | 1) => {
      const idx = modIndex(safeIdx + rel, effectiveItems.length);
      const item = effectiveItems[idx];
      const iconUrl = iconsMap[item.path];
      const tx = rel * WHEEL_PITCH_PX + dragOffsetPx;
      const isCenter = rel === 0;
      return (
        <button
          key={`${item.id}-${rel}`}
          type="button"
          draggable={false}
          tabIndex={isCenter ? 0 : -1}
          title={item.label}
          aria-label={item.label}
          onClick={(e) => {
            e.stopPropagation();
            if (draggingRef.current?.moved) return;
            if (isCenter) {
              triggerLaunch(item.path);
            } else {
              stepCarousel(rel);
            }
          }}
          style={{
            width: WHEEL_ICON_PX,
            height: WHEEL_ICON_PX,
            transform: `translate(${tx}px, -50%)`,
            opacity: isCenter ? 1 : 0.48,
            zIndex: isCenter ? 20 : 10,
          }}
          className="absolute left-1/2 top-1/2 -ml-[22px] flex items-center justify-center rounded-xl border border-black/12 bg-white/95 shadow-sm transition-[opacity,box-shadow] duration-150 dark:border-white/14 dark:bg-zinc-900 cursor-pointer"
        >
          {iconUrl ? (
            <img
              src={iconUrl}
              alt=""
              draggable={false}
              className="h-7 w-7 shrink-0 object-contain"
            />
          ) : (
            <span className="text-[11px] font-extrabold uppercase opacity-80">
              {item.label.slice(0, 2)}
            </span>
          )}
        </button>
      );
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 || editMode) return;
      draggingRef.current = { startX: e.clientX, startIdx: safeIdx, moved: false };
      lastSnapRef.current = safeIdx;

      const onMove = (ev: PointerEvent) => {
        const drag = draggingRef.current;
        if (!drag) return;
        const dx = ev.clientX - drag.startX;
        if (Math.abs(dx) > 4) drag.moved = true;
        const steps = Math.round(-dx / WHEEL_PITCH_PX);
        const remainder = dx + steps * WHEEL_PITCH_PX;
        setDragOffsetPx(Math.max(-28, Math.min(28, remainder)));
        const nextIdx = modIndex(drag.startIdx + steps, effectiveItems.length);
        if (nextIdx !== lastSnapRef.current) {
          lastSnapRef.current = nextIdx;
          setActiveIdx(nextIdx);
          if (cardPrefs.enableScrollTick) playMagneticSnapTick();
        }
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        setDragOffsetPx(0);
        window.setTimeout(() => {
          draggingRef.current = null;
        }, 0);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    };

    const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
      if (effectiveItems.length <= 1) return;
      const primary = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      wheelAccumRef.current += primary;
      if (Math.abs(wheelAccumRef.current) >= 24) {
        stepCarousel(wheelAccumRef.current > 0 ? 1 : -1);
        wheelAccumRef.current = 0;
      }
    };

    return (
      <div
        ref={rootRef}
        role="region"
        aria-label={t("modGrid.launcherTitle")}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") stepCarousel(1);
          else if (e.key === "ArrowLeft") stepCarousel(-1);
          else if (e.key === "Enter" || e.key === " ") triggerLaunch(activeItem.path);
        }}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        title={t("launcher.dragHint")}
        className="group/launcher relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-2xl py-2 select-none touch-none"
      >
        {gearBtn}
        <div className="relative h-[56px] w-full overflow-hidden">
          {effectiveItems.length > 1 && renderWheelTile(-1)}
          {renderWheelTile(0)}
          {effectiveItems.length > 1 && renderWheelTile(1)}
        </div>
        {cardPrefs.showActiveLabel && (
          <span className="mt-0.5 max-w-full truncate px-1.5 text-[8px] font-bold leading-none opacity-75">
            {activeItem.label}
          </span>
        )}
      </div>
    );
  }

  // 2x1: 5 icone (25 px, gap 4 px => 141 px <= 142 px) + frecce ‹ / ›
  // 3x1: 7 icone (30 px, gap 4 px => 234 px <= 244 px) + frecce ‹ / ›
  const visibleCount = colSpan >= 3 ? 7 : 5;
  const tilePx = colSpan >= 3 ? 30 : 25;
  const imgPx = colSpan >= 3 ? 20 : 16;
  const canScroll = effectiveItems.length > visibleCount;
  const maxStart = Math.max(0, effectiveItems.length - visibleCount);
  const clampedStart = Math.min(windowStart, maxStart);
  const visibleItems = effectiveItems.slice(clampedStart, clampedStart + visibleCount);
  const activeFooter = hoveredLabel ?? visibleItems[0]?.label ?? "";

  const shiftRow = (delta: -1 | 1) => {
    if (!canScroll) return;
    setWindowStart((prev) => {
      const next = Math.max(0, Math.min(maxStart, prev + delta));
      if (next !== prev && cardPrefs.enableScrollTick) playMagneticSnapTick();
      return next;
    });
  };

  return (
    <div
      ref={rootRef}
      role="region"
      aria-label={t("modGrid.launcherTitle")}
      onWheel={(e) => {
        if (!canScroll) return;
        const primary = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (Math.abs(primary) >= 20) {
          shiftRow(primary > 0 ? 1 : -1);
        }
      }}
      className="group/launcher relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl px-1.5 py-2"
    >
      {gearBtn}
      <div className="flex flex-1 items-center justify-between gap-0.5">
        <button
          type="button"
          disabled={!canScroll || clampedStart === 0}
          onClick={() => shiftRow(-1)}
          aria-label={t("dashboard.prevAria")}
          className="flex h-[42px] w-[20px] shrink-0 items-center justify-center rounded-lg bg-black/6 text-[13px] font-bold transition hover:bg-black/14 disabled:opacity-25 dark:bg-white/8 dark:hover:bg-white/16 cursor-pointer"
        >
          ‹
        </button>

        <div className="flex min-w-0 flex-1 items-center justify-center gap-1">
          {visibleItems.map((item) => {
            const iconUrl = iconsMap[item.path];
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-label={item.label}
                onMouseEnter={() => setHoveredLabel(item.label)}
                onMouseLeave={() => setHoveredLabel(null)}
                onFocus={() => setHoveredLabel(item.label)}
                onBlur={() => setHoveredLabel(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  triggerLaunch(item.path);
                }}
                style={{ width: tilePx, height: tilePx }}
                className="flex shrink-0 items-center justify-center rounded-lg border border-black/10 bg-white/95 shadow-xs transition-transform duration-150 hover:scale-108 dark:border-white/14 dark:bg-zinc-900 cursor-pointer"
              >
                {iconUrl ? (
                  <img
                    src={iconUrl}
                    alt=""
                    draggable={false}
                    style={{ width: imgPx, height: imgPx }}
                    className="shrink-0 object-contain"
                  />
                ) : (
                  <span className="text-[8.5px] font-bold uppercase opacity-75">
                    {item.label.slice(0, 2)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!canScroll || clampedStart >= maxStart}
          onClick={() => shiftRow(1)}
          aria-label={t("dashboard.nextAria")}
          className="flex h-[42px] w-[20px] shrink-0 items-center justify-center rounded-lg bg-black/6 text-[13px] font-bold transition hover:bg-black/14 disabled:opacity-25 dark:bg-white/8 dark:hover:bg-white/16 cursor-pointer"
        >
          ›
        </button>
      </div>

      {cardPrefs.showActiveLabel && (
        <div className="flex items-center justify-center gap-1 pt-0.5 text-[8px] font-semibold leading-none opacity-70">
          <span className="truncate">{activeFooter}</span>
          {!hasCustom && (
            <span className="shrink-0 rounded bg-black/8 px-1 py-px text-[6.5px] font-bold uppercase dark:bg-white/10">
              {t("launcher.suggestedBadge")}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
