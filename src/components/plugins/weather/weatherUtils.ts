export function formatTemp(tempC: number, unit: "C" | "F"): number {
  if (unit === "F") {
    return Math.round((tempC * 9) / 5 + 32);
  }
  return Math.round(tempC);
}

export function formatDurationMinutes(totalMins: number): string {
  const safe = Math.max(0, Math.round(totalMins));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}h ${m < 10 ? "0" : ""}${m}m`;
}

export function formatShortDate(dateIso: string): string {
  const parts = dateIso.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}`;
  }
  return dateIso;
}

export function formatHourShort(hourLabel: string, idx: number, nowLabel = "Ora"): string {
  if (idx === 0) return nowLabel;
  const hh = hourLabel.split(":")[0];
  return hh || hourLabel;
}

export function resolveDayPhaseLabel(
  nowMins: number,
  sunriseMins: number,
  sunsetMins: number
): string {
  const dawnStart = Math.max(0, sunriseMins - 45);
  const dawnEnd = sunriseMins + 45;
  const duskStart = Math.max(0, sunsetMins - 45);
  const duskEnd = Math.min(1439, sunsetMins + 45);
  const solarNoon = Math.round((sunriseMins + sunsetMins) / 2);

  if (nowMins >= dawnStart && nowMins <= dawnEnd) return "Alba";
  if (nowMins > dawnEnd && nowMins < solarNoon - 45) return "Mattina";
  if (nowMins >= solarNoon - 45 && nowMins < duskStart) return "Pomeriggio";
  if (nowMins >= duskStart && nowMins <= duskEnd) return "Tramonto";
  if (nowMins > duskEnd && nowMins <= Math.min(1439, duskEnd + 55)) {
    return "Crepuscolo";
  }
  return "Notte";
}

export interface SunArcGeometry {
  isSunAboveHorizon: boolean;
  t: number;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  leftX: number;
  rightX: number;
  sunX: number;
  sunY: number;
  daylightText: string;
}

export function computeSunArcGeometry(
  nowMins: number,
  sunriseMins: number,
  sunsetMins: number
): SunArcGeometry {
  const daySpan = Math.max(60, sunsetMins - sunriseMins);
  const isSunAboveHorizon = nowMins >= sunriseMins && nowMins <= sunsetMins;
  const t = isSunAboveHorizon
    ? (nowMins - sunriseMins) / daySpan
    : nowMins < sunriseMins
    ? 0
    : 1;

  const cx = 92;
  const cy = 42;
  const rx = 66;
  const ry = 30;
  const theta = Math.PI * (1 - t);
  const sunX = cx + rx * Math.cos(theta);
  const sunY = cy - ry * Math.sin(theta);

  return {
    isSunAboveHorizon,
    t,
    cx,
    cy,
    rx,
    ry,
    leftX: cx - rx,
    rightX: cx + rx,
    sunX,
    sunY,
    daylightText: formatDurationMinutes(daySpan),
  };
}
