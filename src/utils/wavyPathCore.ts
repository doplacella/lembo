export function clampProgressRatio(pct: number): number {
  if (!Number.isFinite(pct)) return 0;
  return Math.max(0, Math.min(1, pct / 100));
}

export interface WavyBarGeometry {
  padX: number;
  centerY: number;
  trackStartX: number;
  trackEndX: number;
  activeStartX: number;
  activeEndX: number;
  startRatio: number;
  endRatio: number;
}

export function computeWavyBarGeometry(
  width: number,
  height: number,
  strokeWidth: number,
  progressPct: number,
  startPct = 0
): WavyBarGeometry {
  const safeW = Number.isFinite(width) && width > 0 ? width : 0;
  const safeH = Number.isFinite(height) && height > 0 ? height : 8;
  const padX = Math.max(1.5, strokeWidth / 2 + 0.5);
  const centerY = safeH / 2;
  const trackStartX = padX;
  const trackEndX = Math.max(padX, safeW - padX);
  const usable = Math.max(0, trackEndX - trackStartX);

  const startRatio = clampProgressRatio(startPct);
  const spanRatio = clampProgressRatio(progressPct);
  const endRatio = Math.min(1, Math.max(startRatio, startRatio + spanRatio));

  return {
    padX,
    centerY,
    trackStartX,
    trackEndX,
    activeStartX: trackStartX + usable * startRatio,
    activeEndX: trackStartX + usable * endRatio,
    startRatio,
    endRatio,
  };
}

export function buildWavySegmentPath(
  startX: number,
  endX: number,
  centerY: number,
  amplitude: number,
  wavelengthPx: number,
  phaseRad: number,
  stepPx = 2.5
): string {
  const span = endX - startX;
  if (!Number.isFinite(span) || span <= 0.4) {
    return "";
  }
  const safeWave = Math.max(6, Number.isFinite(wavelengthPx) ? wavelengthPx : 18);
  const safeAmp = Number.isFinite(amplitude) ? amplitude : 0;
  if (safeAmp <= 0.04) {
    return `M${startX.toFixed(1)} ${centerY.toFixed(1)}L${endX.toFixed(1)} ${centerY.toFixed(1)}`;
  }

  const safeStep = Math.max(1.5, stepPx);
  const cmds: string[] = [];
  let x = startX;
  let first = true;
  while (x < endX) {
    const y = centerY + safeAmp * Math.sin((x / safeWave) * Math.PI * 2 - phaseRad);
    cmds.push(`${first ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
    first = false;
    x += safeStep;
  }
  const endY = centerY + safeAmp * Math.sin((endX / safeWave) * Math.PI * 2 - phaseRad);
  cmds.push(`L${endX.toFixed(1)} ${endY.toFixed(1)}`);
  return cmds.join("");
}
