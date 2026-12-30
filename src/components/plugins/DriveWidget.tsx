import React, { useMemo, useState } from "react";
import { useI18n } from "../../i18n";
import { EtchedDivider } from "../ui/EtchedDivider";
import { WavyLinearProgress } from "../ui/WavyLinearProgress";
import {
  buildDriveExtensionHint,
  isLikelyImagePath,
  isUnconfirmedDownloadName,
  useFileIcons,
} from "../../hooks/useFileIcons";
import {
  DownloadsStatePayload,
  DriveFileItem,
  DrivePreferences,
  GoogleWorkspacePayload,
  RecentFilesPreferences,
  RecentFilesStatePayload,
  RecentLocalFileItem,
} from "../../types/plugins";
import {
  computeDownloadPercent,
  estimateDownloadEtaSeconds,
  filterDownloadsByQuery,
  formatDownloadBytes,
  formatDownloadEta,
  formatDownloadSpeed,
  summarizeActiveDownloads,
} from "../../utils/downloadsCore";

export function isDriveFileAllowed(
  file: DriveFileItem,
  prefs: DrivePreferences
): boolean {
  if (!file.isSharedDrive) {
    return true;
  }
  if (!prefs.includeSharedDrives) {
    return false;
  }
  if (prefs.enabledSharedDriveIds === null || prefs.enabledSharedDriveIds === undefined) {
    return true;
  }
  if (!file.sharedDriveId) {
    return false;
  }
  return prefs.enabledSharedDriveIds.includes(file.sharedDriveId);
}

function driveFileBadge(type: DriveFileItem["fileType"]): {
  label: string;
  color: string;
} {
  switch (type) {
    case "doc":
      return {
        label: "DOC",
        color: "bg-blue-500/20 text-blue-600 dark:text-blue-400",
      };
    case "sheet":
      return {
        label: "XLS",
        color: "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400",
      };
    case "slide":
      return {
        label: "PPT",
        color: "bg-amber-500/20 text-amber-600 dark:text-amber-400",
      };
    case "folder":
      return {
        label: "DIR",
        color: "bg-zinc-500/25 text-zinc-600 dark:text-zinc-300",
      };
    case "pdf":
      return {
        label: "PDF",
        color: "bg-rose-500/20 text-rose-600 dark:text-rose-400",
      };
    default:
      return {
        label: "FILE",
        color: "bg-violet-500/20 text-violet-600 dark:text-violet-300",
      };
  }
}

function localFileBadge(item: RecentLocalFileItem): {
  label: string;
  color: string;
} {
  const shortExt = item.extension.slice(0, 4) || "FILE";
  switch (item.fileType) {
    case "doc":
      return {
        label: shortExt,
        color: "bg-sky-500/20 text-sky-700 dark:text-sky-300",
      };
    case "sheet":
      return {
        label: shortExt,
        color: "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300",
      };
    case "slide":
      return {
        label: shortExt,
        color: "bg-amber-500/20 text-amber-700 dark:text-amber-300",
      };
    case "pdf":
      return {
        label: "PDF",
        color: "bg-rose-500/20 text-rose-600 dark:text-rose-300",
      };
    case "image":
      return {
        label: shortExt,
        color: "bg-cyan-500/20 text-cyan-700 dark:text-cyan-300",
      };
    case "video":
    case "audio":
      return {
        label: shortExt,
        color: "bg-fuchsia-500/20 text-fuchsia-700 dark:text-fuchsia-300",
      };
    case "archive":
      return {
        label: shortExt,
        color: "bg-orange-500/20 text-orange-700 dark:text-orange-300",
      };
    case "code":
      return {
        label: shortExt,
        color: "bg-teal-500/20 text-teal-700 dark:text-teal-300",
      };
    default:
      return {
        label: shortExt,
        color: "bg-zinc-500/20 text-zinc-700 dark:text-zinc-300",
      };
  }
}

function downloadExtBadge(fileName: string): string {
  if (isUnconfirmedDownloadName(fileName)) return "FILE";
  const dotIdx = fileName.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === fileName.length - 1) return "FILE";
  const ext = fileName.slice(dotIdx + 1).trim().toUpperCase();
  return ext.slice(0, 4) || "FILE";
}

function buildDownloadIconHint(displayName: string): string | null {
  if (isUnconfirmedDownloadName(displayName)) return null;
  const dotIdx = displayName.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === displayName.length - 1) return null;
  const ext = displayName.slice(dotIdx + 1).trim().toLowerCase();
  if (!/^[a-z0-9]{1,6}$/.test(ext)) return null;
  return `__lembo_ext__.${ext}`;
}

const FileThumbOrBadge: React.FC<{
  src: string | null | undefined;
  isPhoto: boolean;
  label: string;
  badgeClass: string;
}> = ({ src, isPhoto, label, badgeClass }) => {
  if (src) {
    return (
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-md ${
          isPhoto
            ? "bg-zinc-950/10 ring-1 ring-black/10 dark:bg-white/10 dark:ring-white/15"
            : ""
        }`}
      >
        <img
          src={src}
          alt=""
          draggable={false}
          className={isPhoto ? "h-full w-full object-cover" : "h-5.5 w-5.5 object-contain"}
        />
      </span>
    );
  }
  return (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[8.5px] font-extrabold leading-none ${badgeClass}`}
    >
      {label.slice(0, 4)}
    </span>
  );
};

interface DriveExpandedCardProps {
  recentFiles: RecentFilesStatePayload;
  recentPrefs: RecentFilesPreferences;
  isRefreshingRecent?: boolean;
  onRefreshRecent: () => void;
  onOpenRecentFile: (filePath: string) => void;
  onOpenRecentLocation: (filePath: string) => void;
  onAddToShelf?: (filePath: string) => void;
  google: GoogleWorkspacePayload;
  drivePrefs: DrivePreferences;
  isSyncingGoogle?: boolean;
  onConnectGoogle: () => void;
  onRefreshGoogle: () => void;
  onOpenUrl: (url: string | null) => void;
  onOpenDriveSettings: () => void;
  downloads?: DownloadsStatePayload;
  isRefreshingDownloads?: boolean;
  onRefreshDownloads?: () => void;
  onOpenDownloadedFile?: (filePath: string) => void;
  onRevealDownloadedFile?: (filePath: string) => void;
  onClearCompletedDownloads?: () => void;
  chromiumProgressEnabled?: boolean;
  onToggleChromiumProgress?: () => void;
  animationsEnabled?: boolean;
}

export const DriveExpandedCard: React.FC<DriveExpandedCardProps> = ({
  recentFiles,
  recentPrefs,
  isRefreshingRecent = false,
  onRefreshRecent,
  onOpenRecentFile,
  onOpenRecentLocation,
  onAddToShelf,
  google,
  drivePrefs,
  isSyncingGoogle = false,
  onConnectGoogle,
  onRefreshGoogle,
  onOpenUrl,
  onOpenDriveSettings,
  downloads,
  isRefreshingDownloads = false,
  onRefreshDownloads,
  onOpenDownloadedFile,
  onRevealDownloadedFile,
  onClearCompletedDownloads,
  chromiumProgressEnabled = false,
  onToggleChromiumProgress,
  animationsEnabled = true,
}) => {
  const { t } = useI18n();
  const [searchFilter, setSearchFilter] = useState("");
  const q = searchFilter.trim().toLowerCase();

  const visibleLocalFiles = useMemo(
    () =>
      recentFiles.items
        .filter(
          (f) =>
            !q ||
            f.name.toLowerCase().includes(q) ||
            f.folderName.toLowerCase().includes(q)
        )
        .slice(0, recentPrefs.maxItems),
    [recentFiles.items, q, recentPrefs.maxItems]
  );

  const visibleDriveFiles = useMemo(
    () =>
      google.recentFiles
        .filter(
          (f) =>
            isDriveFileAllowed(f, drivePrefs) &&
            (!q ||
              f.name.toLowerCase().includes(q) ||
              (f.modifiedBy && f.modifiedBy.toLowerCase().includes(q)) ||
              (f.sharedDriveName && f.sharedDriveName.toLowerCase().includes(q)))
        )
        .slice(0, drivePrefs.maxItems),
    [google.recentFiles, drivePrefs, q]
  );

  const visibleActiveDownloads = useMemo(
    () => (downloads ? filterDownloadsByQuery(downloads.active, q) : []),
    [downloads, q]
  );

  const visibleCompletedDownloads = useMemo(
    () =>
      downloads
        ? filterDownloadsByQuery(downloads.recentCompleted, q).slice(0, 6)
        : [],
    [downloads, q]
  );

  const iconKeys = useMemo(() => {
    const list: string[] = [];
    for (const f of visibleLocalFiles) {
      if (f.filePath) list.push(f.filePath);
    }
    for (const done of visibleCompletedDownloads) {
      if (done.filePath) list.push(done.filePath);
    }
    for (const item of visibleActiveDownloads) {
      const hint = buildDownloadIconHint(item.displayName);
      if (hint) list.push(hint);
    }
    for (const df of visibleDriveFiles) {
      const hint = buildDriveExtensionHint(df);
      if (hint) list.push(hint);
    }
    return list;
  }, [
    visibleLocalFiles,
    visibleCompletedDownloads,
    visibleActiveDownloads,
    visibleDriveFiles,
  ]);

  const iconMap = useFileIcons(iconKeys, true);
  const activeSummary = summarizeActiveDownloads(visibleActiveDownloads);
  const hasAnyDownloadRow =
    visibleActiveDownloads.length > 0 || visibleCompletedDownloads.length > 0;

  const isAnyRefreshing =
    isRefreshingRecent || isSyncingGoogle || isRefreshingDownloads;

  const handleRefreshAll = () => {
    onRefreshRecent();
    onRefreshDownloads?.();
    if (google.authenticated) {
      onRefreshGoogle();
    }
  };

  return (
    <div onClick={(e) => e.stopPropagation()} className="space-y-2">
      {/* Barra filtro globale + refresh combinato */}
      <div className="flex items-center gap-1.5">
        <div className="relative min-w-0 flex-1">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 opacity-60"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
          </svg>
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder={t("drive.filterPh")}
            aria-label={t("drive.filterAria")}
            className="h-7 w-full rounded-xl border border-transparent bg-black/5 pl-7 pr-6 text-[10px] font-medium outline-none transition placeholder:opacity-80 wdi-accent-border-focus dark:bg-white/8"
          />
          {searchFilter && (
            <button
              type="button"
              onClick={() => setSearchFilter("")}
              aria-label={t("drive.clearFilterAria")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold opacity-60 hover:opacity-100 cursor-pointer"
            >
              ×
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleRefreshAll}
          aria-label={
            google.authenticated ? t("drive.refreshBoth") : t("drive.refreshLocal")
          }
          title={
            google.authenticated ? t("drive.refreshBoth") : t("drive.refreshLocal")
          }
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-black/5 opacity-80 transition wdi-accent-row-hover hover:opacity-100 dark:bg-white/8 cursor-pointer"
        >
          <svg
            aria-hidden="true"
            className={`h-3.5 w-3.5 ${
              isAnyRefreshing ? "animate-spin wdi-accent-icon" : ""
            }`}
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
        </button>
      </div>

      {/* Layout a 3 colonne: Download | File locali | Google Drive */}
      <div className="grid grid-cols-[minmax(0,1fr)_2px_minmax(0,1fr)_2px_minmax(0,1fr)] items-stretch gap-3">
        {/* COLONNA 1 (SINISTRA): Download */}
        <div className="flex min-w-0 flex-col">
          <div className="mb-1.5 flex items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <svg
                aria-hidden="true"
                className={`h-3 w-3 shrink-0 ${
                  visibleActiveDownloads.length > 0
                    ? activeSummary.allStalled
                      ? "text-amber-500"
                      : "wdi-accent-icon animate-pulse"
                    : "opacity-65"
                }`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                viewBox="0 0 24 24"
              >
                <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
              </svg>
              <span className="truncate text-[10px] font-bold uppercase tracking-wider opacity-75">
                {t("downloads.heading")}
              </span>
              {visibleActiveDownloads.length > 0 && (
                <span className="shrink-0 rounded-full wdi-accent-chip px-1.5 text-[9px] font-bold tabular-nums leading-tight">
                  {visibleActiveDownloads.length}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {onToggleChromiumProgress && (
                <button
                  type="button"
                  onClick={onToggleChromiumProgress}
                  title={
                    chromiumProgressEnabled
                      ? t("downloads.chromiumChipOnTitle")
                      : t("downloads.chromiumChipOffTitle")
                  }
                  className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold leading-none transition cursor-pointer ${
                    chromiumProgressEnabled
                      ? "wdi-accent-chip"
                      : "bg-black/6 opacity-65 hover:bg-black/10 hover:opacity-100 dark:bg-white/10 dark:hover:bg-white/16"
                  }`}
                >
                  {t("downloads.chromiumChip")}
                </button>
              )}
              {visibleCompletedDownloads.length > 0 && onClearCompletedDownloads && (
                <button
                  type="button"
                  onClick={onClearCompletedDownloads}
                  title={t("downloads.clearCompletedTitle")}
                  aria-label={t("downloads.clearCompletedTitle")}
                  className="rounded px-1 text-[10px] font-bold opacity-60 transition hover:bg-black/8 hover:opacity-100 dark:hover:bg-white/12 cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          {!hasAnyDownloadRow ? (
            <div className="flex flex-1 items-center justify-center rounded-xl bg-black/3 px-2 py-4 text-center text-[10px] opacity-65 dark:bg-white/4">
              {t("downloads.empty")}
            </div>
          ) : (
            <div className="max-h-52 space-y-1 overflow-y-auto pr-0.5">
              {visibleActiveDownloads.map((item) => {
                const pct = computeDownloadPercent(
                  item.bytesDownloaded,
                  item.totalBytes
                );
                const totalKnown =
                  typeof item.totalBytes === "number" ? item.totalBytes : null;
                const isDeterminate = pct !== null && totalKnown !== null;
                const sizeText =
                  totalKnown !== null && pct !== null
                    ? `${formatDownloadBytes(item.bytesDownloaded)} / ${formatDownloadBytes(totalKnown)}`
                    : formatDownloadBytes(item.bytesDownloaded);
                const etaLabel = isDeterminate
                  ? formatDownloadEta(
                      estimateDownloadEtaSeconds(
                        item.bytesDownloaded,
                        totalKnown,
                        item.bytesPerSec,
                        item.isStalled
                      )
                    )
                  : "";
                const speedLabel = item.isStalled
                  ? t("downloads.stalled")
                  : formatDownloadSpeed(item.bytesPerSec);
                const rightMeta = [speedLabel, etaLabel].filter(Boolean).join(" · ");
                const hint = buildDownloadIconHint(item.displayName);
                const iconSrc = hint ? iconMap[hint] : null;
                const srcTag = item.progressSource ? ` [${item.progressSource}]` : "";
                const waveColor = item.isStalled ? "#f59e0b" : "var(--wdi-accent)";

                return (
                  <div
                    key={item.id}
                    title={`${item.tempPath}${srcTag}`}
                    className="space-y-1 rounded-lg bg-black/3 px-1.5 py-1.5 dark:bg-white/4"
                  >
                    <div className="flex items-center gap-1.5">
                      <FileThumbOrBadge
                        src={iconSrc}
                        isPhoto={false}
                        label={downloadExtBadge(item.displayName)}
                        badgeClass="wdi-accent-chip"
                      />
                      <div className="min-w-0 flex-1 truncate text-[10.5px] font-medium leading-tight">
                        {item.displayName}
                      </div>
                      <span className="shrink-0 text-[10px] font-bold leading-tight tabular-nums">
                        {isDeterminate ? `${pct}%` : formatDownloadBytes(item.bytesDownloaded)}
                      </span>
                    </div>

                    <WavyLinearProgress
                      role="progressbar"
                      ariaLabel={item.displayName}
                      ariaValueNow={pct !== null ? pct : undefined}
                      progressPct={pct !== null ? pct : 0}
                      heightPx={10}
                      strokeWidth={2.4}
                      amplitudePx={1.6}
                      wavelengthPx={18}
                      color={waveColor}
                      animate={!item.isStalled}
                      indeterminate={pct === null && !item.isStalled}
                      flat={item.isStalled}
                      animationsEnabled={animationsEnabled}
                    />

                    <div className="flex items-center justify-between gap-2 text-[9px] font-semibold leading-tight tabular-nums">
                      <span className="truncate opacity-70">{sizeText}</span>
                      {rightMeta && (
                        <span
                          className={`shrink-0 ${
                            item.isStalled
                              ? "text-amber-600 dark:text-amber-300"
                              : "opacity-65"
                          }`}
                        >
                          {rightMeta}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {visibleCompletedDownloads.map((done) => {
                const iconSrc = iconMap[done.filePath] ?? null;
                const isPhoto = isLikelyImagePath(done.filePath);
                return (
                  <div
                    key={done.id}
                    onClick={() => onOpenDownloadedFile?.(done.filePath)}
                    title={t("drive.openFileTitle", { path: done.filePath })}
                    className="group flex items-center justify-between gap-1.5 rounded-lg bg-black/3 px-1.5 py-1 transition wdi-accent-row-hover dark:bg-white/4 cursor-pointer"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <FileThumbOrBadge
                        src={iconSrc}
                        isPhoto={isPhoto}
                        label={downloadExtBadge(done.name)}
                        badgeClass="bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[10.5px] font-medium leading-tight wdi-group-hover-accent-text">
                          {done.name}
                        </div>
                        <div className="truncate text-[9.5px] tabular-nums opacity-65">
                          {formatDownloadBytes(done.sizeBytes)}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      {onAddToShelf && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddToShelf(done.filePath);
                          }}
                          title={t("drive.sendToShelfTitle")}
                          className="rounded px-1 py-0.5 text-[10px] font-bold wdi-accent-text wdi-accent-soft-hover opacity-0 transition group-hover:opacity-90 hover:opacity-100! cursor-pointer"
                        >
                          +
                        </button>
                      )}
                      {onRevealDownloadedFile && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRevealDownloadedFile(done.filePath);
                          }}
                          title={t("downloads.revealTitle")}
                          className="rounded p-0.5 opacity-0 transition hover:bg-black/10 group-hover:opacity-80 hover:opacity-100! dark:hover:bg-white/15 cursor-pointer"
                        >
                          <svg
                            className="h-2.5 w-2.5"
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
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <EtchedDivider orientation="vertical" />

        {/* COLONNA 2 (CENTRALE): File locali recenti */}
        <div className="flex min-w-0 flex-col">
          <div className="mb-1.5 flex items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <svg
                aria-hidden="true"
                className="h-3 w-3 shrink-0 opacity-65"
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
              <span className="truncate text-[10px] font-bold uppercase tracking-wider opacity-75">
                {t("drive.colLocal")}
              </span>
            </div>
            {visibleLocalFiles.length > 0 && (
              <span className="shrink-0 text-[9.5px] font-semibold tabular-nums opacity-55">
                {visibleLocalFiles.length}
              </span>
            )}
          </div>

          {visibleLocalFiles.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl bg-black/3 px-2 py-4 text-center text-[10px] opacity-65 dark:bg-white/4">
              {t("drive.noLocalFiles")}
            </div>
          ) : (
            <div className="max-h-52 space-y-1 overflow-y-auto pr-0.5">
              {visibleLocalFiles.map((file) => {
                const badge = localFileBadge(file);
                const iconSrc = iconMap[file.filePath] ?? null;
                const isPhoto =
                  file.fileType === "image" || isLikelyImagePath(file.filePath);
                return (
                  <div
                    key={file.id}
                    onClick={() => onOpenRecentFile(file.filePath)}
                    title={t("drive.openFileTitle", { path: file.filePath })}
                    className="group flex items-center justify-between gap-1.5 rounded-lg bg-black/3 px-1.5 py-1 transition wdi-accent-row-hover dark:bg-white/4 cursor-pointer"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <FileThumbOrBadge
                        src={iconSrc}
                        isPhoto={isPhoto}
                        label={badge.label}
                        badgeClass={badge.color}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[10.5px] font-medium leading-tight wdi-group-hover-accent-text">
                          {file.name}
                        </div>
                        <div className="truncate text-[9.5px] opacity-65">
                          {file.folderName}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <span className="text-[9.5px] tabular-nums opacity-55 group-hover:hidden">
                        {file.modifiedLabel}
                      </span>
                      {onAddToShelf && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddToShelf(file.filePath);
                          }}
                          title={t("drive.sendToShelfTitle")}
                          className="hidden rounded px-1 py-0.5 text-[10px] font-bold wdi-accent-text wdi-accent-soft-hover group-hover:inline-flex cursor-pointer"
                        >
                          +
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenRecentLocation(file.filePath);
                        }}
                        title={t("settings.drive.openFolder")}
                        className="hidden rounded p-0.5 opacity-80 transition hover:bg-black/10 hover:opacity-100 group-hover:inline-flex dark:hover:bg-white/15 cursor-pointer"
                      >
                        <svg
                          className="h-2.5 w-2.5"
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
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <EtchedDivider orientation="vertical" />

        {/* COLONNA 3 (DESTRA): Google Drive & Drive Condivisi */}
        <div className="flex min-w-0 flex-col">
          <div className="mb-1.5 flex items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <svg
                aria-hidden="true"
                className="h-3 w-3 shrink-0 opacity-65"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M7 18a4 4 0 0 1-.8-7.92A5.5 5.5 0 0 1 16.9 9 3.5 3.5 0 0 1 17 16H7z"
                />
              </svg>
              <span className="truncate text-[10px] font-bold uppercase tracking-wider opacity-75">
                {t("drive.colGoogle")}
              </span>
            </div>
            {google.authenticated && visibleDriveFiles.length > 0 && (
              <span className="shrink-0 text-[9.5px] font-semibold tabular-nums opacity-55">
                {visibleDriveFiles.length}
              </span>
            )}
          </div>

          {!google.authenticated ? (
            <div className="flex flex-1 flex-col items-start justify-center gap-1.5 rounded-xl bg-black/3 p-2.5 dark:bg-white/4">
              <div className="text-[10px] opacity-75">
                {t("drive.connectPrompt")}
              </div>
              <button
                type="button"
                onClick={
                  google.hasClientCredentials
                    ? onConnectGoogle
                    : onOpenDriveSettings
                }
                disabled={google.authInProgress}
                className="rounded-lg wdi-accent-solid px-2 py-1 text-[10px] font-semibold shadow-xs transition disabled:opacity-50 cursor-pointer"
              >
                {google.authInProgress
                  ? t("drive.browserWait")
                  : google.hasClientCredentials
                  ? t("settings.pills.connectGoogle")
                  : t("drive.openSettings")}
              </button>
            </div>
          ) : visibleDriveFiles.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl bg-black/3 px-2 py-4 text-center text-[10px] opacity-70 dark:bg-white/4">
              {google.driveError || t("drive.noDriveFiles")}
            </div>
          ) : (
            <div className="max-h-52 space-y-1 overflow-y-auto pr-0.5">
              {visibleDriveFiles.map((file) => {
                const badge = driveFileBadge(file.fileType);
                const hint = buildDriveExtensionHint(file);
                const iconSrc = hint ? iconMap[hint] : null;
                const sharedLabel = file.isSharedDrive
                  ? file.sharedDriveName ?? t("drive.sharedDrive")
                  : null;
                const authorLabel = file.modifiedBy
                  ? t("drive.modifiedByShort", { name: file.modifiedBy })
                  : null;
                const tooltipParts = [
                  file.name,
                  sharedLabel
                    ? t("drive.sharedDrivePrefix", { name: sharedLabel })
                    : t("drive.myDrive"),
                  file.modifiedBy
                    ? t("drive.lastModifiedBy", { name: file.modifiedBy })
                    : null,
                  t("drive.updatedAt", { time: file.modifiedLabel }),
                ].filter(Boolean);

                return (
                  <div
                    key={file.id}
                    onClick={() => onOpenUrl(file.webViewLink)}
                    title={tooltipParts.join("\n")}
                    className="group flex items-center justify-between gap-1.5 rounded-lg bg-black/3 px-1.5 py-1 transition wdi-accent-row-hover dark:bg-white/4 cursor-pointer"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <FileThumbOrBadge
                        src={iconSrc}
                        isPhoto={false}
                        label={badge.label}
                        badgeClass={badge.color}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[10.5px] font-medium leading-tight wdi-group-hover-accent-text">
                          {file.name}
                        </div>
                        <div className="flex items-center gap-1 truncate text-[9.5px] opacity-65">
                          {sharedLabel && (
                            <span className="shrink-0 rounded wdi-accent-chip px-1 text-[9px] font-bold">
                              {sharedLabel}
                            </span>
                          )}
                          <span className="truncate">
                            {authorLabel ?? t("drive.myDrive")}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className="shrink-0 text-[9.5px] tabular-nums opacity-55">
                      {file.modifiedLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
