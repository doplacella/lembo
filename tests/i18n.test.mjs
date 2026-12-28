import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  DEFAULT_LOCALE_PREFERENCE,
  LOCALE_PREFS_KEY,
  detectSystemLocale,
  interpolate,
  normalizeLocalePreference,
  resolveLocale,
  translateFromDict,
} = require("../.tmp-tests/src/i18n/i18nCore.js");

test("exports stable storage key and auto default preference", () => {
  assert.equal(LOCALE_PREFS_KEY, "wdi_locale_v1");
  assert.equal(DEFAULT_LOCALE_PREFERENCE, "auto");
});

test("normalizeLocalePreference trims, lowercases, and falls back to auto", () => {
  assert.equal(normalizeLocalePreference("it"), "it");
  assert.equal(normalizeLocalePreference(" EN "), "en");
  assert.equal(normalizeLocalePreference("AUTO"), "auto");
  assert.equal(normalizeLocalePreference("fr"), "auto");
  assert.equal(normalizeLocalePreference(null), "auto");
  assert.equal(normalizeLocalePreference(42), "auto");
});

test("detectSystemLocale maps Italian variants to it and others to en", () => {
  assert.equal(detectSystemLocale("it"), "it");
  assert.equal(detectSystemLocale("it-IT"), "it");
  assert.equal(detectSystemLocale("IT-CH"), "it");
  assert.equal(detectSystemLocale("en-US"), "en");
  assert.equal(detectSystemLocale("de-DE"), "en");
  assert.equal(detectSystemLocale(""), "en");
  assert.equal(detectSystemLocale(undefined), "en");
});

test("resolveLocale respects explicit preference and uses system language on auto", () => {
  assert.equal(resolveLocale("it", "en-US"), "it");
  assert.equal(resolveLocale("en", "it-IT"), "en");
  assert.equal(resolveLocale("auto", "it-IT"), "it");
  assert.equal(resolveLocale("auto", "en-GB"), "en");
});

test("interpolate replaces known params and preserves unknown placeholders", () => {
  assert.equal(interpolate("Ciao {name} ({count})", { name: "Lembo", count: 3 }), "Ciao Lembo (3)");
  assert.equal(interpolate("Keep {missing}", { other: "x" }), "Keep {missing}");
  assert.equal(interpolate("No params"), "No params");
});

test("translateFromDict falls back cleanly when key is missing from active dictionary", () => {
  const it = { greeting: "Ciao {name}", onlyIt: "Solo IT" };
  const en = { greeting: "Hello {name}" };
  assert.equal(translateFromDict(en, it, "greeting", { name: "Ada" }), "Hello Ada");
  assert.equal(translateFromDict(en, it, "onlyIt"), "Solo IT");
});
