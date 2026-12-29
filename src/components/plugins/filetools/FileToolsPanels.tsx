import React from "react";
import { EtchedDivider } from "../../ui/EtchedDivider";
import { useI18n } from "../../../i18n";
import { GlassSlider } from "../../ui/GlassSlider";
import {
  BatchRenameOptions,
  FileToolId,
  FileToolsPreferences,
  FileToolsPreset,
} from "../../../types/plugins";

interface RenamePreviewRow {
  oldName: string;
  newName: string;
}

export interface FileToolsPanelsProps {
  activeTool: FileToolId;
  count: number;
  isBusy: boolean;
  pdfPageCount: number | null;
  archiveFilesCount: number;
  onUpdatePrefs?: (patch: Partial<FileToolsPreferences>) => void;
  resizePresets: FileToolsPreset[];
  scalePct: number;
  setScalePct: React.Dispatch<React.SetStateAction<number>>;
  qualityPct: number;
  setQualityPct: React.Dispatch<React.SetStateAction<number>>;
  convertToJpeg: boolean;
  setConvertToJpeg: React.Dispatch<React.SetStateAction<boolean>>;
  presetDraftName: string;
  setPresetDraftName: React.Dispatch<React.SetStateAction<string>>;
  onRunResizeCompress: (
    scalePercent: number,
    qualityPercent: number,
    convertToJpeg: boolean
  ) => void;
  targetFormat: "jpg" | "png" | "webp" | "bmp";
  setTargetFormat: React.Dispatch<React.SetStateAction<"jpg" | "png" | "webp" | "bmp">>;
  convertQuality: number;
  setConvertQuality: React.Dispatch<React.SetStateAction<number>>;
  onRunConvertFormat: (targetFormat: string, jpegQuality: number) => void;
  pdfPageMode: "a4" | "fit";
  setPdfPageMode: React.Dispatch<React.SetStateAction<"a4" | "fit">>;
  imgPdfQuality: number;
  setImgPdfQuality: React.Dispatch<React.SetStateAction<number>>;
  onRunImagesToPdf: (pageMode: "a4" | "fit", jpegQuality: number) => void;
  renameOpts: BatchRenameOptions;
  setRenameOpts: React.Dispatch<React.SetStateAction<BatchRenameOptions>>;
  renamePreviewList: RenamePreviewRow[];
  onRunBatchRename: (options: BatchRenameOptions) => void;
  pdfSubMode: "merge" | "extract";
  setPdfSubMode: React.Dispatch<React.SetStateAction<"merge" | "extract">>;
  pageRange: string;
  setPageRange: React.Dispatch<React.SetStateAction<string>>;
  onRunMergePdfs: () => void;
  onRunExtractPdfPages: (pageRange: string) => void;
  archiveSubMode: "compress" | "extract";
  setArchiveSubMode: React.Dispatch<React.SetStateAction<"compress" | "extract">>;
  archiveName: string;
  setArchiveName: React.Dispatch<React.SetStateAction<string>>;
  onRunCreateZipArchive: (archiveName: string) => void;
  onRunExtractArchives: () => void;
}

export const FileToolsPanels: React.FC<FileToolsPanelsProps> = ({
  activeTool,
  count,
  isBusy,
  pdfPageCount,
  archiveFilesCount,
  onUpdatePrefs,
  resizePresets,
  scalePct,
  setScalePct,
  qualityPct,
  setQualityPct,
  convertToJpeg,
  setConvertToJpeg,
  presetDraftName,
  setPresetDraftName,
  onRunResizeCompress,
  targetFormat,
  setTargetFormat,
  convertQuality,
  setConvertQuality,
  onRunConvertFormat,
  pdfPageMode,
  setPdfPageMode,
  imgPdfQuality,
  setImgPdfQuality,
  onRunImagesToPdf,
  renameOpts,
  setRenameOpts,
  renamePreviewList,
  onRunBatchRename,
  pdfSubMode,
  setPdfSubMode,
  pageRange,
  setPageRange,
  onRunMergePdfs,
  onRunExtractPdfPages,
  archiveSubMode,
  setArchiveSubMode,
  archiveName,
  setArchiveName,
  onRunCreateZipArchive,
  onRunExtractArchives,
}) => {
  const { t } = useI18n();
  return (
    <>
      {activeTool === "resize" && (
        <div className="space-y-2 rounded-xl border border-black/8 bg-white/60 p-2 dark:border-white/10 dark:bg-white/3">
          {(resizePresets.length > 0 || onUpdatePrefs) && (
            <>
            <div className="flex flex-wrap items-center gap-1 pb-0.5">
              {resizePresets.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center overflow-hidden rounded-md bg-black/6 text-[10px] font-bold dark:bg-white/10"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setScalePct(p.scalePercent);
                      setQualityPct(p.qualityPercent);
                      setConvertToJpeg(p.convertToJpeg);
                    }}
                    title={`${p.scalePercent}% · Q${p.qualityPercent}%${p.convertToJpeg ? " · JPG" : ""}`}
                    className="px-1.5 py-0.5 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                  >
                    {p.label}
                  </button>
                  {onUpdatePrefs && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePrefs({
                          presets: resizePresets.filter((x) => x.id !== p.id),
                        })
                      }
                      title={t("filetools.resize.deletePreset")}
                      className="px-1 py-0.5 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
              {onUpdatePrefs && resizePresets.length < 5 && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const clean = presetDraftName.trim();
                    if (!clean) return;
                    onUpdatePrefs({
                      presets: [
                        ...resizePresets,
                        {
                          id: `preset-${Date.now().toString(36)}`,
                          label: clean,
                          scalePercent: scalePct,
                          qualityPercent: qualityPct,
                          convertToJpeg,
                        },
                      ],
                    });
                    setPresetDraftName("");
                  }}
                  className="ml-auto flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={presetDraftName}
                    onChange={(e) => setPresetDraftName(e.target.value)}
                    placeholder={t("filetools.resize.newPresetPlaceholder")}
                    className="w-20 rounded border border-black/10 bg-white/80 px-1.5 py-0.5 text-[10px] outline-none placeholder:opacity-80 dark:border-white/15 dark:bg-zinc-900"
                  />
                  <button
                    type="submit"
                    disabled={!presetDraftName.trim()}
                    className="rounded bg-black/10 px-1.5 py-0.5 text-[10px] font-bold disabled:opacity-35 dark:bg-white/15 cursor-pointer"
                  >
                    {t("filetools.resize.savePresetBtn")}
                  </button>
                </form>
              )}
            </div>
            <EtchedDivider />
            </>
          )}

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-bold">
              <span>{t("filetools.resize.scaleLabel")}</span>
              <span className="tabular-nums opacity-80">{scalePct}%</span>
            </div>
            <div className="flex items-center gap-1.5">
              <GlassSlider
                min={10}
                max={100}
                step={5}
                value={scalePct}
                onChange={setScalePct}
                size="sm"
                formatValue={(v) => `${v}%`}
                ariaLabel={t("filetools.resize.scaleAria")}
                className="flex-1"
              />
              {[25, 50, 75, 100].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setScalePct(v)}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                    scalePct === v
                      ? "wdi-accent-solid"
                      : "bg-black/6 opacity-75 hover:opacity-100 dark:bg-white/10"
                  }`}
                >
                  {v}%
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-bold">
              <span>{t("filetools.resize.qualityLabel")}</span>
              <span className="tabular-nums opacity-80">{qualityPct}%</span>
            </div>
            <GlassSlider
              min={15}
              max={100}
              step={5}
              value={qualityPct}
              onChange={setQualityPct}
              size="sm"
              formatValue={(v) => `${v}%`}
              ariaLabel={t("filetools.resize.qualityAria")}
            />
          </div>

          <label className="flex items-center gap-1.5 text-[10px] cursor-pointer">
            <input
              type="checkbox"
              checked={convertToJpeg}
              onChange={(e) => setConvertToJpeg(e.target.checked)}
              className="cursor-pointer"
            />
            <span>{t("filetools.resize.convertJpegLabel")}</span>
          </label>

          <button
            type="button"
            disabled={isBusy || count === 0}
            onClick={() => onRunResizeCompress(scalePct, qualityPct, convertToJpeg)}
            className="wdi-accent-solid w-full rounded-xl py-1.5 text-[10px] font-bold shadow-xs transition disabled:opacity-40 cursor-pointer"
          >
            {isBusy
              ? t("filetools.resize.busy")
              : t("filetools.resize.runBtn", { count })}
          </button>
        </div>
      )}

      {activeTool === "convert" && (
        <div className="space-y-2 rounded-xl border border-black/8 bg-white/60 p-2 dark:border-white/10 dark:bg-white/3">
          <div className="grid grid-cols-4 gap-1.5">
            {(["jpg", "png", "webp", "bmp"] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setTargetFormat(fmt)}
                className={`rounded-lg py-1.5 text-[10px] font-bold uppercase transition cursor-pointer ${
                  targetFormat === fmt
                    ? "wdi-accent-solid shadow-xs"
                    : "bg-black/6 opacity-75 hover:opacity-100 dark:bg-white/10"
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
          {targetFormat === "jpg" && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-bold">
                <span>{t("filetools.convert.qualityLabel")}</span>
                <span className="tabular-nums opacity-80">{convertQuality}%</span>
              </div>
              <GlassSlider
                min={20}
                max={100}
                step={5}
                value={convertQuality}
                onChange={setConvertQuality}
                size="sm"
                formatValue={(v) => `${v}%`}
                ariaLabel={t("filetools.convert.qualityAria")}
              />
            </div>
          )}
          <button
            type="button"
            disabled={isBusy || count === 0}
            onClick={() => onRunConvertFormat(targetFormat, convertQuality)}
            className="wdi-accent-solid w-full rounded-xl py-1.5 text-[10px] font-bold shadow-xs transition disabled:opacity-40 cursor-pointer"
          >
            {isBusy
              ? t("filetools.convert.busy")
              : t("filetools.convert.runBtn", { fmt: targetFormat.toUpperCase(), count })}
          </button>
        </div>
      )}

      {activeTool === "img2pdf" && (
        <div className="space-y-2 rounded-xl border border-black/8 bg-white/60 p-2 dark:border-white/10 dark:bg-white/3">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setPdfPageMode("a4")}
              className={`rounded-lg py-1 text-[10px] font-bold cursor-pointer ${
                pdfPageMode === "a4"
                  ? "wdi-accent-solid"
                  : "bg-black/6 opacity-75 dark:bg-white/10"
              }`}
            >
              {t("filetools.img2pdf.a4Btn")}
            </button>
            <button
              type="button"
              onClick={() => setPdfPageMode("fit")}
              className={`rounded-lg py-1 text-[10px] font-bold cursor-pointer ${
                pdfPageMode === "fit"
                  ? "wdi-accent-solid"
                  : "bg-black/6 opacity-75 dark:bg-white/10"
              }`}
            >
              {t("filetools.img2pdf.fitBtn")}
            </button>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-bold">
              <span>{t("filetools.img2pdf.qualityLabel")}</span>
              <span className="tabular-nums opacity-80">{imgPdfQuality}%</span>
            </div>
            <GlassSlider
              min={30}
              max={100}
              step={5}
              value={imgPdfQuality}
              onChange={setImgPdfQuality}
              size="sm"
              formatValue={(v) => `${v}%`}
              ariaLabel={t("filetools.img2pdf.qualityLabel")}
            />
          </div>
          <button
            type="button"
            disabled={isBusy || count === 0}
            onClick={() => onRunImagesToPdf(pdfPageMode, imgPdfQuality)}
            className="wdi-accent-solid w-full rounded-xl py-1.5 text-[10px] font-bold shadow-xs transition disabled:opacity-40 cursor-pointer"
          >
            {isBusy
              ? t("filetools.img2pdf.busy")
              : t(count === 1 ? "filetools.img2pdf.runOne" : "filetools.img2pdf.runMany", { count })}
          </button>
        </div>
      )}

      {activeTool === "rename" && (
        <div className="space-y-1.5 rounded-xl border border-black/8 bg-white/60 p-2 dark:border-white/10 dark:bg-white/3">
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              placeholder={t("filetools.rename.prefixPh")}
              value={renameOpts.prefix}
              onChange={(e) =>
                setRenameOpts((o) => ({ ...o, prefix: e.target.value }))
              }
              className="rounded-lg border border-black/15 bg-white px-2 py-1 text-[10px] outline-none placeholder:opacity-80 dark:border-white/15 dark:bg-zinc-900"
            />
            <input
              type="text"
              placeholder={t("filetools.rename.suffixPh")}
              value={renameOpts.suffix}
              onChange={(e) =>
                setRenameOpts((o) => ({ ...o, suffix: e.target.value }))
              }
              className="rounded-lg border border-black/15 bg-white px-2 py-1 text-[10px] outline-none placeholder:opacity-80 dark:border-white/15 dark:bg-zinc-900"
            />
            <input
              type="text"
              placeholder={t("filetools.rename.findPh")}
              value={renameOpts.findText}
              onChange={(e) =>
                setRenameOpts((o) => ({ ...o, findText: e.target.value }))
              }
              className="rounded-lg border border-black/15 bg-white px-2 py-1 text-[10px] outline-none placeholder:opacity-80 dark:border-white/15 dark:bg-zinc-900"
            />
            <input
              type="text"
              placeholder={t("filetools.rename.replacePh")}
              value={renameOpts.replaceText}
              onChange={(e) =>
                setRenameOpts((o) => ({ ...o, replaceText: e.target.value }))
              }
              className="rounded-lg border border-black/15 bg-white px-2 py-1 text-[10px] outline-none placeholder:opacity-80 dark:border-white/15 dark:bg-zinc-900"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px]">
            <label className="flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={renameOpts.addDatePrefix}
                onChange={(e) =>
                  setRenameOpts((o) => ({ ...o, addDatePrefix: e.target.checked }))
                }
              />
              <span>{t("filetools.rename.dateLabel")}</span>
            </label>
            <label className="flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={renameOpts.useNumbering}
                onChange={(e) =>
                  setRenameOpts((o) => ({ ...o, useNumbering: e.target.checked }))
                }
              />
              <span>{t("filetools.rename.numberFromLabel")}</span>
            </label>
            {renameOpts.useNumbering && (
              <input
                type="number"
                min={0}
                value={renameOpts.startNumber}
                onChange={(e) =>
                  setRenameOpts((o) => ({
                    ...o,
                    startNumber: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="w-12 rounded border border-black/15 bg-white px-1.5 py-0.5 text-[10px] tabular-nums dark:border-white/15 dark:bg-zinc-900"
              />
            )}
            <label className="flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={renameOpts.keepOriginalName}
                onChange={(e) =>
                  setRenameOpts((o) => ({
                    ...o,
                    keepOriginalName: e.target.checked,
                  }))
                }
              />
              <span>{t("filetools.rename.keepNameLabel")}</span>
            </label>
          </div>

          {renamePreviewList.length > 0 && (
            <div className="rounded-lg bg-black/4 px-2 py-1 text-[10px] space-y-0.5 dark:bg-white/5">
              {renamePreviewList.map((row, i) => (
                <div key={i} className="truncate">
                  <span className="opacity-70">{row.oldName}</span>
                  <span className="mx-1 opacity-65">→</span>
                  <span className="wdi-accent-text font-bold">
                    {row.newName}
                  </span>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={isBusy || count === 0}
            onClick={() => onRunBatchRename(renameOpts)}
            className="wdi-accent-solid w-full rounded-xl py-1.5 text-[10px] font-bold shadow-xs transition disabled:opacity-40 cursor-pointer"
          >
            {isBusy ? t("filetools.rename.busy") : t("filetools.rename.runBtn", { count })}
          </button>
        </div>
      )}

      {activeTool === "pdf" && (
        <div className="space-y-2 rounded-xl border border-black/8 bg-white/60 p-2 dark:border-white/10 dark:bg-white/3">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setPdfSubMode("merge")}
              className={`rounded-lg py-1 text-[10px] font-bold cursor-pointer ${
                pdfSubMode === "merge"
                  ? "wdi-accent-solid"
                  : "bg-black/6 opacity-75 dark:bg-white/10"
              }`}
            >
              {t("filetools.pdf.mergeTab")}
            </button>
            <button
              type="button"
              onClick={() => setPdfSubMode("extract")}
              className={`rounded-lg py-1 text-[10px] font-bold cursor-pointer ${
                pdfSubMode === "extract"
                  ? "wdi-accent-solid"
                  : "bg-black/6 opacity-75 dark:bg-white/10"
              }`}
            >
              {t("filetools.pdf.extractTab")}
            </button>
          </div>

          {pdfSubMode === "merge" ? (
            <button
              type="button"
              disabled={isBusy || count < 2}
              onClick={onRunMergePdfs}
              className="wdi-accent-solid w-full rounded-xl py-1.5 text-[10px] font-bold shadow-xs transition disabled:opacity-40 cursor-pointer"
            >
              {isBusy
                ? t("filetools.pdf.mergeBusy")
                : count < 2
                ? t("filetools.pdf.mergeNeedTwo")
                : t("filetools.pdf.mergeRunBtn", { count })}
            </button>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-semibold">
                  {t("filetools.pdf.rangeLabel")}
                </span>
                {pdfPageCount !== null && (
                  <span className="opacity-65 tabular-nums">
                    {t("filetools.pdf.totalPages", { count: pdfPageCount })}
                  </span>
                )}
              </div>
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder={t("filetools.pdf.rangePh")}
                className="w-full rounded-lg border border-black/15 bg-white px-2 py-1 text-[10px] outline-none placeholder:opacity-80 dark:border-white/15 dark:bg-zinc-900"
              />
              <button
                type="button"
                disabled={isBusy || count === 0}
                onClick={() => onRunExtractPdfPages(pageRange)}
                className="wdi-accent-solid w-full rounded-xl py-1.5 text-[10px] font-bold shadow-xs transition disabled:opacity-40 cursor-pointer"
              >
                {isBusy ? t("filetools.extractBusy") : t("filetools.pdf.extractRunBtn")}
              </button>
            </div>
          )}
        </div>
      )}

      {activeTool === "archive" && (
        <div className="space-y-2 rounded-xl border border-black/8 bg-white/60 p-2 dark:border-white/10 dark:bg-white/3">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setArchiveSubMode("compress")}
              className={`rounded-lg py-1 text-[10px] font-bold transition cursor-pointer ${
                archiveSubMode === "compress"
                  ? "wdi-accent-solid"
                  : "bg-black/6 opacity-75 hover:opacity-100 dark:bg-white/10"
              }`}
            >
              {t("filetools.archive.compressTab")}
            </button>
            <button
              type="button"
              onClick={() => setArchiveSubMode("extract")}
              className={`rounded-lg py-1 text-[10px] font-bold transition cursor-pointer ${
                archiveSubMode === "extract"
                  ? "wdi-accent-solid"
                  : "bg-black/6 opacity-75 hover:opacity-100 dark:bg-white/10"
              }`}
            >
              {t("filetools.archive.extractTab")}
            </button>
          </div>

          {archiveSubMode === "compress" ? (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1 rounded-lg border border-black/15 bg-white px-2 py-1 dark:border-white/15 dark:bg-zinc-900">
                <input
                  type="text"
                  value={archiveName}
                  onChange={(e) => setArchiveName(e.target.value)}
                  placeholder={t("filetools.archive.namePh")}
                  aria-label={t("filetools.archive.nameAria")}
                  className="min-w-0 flex-1 bg-transparent text-[10px] outline-none placeholder:opacity-80"
                />
                <span className="shrink-0 text-[10px] font-bold opacity-50">
                  .zip
                </span>
              </div>
              <button
                type="button"
                disabled={isBusy || count === 0}
                onClick={() => onRunCreateZipArchive(archiveName)}
                className="wdi-accent-solid w-full rounded-xl py-1.5 text-[10px] font-bold shadow-xs transition disabled:opacity-40 cursor-pointer"
              >
                {isBusy
                  ? t("filetools.archive.compressBusy")
                  : count === 0
                  ? t("filetools.archive.needFiles")
                  : t("filetools.archive.compressRunBtn", { count })}
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="text-[10px] leading-snug opacity-70">
                {count > 0 && archiveFilesCount < count
                  ? t("filetools.archive.mixedHint", { valid: archiveFilesCount, total: count })
                  : t("filetools.archive.extractHint")}
              </div>
              <button
                type="button"
                disabled={isBusy || archiveFilesCount === 0}
                onClick={onRunExtractArchives}
                className="wdi-accent-solid w-full rounded-xl py-1.5 text-[10px] font-bold shadow-xs transition disabled:opacity-40 cursor-pointer"
              >
                {isBusy
                  ? t("filetools.extractBusy")
                  : archiveFilesCount === 0
                  ? t("filetools.archive.needArchive")
                  : t(archiveFilesCount === 1 ? "filetools.archive.extractOne" : "filetools.archive.extractMany", { count: archiveFilesCount })}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
};
