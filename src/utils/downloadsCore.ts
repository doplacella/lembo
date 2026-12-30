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

export function computeDownloadPercent(
  bytesDownloaded: number,
  totalBytes?: number | null
): number | null {
  if (typeof totalBytes !== "number" || !Number.isFinite(totalBytes) || totalBytes <= 0) {
    return null;
  }
  if (!Number.isFinite(bytesDownloaded) || bytesDownloaded < 0) {
    return 0;
  }
  if (bytesDownloaded > totalBytes) {
    return null;
  }
  return Math.max(0, Math.min(100, Math.round((bytesDownloaded / totalBytes) * 100)));
}

export interface ActiveDownloadLike {
  bytesDownloaded: number;
  totalBytes?: number | null;
  bytesPerSec: number;
  isStalled: boolean;
}

export function summarizeActiveDownloads(items: readonly ActiveDownloadLike[]): {
  count: number;
  totalBytes: number;
  expectedTotalBytes: number | null;
  percent: number | null;
  totalSpeedBps: number;
  allStalled: boolean;
} {
  if (items.length === 0) {
    return {
      count: 0,
      totalBytes: 0,
      expectedTotalBytes: null,
      percent: null,
      totalSpeedBps: 0,
      allStalled: false,
    };
  }
  let totalBytes = 0;
  let expectedSum = 0;
  let allHaveValidTotal = true;
  let totalSpeedBps = 0;
  let activeCount = 0;
  for (const item of items) {
    const down = Math.max(0, Number.isFinite(item.bytesDownloaded) ? item.bytesDownloaded : 0);
    totalBytes += down;
    const itemPct = computeDownloadPercent(down, item.totalBytes);
    if (itemPct === null || typeof item.totalBytes !== "number") {
      allHaveValidTotal = false;
    } else {
      expectedSum += item.totalBytes;
    }
    if (!item.isStalled) {
      activeCount += 1;
      totalSpeedBps += Math.max(0, Number.isFinite(item.bytesPerSec) ? item.bytesPerSec : 0);
    }
  }
  const expectedTotalBytes = allHaveValidTotal && expectedSum > 0 ? expectedSum : null;
  const percent = computeDownloadPercent(totalBytes, expectedTotalBytes);
  return {
    count: items.length,
    totalBytes,
    expectedTotalBytes,
    percent,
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

export function estimateDownloadEtaSeconds(
  bytesDownloaded: number,
  totalBytes: number | null | undefined,
  bytesPerSec: number,
  isStalled: boolean
): number | null {
  if (isStalled || !Number.isFinite(bytesPerSec) || bytesPerSec <= 0) {
    return null;
  }
  if (typeof totalBytes !== "number" || !Number.isFinite(totalBytes) || totalBytes <= 0) {
    return null;
  }
  const remaining =
    totalBytes - Math.max(0, Number.isFinite(bytesDownloaded) ? bytesDownloaded : 0);
  if (remaining <= 0) return 0;
  return Math.ceil(remaining / bytesPerSec);
}

export function formatDownloadEta(seconds: number | null | undefined): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) {
    return "";
  }
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const remS = s % 60;
  if (m < 60) return remS > 0 ? `${m}m ${String(remS).padStart(2, "0")}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return `${h}h ${String(remM).padStart(2, "0")}m`;
}

export function formatDownloadPair(downloadedBytes: number, totalBytes: number): string {
  const downText = formatDownloadBytes(downloadedBytes);
  const totText = formatDownloadBytes(totalBytes);
  const downParts = downText.split(" ");
  const totParts = totText.split(" ");
  if (downParts.length === 2 && totParts.length === 2 && downParts[1] === totParts[1]) {
    return `${downParts[0]} / ${totParts[0]} ${totParts[1]}`;
  }
  return `${downText} / ${totText}`;
}

export interface DownloadPillSummaryLike {
  totalBytes: number;
  expectedTotalBytes: number | null;
  percent: number | null;
  totalSpeedBps: number;
  allStalled: boolean;
}

/**
 * Costruisce le etichette che si alternano nella pillola Ultra-compatta:
 * velocità (se attiva), MB/GB scaricati (o scaricati / totali se noto) e percentuale esatta.
 */
export function buildDownloadPillFrames(summary: DownloadPillSummaryLike): string[] {
  const frames: string[] = [];
  if (!summary.allStalled && summary.totalSpeedBps > 0) {
    frames.push(formatDownloadSpeed(summary.totalSpeedBps));
  }
  if (summary.expectedTotalBytes !== null && summary.expectedTotalBytes > 0) {
    frames.push(formatDownloadPair(summary.totalBytes, summary.expectedTotalBytes));
  } else {
    frames.push(formatDownloadBytes(summary.totalBytes));
  }
  if (summary.percent !== null) {
    frames.push(`${summary.percent}%`);
  }
  return frames.length > 0 ? Array.from(new Set(frames)) : ["0 B"];
}

export function buildDownloadPillTooltipDetail(
  summary: DownloadPillSummaryLike,
  ofLabel = "di"
): string {
  const parts: string[] = [];
  if (summary.percent !== null) {
    parts.push(`${summary.percent}%`);
  }
  if (summary.expectedTotalBytes !== null && summary.expectedTotalBytes > 0) {
    parts.push(
      `${formatDownloadBytes(summary.totalBytes)} ${ofLabel} ${formatDownloadBytes(
        summary.expectedTotalBytes
      )}`
    );
  } else {
    parts.push(formatDownloadBytes(summary.totalBytes));
  }
  if (!summary.allStalled && summary.totalSpeedBps > 0) {
    parts.push(formatDownloadSpeed(summary.totalSpeedBps));
  }
  return parts.join(" · ");
}
