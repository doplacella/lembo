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

const FALLBACK_BG = [
  "linear-gradient(145deg, #f8fafc 0%, #e2e8f0 100%)",
  "linear-gradient(145deg, #fde047 0%, #f59e0b 100%)",
  "linear-gradient(145deg, #fb7185 0%, #e11d48 100%)",
  "linear-gradient(145deg, #38bdf8 0%, #2563eb 100%)",
  "linear-gradient(145deg, #4ade80 0%, #16a34a 100%)",
  "linear-gradient(145deg, #3f3f46 0%, #18181b 100%)",
] as const;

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

  // Mazzo orizzontale piatto sovrapposto con ombre direzionali e sfumatura laterale:
  // 1x1 -> 3 icone visibili, 2x1 -> 5 icone visibili, 3x1 -> 7 icone visibili.
  const visibleCount = colSpan >= 3 ? 7 : colSpan === 2 ? 5 : 3;
  const half = Math.floor(visibleCount / 2);
  const iconPx = colSpan >= 3 ? 50 : colSpan === 2 ? 48 : 46;
  const imgPx = colSpan >= 3 ? 30 : 28;
  const pitchPx = colSpan >= 3 ? 38 : colSpan === 2 ? 35 : 28;
  const radiusPx = colSpan >= 3 ? 13 : 12;

  const relSlots: number[] = [];
  if (effectiveItems.length === 1) {
    relSlots.push(0);
  } else {
    for (let r = -half; r <= half; r++) {
      relSlots.push(r);
    }
  }

  const activeItem = effectiveItems[safeIdx];

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || editMode || effectiveItems.length <= 1) return;
    draggingRef.current = { startX: e.clientX, startIdx: safeIdx, moved: false };
    lastSnapRef.current = safeIdx;

    const onMove = (ev: PointerEvent) => {
      const drag = draggingRef.current;
      if (!drag) return;
      if (ev.buttons === 0) {
        onUp();
        return;
      }
      const dx = ev.clientX - drag.startX;
      if (Math.abs(dx) > 4) drag.moved = true;
      const steps = Math.round(-dx / pitchPx);
      const remainder = dx + steps * pitchPx;
      setDragOffsetPx(Math.max(-pitchPx * 0.75, Math.min(pitchPx * 0.75, remainder)));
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

  const maskGradient =
    colSpan === 1
      ? "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.52) 15%, #000 32%, #000 68%, rgba(0,0,0,0.52) 85%, transparent 100%)"
      : "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.42) 8%, rgba(0,0,0,0.88) 20%, #000 30%, #000 70%, rgba(0,0,0,0.88) 80%, rgba(0,0,0,0.42) 92%, transparent 100%)";

  return (
    <div
      ref={rootRef}
      data-no-panel-swipe="true"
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
      className="group/launcher relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-2xl px-1 py-1.5 select-none touch-none"
    >
      {gearBtn}

      {/* Track mazzo orizzontale piatto con ombre e sfumatura laterale */}
      <div
        style={{
          maskImage: maskGradient,
          WebkitMaskImage: maskGradient,
        }}
        className="relative flex w-full flex-1 items-center justify-center overflow-hidden"
      >
        {relSlots.map((rel) => {
          const idx = modIndex(safeIdx + rel, effectiveItems.length);
          const item = effectiveItems[idx];
          const iconUrl = iconsMap[item.path];
          const dist = Math.abs(rel);
          const ratio = half > 0 ? dist / half : 0;
          const isCenter = rel === 0;
          const tx = rel * pitchPx + dragOffsetPx;
          // Progressivo oscuramento e sfumatura ai lati, zero curvatura verticale
          const brightness = isCenter ? 1 : Math.max(0.38, 0.9 - ratio * 0.48);
          const opacity = isCenter ? 1 : Math.max(0.4, 0.96 - ratio * 0.46);
          const zIndex = 40 - dist * 8;
          const shadow = isCenter
            ? "0 8px 18px rgba(0,0,0,0.52), 0 2px 6px rgba(0,0,0,0.34)"
            : rel < 0
            ? "-5px 5px 14px rgba(0,0,0,0.52), 3px 0 10px rgba(0,0,0,0.34)"
            : "5px 5px 14px rgba(0,0,0,0.52), -3px 0 10px rgba(0,0,0,0.34)";

          return (
            <button
              key={`${rel}-${item.id}`}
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
                width: iconPx,
                height: iconPx,
                marginLeft: -iconPx / 2,
                marginTop: -iconPx / 2,
                borderRadius: radiusPx,
                transform: `translate3d(${tx}px, 0, 0)`,
                opacity,
                filter: `brightness(${brightness.toFixed(2)})`,
                zIndex,
                boxShadow: shadow,
                background: iconUrl ? undefined : FALLBACK_BG[idx % FALLBACK_BG.length],
              }}
              className={`absolute left-1/2 top-1/2 flex items-center justify-center border transition-[opacity,filter,box-shadow] duration-150 cursor-pointer ${
                iconUrl
                  ? "border-black/10 bg-white/95 dark:border-white/15 dark:bg-zinc-900"
                  : "border-white/18 text-white"
              }`}
            >
              {iconUrl ? (
                <img
                  src={iconUrl}
                  alt=""
                  draggable={false}
                  style={{ width: imgPx, height: imgPx }}
                  className="shrink-0 object-contain drop-shadow-sm"
                />
              ) : (
                <span className="text-[11px] font-extrabold uppercase drop-shadow-sm">
                  {item.label.slice(0, 2)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {cardPrefs.showActiveLabel && (
        <div className="flex w-full items-center justify-center gap-1 pt-0.5 text-[8px] font-bold leading-none opacity-75">
          <span className="truncate px-1">{activeItem.label}</span>
          {!hasCustom && (
            <span className="shrink-0 rounded bg-black/8 px-1 py-px text-[6px] font-bold uppercase dark:bg-white/10">
              {t("launcher.suggestedBadge")}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
