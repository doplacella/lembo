import React, { useEffect, useState } from "react";
import { useI18n } from "../../i18n";
import { EtchedDivider } from "../ui/EtchedDivider";
import { ColorPickerPanel } from "./ColorPickerPanel";
import { motion } from "motion/react";
import {
  ScreenshotItem,
  ScreenshotPreferences,
  ScreenshotStatePayload,
} from "../../types/plugins";

interface ScreenshotExpandedCardProps {
  screenshots: ScreenshotStatePayload;
  prefs: ScreenshotPreferences;
  copiedId: string | null;
  onCaptureNow: () => void;
  onRefresh: () => void;
  onOpenFolder: () => void;
  onOpenFile: (filePath: string) => void;
  onDeleteFile?: (filePath: string) => void;
  onCopyToClipboard: (id: string, filePath: string) => void;
  ocrBusy?: boolean;
  ocrFeedback?: string | null;
  onExtractText?: (filePath: string) => void;
}

export const ScreenshotExpandedCard: React.FC<ScreenshotExpandedCardProps> = ({
  screenshots,
  prefs,
  copiedId,
  onCaptureNow,
  onRefresh,
  onOpenFolder,
  onOpenFile,
  onDeleteFile,
  onCopyToClipboard,
  ocrBusy = false,
  ocrFeedback = null,
  onExtractText,
}) => {
  const { t } = useI18n();
  const visibleItems: ScreenshotItem[] = screenshots.items.slice(
    0,
    prefs.maxItems
  );
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [confirmDeletePath, setConfirmDeletePath] = useState<string | null>(null);
  const [isColorPicking, setIsColorPicking] = useState(false);

  useEffect(() => {
    if (selectedIndex >= visibleItems.length) {
      setSelectedIndex(Math.max(0, visibleItems.length - 1));
    }
  }, [visibleItems.length, selectedIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isColorPicking || visibleItems.length === 0) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev - 1 < 0 ? visibleItems.length - 1 : prev - 1
        );
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev + 1 >= visibleItems.length ? 0 : prev + 1
        );
      } else if (e.key === "Delete" && onDeleteFile) {
        const cur = visibleItems[selectedIndex];
        if (!cur) return;
        e.preventDefault();
        setConfirmDeletePath(cur.filePath);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isColorPicking, visibleItems, selectedIndex, onDeleteFile]);

  const currentItem = visibleItems[selectedIndex] ?? null;

  const stepCover = (delta: number) => {
    if (visibleItems.length === 0) return;
    setConfirmDeletePath(null);
    setSelectedIndex((prev) => {
      const next = prev + delta;
      if (next < 0) return visibleItems.length - 1;
      if (next >= visibleItems.length) return 0;
      return next;
    });
  };

  const handleCoverPrimaryAction = (item: ScreenshotItem) => {
    if (prefs.defaultCoverAction === "open") {
      onOpenFile(item.filePath);
    } else {
      onCopyToClipboard(item.id, item.filePath);
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="grid grid-cols-[minmax(0,1fr)_2px_74px_2px_minmax(0,1fr)] items-stretch gap-2.5"
    >
      {/* COLONNA SINISTRA: Cover-Flow compatto + metadati & azioni */}
      <div className="flex min-w-0 flex-col justify-between">
        {visibleItems.length === 0 ? (
          <div className="my-auto flex flex-1 flex-col items-center justify-center rounded-xl bg-black/4 px-3 py-8 text-center dark:bg-white/5">
            <div className="text-[11px] font-semibold opacity-80">
              {t("screenshot.empty")}
            </div>
            <div className="mt-0.5 text-[10px] opacity-60">
              {t("screenshot.emptyHint")}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col justify-between">
            {/* Palco Cover-Flow 3D */}
            <div
              onWheel={(e) => {
                e.stopPropagation();
                if (e.deltaY > 0 || e.deltaX > 0) stepCover(1);
                else stepCover(-1);
              }}
              style={{ perspective: "860px" }}
              className="relative flex h-34 w-full items-center justify-center overflow-hidden rounded-xl bg-black/4 dark:bg-white/4"
            >
              {visibleItems.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepCover(-1)}
                    title={t("screenshot.prev")}
                    aria-label={t("screenshot.prevAria")}
                    className="absolute left-1 z-30 flex h-6 w-6 items-center justify-center rounded-full bg-black/68 text-xs font-bold text-white shadow transition hover:bg-black/80 cursor-pointer"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={() => stepCover(1)}
                    title={t("screenshot.next")}
                    aria-label={t("screenshot.nextAria")}
                    className="absolute right-1 z-30 flex h-6 w-6 items-center justify-center rounded-full bg-black/68 text-xs font-bold text-white shadow transition hover:bg-black/80 cursor-pointer"
                  >
                    ›
                  </button>
                </>
              )}

              {visibleItems.map((item, idx) => {
                const offset = idx - selectedIndex;
                if (Math.abs(offset) > 2) return null;

                const isCenter = offset === 0;
                const translateX = offset * 42;
                const scale = isCenter ? 1 : Math.abs(offset) === 1 ? 0.78 : 0.62;
                const rotateY = offset === 0 ? 0 : offset < 0 ? 26 : -26;
                const opacity = isCenter ? 1 : Math.abs(offset) === 1 ? 0.74 : 0.36;
                const zIndex = 20 - Math.abs(offset) * 5;

                return (
                  <motion.div
                    key={item.id}
                    initial={false}
                    animate={{
                      x: translateX,
                      scale,
                      rotateY,
                      opacity,
                    }}
                    transition={{ type: "spring", stiffness: 360, damping: 28 }}
                    style={{ zIndex, transformStyle: "preserve-3d" }}
                    onClick={() => {
                      if (isCenter) {
                        handleCoverPrimaryAction(item);
                      } else {
                        setConfirmDeletePath(null);
                        setSelectedIndex(idx);
                      }
                    }}
                    title={
                      isCenter
                        ? `${item.fileName} (${
                            prefs.defaultCoverAction === "open"
                              ? t("screenshot.clickOpen")
                              : t("screenshot.clickCopy")
                          })`
                        : t("screenshot.selectFile", { name: item.fileName })
                    }
                    className={`absolute flex h-28 w-44 overflow-hidden rounded-lg shadow-lg cursor-pointer select-none ${
                      isCenter
                        ? "wdi-accent-ring-2 shadow-black/35"
                        : "ring-1 ring-white/20 shadow-black/25"
                    }`}
                  >
                    <div className="relative h-full w-full bg-zinc-950">
                      <img
                        src={item.thumbnailDataUrl}
                        alt={item.fileName}
                        draggable={false}
                        className="h-full w-full object-cover"
                      />
                      <div className="pointer-events-none absolute inset-0 rounded-lg ring-1 ring-inset ring-white/18" />
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Indicatori puntini raccolta */}
            {visibleItems.length > 1 && (
              <div className="mt-1 flex items-center justify-center gap-1">
                {visibleItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setConfirmDeletePath(null);
                      setSelectedIndex(idx);
                    }}
                    aria-label={t("screenshot.itemAria", { n: idx + 1 })}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === selectedIndex
                        ? "wdi-accent-bg w-4"
                        : "w-1.5 bg-zinc-400/45 hover:bg-zinc-400"
                    }`}
                  />
                ))}
              </div>
            )}

            {/* Barra metadati + azioni essenziali (OCR · Copia · Apri · Cestino) */}
            {currentItem && (
              <div className="mt-1 space-y-1">
                <EtchedDivider className="mb-1" />
                <div className="flex items-center justify-between gap-1.5">
                  <div className="truncate text-[10px] font-semibold leading-tight">
                    {currentItem.fileName}
                  </div>
                  <div className="shrink-0 text-[9.5px] tabular-nums opacity-60">
                    {currentItem.timeLabel} · {currentItem.width}×{currentItem.height}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {onExtractText && (
                    <button
                      type="button"
                      disabled={ocrBusy}
                      onClick={() => onExtractText(currentItem.filePath)}
                      title={t("screenshot.ocrTitle")}
                      className="rounded-lg bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-700 transition hover:bg-emerald-500/25 disabled:opacity-50 dark:text-emerald-300 cursor-pointer"
                    >
                      {ocrBusy ? "OCR…" : "OCR"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onCopyToClipboard(currentItem.id, currentItem.filePath)
                    }
                    className={`flex-1 rounded-lg px-2 py-1 text-[10px] font-bold transition cursor-pointer ${
                      copiedId === currentItem.id
                        ? "bg-emerald-500 text-white"
                        : "wdi-accent-chip wdi-accent-chip-hover"
                    }`}
                  >
                    {copiedId === currentItem.id ? t("notes.copied") : t("notes.copy")}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenFile(currentItem.filePath)}
                    className="flex-1 rounded-lg bg-black/6 px-2 py-1 text-[10px] font-semibold opacity-85 transition hover:bg-black/12 hover:opacity-100 dark:bg-white/10 dark:hover:bg-white/16 cursor-pointer"
                  >
                    {t("screenshot.open")}
                  </button>
                  {onDeleteFile &&
                    (confirmDeletePath === currentItem.filePath ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteFile(currentItem.filePath);
                          setConfirmDeletePath(null);
                        }}
                        title={t("screenshot.confirmDelTitle")}
                        aria-label={t("screenshot.confirmDelAria")}
                        className="shrink-0 rounded-lg bg-rose-500 px-1.5 py-1 text-[10px] font-bold text-white transition hover:bg-rose-600 cursor-pointer"
                      >
                        OK?
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePath(currentItem.filePath)}
                        title={t("screenshot.delTitle")}
                        aria-label={t("screenshot.delAria")}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-rose-500/12 text-rose-600 transition hover:bg-rose-500/25 dark:text-rose-400 cursor-pointer"
                      >
                        <svg
                          className="h-3.5 w-3.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          viewBox="0 0 24 24"
                        >
                          <path d="M3 6h18" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                          <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          <path d="M10 11v6" />
                          <path d="M14 11v6" />
                        </svg>
                      </button>
                    ))}
                </div>

                {ocrFeedback && (
                  <div
                    role="status"
                    className="truncate rounded-md bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold opacity-85 dark:bg-white/10"
                    title={ocrFeedback}
                  >
                    {ocrFeedback}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <EtchedDivider orientation="vertical" />

      {/* COLONNA CENTRALE: Cattura / Cartella / Aggiorna in verticale, pari dimensione */}
      <div className="flex min-w-0 flex-col justify-between gap-2">
        <button
          type="button"
          onClick={onCaptureNow}
          title={t("screenshot.captureTitle")}
          className="wdi-accent-soft wdi-accent-soft-hover group flex flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-center transition active:scale-98 cursor-pointer"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl wdi-accent-solid shadow-sm transition-transform group-hover:scale-105">
            <svg
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"
              />
              <circle cx="12" cy="13" r="4" />
            </svg>
          </div>
          <span className="truncate text-[10px] font-bold leading-tight wdi-accent-text">
            {t("screenshot.capture")}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenFolder}
          title={t("screenshot.openFolderTitle")}
          className="group flex flex-1 flex-col items-center justify-center gap-1 rounded-xl bg-black/4 px-1.5 py-2 text-center transition hover:bg-black/8 active:scale-98 dark:bg-white/5 dark:hover:bg-white/10 cursor-pointer"
        >
          <div className="wdi-accent-chip flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105">
            <svg
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"
              />
            </svg>
          </div>
          <span className="truncate text-[10px] font-bold leading-tight">
            {t("screenshot.folder")}
          </span>
        </button>

        <button
          type="button"
          onClick={onRefresh}
          title={t("screenshot.refreshTitle")}
          className="group flex flex-1 flex-col items-center justify-center gap-1 rounded-xl bg-black/4 px-1.5 py-2 text-center transition hover:bg-black/8 active:scale-98 dark:bg-white/5 dark:hover:bg-white/10 cursor-pointer"
        >
          <div className="wdi-accent-chip flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105">
            <svg
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 4v5h5M20 20v-5h-5M5.64 18.36A9 9 0 0 0 19.95 13M18.36 5.64A9 9 0 0 0 4.05 11"
              />
            </svg>
          </div>
          <span className="truncate text-[10px] font-bold leading-tight">
            {t("common.refresh")}
          </span>
        </button>
      </div>

      <EtchedDivider orientation="vertical" />

      {/* COLONNA DESTRA: Color Picker (Layout A — Compatto) */}
      <ColorPickerPanel onPickingChange={setIsColorPicking} />
    </div>
  );
};
