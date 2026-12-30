export const DEFAULT_ENERGY_SAVER_THRESHOLD = 20;

export interface BatteryFillStyle {
  widthPercent: number;
  backgroundColor: string;
  hue: number;
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function normalizeEnergySaverThreshold(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return DEFAULT_ENERGY_SAVER_THRESHOLD;
  }
  return clampPercent(raw);
}

/**
 * Calcola la tonalità HSL (0° rosso → 38° ambra → 142° verde) in base alla percentuale residua
 * rispetto alla soglia di risparmio energetico del PC (rossa a <= soglia, verde al 100%).
 */
export function computeBatteryHue(percent: number, thresholdPercent: number): number {
  const pct = clampPercent(percent);
  const thr = normalizeEnergySaverThreshold(thresholdPercent);
  if (thr >= 100 || pct <= thr) {
    return 0;
  }
  const ratio = (pct - thr) / (100 - thr);
  if (ratio <= 0.45) {
    return Math.round((ratio / 0.45) * 38);
  }
  return Math.round(38 + ((ratio - 0.45) / 0.55) * 104);
}

export function computeBatteryFillStyle(
  percent: number,
  thresholdPercent: number,
  isDarkSurface: boolean
): BatteryFillStyle {
  const widthPercent = clampPercent(percent);
  const hue = computeBatteryHue(widthPercent, thresholdPercent);
  const lightness = isDarkSurface ? 48 : 45;
  const alpha = isDarkSurface ? 0.58 : 0.42;
  return {
    widthPercent,
    backgroundColor: `hsla(${hue}, 78%, ${lightness}%, ${alpha})`,
    hue,
  };
}
