import assert from "node:assert/strict";
import test from "node:test";
import {
  buildWavySegmentPath,
  clampProgressRatio,
  computeWavyBarGeometry,
} from "../.tmp-tests/src/utils/wavyPathCore.js";

test("clamps progress ratios safely", () => {
  assert.equal(clampProgressRatio(-20), 0);
  assert.equal(clampProgressRatio(0), 0);
  assert.equal(clampProgressRatio(50), 0.5);
  assert.equal(clampProgressRatio(140), 1);
  assert.equal(clampProgressRatio(Number.NaN), 0);
});

test("computes geometry for standard and range wavy progress bars", () => {
  const std = computeWavyBarGeometry(100, 8, 2.5, 50);
  assert.equal(std.startRatio, 0);
  assert.equal(std.endRatio, 0.5);
  assert.ok(std.activeStartX === std.trackStartX);
  assert.ok(std.activeEndX > std.activeStartX && std.activeEndX < std.trackEndX);

  const range = computeWavyBarGeometry(100, 8, 2.2, 40, 25);
  assert.equal(range.startRatio, 0.25);
  assert.equal(range.endRatio, 0.65);
  assert.ok(range.activeStartX > range.trackStartX);
  assert.ok(range.activeEndX < range.trackEndX);
});

test("builds valid flat and sinusoidal SVG path commands", () => {
  assert.equal(buildWavySegmentPath(10, 10, 4, 1.5, 18, 0), "");
  assert.equal(buildWavySegmentPath(2, 50, 4, 0, 18, 0), "M2.0 4.0L50.0 4.0");
  const wave = buildWavySegmentPath(2, 40, 4, 1.4, 18, 0.5);
  assert.ok(wave.startsWith("M2.0 "));
  assert.ok(wave.includes("L40.0 "));
});
