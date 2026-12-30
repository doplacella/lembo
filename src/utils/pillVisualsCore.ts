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

export interface MarqueeTiming {
  totalSec: number;
  times: [number, number, number, number, number];
}

/**
 * Calcola durata e keyframe normalizzati per uno scorrimento orizzontale ad intervalli:
 * pausa iniziale → scorrimento verso sinistra → pausa finale → rientro rapido a 0.
 */
export function computeMarqueeTiming(overflowPx: number): MarqueeTiming | null {
  if (!Number.isFinite(overflowPx) || overflowPx <= 1) {
    return null;
  }
  const holdStartSec = 2.4;
  const scrollSec = Number(Math.max(1.2, Math.min(10, overflowPx / 28)).toFixed(2));
  const holdEndSec = 1.6;
  const returnSec = Number(Math.max(0.6, Math.min(1.4, overflowPx / 90)).toFixed(2));
  const totalSec = Number((holdStartSec + scrollSec + holdEndSec + returnSec).toFixed(2));

  const t1 = Number((holdStartSec / totalSec).toFixed(4));
  const t2 = Number(((holdStartSec + scrollSec) / totalSec).toFixed(4));
  const t3 = Number(((holdStartSec + scrollSec + holdEndSec) / totalSec).toFixed(4));

  return {
    totalSec,
    times: [0, t1, t2, t3, 1],
  };
}
