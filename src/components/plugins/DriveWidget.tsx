import React, { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useI18n } from "../../i18n";
import { EtchedDivider } from "../ui/EtchedDivider";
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
  formatDownloadEta,
  formatDownloadBytes,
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
}) => {
  const { t } = useI18n();
  const prefersReducedMotion = useReducedMotion();
  const [searchFilter, setSearchFilter] = useState("");
  const q = searchFilter.trim().toLowerCase();
  const visibleLocalFiles = recentFiles.items
    .filter(
      (f) =>
        !q ||
        f.name.toLowerCase().includes(q) ||
        f.folderName.toLowerCase().includes(q)
    )
    .slice(0, recentPrefs.maxItems);
  const filteredDriveSource = google.recentFiles.filter(
    (f) =>
      isDriveFileAllowed(f, drivePrefs) &&
      (!q ||
        f.name.toLowerCase().includes(q) ||
        (f.modifiedBy && f.modifiedBy.toLowerCase().includes(q)) ||
        (f.sharedDriveName && f.sharedDriveName.toLowerCase().includes(q)))
  );
  const visibleDriveFiles = filteredDriveSource.slice(0, drivePrefs.maxItems);

  const visibleActiveDownloads = downloads
    ? filterDownloadsByQuery(downloads.active, q)
    : [];
  const visibleCompletedDownloads = downloads
    ? filterDownloadsByQuery(downloads.recentCompleted, q).slice(0, 3)
    : [];
  const hasDownloadRows =
    visibleActiveDownloads.length > 0 || visibleCompletedDownloads.length > 0;
  const activeSummary = summarizeActiveDownloads(visibleActiveDownloads);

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
          aria-label={google.authenticated ? t("drive.refreshBoth") : t("drive.refreshLocal")}
          title={google.authenticated ? t("drive.refreshBoth") : t("drive.refreshLocal")}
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

      {hasDownloadRows && (
        <div className="rounded-xl bg-black/3 px-2 py-1.5 space-y-1 dark:bg-white/4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <svg
                aria-hidden="true"
                className={`h-3 w-3 shrink-0 ${
                  visibleActiveDownloads.length > 0
                    ? activeSummary.allStalled
                      ? "text-amber-500"
                      : "wdi-accent-icon animate-pulse"
                    : "text-emerald-500"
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
              <span className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                {t("downloads.heading")}
              </span>
              {visibleActiveDownloads.length > 0 && (
                <span className="rounded-full wdi-accent-chip px-1.5 text-[9.5px] font-bold tabular-nums leading-tight">
                  {t("downloads.activeCount", {
                    count: visibleActiveDownloads.length,
                  })}
                </span>
              )}
              {visibleActiveDownloads.length > 0 &&
                !activeSummary.allStalled &&
                activeSummary.totalSpeedBps > 0 && (
                  <span className="text-[9.5px] font-semibold tabular-nums opacity-65">
                    {formatDownloadSpeed(activeSummary.totalSpeedBps)}
                  </span>
                )}
            </div>

            {visibleCompletedDownloads.length > 0 && onClearCompletedDownloads && (
              <button
                type="button"
                onClick={onClearCompletedDownloads}
                title={t("downloads.clearCompletedTitle")}
                aria-label={t("downloads.clearCompletedTitle")}
                className="rounded px-1 text-[10px] font-semibold opacity-60 transition hover:bg-black/8 hover:opacity-100 dark:hover:bg-white/12 cursor-pointer"
              >
                ×
              </button>
            )}
          </div>

          <div className="max-h-22 space-y-1 overflow-y-auto pr-0.5">
            {visibleActiveDownloads.map((item) => {
              const pct = computeDownloadPercent(item.bytesDownloaded, item.totalBytes);
              const totalKnown = typeof item.totalBytes === "number" ? item.totalBytes : null;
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
              const srcTag =
                item.progressSource && item.progressSource !== "disk"
                  ? ` (${item.progressSource})`
                  : "";
              return (
                <div
                  key={item.id}
                  title={`${item.tempPath}${srcTag}`}
                  className="space-y-1 rounded-lg bg-black/4 px-2 py-1.5 dark:bg-white/5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 truncate text-[10.5px] font-medium leading-tight">
                      {item.displayName}
                    </div>
                    <div className="shrink-0 text-[10px] font-bold leading-tight tabular-nums">
                      {isDeterminate ? `${pct}%` : sizeText}
                    </div>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={item.displayName}
                    aria-valuenow={pct !== null ? pct : undefined}
                    aria-valuemin={pct !== null ? 0 : undefined}
                    aria-valuemax={pct !== null ? 100 : undefined}
                    className="relative h-1 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12"
                  >
                    {pct !== null ? (
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                          item.isStalled ? "bg-amber-500/75" : "wdi-accent-bg"
                        }`}
                      />
                    ) : item.isStalled ? (
                      <div className="h-full w-full rounded-full bg-amber-500/45" />
                    ) : prefersReducedMotion ? (
                      <div className="h-full w-full rounded-full wdi-accent-bg opacity-65" />
                    ) : (
                      <motion.div
                        aria-hidden="true"
                        initial={{ x: "-100%" }}
                        animate={{ x: "300%" }}
                        transition={{
                          duration: 1.35,
                          ease: "easeInOut",
                          repeat: Infinity,
                        }}
                        className="h-full w-1/3 rounded-full wdi-accent-bg"
                      />
                    )}
                  </div>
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

            {visibleCompletedDownloads.map((done) => (
              <div
                key={done.id}
                onClick={() => onOpenDownloadedFile?.(done.filePath)}
                title={t("drive.openFileTitle", { path: done.filePath })}
                className="group flex items-center justify-between gap-1.5 rounded-lg bg-black/4 px-1.5 py-1 transition wdi-accent-row-hover dark:bg-white/5 cursor-pointer"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="shrink-0 rounded bg-emerald-500/20 px-1 py-px text-[9.5px] font-bold text-emerald-700 dark:text-emerald-300">
                    ✓
                  </span>
                  <span className="truncate text-[10.5px] font-medium wdi-group-hover-accent-text">
                    {done.name}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <span className="text-[9.5px] tabular-nums opacity-65">
                    {formatDownloadBytes(done.sizeBytes)}
                  </span>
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
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)_2px_minmax(0,1fr)] items-stretch gap-3">
      {/* SEZIONE DI SINISTRA: File recenti aperti sul dispositivo */}
      <div className="flex min-w-0 flex-col">
        {visibleLocalFiles.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-xl bg-black/3 px-2 py-3 text-center text-[10px] opacity-70 dark:bg-white/4">
            {t("drive.noLocalFiles")}
          </div>
        ) : (
          <div className="max-h-47 space-y-1 overflow-y-auto pr-0.5">
              {visibleLocalFiles.map((file) => {
                const badge = localFileBadge(file);
                return (
                  <div
                    key={file.id}
                    onClick={() => onOpenRecentFile(file.filePath)}
                    title={t("drive.openFileTitle", { path: file.filePath })}
                    className="group flex items-center justify-between gap-1.5 rounded-lg bg-black/3 px-1.5 py-1 transition wdi-accent-row-hover dark:bg-white/4 cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`shrink-0 rounded px-1 py-0.5 text-[10px] font-bold ${badge.color}`}
                      >
                        {badge.label}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] font-medium leading-tight wdi-group-hover-accent-text">
                          {file.name}
                        </div>
                        <div className="truncate text-[10px] opacity-70">
                          {file.folderName}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[10px] tabular-nums opacity-60">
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
                          className="rounded px-1 py-0.5 text-[10px] font-bold wdi-accent-text wdi-accent-soft-hover opacity-0 transition group-hover:opacity-90 hover:opacity-100! cursor-pointer"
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
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      <EtchedDivider orientation="vertical" />

      {/* SEZIONE DI DESTRA: File recenti Google Drive & Drive Condivisi */}
      <div className="flex min-w-0 flex-col">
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
          <div className="flex flex-1 items-center justify-center rounded-xl bg-black/3 px-2 py-3 text-center text-[10px] opacity-75 dark:bg-white/4">
            {google.driveError || t("drive.noDriveFiles")}
          </div>
        ) : (
          <div className="max-h-47 space-y-1 overflow-y-auto pr-0.5">
              {visibleDriveFiles.map((file) => {
                const badge = driveFileBadge(file.fileType);
                const sharedLabel = file.isSharedDrive
                  ? file.sharedDriveName ?? t("drive.sharedDrive")
                  : null;
                const authorLabel = file.modifiedBy
                  ? t("drive.modifiedByShort", { name: file.modifiedBy })
                  : null;
                const tooltipParts = [
                  file.name,
                  sharedLabel ? t("drive.sharedDrivePrefix", { name: sharedLabel }) : t("drive.myDrive"),
                  file.modifiedBy ? t("drive.lastModifiedBy", { name: file.modifiedBy }) : null,
                  t("drive.updatedAt", { time: file.modifiedLabel }),
                ].filter(Boolean);

                return (
                  <div
                    key={file.id}
                    onClick={() => onOpenUrl(file.webViewLink)}
                    title={tooltipParts.join("\n")}
                    className="group flex items-center justify-between gap-1.5 rounded-lg bg-black/3 px-1.5 py-1 transition wdi-accent-row-hover dark:bg-white/4 cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span
                        className={`shrink-0 rounded px-1 py-0.5 text-[10px] font-bold ${badge.color}`}
                      >
                        {badge.label}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] font-medium leading-tight wdi-group-hover-accent-text">
                          {file.name}
                        </div>
                        <div className="flex items-center gap-1 truncate text-[10px] opacity-65">
                          {sharedLabel && (
                            <span className="shrink-0 rounded wdi-accent-chip px-1 text-[10px] font-bold">
                              {sharedLabel}
                            </span>
                          )}
                          <span className="truncate">
                            {authorLabel ?? t("drive.myDrive")}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className="shrink-0 text-[10px] tabular-nums opacity-60">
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
