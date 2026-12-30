export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HslColor {
  h: number;
  s: number;
  l: number;
}

export interface HsvColor {
  h: number;
  s: number;
  v: number;
}

export type ColorCopyFormat = "hex" | "rgb" | "hsl";

export type WcagBadge = "AAA" | "AA" | "large" | "low";

export interface WcagContrastSummary {
  onWhite: number;
  onBlack: number;
  bestText: "#09090B" | "#FFFFFF";
  bestRatio: number;
  badge: WcagBadge;
}

export const COLOR_PICKER_HISTORY_KEY = "wdi_color_picker_history_v1";
export const COLOR_PICKER_LAST_KEY = "wdi_color_picker_last_v1";
export const COLOR_PICKER_FORMAT_KEY = "wdi_color_picker_format_v1";
export const MAX_COLOR_HISTORY = 12;
export const DEFAULT_PICKED_HEX = "#0EA5E9";

export function clampByte(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function normalizeHexColor(input: string): string | null {
  const cleaned = input.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split("")
      .map((ch) => ch + ch)
      .join("")
      .toUpperCase();
    return `#${expanded}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return null;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    clampByte(n).toString(16).padStart(2, "0").toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgb(hex: string): RgbColor | null {
  const norm = normalizeHexColor(hex);
  if (!norm) return null;
  return {
    r: parseInt(norm.slice(1, 3), 16),
    g: parseInt(norm.slice(3, 5), 16),
    b: parseInt(norm.slice(5, 7), 16),
  };
}

export function rgbToHsl(r: number, g: number, b: number): HslColor {
  const rn = clampByte(r) / 255;
  const gn = clampByte(g) / 255;
  const bn = clampByte(b) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === rn) {
      h = ((gn - bn) / delta) % 6;
    } else if (max === gn) {
      h = (bn - rn) / delta + 2;
    } else {
      h = (rn - gn) / delta + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToRgb(h: number, s: number, l: number): RgbColor {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hn < 60) {
    rp = c;
    gp = x;
  } else if (hn < 120) {
    rp = x;
    gp = c;
  } else if (hn < 180) {
    gp = c;
    bp = x;
  } else if (hn < 240) {
    gp = x;
    bp = c;
  } else if (hn < 300) {
    rp = x;
    bp = c;
  } else {
    rp = c;
    bp = x;
  }

  return {
    r: clampByte((rp + m) * 255),
    g: clampByte((gp + m) * 255),
    b: clampByte((bp + m) * 255),
  };
}

export function rgbToHsv(r: number, g: number, b: number): HsvColor {
  const rn = clampByte(r) / 255;
  const gn = clampByte(g) / 255;
  const bn = clampByte(b) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === rn) {
      h = ((gn - bn) / delta) % 6;
    } else if (max === gn) {
      h = (bn - rn) / delta + 2;
    } else {
      h = (rn - gn) / delta + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : delta / max;
  const v = max;

  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    v: Math.round(v * 100),
  };
}

export function hsvToRgb(h: number, s: number, v: number): RgbColor {
  const safeH = Number.isFinite(h) ? h : 0;
  const safeS = Number.isFinite(s) ? s : 0;
  const safeV = Number.isFinite(v) ? v : 0;
  const hn = ((safeH % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, safeS)) / 100;
  const vn = Math.max(0, Math.min(100, safeV)) / 100;

  const c = vn * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = vn - c;

  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hn < 60) {
    rp = c;
    gp = x;
  } else if (hn < 120) {
    rp = x;
    gp = c;
  } else if (hn < 180) {
    gp = c;
    bp = x;
  } else if (hn < 240) {
    gp = x;
    bp = c;
  } else if (hn < 300) {
    rp = x;
    bp = c;
  } else {
    rp = c;
    bp = x;
  }

  return {
    r: clampByte((rp + m) * 255),
    g: clampByte((gp + m) * 255),
    b: clampByte((bp + m) * 255),
  };
}

export function formatColorValue(hex: string, format: ColorCopyFormat): string {
  const norm = normalizeHexColor(hex) ?? DEFAULT_PICKED_HEX;
  if (format === "hex") return norm;
  const rgb = hexToRgb(norm) ?? { r: 14, g: 165, b: 233 };
  if (format === "rgb") return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  return `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
}

function srgbToLinear(channelByte: number): number {
  const c = clampByte(channelByte) / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(rgb: RgbColor): number {
  return (
    0.2126 * srgbToLinear(rgb.r) +
    0.7152 * srgbToLinear(rgb.g) +
    0.0722 * srgbToLinear(rgb.b)
  );
}

export function contrastRatio(a: RgbColor, b: RgbColor): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function evaluateWcagOnWhiteBlack(rgb: RgbColor): WcagContrastSummary {
  const onWhite = contrastRatio(rgb, { r: 255, g: 255, b: 255 });
  const onBlack = contrastRatio(rgb, { r: 9, g: 9, b: 11 });
  const useDarkText = onBlack >= onWhite;
  const bestRatio = useDarkText ? onBlack : onWhite;
  const badge: WcagBadge =
    bestRatio >= 7
      ? "AAA"
      : bestRatio >= 4.5
      ? "AA"
      : bestRatio >= 3
      ? "large"
      : "low";

  return {
    onWhite: Number(onWhite.toFixed(2)),
    onBlack: Number(onBlack.toFixed(2)),
    bestText: useDarkText ? "#09090B" : "#FFFFFF",
    bestRatio: Number(bestRatio.toFixed(2)),
    badge,
  };
}

export function pushColorHistory(
  history: string[],
  hex: string,
  maxItems = MAX_COLOR_HISTORY
): string[] {
  const norm = normalizeHexColor(hex);
  if (!norm) return history.slice(0, maxItems);
  const deduped = history.filter((item) => normalizeHexColor(item) !== norm);
  return [norm, ...deduped].slice(0, maxItems);
}

export function removeColorFromHistory(history: string[], hex: string): string[] {
  const norm = normalizeHexColor(hex);
  if (!norm) return history;
  return history.filter((item) => normalizeHexColor(item) !== norm);
}

export function sanitizeColorHistory(
  raw: unknown,
  maxItems = MAX_COLOR_HISTORY
): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const norm = normalizeHexColor(item);
    if (norm && !out.includes(norm)) {
      out.push(norm);
    }
    if (out.length >= maxItems) break;
  }
  return out;
}

export function normalizeColorCopyFormat(raw: unknown): ColorCopyFormat {
  return raw === "rgb" || raw === "hsl" || raw === "hex" ? raw : "hex";
}
