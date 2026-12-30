import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_PICKED_HEX,
  contrastRatio,
  evaluateWcagOnWhiteBlack,
  formatColorValue,
  hexToRgb,
  hslToRgb,
  hsvToRgb,
  normalizeColorCopyFormat,
  normalizeHexColor,
  pushColorHistory,
  removeColorFromHistory,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
  sanitizeColorHistory,
} from "../.tmp-tests/src/utils/colorPickerCore.js";

test("normalizes 3-digit and 6-digit hex inputs strictly", () => {
  assert.equal(normalizeHexColor("#0ea5e9"), "#0EA5E9");
  assert.equal(normalizeHexColor("abc"), "#AABBCC");
  assert.equal(normalizeHexColor("  #f0a "), "#FF00AA");
  assert.equal(normalizeHexColor("#12345"), null);
  assert.equal(normalizeHexColor("zzzzzz"), null);
});

test("converts between HEX, RGB, and HSL accurately", () => {
  assert.deepEqual(hexToRgb("#0EA5E9"), { r: 14, g: 165, b: 233 });
  assert.equal(rgbToHex(14, 165, 233), "#0EA5E9");
  assert.equal(rgbToHex(-10, 300, 12.6), "#00FF0D");
  assert.deepEqual(rgbToHsl(14, 165, 233), { h: 199, s: 89, l: 48 });
  assert.deepEqual(hslToRgb(0, 100, 50), { r: 255, g: 0, b: 0 });
  assert.equal(formatColorValue("#0ea5e9", "hex"), "#0EA5E9");
  assert.equal(formatColorValue("#0ea5e9", "rgb"), "rgb(14, 165, 233)");
  assert.equal(formatColorValue("#0ea5e9", "hsl"), "hsl(199, 89%, 48%)");
  assert.equal(formatColorValue("invalid", "hex"), DEFAULT_PICKED_HEX);
});

test("computes WCAG 2.1 contrast ratio and AA/AAA badges", () => {
  const bw = contrastRatio({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 });
  assert.equal(Number(bw.toFixed(2)), 21);

  const sky = evaluateWcagOnWhiteBlack({ r: 14, g: 165, b: 233 });
  assert.equal(sky.bestText, "#09090B");
  assert.equal(sky.badge, "AAA");

  const dark = evaluateWcagOnWhiteBlack({ r: 18, g: 18, b: 22 });
  assert.equal(dark.bestText, "#FFFFFF");
  assert.equal(dark.badge, "AAA");
});

test("manages deduplicated color history and copy format safely", () => {
  let hist = pushColorHistory(["#111111", "#222222"], "#111111", 3);
  assert.deepEqual(hist, ["#111111", "#222222"]);
  hist = pushColorHistory(hist, "#333333", 3);
  hist = pushColorHistory(hist, "#444444", 3);
  assert.deepEqual(hist, ["#444444", "#333333", "#111111"]);
  assert.deepEqual(removeColorFromHistory(hist, "333333"), [
    "#444444",
    "#111111",
  ]);
  assert.deepEqual(
    sanitizeColorHistory(["#abc", "invalid", 42, "#AABBCC", "#001122"], 4),
    ["#AABBCC", "#001122"]
  );
  assert.equal(normalizeColorCopyFormat("hsl"), "hsl");
  assert.equal(normalizeColorCopyFormat("cmyk"), "hex");
});

test("converts between RGB and HSV accurately", () => {
  assert.deepEqual(rgbToHsv(14, 163, 232), { h: 199, s: 94, v: 91 });
  assert.deepEqual(hsvToRgb(199, 94, 91), { r: 14, g: 163, b: 232 });
  assert.deepEqual(rgbToHsv(255, 0, 0), { h: 0, s: 100, v: 100 });
  assert.deepEqual(rgbToHsv(0, 255, 0), { h: 120, s: 100, v: 100 });
  assert.deepEqual(rgbToHsv(0, 0, 255), { h: 240, s: 100, v: 100 });
  assert.deepEqual(rgbToHsv(255, 255, 255), { h: 0, s: 0, v: 100 });
  assert.deepEqual(rgbToHsv(0, 0, 0), { h: 0, s: 0, v: 0 });
  assert.deepEqual(rgbToHsv(128, 128, 128), { h: 0, s: 0, v: 50 });
  assert.deepEqual(hsvToRgb(360, 100, 100), { r: 255, g: 0, b: 0 });
  assert.deepEqual(hsvToRgb(-60, 100, 100), { r: 255, g: 0, b: 255 });
  assert.deepEqual(hsvToRgb(60, 100, 100), { r: 255, g: 255, b: 0 });
  assert.deepEqual(hsvToRgb(Number.NaN, 120, -10), { r: 0, g: 0, b: 0 });
});
