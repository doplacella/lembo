import React, { useEffect, useMemo, useRef, useState } from "react";
import { beginPointerNativeDrag } from "../../utils/nativeDrag";
import { isArchiveFilePath } from "../../hooks/useFileTools";
import {
  BatchRenameOptions,
  FileToolId,
  FileToolProgressPayload,
  FileToolResult,
  FileToolsPreferences,
  FileToolsPreset,
} from "../../types/plugins";
import {
  TOOL_CARDS,
  baseName,
  parentFolderName,
  previewRename,
} from "./filetools/fileToolsHelpers";
import { ToolGlyph } from "./filetools/ToolGlyph";
import { FileToolsHub } from "./filetools/FileToolsHub";
import { useI18n } from "../../i18n";
import { FileToolsPanels } from "./filetools/FileToolsPanels";

interface FileToolsExpandedCardProps {
  prefs: FileToolsPreferences;
  onUpdatePrefs?: (patch: Partial<FileToolsPreferences>) => void;
  activeTool: FileToolId | null;
  filePaths: string[];
  isDragOver: boolean;
  isBusy: boolean;
  progress?: FileToolProgressPayload | null;
  result: FileToolResult | null;
  errorMsg: string | null;
  pdfPageCount: number | null;
  onSelectTool: (tool: FileToolId | null) => void;
  onPickFiles: (modeOverride?: "images" | "pdf" | "archive" | "all") => void;
  onRemoveFileAt: (idx: number) => void;
  onMoveFile: (idx: number, dir: -1 | 1) => void;
  onClearFiles: () => void;
  onOpenFolder: (folderPath: string) => void;
  onSendToShelf?: (filePaths: string[]) => void;
  onRunResizeCompress: (
    scalePercent: number,
    qualityPercent: number,
    convertToJpeg: boolean
  ) => void;
  onRunConvertFormat: (targetFormat: string, jpegQuality: number) => void;
  onRunImagesToPdf: (pageMode: "a4" | "fit", jpegQuality: number) => void;
  onRunBatchRename: (options: BatchRenameOptions) => void;
  onRunMergePdfs: () => void;
  onRunExtractPdfPages: (pageRange: string) => void;
  onRunCreateZipArchive: (archiveName: string) => void;
  onRunExtractArchives: () => void;
}

export const FileToolsExpandedCard: React.FC<FileToolsExpandedCardProps> = ({
  prefs,
  onUpdatePrefs,
  activeTool,
  filePaths,
  isDragOver,
  isBusy,
  progress = null,
  result,
  errorMsg,
  pdfPageCount,
  onSelectTool,
  onPickFiles,
  onRemoveFileAt,
  onMoveFile,
  onClearFiles,
  onOpenFolder,
  onSendToShelf,
  onRunResizeCompress,
  onRunConvertFormat,
  onRunImagesToPdf,
  onRunBatchRename,
  onRunMergePdfs,
  onRunExtractPdfPages,
  onRunCreateZipArchive,
  onRunExtractArchives,
}) => {
  const { t } = useI18n();

  // Opzioni Ridimensiona & Comprimi
  const [scalePct, setScalePct] = useState<number>(prefs.defaultScalePercent);
  const [qualityPct, setQualityPct] = useState<number>(prefs.defaultQualityPercent);
  const [convertToJpeg, setConvertToJpeg] = useState<boolean>(
    prefs.defaultConvertToJpeg
  );
  const [presetDraftName, setPresetDraftName] = useState("");
  const resizePresets: FileToolsPreset[] = prefs.presets ?? [];

  // Opzioni Converti Formato
  const [targetFormat, setTargetFormat] = useState<"jpg" | "png" | "webp" | "bmp">(
    "jpg"
  );
  const [convertQuality, setConvertQuality] = useState<number>(85);

  // Opzioni Immagini -> PDF
  const [pdfPageMode, setPdfPageMode] = useState<"a4" | "fit">(
    prefs.defaultPdfPageMode
  );
  const [imgPdfQuality, setImgPdfQuality] = useState<number>(85);

  // Opzioni Rinomina rapida
  const [renameOpts, setRenameOpts] = useState<BatchRenameOptions>({
    prefix: "",
    suffix: "",
    addDatePrefix: false,
    findText: "",
    replaceText: "",
    useNumbering: true,
    startNumber: 1,
    keepOriginalName: true,
  });

  // Opzioni PDF rapido
  const [pdfSubMode, setPdfSubMode] = useState<"merge" | "extract">("merge");
  const [pageRange, setPageRange] = useState<string>("1-2");

  // Opzioni Archivi ZIP
  const [archiveSubMode, setArchiveSubMode] = useState<"compress" | "extract">("compress");
  const [archiveName, setArchiveName] = useState<string>("");

  const suppressOutClickRef = useRef(false);
  const activeMeta = TOOL_CARDS.find((t) => t.id === activeTool) ?? null;
  const archiveFilesCount = useMemo(
    () => filePaths.filter(isArchiveFilePath).length,
    [filePaths]
  );
  const allFilesAreArchives =
    filePaths.length > 0 && archiveFilesCount === filePaths.length;

  useEffect(() => {
    if (activeTool === "archive" && allFilesAreArchives) {
      setArchiveSubMode("extract");
    }
  }, [activeTool, allFilesAreArchives]);

  const renamePreviewList = useMemo(() => {
    if (activeTool !== "rename") return [];
    return filePaths.slice(0, 4).map((fp, idx) => ({
      oldName: baseName(fp),
      newName: previewRename(fp, idx, filePaths.length, renameOpts),
    }));
  }, [activeTool, filePaths, renameOpts]);

  const count = filePaths.length;

  // Vista 1: Hub con icone grandi
  // Vista 1: Hub con icone grandi
  if (!activeTool) {
    return <FileToolsHub isDragOver={isDragOver} onSelectTool={onSelectTool} />;
  }

  // Vista 2: Pannello operativo del singolo tool selezionato
  const canOrderList = activeTool === "img2pdf" || (activeTool === "pdf" && pdfSubMode === "merge");
  const handlePickForActiveTool = () => {
    if (activeTool === "archive" && archiveSubMode === "extract") {
      onPickFiles("archive");
    } else if (activeTool === "archive") {
      onPickFiles("all");
    } else {
      onPickFiles();
    }
  };

  const dropHint =
    activeTool === "pdf"
      ? t("filetools.dropHint.pdf")
      : activeTool === "rename"
      ? t("filetools.dropHint.rename")
      : activeTool === "archive"
      ? archiveSubMode === "extract"
        ? t("filetools.dropHint.archiveExtract")
        : t("filetools.dropHint.archiveCompress")
      : t("filetools.dropHint.images");

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`flex flex-col px-0.5 transition-colors ${
        isDragOver ? "rounded-xl wdi-accent-soft wdi-accent-ring-2 p-2" : ""
      }`}
    >
      {/* Intestazione con pulsante Indietro + icona grande del tool */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => onSelectTool(null)}
            title={t("filetools.backTitle")}
            className="flex h-6 items-center gap-1 rounded-lg bg-black/6 px-2 text-[10px] font-bold opacity-80 transition hover:bg-black/12 hover:opacity-100 dark:bg-white/10 dark:hover:bg-white/15 cursor-pointer"
          >
            <span>←</span>
          </button>
          {activeMeta && (
            <div
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${activeMeta.badgeClass}`}
            >
              <ToolGlyph tool={activeMeta.id} className="h-4.5 w-4.5" />
            </div>
          )}
          <div className="min-w-0">
            <div className="truncate text-[11px] font-bold leading-tight">
              {activeMeta ? t(`filetools.tool.${activeMeta.id}.title`) : ""}
            </div>
            {count > 0 && (
              <div className="truncate text-[10px] opacity-60">
                {t("filetools.queuedCount", { count })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={isBusy}
            onClick={handlePickForActiveTool}
            className="rounded-lg bg-black/7 px-2 py-1 text-[10px] font-bold transition hover:bg-black/15 disabled:opacity-40 dark:bg-white/12 dark:hover:bg-white/20 cursor-pointer"
          >
            + File
          </button>
          {count > 0 && (
            <button
              type="button"
              disabled={isBusy}
              onClick={onClearFiles}
              className="rounded-lg px-1.5 py-1 text-[10px] font-semibold text-rose-600 opacity-80 transition hover:bg-rose-500/15 hover:opacity-100 dark:text-rose-400 cursor-pointer"
            >
              {t("common.clear")}
            </button>
          )}
        </div>
      </div>

      {/* Feedback / Errori */}
      {errorMsg && (
        <div className="mb-1.5 rounded-lg bg-rose-500/15 px-2 py-1 text-[10px] text-rose-600 dark:text-rose-300">
          {errorMsg}
        </div>
      )}
      {isBusy && progress && (
        <div className="wdi-accent-soft mb-1.5 rounded-lg px-2.5 py-1.5 text-[10px]">
          <div className="flex items-center justify-between gap-2">
            <span className="wdi-accent-text min-w-0 flex-1 truncate font-semibold">
              {progress.fileName}
            </span>
            <span className="wdi-accent-text shrink-0 font-bold tabular-nums">
              {progress.current}/{progress.total} · {progress.percent}%
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.percent}
              style={{ width: `${Math.max(4, progress.percent)}%` }}
              className="wdi-accent-bg h-full rounded-full transition-[width] duration-150"
            />
          </div>
        </div>
      )}
      {result && (
        <div
          className={`mb-1.5 space-y-1.5 rounded-lg px-2.5 py-1.5 text-[10px] ${
            result.processedCount > 0
              ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
              : "bg-amber-500/15 text-amber-800 dark:text-amber-200"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="font-bold">{result.message}</div>
              {result.errors.length > 0 && (
                <div className="truncate text-[10px] text-rose-600 dark:text-rose-300">
                  {result.errors[0]}
                </div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {result.outputPaths.length > 0 && onSendToShelf && (
                <button
                  type="button"
                  onClick={() => onSendToShelf(result.outputPaths)}
                  title={t("filetools.sendToShelfTitle")}
                  className="wdi-accent-solid rounded-md px-2 py-0.5 text-[10px] font-bold transition cursor-pointer"
                >
                  {t("filetools.sendToShelfBtn")}
                </button>
              )}
              {result.outputDir && (
                <button
                  type="button"
                  onClick={() => onOpenFolder(result.outputDir!)}
                  className="rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white transition hover:bg-emerald-500 cursor-pointer"
                >
                  {t("settings.drive.openFolder")}
                </button>
              )}
            </div>
          </div>
          {result.outputPaths.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              {result.outputPaths.length > 1 && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    suppressOutClickRef.current = false;
                    beginPointerNativeDrag(e, result.outputPaths, () => {
                      suppressOutClickRef.current = true;
                    });
                  }}
                  onClick={() => {
                    if (suppressOutClickRef.current) {
                      suppressOutClickRef.current = false;
                      return;
                    }
                    if (result.outputDir) onOpenFolder(result.outputDir);
                  }}
                  title={t("filetools.dragAllTitle", { count: result.outputPaths.length })}
                  className="select-none rounded bg-emerald-600/18 px-1.5 py-0.5 text-[10px] font-bold text-emerald-900 ring-1 ring-emerald-600/30 hover:bg-emerald-600/28 dark:text-emerald-200 dark:ring-emerald-400/35 cursor-grab active:cursor-grabbing"
                >
                  {t("filetools.dragAllBtn", { count: result.outputPaths.length })}
                </button>
              )}
              {result.outputPaths.slice(0, 6).map((outFp) => (
                <button
                  key={outFp}
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    suppressOutClickRef.current = false;
                    beginPointerNativeDrag(e, [outFp], () => {
                      suppressOutClickRef.current = true;
                    });
                  }}
                  onClick={() => {
                    if (suppressOutClickRef.current) {
                      suppressOutClickRef.current = false;
                      return;
                    }
                    if (result.outputDir) onOpenFolder(result.outputDir);
                  }}
                  title={t("filetools.dragOneTitle", { path: outFp })}
                  className="max-w-32.5 select-none truncate rounded bg-white/75 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-900 ring-1 ring-emerald-600/20 hover:bg-white dark:bg-zinc-900/60 dark:text-emerald-200 dark:ring-emerald-400/25 cursor-grab active:cursor-grabbing"
                >
                  {baseName(outFp)}
                </button>
              ))}
              {result.outputPaths.length > 6 && (
                <span className="text-[10px] font-semibold opacity-75">
                  {t("filetools.moreFiles", { count: result.outputPaths.length - 6 })}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Zona Drop o Coda File */}
      {count === 0 ? (
        <div
          onClick={handlePickForActiveTool}
          className={`mb-2 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-3 py-3 text-center transition cursor-pointer ${
            isDragOver
              ? "wdi-accent-border-strong wdi-accent-soft"
              : "border-black/15 bg-white/45 hover:bg-white/75 dark:border-white/15 dark:bg-white/3 dark:hover:bg-white/6"
          }`}
        >
          {activeMeta && (
            <div className={`mb-1 flex h-10 w-10 items-center justify-center rounded-xl ${activeMeta.badgeClass}`}>
              <ToolGlyph tool={activeMeta.id} className="h-6 w-6" />
            </div>
          )}
          <div className="text-[10px] font-bold">
            {isDragOver ? t("filetools.dropNow") : dropHint}
          </div>
          <div className="text-[10px] opacity-60">
            {t("filetools.clickToPickHint")}
          </div>
        </div>
      ) : (
        <div className="mb-2 max-h-20.5 space-y-1 overflow-y-auto pr-0.5">
          {filePaths.map((fp, idx) => (
            <div
              key={`${fp}-${idx}`}
              className="flex items-center justify-between gap-1.5 rounded-lg border border-black/5 bg-white/70 px-2 py-1 text-[10px] dark:border-white/10 dark:bg-white/4"
            >
              <div className="min-w-0 flex-1 truncate">
                <span className="font-semibold">{baseName(fp)}</span>
                <span className="ml-1.5 text-[10px] opacity-70">
                  ({parentFolderName(fp, t("filetools.sourceFolder"))})
                </span>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                {canOrderList && (
                  <>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveFile(idx, -1)}
                      className="rounded px-1 text-[10px] opacity-65 hover:bg-black/10 hover:opacity-100 disabled:opacity-25 dark:hover:bg-white/10 cursor-pointer"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={idx === filePaths.length - 1}
                      onClick={() => onMoveFile(idx, 1)}
                      className="rounded px-1 text-[10px] opacity-65 hover:bg-black/10 hover:opacity-100 disabled:opacity-25 dark:hover:bg-white/10 cursor-pointer"
                    >
                      ↓
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => onRemoveFileAt(idx)}
                  className="rounded px-1 font-bold text-rose-500 opacity-70 hover:bg-rose-500/15 hover:opacity-100 cursor-pointer"
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CONTROLLI SPECIFICI PER TOOL */}
      <FileToolsPanels
        activeTool={activeTool}
        count={count}
        isBusy={isBusy}
        pdfPageCount={pdfPageCount}
        archiveFilesCount={archiveFilesCount}
        onUpdatePrefs={onUpdatePrefs}
        resizePresets={resizePresets}
        scalePct={scalePct}
        setScalePct={setScalePct}
        qualityPct={qualityPct}
        setQualityPct={setQualityPct}
        convertToJpeg={convertToJpeg}
        setConvertToJpeg={setConvertToJpeg}
        presetDraftName={presetDraftName}
        setPresetDraftName={setPresetDraftName}
        onRunResizeCompress={onRunResizeCompress}
        targetFormat={targetFormat}
        setTargetFormat={setTargetFormat}
        convertQuality={convertQuality}
        setConvertQuality={setConvertQuality}
        onRunConvertFormat={onRunConvertFormat}
        pdfPageMode={pdfPageMode}
        setPdfPageMode={setPdfPageMode}
        imgPdfQuality={imgPdfQuality}
        setImgPdfQuality={setImgPdfQuality}
        onRunImagesToPdf={onRunImagesToPdf}
        renameOpts={renameOpts}
        setRenameOpts={setRenameOpts}
        renamePreviewList={renamePreviewList}
        onRunBatchRename={onRunBatchRename}
        pdfSubMode={pdfSubMode}
        setPdfSubMode={setPdfSubMode}
        pageRange={pageRange}
        setPageRange={setPageRange}
        onRunMergePdfs={onRunMergePdfs}
        onRunExtractPdfPages={onRunExtractPdfPages}
        archiveSubMode={archiveSubMode}
        setArchiveSubMode={setArchiveSubMode}
        archiveName={archiveName}
        setArchiveName={setArchiveName}
        onRunCreateZipArchive={onRunCreateZipArchive}
        onRunExtractArchives={onRunExtractArchives}
      />
    </div>
  );
};
