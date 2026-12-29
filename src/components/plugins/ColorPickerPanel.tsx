import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../i18n";
import { EtchedDivider } from "../ui/EtchedDivider";
import {
  COLOR_PICKER_FORMAT_KEY,
  COLOR_PICKER_HISTORY_KEY,
  COLOR_PICKER_LAST_KEY,
  ColorCopyFormat,
  DEFAULT_PICKED_HEX,
  evaluateWcagOnWhiteBlack,
  formatColorValue,
  hexToRgb,
  normalizeColorCopyFormat,
  normalizeHexColor,
  pushColorHistory,
  removeColorFromHistory,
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
  onPickingChange?: (picking: boolean) => void;
}> = ({ onPickingChange }) => {
  const { t } = useI18n();
  const [activeHex, setActiveHex] = useState<string>(loadLastColor);
  const [hexDraft, setHexDraft] = useState<string>(loadLastColor);
  const [history, setHistory] = useState<string[]>(loadColorHistory);
  const [lastFormat, setLastFormat] = useState<ColorCopyFormat>(loadLastFormat);
  const [isPicking, setIsPicking] = useState<boolean>(false);
  const [copiedFormat, setCopiedFormat] = useState<ColorCopyFormat | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isError, setIsError] = useState<boolean>(false);

  const feedbackTimerRef = useRef<number | null>(null);
  const historyRef = useRef<string[]>(history);
  historyRef.current = history;
  const onPickingChangeRef = useRef(onPickingChange);
  onPickingChangeRef.current = onPickingChange;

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
      const nextHistory = pushColorHistory(historyRef.current, norm);
      persistHistory(nextHistory);
      await copyFormatted(norm, lastFormat, true);
    } catch (err) {
      showStatus(String(err) || t("colorPicker.errorGeneric"), { error: true });
    } finally {
      setIsPicking(false);
      onPickingChangeRef.current?.(false);
    }
  }, [copyFormatted, isPicking, lastFormat, persistActiveHex, persistHistory, showStatus, t]);

  const commitHexDraft = useCallback(
    (raw: string, saveToHistory: boolean) => {
      const norm = normalizeHexColor(raw);
      if (!norm) {
        setHexDraft(activeHex);
        showStatus(t("colorPicker.hexInvalid"), { error: true });
        return;
      }
      persistActiveHex(norm);
      if (saveToHistory) {
        persistHistory(pushColorHistory(history, norm));
      }
    },
    [activeHex, history, persistActiveHex, persistHistory, showStatus, t]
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

  return (
    <div className="flex min-w-0 flex-col justify-between gap-1.5">
      {/* Intestazione compatta: Swatch + input HEX + contrasto WCAG */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void copyFormatted(activeHex, "hex")}
          title={t("colorPicker.previewCopyTitle", { hex: activeHex })}
          aria-label={t("colorPicker.previewCopyTitle", { hex: activeHex })}
          style={{
            backgroundColor: activeHex,
            color: wcag.bestText,
          }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[10px] font-extrabold shadow-sm ring-1 ring-inset ring-black/15 transition hover:scale-105 active:scale-95 dark:ring-white/20 cursor-pointer"
        >
          Aa
        </button>

        <div className="min-w-0 flex-1 space-y-1">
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
          </div>
          <div
            title={t("colorPicker.wcagTitle", {
              white: wcag.onWhite.toFixed(1),
              black: wcag.onBlack.toFixed(1),
            })}
            className="flex items-center justify-between gap-1 text-[10px] tabular-nums"
          >
            <span className="truncate opacity-65">
              {wcag.bestRatio.toFixed(1)}:1
            </span>
            <span
              className={`shrink-0 rounded px-1 py-px text-[9.5px] font-bold leading-tight ${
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
        </div>
      </div>

      {/* CTA principale: Contagocce con lente 11×11 */}
      <button
        type="button"
        disabled={isPicking}
        onClick={() => void handlePickFromScreen()}
        title={t("colorPicker.eyedropperTitle")}
        className="wdi-accent-soft wdi-accent-soft-hover flex h-8 w-full items-center justify-center gap-1.5 rounded-xl px-2 text-[10.5px] font-bold transition active:scale-98 disabled:opacity-65 cursor-pointer"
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
        <span className="truncate wdi-accent-text">
          {isPicking ? t("colorPicker.picking") : t("colorPicker.eyedropper")}
        </span>
      </button>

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
              className={`rounded-lg py-1 text-[10px] font-bold uppercase tracking-wide transition active:scale-96 cursor-pointer ${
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

      <EtchedDivider />

      {/* Colori recenti */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
            {t("colorPicker.recent")}
          </span>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => persistHistory([])}
              title={t("colorPicker.clearRecent")}
              aria-label={t("colorPicker.clearRecent")}
              className="rounded px-1 text-[10px] font-semibold opacity-55 transition hover:bg-black/6 hover:opacity-100 dark:hover:bg-white/10 cursor-pointer"
            >
              {t("common.clear")}
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="flex h-[46px] items-center justify-center rounded-lg bg-black/4 px-2 text-center text-[10px] opacity-55 dark:bg-white/5">
            {t("colorPicker.recentEmpty")}
          </div>
        ) : (
          <div className="grid grid-cols-6 gap-1">
            {history.map((hex) => {
              const isSelected = hex === activeHex;
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    persistActiveHex(hex);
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
    </div>
  );
};
