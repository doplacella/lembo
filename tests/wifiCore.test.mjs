import assert from "node:assert/strict";
import test from "node:test";
import {
  buildWifiConnectKey,
  clampSignalPercent,
  formatWifiSecuritySummary,
  isWifiPasswordValid,
  signalBarsFromPercent,
} from "../.tmp-tests/src/utils/wifiCore.js";

test("maps signal percentages to clamped values and 0..4 Wi-Fi bars", () => {
  assert.equal(clampSignalPercent(-5), 0);
  assert.equal(clampSignalPercent(120), 100);
  assert.equal(clampSignalPercent(Number.NaN), 0);

  assert.equal(signalBarsFromPercent(0), 0);
  assert.equal(signalBarsFromPercent(18), 1);
  assert.equal(signalBarsFromPercent(40), 2);
  assert.equal(signalBarsFromPercent(68), 3);
  assert.equal(signalBarsFromPercent(92), 4);
});

test("validates WPA/WPA2/WPA3, WEP, open and enterprise passwords accurately", () => {
  assert.equal(isWifiPasswordValid("open", ""), true);
  assert.equal(isWifiPasswordValid("owe", ""), true);
  assert.equal(isWifiPasswordValid("enterprise", "password123"), false);

  assert.equal(isWifiPasswordValid("wpa2", "short"), false);
  assert.equal(isWifiPasswordValid("wpa2", "12345678"), true);
  assert.equal(isWifiPasswordValid("wpa3", "a".repeat(63)), true);
  assert.equal(isWifiPasswordValid("wpa3", "x".repeat(64)), false);
  assert.equal(isWifiPasswordValid("wpa2", "a".repeat(64)), true);

  assert.equal(isWifiPasswordValid("wep", "1234"), false);
  assert.equal(isWifiPasswordValid("wep", "12345"), true);
  assert.equal(isWifiPasswordValid("wep", "0123456789abcdef0123456789"), true);
});

test("formats security summary badges and stable connect keys", () => {
  assert.equal(formatWifiSecuritySummary("WPA3", "Wi-Fi 6"), "WPA3 · Wi-Fi 6");
  assert.equal(formatWifiSecuritySummary("WPA2", null), "WPA2");
  assert.equal(formatWifiSecuritySummary("", "Wi-Fi 5"), "Wi-Fi 5");
  assert.equal(formatWifiSecuritySummary("", ""), "Wi-Fi");
  assert.equal(buildWifiConnectKey("Home-5G"), "ssid:Home-5G");
});
