export const TEMP_DOWNLOAD_EXTENSIONS = [
  "crdownload",
  "part",
  "opdownload",
  "download",
] as const;

export function isTempDownloadFileName(fileName: string): boolean {
  const trimmed = fileName.trim();
  const dotIdx = trimmed.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === trimmed.length - 1) return false;
  const ext = trimmed.slice(dotIdx + 1).toLowerCase();
  return (TEMP_DOWNLOAD_EXTENSIONS as readonly string[]).includes(ext);
}

export function cleanDownloadDisplayName(fileName: string): string {
  const trimmed = fileName.trim();
  if (!isTempDownloadFileName(trimmed)) return trimmed;
  const dotIdx = trimmed.lastIndexOf(".");
  const base = trimmed.slice(0, dotIdx).trim();
  return base || trimmed;
}

export function formatDownloadBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  const decimals = idx === 0 ? 0 : value >= 100 ? 0 : 1;
  return `${value.toFixed(decimals)} ${units[idx]}`;
}

export function formatDownloadSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return "";
  return `${formatDownloadBytes(bytesPerSec)}/s`;
}

export interface ActiveDownloadLike {
  bytesDownloaded: number;
  bytesPerSec: number;
  isStalled: boolean;
}

export function summarizeActiveDownloads(items: readonly ActiveDownloadLike[]): {
  count: number;
  totalBytes: number;
  totalSpeedBps: number;
  allStalled: boolean;
} {
  if (items.length === 0) {
    return { count: 0, totalBytes: 0, totalSpeedBps: 0, allStalled: false };
  }
  let totalBytes = 0;
  let totalSpeedBps = 0;
  let activeCount = 0;
  for (const item of items) {
    totalBytes += Math.max(0, Number.isFinite(item.bytesDownloaded) ? item.bytesDownloaded : 0);
    if (!item.isStalled) {
      activeCount += 1;
      totalSpeedBps += Math.max(0, Number.isFinite(item.bytesPerSec) ? item.bytesPerSec : 0);
    }
  }
  return {
    count: items.length,
    totalBytes,
    totalSpeedBps,
    allStalled: activeCount === 0,
  };
}

export function filterDownloadsByQuery<T extends { name?: string; displayName?: string }>(
  items: readonly T[],
  query: string
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...items];
  return items.filter((item) => {
    const label = (item.displayName ?? item.name ?? "").toLowerCase();
    return label.includes(q);
  });
}
