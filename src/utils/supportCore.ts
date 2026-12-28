export type SupportTabId = "help" | "reviews" | "feedback" | "feature" | "bug";
export type SupportFormTabId = "feedback" | "feature" | "bug";

export interface SupportDiagnostics {
  appVersion: string;
  osLabel: string;
  arch: string;
  monitorCount: number;
}

export interface SupportUiMeta {
  surfaceTheme?: string;
  effectiveTheme?: string;
  accentColor?: string;
  dpr?: number;
  viewport?: string;
}

export interface StoreReviewItem {
  id: string;
  author: string;
  rating: number;
  title?: string | null;
  body: string;
  datePublished?: string | null;
}

export interface StoreReviewsPayload {
  productId: string;
  storeUrl: string;
  averageRating: number | null;
  ratingCount: number | null;
  reviews: StoreReviewItem[];
  fetchedAtUnix: number;
  status: "ok" | "empty" | "unavailable";
  error?: string | null;
  fromCache: boolean;
}

export const SUPPORT_EMAIL = "domenico.placella@outlook.com";
export const STORE_PRODUCT_ID = "9PGLG0VFZ2R1";
export const STORE_PUBLIC_URL = "https://apps.microsoft.com/detail/9PGLG0VFZ2R1";
export const STORE_REVIEW_URI = "ms-windows-store://review/?ProductId=9PGLG0VFZ2R1";
export const GITHUB_ISSUES_NEW_URL = "https://github.com/doplacella/lembo/issues/new";

export const MAX_SUPPORT_SUBJECT_LEN = 120;
export const MAX_SUPPORT_MESSAGE_LEN = 2000;
const MAX_URI_ENCODED_LEN = 1850;

const IT_MONTHS = [
  "gen",
  "feb",
  "mar",
  "apr",
  "mag",
  "giu",
  "lug",
  "ago",
  "set",
  "ott",
  "nov",
  "dic",
];

export function sanitizeSingleLine(raw: string, maxLen = MAX_SUPPORT_SUBJECT_LEN): string {
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen).trim() : cleaned;
}

export function getSupportTabPrefix(tab: SupportFormTabId): string {
  switch (tab) {
    case "feedback":
      return "[Lembo Feedback]";
    case "feature":
      return "[Lembo Richiesta]";
    case "bug":
      return "[Lembo Bug]";
  }
}

export function buildSupportSubject(tab: SupportFormTabId, customSubject: string): string {
  const prefix = getSupportTabPrefix(tab);
  const clean = sanitizeSingleLine(customSubject, MAX_SUPPORT_SUBJECT_LEN);
  if (!clean) return prefix;
  return sanitizeSingleLine(`${prefix} ${clean}`, MAX_SUPPORT_SUBJECT_LEN + 24);
}

export function formatSupportDiagnostics(
  diag: SupportDiagnostics | null,
  uiMeta?: SupportUiMeta
): string {
  const lines: string[] = ["--- Info sistema (opzionali) ---"];
  if (diag) {
    lines.push(`Versione: ${diag.appVersion}`);
    lines.push(`OS: ${diag.osLabel}`);
    lines.push(`Architettura: ${diag.arch}`);
    lines.push(`Monitor rilevati: ${diag.monitorCount}`);
  }
  if (uiMeta?.surfaceTheme || uiMeta?.effectiveTheme) {
    lines.push(
      `Tema barra: ${uiMeta.effectiveTheme ?? "?"} (${uiMeta.surfaceTheme ?? "?"})`
    );
  }
  if (uiMeta?.accentColor) {
    lines.push(`Accento: ${uiMeta.accentColor}`);
  }
  if (typeof uiMeta?.dpr === "number" && Number.isFinite(uiMeta.dpr)) {
    lines.push(`Scala DPI: ${Math.round(uiMeta.dpr * 100)}%`);
  }
  if (uiMeta?.viewport) {
    lines.push(`Canvas: ${uiMeta.viewport}`);
  }
  return lines.join("\n");
}

export function buildSupportMessageBody(
  tab: SupportFormTabId,
  message: string,
  diagnosticsBlock?: string | null
): string {
  const trimmed = message.trim().slice(0, MAX_SUPPORT_MESSAGE_LEN);
  const header =
    tab === "bug"
      ? "Segnalazione anomalia Lembo:"
      : tab === "feature"
      ? "Richiesta di modifica Lembo:"
      : "Feedback Lembo:";
  const parts: string[] = [header, trimmed];
  if (diagnosticsBlock && diagnosticsBlock.trim()) {
    parts.push("", diagnosticsBlock.trim());
  }
  return parts.join("\n");
}

function encodeQueryValueBounded(raw: string, maxEncodedLen: number): string {
  const full = encodeURIComponent(raw);
  if (full.length <= maxEncodedLen) return full;
  let lo = 0;
  let hi = raw.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const enc = encodeURIComponent(raw.slice(0, mid) + "...");
    if (enc.length <= maxEncodedLen) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return encodeURIComponent(raw.slice(0, lo) + "...");
}

export function buildSupportMailtoUrl(
  tab: SupportFormTabId,
  customSubject: string,
  message: string,
  diagnosticsBlock?: string | null
): string {
  const subject = buildSupportSubject(tab, customSubject);
  const body = buildSupportMessageBody(tab, message, diagnosticsBlock);
  const base = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=`;
  const remaining = Math.max(80, MAX_URI_ENCODED_LEN - base.length);
  return `${base}${encodeQueryValueBounded(body, remaining)}`;
}

export function buildGithubIssueUrl(
  tab: "feature" | "bug",
  customSubject: string,
  message: string,
  diagnosticsBlock?: string | null
): string {
  const label = tab === "bug" ? "bug" : "enhancement";
  const title = buildSupportSubject(tab, customSubject);
  const body = buildSupportMessageBody(tab, message, diagnosticsBlock);
  const base = `${GITHUB_ISSUES_NEW_URL}?labels=${label}&title=${encodeURIComponent(title)}&body=`;
  const remaining = Math.max(80, MAX_URI_ENCODED_LEN - base.length);
  return `${base}${encodeQueryValueBounded(body, remaining)}`;
}

export function formatStoreRatingLabel(rating: number | null): string {
  if (typeof rating !== "number" || !Number.isFinite(rating) || rating <= 0) {
    return "—";
  }
  return Math.min(5, Math.max(0, rating)).toFixed(1).replace(".", ",");
}

export function formatStoreReviewDate(raw: string | null | undefined): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const year = isoMatch[1];
    const monthIdx = parseInt(isoMatch[2], 10) - 1;
    const day = parseInt(isoMatch[3], 10);
    if (monthIdx >= 0 && monthIdx < 12 && day >= 1 && day <= 31) {
      return `${day} ${IT_MONTHS[monthIdx]} ${year}`;
    }
  }
  return trimmed.slice(0, 24);
}
