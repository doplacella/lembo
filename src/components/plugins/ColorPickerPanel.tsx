import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../i18n";
import { EtchedDivider } from "../ui/EtchedDivider";
import {
  CardGearButton,
  DEFAULT_COLORPICKER_CARD_PREFS,
  type ColorPickerCardPrefs,
} from "./utility/utilityCardTypes";
import {
  COLOR_PICKER_FORMAT_KEY,
  COLOR_PICKER_HISTORY_KEY,
  COLOR_PICKER_LAST_KEY,
  ColorCopyFormat,
  DEFAULT_PICKED_HEX,
  evaluateWcagOnWhiteBlack,
  formatColorValue,
  hexToRgb,
  HsvColor,
  hsvToRgb,
  normalizeColorCopyFormat,
  normalizeHexColor,
  pushColorHistory,
  removeColorFromHistory,
  rgbToHex,
  rgbToHsv,
  sanitizeColorHistory,
} from "../../utils/colorPickerCore";

interface PickedColorPayload {
  hex: string;
  r: number;
  g: number;
  b: number;
  screenX: number;
  screenY: number;
}

const HUE_SLIDER_GRADIENT =
  "linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)";

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function loadLastColor(): string {
  try {
    const raw = localStorage.getItem(COLOR_PICKER_LAST_KEY);
    if (raw) {
      const norm = normalizeHexColor(raw);
      if (norm) return norm;
    }
  } catch {
    // Fallback
  }
  return DEFAULT_PICKED_HEX;
}

function loadColorHistory(): string[] {
  try {
    const raw = localStorage.getItem(COLOR_PICKER_HISTORY_KEY);
    if (raw) {
      return sanitizeColorHistory(JSON.parse(raw));
    }
  } catch {
    // Fallback
  }
  return [];
}

function loadLastFormat(): ColorCopyFormat {
  try {
    return normalizeColorCopyFormat(localStorage.getItem(COLOR_PICKER_FORMAT_KEY));
  } catch {
    return "hex";
  }
}

export const ColorPickerPanel: React.FC<{
  colSpan?: number;
  rowSpan?: number;
  onPickingChange?: (picking: boolean) => void;
  defaultFormat?: ColorCopyFormat;
  clearHistorySeq?: number;
  cardPrefs?: ColorPickerCardPrefs;
  editMode?: boolean;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}> = ({
  colSpan,
  rowSpan,
  onPickingChange,
  defaultFormat,
  clearHistorySeq = 0,
  cardPrefs = DEFAULT_COLORPICKER_CARD_PREFS,
  editMode = false,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [activeHex, setActiveHex] = useState<string>(loadLastColor);
  const [hexDraft, setHexDraft] = useState<string>(() => activeHex);
  const [hsv, setHsv] = useState<HsvColor>(() => {
    const rgb = hexToRgb(activeHex) ?? { r: 14, g: 165, b: 233 };
    return rgbToHsv(rgb.r, rgb.g, rgb.b);
  });
  const [history, setHistory] = useState<string[]>(loadColorHistory);
  const [lastFormat, setLastFormat] = useState<ColorCopyFormat>(loadLastFormat);
  const [isPicking, setIsPicking] = useState<boolean>(false);
  const [copiedFormat, setCopiedFormat] = useState<ColorCopyFormat | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isError, setIsError] = useState<boolean>(false);

  const svFieldRef = useRef<HTMLDivElement | null>(null);
  const hueTrackRef = useRef<HTMLDivElement | null>(null);
  const activeDragKindRef = useRef<"sv" | "hue" | null>(null);
  const dragHexRef = useRef<string | null>(null);
  const hsvRef = useRef<HsvColor>(hsv);
  hsvRef.current = hsv;
  const feedbackTimerRef = useRef<number | null>(null);
  const historyRef = useRef<string[]>(history);
  historyRef.current = history;
  const onPickingChangeRef = useRef(onPickingChange);
  onPickingChangeRef.current = onPickingChange;

  useEffect(() => {
    if (defaultFormat) {
      setLastFormat(defaultFormat);
      try {
        localStorage.setItem(COLOR_PICKER_FORMAT_KEY, defaultFormat);
      } catch {
        // Ignore
      }
    }
  }, [defaultFormat]);

  useEffect(() => {
    if (clearHistorySeq > 0) {
      setHistory([]);
      try {
        localStorage.setItem(COLOR_PICKER_HISTORY_KEY, JSON.stringify([]));
      } catch {
        // Ignore
      }
    }
  }, [clearHistorySeq]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      onPickingChangeRef.current?.(false);
    };
  }, []);

  const showStatus = useCallback(
    (msg: string, opts?: { error?: boolean; copied?: ColorCopyFormat | null }) => {
      setStatusMsg(msg);
      setIsError(Boolean(opts?.error));
      setCopiedFormat(opts?.copied ?? null);
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = window.setTimeout(() => {
        feedbackTimerRef.current = null;
        setStatusMsg(null);
        setIsError(false);
        setCopiedFormat(null);
      }, 1900);
    },
    []
  );

  const persistActiveHex = useCallback((hex: string) => {
    setActiveHex(hex);
    setHexDraft(hex);
    try {
      localStorage.setItem(COLOR_PICKER_LAST_KEY, hex);
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const persistHistory = useCallback((next: string[]) => {
    setHistory(next);
    try {
      localStorage.setItem(COLOR_PICKER_HISTORY_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const syncHsvFromHex = useCallback((hex: string) => {
    const rgb = hexToRgb(hex);
    if (!rgb) return;
    const nextHsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
    setHsv((prev) => ({
      h: nextHsv.s === 0 ? prev.h : nextHsv.h,
      s: nextHsv.s,
      v: nextHsv.v,
    }));
  }, []);

  const applyHsvChange = useCallback(
    (next: HsvColor, commitHistory: boolean) => {
      const clamped: HsvColor = {
        h: ((next.h % 360) + 360) % 360,
        s: Math.max(0, Math.min(100, next.s)),
        v: Math.max(0, Math.min(100, next.v)),
      };
      setHsv(clamped);
      hsvRef.current = clamped;
      const rgb = hsvToRgb(clamped.h, clamped.s, clamped.v);
      const nextHex = rgbToHex(rgb.r, rgb.g, rgb.b);
      dragHexRef.current = nextHex;
      persistActiveHex(nextHex);
      if (commitHistory) {
        persistHistory(pushColorHistory(historyRef.current, nextHex));
      }
    },
    [persistActiveHex, persistHistory]
  );

  const updateSvFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = svFieldRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const s = clampUnit((clientX - rect.left) / rect.width) * 100;
      const v = (1 - clampUnit((clientY - rect.top) / rect.height)) * 100;
      applyHsvChange({ h: hsvRef.current.h, s, v }, false);
    },
    [applyHsvChange]
  );

  const updateHueFromPointer = useCallback(
    (clientX: number) => {
      const el = hueTrackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const h = clampUnit((clientX - rect.left) / rect.width) * 359.99;
      applyHsvChange({ h, s: hsvRef.current.s, v: hsvRef.current.v }, false);
    },
    [applyHsvChange]
  );

  const finishDragCommit = useCallback(() => {
    activeDragKindRef.current = null;
    if (dragHexRef.current) {
      persistHistory(pushColorHistory(historyRef.current, dragHexRef.current));
      dragHexRef.current = null;
    }
  }, [persistHistory]);

  const copyFormatted = useCallback(
    async (hex: string, format: ColorCopyFormat, pickedPrefix = false) => {
      const value = formatColorValue(hex, format);
      setLastFormat(format);
      try {
        localStorage.setItem(COLOR_PICKER_FORMAT_KEY, format);
      } catch {
        // Ignore
      }
      try {
        await invoke("copy_color_text", { text: value });
      } catch {
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          showStatus(t("colorPicker.errorGeneric"), { error: true });
          return;
        }
      }
      showStatus(
        t(
          pickedPrefix ? "colorPicker.pickedAndCopied" : "colorPicker.copiedValue",
          { value }
        ),
        { copied: format }
      );
    },
    [showStatus, t]
  );

  const handlePickFromScreen = useCallback(async () => {
    if (isPicking) return;
    setIsPicking(true);
    onPickingChangeRef.current?.(true);
    try {
      const picked = await invoke<PickedColorPayload | null>("pick_screen_color");
      if (!picked) return;
      const norm = normalizeHexColor(picked.hex);
      if (!norm) return;
      persistActiveHex(norm);
      syncHsvFromHex(norm);
      const nextHistory = pushColorHistory(historyRef.current, norm);
      persistHistory(nextHistory);
      await copyFormatted(norm, lastFormat, true);
    } catch (err) {
      showStatus(String(err) || t("colorPicker.errorGeneric"), { error: true });
    } finally {
      setIsPicking(false);
      onPickingChangeRef.current?.(false);
    }
  }, [
    copyFormatted,
    isPicking,
    lastFormat,
    persistActiveHex,
    persistHistory,
    showStatus,
    syncHsvFromHex,
    t,
  ]);

  const commitHexDraft = useCallback(
    (raw: string, saveToHistory: boolean) => {
      const norm = normalizeHexColor(raw);
      if (!norm) {
        setHexDraft(activeHex);
        showStatus(t("colorPicker.hexInvalid"), { error: true });
        return;
      }
      persistActiveHex(norm);
      syncHsvFromHex(norm);
      if (saveToHistory) {
        persistHistory(pushColorHistory(history, norm));
      }
    },
    [activeHex, history, persistActiveHex, persistHistory, showStatus, syncHsvFromHex, t]
  );

  const activeRgb = useMemo(
    () => hexToRgb(activeHex) ?? { r: 14, g: 165, b: 233 },
    [activeHex]
  );
  const wcag = useMemo(() => evaluateWcagOnWhiteBlack(activeRgb), [activeRgb]);
  const badgeText =
    wcag.badge === "AAA"
      ? "AAA"
      : wcag.badge === "AA"
      ? "AA"
      : wcag.badge === "large"
      ? t("colorPicker.wcagLarge")
      : t("colorPicker.wcagLow");

  const pureHueColor = `hsl(${Math.round(hsv.h)}, 100%, 50%)`;
  const gearBtn = !editMode && onOpenSettings && (
    <CardGearButton
      title={t("colorPickerPopover.title")}
      hoverGroupClass="group-hover/colorpicker:opacity-100"
      onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
    />
  );

  const wcagBadgeCls =
    wcag.badge === "AAA" || wcag.badge === "AA"
      ? "bg-emerald-500/18 text-emerald-700 dark:text-emerald-300"
      : wcag.badge === "large"
      ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
      : "bg-rose-500/18 text-rose-700 dark:text-rose-300";

  if (colSpan === 1 && rowSpan === 1) {
    return (
      <div
        ref={rootRef}
        className="group/colorpicker relative flex h-full w-full flex-col items-center justify-between p-1.5 pt-2.5"
      >
        {gearBtn}
        <div className="grid w-full flex-1 grid-cols-2 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void copyFormatted(activeHex, "hex")}
            title={t("colorPicker.previewCopyTitle", { hex: activeHex })}
            aria-label={t("colorPicker.previewCopyTitle", { hex: activeHex })}
            style={{ backgroundColor: activeHex, color: wcag.bestText }}
            className="flex h-[48px] w-full items-center justify-center rounded-xl text-[11px] font-extrabold shadow-sm ring-1 ring-inset ring-white/22 transition hover:scale-[1.03] active:scale-95 cursor-pointer"
          >
            Aa
          </button>
          <button
            type="button"
            disabled={isPicking}
            onClick={() => void handlePickFromScreen()}
            title={t("colorPicker.eyedropperTitle")}
            aria-label={t("colorPicker.eyedropper")}
            className="wdi-accent-soft wdi-accent-soft-hover flex h-[48px] w-full items-center justify-center rounded-xl transition hover:scale-[1.03] active:scale-95 disabled:opacity-60 cursor-pointer"
          >
            <svg
              className="wdi-accent-icon h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
            >
              <path d="m2 22 1-1h3l9-9" />
              <path d="M3 21v-3l9-9" />
              <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" />
            </svg>
          </button>
        </div>
        <div className="mt-1 flex w-full items-center justify-between gap-1 font-mono leading-none">
          <span className="truncate text-[8px] font-extrabold uppercase">{activeHex}</span>
          {cardPrefs.showWcagBadge && (
            <span className={`shrink-0 rounded px-1 py-px text-[6.5px] font-bold ${wcagBadgeCls}`}>
              {badgeText}
            </span>
          )}
        </div>
      </div>
    );
  }

  if (colSpan === 2 && rowSpan === 1) {
    return (
      <div
        ref={rootRef}
        className="group/colorpicker relative flex h-full w-full items-stretch gap-2 p-2"
      >
        {gearBtn}
        <div className="flex w-[46px] shrink-0 flex-col gap-1">
          <button
            type="button"
            onClick={() => void copyFormatted(activeHex, "hex")}
            title={t("colorPicker.previewCopyTitle", { hex: activeHex })}
            style={{ backgroundColor: activeHex, color: wcag.bestText }}
            className="flex h-[36px] w-full items-center justify-center rounded-lg text-[11px] font-extrabold shadow-sm ring-1 ring-inset ring-white/20 cursor-pointer"
          >
            Aa
          </button>
          <button
            type="button"
            disabled={isPicking}
            onClick={() => void handlePickFromScreen()}
            title={t("colorPicker.eyedropperTitle")}
            aria-label={t("colorPicker.eyedropper")}
            className="wdi-accent-soft wdi-accent-soft-hover flex h-[36px] w-full items-center justify-center rounded-lg transition active:scale-95 disabled:opacity-60 cursor-pointer"
          >
            <svg
              className="wdi-accent-icon h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
            >
              <path d="m2 22 1-1h3l9-9" />
              <path d="M3 21v-3l9-9" />
              <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" />
            </svg>
          </button>
        </div>

        <div className={`flex min-w-0 flex-1 flex-col justify-between ${onOpenSettings ? "pr-4" : ""}`}>
          <div className="flex items-center gap-1">
            <input
              type="text"
              value={hexDraft}
              maxLength={7}
              spellCheck={false}
              aria-label={t("colorPicker.hexInputAria")}
              onChange={(e) => {
                const val = e.target.value;
                setHexDraft(val);
                const norm = normalizeHexColor(val);
                if (norm && val.trim().replace(/^#/, "").length === 6) {
                  persistActiveHex(norm);
                  syncHsvFromHex(norm);
                }
              }}
              onBlur={() => commitHexDraft(hexDraft, true)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitHexDraft(hexDraft, true);
                } else if (e.key === "Escape") {
                  setHexDraft(activeHex);
                }
              }}
              className="min-w-0 flex-1 rounded-md border border-black/10 bg-black/4 px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase outline-none focus:border-[var(--wdi-accent)] dark:border-white/12 dark:bg-white/6"
            />
            {cardPrefs.showWcagBadge && (
              <span className={`shrink-0 rounded px-1 py-px text-[7.5px] font-bold ${wcagBadgeCls}`}>
                {badgeText}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1">
            {(["hex", "rgb", "hsl"] as ColorCopyFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => void copyFormatted(activeHex, fmt)}
                title={t("colorPicker.copyFormatTitle", { value: formatColorValue(activeHex, fmt) })}
                className={`rounded-md py-0.5 text-[8.5px] font-bold uppercase transition cursor-pointer ${
                  copiedFormat === fmt
                    ? "bg-emerald-500 text-white"
                    : lastFormat === fmt
                    ? "wdi-accent-chip"
                    : "bg-black/6 opacity-80 hover:opacity-100 dark:bg-white/10"
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <div
            ref={hueTrackRef}
            data-no-panel-swipe="true"
            role="slider"
            tabIndex={0}
            aria-label={t("colorPicker.hueAria")}
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={Math.round(hsv.h)}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.stopPropagation();
              activeDragKindRef.current = "hue";
              e.currentTarget.setPointerCapture(e.pointerId);
              const r = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
              const nextHsv = { ...hsvRef.current, h: ratio * 360 };
              const rgb = hsvToRgb(nextHsv.h, nextHsv.s, nextHsv.v);
              const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
              dragHexRef.current = hex;
              setHsv(nextHsv);
              persistActiveHex(hex);
            }}
            onPointerMove={(e) => {
              if (activeDragKindRef.current !== "hue") return;
              const r = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
              const nextHsv = { ...hsvRef.current, h: ratio * 360 };
              const rgb = hsvToRgb(nextHsv.h, nextHsv.s, nextHsv.v);
              const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
              dragHexRef.current = hex;
              setHsv(nextHsv);
              persistActiveHex(hex);
            }}
            onPointerUp={(e) => {
              if (activeDragKindRef.current !== "hue") return;
              activeDragKindRef.current = null;
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              if (dragHexRef.current) {
                persistHistory(pushColorHistory(historyRef.current, dragHexRef.current));
                dragHexRef.current = null;
              }
            }}
            style={{
              backgroundImage:
                "linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)",
            }}
            className="relative h-3 w-full select-none touch-none rounded-full ring-1 ring-inset ring-black/18 cursor-ew-resize"
          >
            <span
              aria-hidden="true"
              style={{ left: `${(hsv.h / 360) * 100}%`, backgroundColor: pureHueColor }}
              className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
            />
          </div>
        </div>
      </div>
    );
  }

  const isCompact2x2 = colSpan === 2 && rowSpan === 2;

  return (
    <div
      ref={rootRef}
      className={`group/colorpicker relative flex min-w-0 flex-col justify-between ${
        isCompact2x2 ? "h-full gap-1 p-2" : onOpenSettings ? "gap-1.5 p-2" : "gap-1.5"
      }`}
    >
      {!editMode && onOpenSettings && (
        <CardGearButton
          title={t("colorPickerPopover.title")}
          hoverGroupClass="group-hover/colorpicker:opacity-100"
          onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
        />
      )}
      {/* Intestazione compatta: Swatch + HEX/WCAG + Contagocce */}
      <div className={`flex items-center gap-1.5 ${onOpenSettings ? "pr-5" : ""}`}>
        <button
          type="button"
          onClick={() => void copyFormatted(activeHex, "hex")}
          title={t("colorPicker.previewCopyTitle", { hex: activeHex })}
          aria-label={t("colorPicker.previewCopyTitle", { hex: activeHex })}
          style={{
            backgroundColor: activeHex,
            color: wcag.bestText,
          }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[9.5px] font-extrabold shadow-sm ring-1 ring-inset ring-black/15 transition hover:scale-105 active:scale-95 dark:ring-white/20 cursor-pointer"
        >
          Aa
        </button>

        <div className="min-w-0 flex-1 space-y-0.5">
          <input
            type="text"
            value={hexDraft}
            maxLength={7}
            spellCheck={false}
            aria-label={t("colorPicker.hexInputAria")}
            onChange={(e) => {
              const val = e.target.value;
              setHexDraft(val);
              const norm = normalizeHexColor(val);
              if (norm && val.trim().replace(/^#/, "").length === 6) {
                persistActiveHex(norm);
                syncHsvFromHex(norm);
              }
            }}
            onBlur={() => commitHexDraft(hexDraft, true)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitHexDraft(hexDraft, true);
              } else if (e.key === "Escape") {
                setHexDraft(activeHex);
              }
            }}
            className="w-full min-w-0 rounded-lg border border-black/10 bg-black/4 px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wide outline-none focus:border-[var(--wdi-accent)] dark:border-white/12 dark:bg-white/6"
          />
          {cardPrefs.showWcagBadge && (
          <div
            title={t("colorPicker.wcagTitle", {
              white: wcag.onWhite.toFixed(1),
              black: wcag.onBlack.toFixed(1),
            })}
            className="flex items-center justify-between gap-1 text-[9.5px] leading-none tabular-nums"
          >
            <span className="truncate opacity-65">
              {wcag.bestRatio.toFixed(1)}:1
            </span>
            <span
              className={`shrink-0 rounded px-1 py-px text-[9px] font-bold leading-tight ${
                wcag.badge === "low"
                  ? "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                  : wcag.badge === "large"
                  ? "bg-amber-500/18 text-amber-700 dark:text-amber-300"
                  : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              }`}
            >
              {badgeText}
            </span>
          </div>
          )}
        </div>

        <button
          type="button"
          disabled={isPicking}
          onClick={() => void handlePickFromScreen()}
          title={t("colorPicker.eyedropperTitle")}
          aria-label={t("colorPicker.eyedropper")}
          className="wdi-accent-soft wdi-accent-soft-hover flex h-8 shrink-0 items-center justify-center gap-1 rounded-xl px-1.5 text-[9.5px] font-bold transition active:scale-96 disabled:opacity-65 cursor-pointer"
        >
          <svg
            className="wdi-accent-icon h-3.5 w-3.5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
          >
            <path d="m2 22 1-1h3l9-9" />
            <path d="M3 21v-3l9-9" />
            <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" />
          </svg>
          <span className="max-w-[54px] truncate wdi-accent-text">
            {isPicking ? t("colorPicker.pickingShort") : t("colorPicker.eyedropper")}
          </span>
        </button>
      </div>

      {/* Mini-Studio: Campo 2D Saturazione / Luminosità (SV) */}
      <div
        ref={svFieldRef}
        data-no-panel-swipe="true"
        role="slider"
        tabIndex={0}
        aria-label={t("colorPicker.svFieldAria")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.s)}
        title={t("colorPicker.svFieldTitle")}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          e.currentTarget.focus();
          e.currentTarget.setPointerCapture(e.pointerId);
          activeDragKindRef.current = "sv";
          updateSvFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activeDragKindRef.current !== "sv") return;
          e.stopPropagation();
          updateSvFromPointer(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activeDragKindRef.current !== "sv") return;
          e.stopPropagation();
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          finishDragCommit();
        }}
        onPointerCancel={() => {
          if (activeDragKindRef.current === "sv") {
            finishDragCommit();
          }
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 1;
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            e.stopPropagation();
            applyHsvChange({ ...hsvRef.current, s: hsvRef.current.s - step }, false);
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            e.stopPropagation();
            applyHsvChange({ ...hsvRef.current, s: hsvRef.current.s + step }, false);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            e.stopPropagation();
            applyHsvChange({ ...hsvRef.current, v: hsvRef.current.v + step }, false);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            e.stopPropagation();
            applyHsvChange({ ...hsvRef.current, v: hsvRef.current.v - step }, false);
          } else if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            persistHistory(pushColorHistory(historyRef.current, activeHex));
          }
        }}
        style={{
          backgroundColor: pureHueColor,
          backgroundImage:
            "linear-gradient(to top, #000000, rgba(0, 0, 0, 0)), linear-gradient(to right, #ffffff, rgba(255, 255, 255, 0))",
        }}
        className={`relative w-full select-none touch-none overflow-hidden rounded-xl ${isCompact2x2 ? "h-[54px]" : "h-[84px]"} ring-1 ring-inset ring-black/15 outline-none focus-visible:ring-2 focus-visible:ring-[var(--wdi-accent)] dark:ring-white/18 cursor-crosshair`}
      >
        <span
          aria-hidden="true"
          style={{
            left: `${hsv.s}%`,
            top: `${100 - hsv.v}%`,
            backgroundColor: activeHex,
          }}
          className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.55),0_2px_4px_rgba(0,0,0,0.4)]"
        />
      </div>

      {/* Mini-Studio: Slider Tonalità (Hue) */}
      <div
        ref={hueTrackRef}
        data-no-panel-swipe="true"
        role="slider"
        tabIndex={0}
        aria-label={t("colorPicker.hueAria")}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          e.currentTarget.focus();
          e.currentTarget.setPointerCapture(e.pointerId);
          activeDragKindRef.current = "hue";
          updateHueFromPointer(e.clientX);
        }}
        onPointerMove={(e) => {
          if (activeDragKindRef.current !== "hue") return;
          e.stopPropagation();
          updateHueFromPointer(e.clientX);
        }}
        onPointerUp={(e) => {
          if (activeDragKindRef.current !== "hue") return;
          e.stopPropagation();
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          finishDragCommit();
        }}
        onPointerCancel={() => {
          if (activeDragKindRef.current === "hue") {
            finishDragCommit();
          }
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 1;
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            e.stopPropagation();
            applyHsvChange({ ...hsvRef.current, h: hsvRef.current.h - step }, false);
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            e.stopPropagation();
            applyHsvChange({ ...hsvRef.current, h: hsvRef.current.h + step }, false);
          } else if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            persistHistory(pushColorHistory(historyRef.current, activeHex));
          }
        }}
        style={{ backgroundImage: HUE_SLIDER_GRADIENT }}
        className="relative h-3 w-full select-none touch-none rounded-full ring-1 ring-inset ring-black/18 outline-none focus-visible:ring-2 focus-visible:ring-[var(--wdi-accent)] dark:ring-white/20 cursor-pointer"
      >
        <span
          aria-hidden="true"
          style={{
            left: `${(hsv.h / 360) * 100}%`,
            backgroundColor: pureHueColor,
          }}
          className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.45),0_1px_3px_rgba(0,0,0,0.45)]"
        />
      </div>

      {/* Copia rapida HEX / RGB / HSL */}
      <div className="grid grid-cols-3 gap-1">
        {(["hex", "rgb", "hsl"] as ColorCopyFormat[]).map((fmt) => {
          const val = formatColorValue(activeHex, fmt);
          const isCopied = copiedFormat === fmt;
          const isActiveFmt = lastFormat === fmt;
          return (
            <button
              key={fmt}
              type="button"
              onClick={() => void copyFormatted(activeHex, fmt)}
              title={t("colorPicker.copyFormatTitle", { value: val })}
              className={`rounded-lg py-0.5 text-[10px] font-bold uppercase tracking-wide transition active:scale-96 cursor-pointer ${
                isCopied
                  ? "bg-emerald-500 text-white"
                  : isActiveFmt
                  ? "wdi-accent-chip wdi-accent-chip-hover"
                  : "bg-black/5 opacity-80 hover:bg-black/10 hover:opacity-100 dark:bg-white/8 dark:hover:bg-white/14"
              }`}
            >
              {fmt}
            </button>
          );
        })}
      </div>

      {/* Riga stato / anteprima valore selezionato (altezza fissa anti-jump) */}
      <div
        role="status"
        className={`truncate rounded-md px-1.5 py-0.5 text-center font-mono text-[9.5px] leading-tight ${
          statusMsg
            ? isError
              ? "bg-rose-500/12 text-rose-600 dark:text-rose-300"
              : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
            : "bg-black/4 opacity-70 dark:bg-white/6"
        }`}
        title={statusMsg ?? formatColorValue(activeHex, lastFormat)}
      >
        {statusMsg ?? formatColorValue(activeHex, lastFormat)}
      </div>

      {cardPrefs.showRecentRow && (
      <>
      {!isCompact2x2 && <EtchedDivider />}

      {/* Colori recenti */}
      <div className="space-y-0.5">
        {!isCompact2x2 && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider leading-none opacity-60">
            {t("colorPicker.recent")}
          </span>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => persistHistory([])}
              title={t("colorPicker.clearRecent")}
              aria-label={t("colorPicker.clearRecent")}
              className="rounded px-1 text-[10px] font-semibold leading-none opacity-55 transition hover:bg-black/6 hover:opacity-100 dark:hover:bg-white/10 cursor-pointer"
            >
              {t("common.clear")}
            </button>
          )}
        </div>
        )}

        {history.length === 0 ? (
          <div className="flex h-5 items-center justify-center rounded-md bg-black/4 px-2 text-center text-[9.5px] opacity-55 dark:bg-white/5">
            {t("colorPicker.recentEmpty")}
          </div>
        ) : (
          <div className={`grid gap-1 ${onOpenSettings ? "grid-cols-6" : "grid-cols-12"}`}>
            {(isCompact2x2 ? history.slice(0, 6) : history).map((hex) => {
              const isSelected = hex === activeHex;
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    persistActiveHex(hex);
                    syncHsvFromHex(hex);
                  }}
                  onDoubleClick={() => void copyFormatted(hex, lastFormat)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    persistHistory(removeColorFromHistory(history, hex));
                  }}
                  title={t("colorPicker.swatchTitle", { hex })}
                  aria-label={hex}
                  style={{ backgroundColor: hex }}
                  className={`h-5 w-full rounded-md shadow-xs transition hover:scale-105 cursor-pointer ${
                    isSelected
                      ? "ring-2 ring-[var(--wdi-accent)] ring-offset-1 ring-offset-white dark:ring-offset-zinc-900"
                      : "ring-1 ring-inset ring-black/15 dark:ring-white/18"
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
};
