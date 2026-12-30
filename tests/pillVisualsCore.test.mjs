import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_ENERGY_SAVER_THRESHOLD,
  clampPercent,
  computeBatteryFillStyle,
  computeBatteryHue,
  computeMarqueeTiming,
  normalizeEnergySaverThreshold,
} from "../.tmp-tests/src/utils/pillVisualsCore.js";

test("clamps percentages and normalizes energy saver threshold safely", () => {
  assert.equal(clampPercent(-12), 0);
  assert.equal(clampPercent(42.6), 43);
  assert.equal(clampPercent(150), 100);
  assert.equal(clampPercent(Number.NaN), 0);

  assert.equal(normalizeEnergySaverThreshold(30), 30);
  assert.equal(normalizeEnergySaverThreshold(0), 0);
  assert.equal(normalizeEnergySaverThreshold(120), 100);
  assert.equal(normalizeEnergySaverThreshold("bad"), DEFAULT_ENERGY_SAVER_THRESHOLD);
  assert.equal(normalizeEnergySaverThreshold(null), DEFAULT_ENERGY_SAVER_THRESHOLD);
});

test("maps battery residual percent from green (100%) to red at OS threshold", () => {
  assert.equal(computeBatteryHue(100, 20), 142);
  assert.equal(computeBatteryHue(20, 20), 0);
  assert.equal(computeBatteryHue(12, 20), 0);

  // Con soglia Windows 11 al 30%: 30% è rosso, 65% è intermedio (giallo-ambra), 100% è verde
  assert.equal(computeBatteryHue(30, 30), 0);
  const mid = computeBatteryHue(65, 30);
  assert.ok(mid > 30 && mid < 70, `Expected amber midpoint, got ${mid}`);
  assert.equal(computeBatteryHue(100, 30), 142);

  // Con risparmio energetico disattivato ("Mai" = 0%): 0% rosso, 50% intermedio, 100% verde
  assert.equal(computeBatteryHue(0, 0), 0);
  assert.ok(computeBatteryHue(50, 0) > 35 && computeBatteryHue(50, 0) < 70);
  assert.equal(computeBatteryHue(100, 0), 142);

  // Soglia >= 100% ("Sempre attivo") -> rosso
  assert.equal(computeBatteryHue(95, 100), 0);
});

test("builds surface-aware hsla fill style matching residual percentage", () => {
  const darkFull = computeBatteryFillStyle(100, 30, true);
  assert.deepEqual(darkFull, {
    widthPercent: 100,
    backgroundColor: "hsla(142, 78%, 48%, 0.58)",
    hue: 142,
  });

  const lightLow = computeBatteryFillStyle(15, 30, false);
  assert.deepEqual(lightLow, {
    widthPercent: 15,
    backgroundColor: "hsla(0, 78%, 45%, 0.42)",
    hue: 0,
  });
});

test("computes strictly ordered marquee timing only when text overflows", () => {
  assert.equal(computeMarqueeTiming(0), null);
  assert.equal(computeMarqueeTiming(1), null);
  assert.equal(computeMarqueeTiming(-10), null);
  assert.equal(computeMarqueeTiming(Number.NaN), null);

  const timing = computeMarqueeTiming(100);
  assert.ok(timing !== null);
  assert.ok(timing.totalSec > 5 && timing.totalSec < 15);
  assert.equal(timing.times[0], 0);
  assert.equal(timing.times[4], 1);
  assert.ok(timing.times[0] < timing.times[1]);
  assert.ok(timing.times[1] < timing.times[2]);
  assert.ok(timing.times[2] < timing.times[3]);
  assert.ok(timing.times[3] < timing.times[4]);
});
