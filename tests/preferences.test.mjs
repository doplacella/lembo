import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const prefsCore = require("../.tmp-tests/src/utils/preferencesCore.js");
const {
  DEFAULT_APPEARANCE_PREFS,
  DEFAULT_BAR_BEHAVIOR_PREFS,
  DEFAULT_COMPACT_INDICATORS_PREFS,
  DEFAULT_PLUGINS,
  DEFAULT_POMODORO_PREFS,
  applyQuickMaxVisibleLimit,
  getPluginPlacement,
  hasExplicitPluginPlacements,
  insertPluginInZoneAtIndex,
  mapLegacyPluginId,
  mergeSavedJson,
  mergeSavedPlugins,
  movePluginToPlacement,
  normalizePluginPlacement,
  partitionPluginsByPlacement,
} = prefsCore;

test("DEFAULT_PLUGINS and storage keys are unique and well-formed", () => {
  assert.equal(DEFAULT_PLUGINS.length, 19);
  const ids = DEFAULT_PLUGINS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const plugin of DEFAULT_PLUGINS) {
    assert.equal(typeof plugin.label, "string");
    assert.ok(plugin.label.trim().length > 0);
    assert.equal(plugin.enabled, plugin.id !== "support");
    assert.equal(plugin.placement, "bar");
  }

  const keyNames = Object.keys(prefsCore).filter((k) => k.endsWith("_KEY"));
  assert.ok(keyNames.length >= 20);
  const keyValues = keyNames.map((k) => prefsCore[k]);
  assert.equal(new Set(keyValues).size, keyValues.length);
  for (const value of keyValues) {
    assert.equal(typeof value, "string");
    assert.ok(value.startsWith("wdi_"));
  }
});

test("mapLegacyPluginId consolidates legacy widget IDs and leaves current IDs intact", () => {
  assert.equal(mapLegacyPluginId("dropshelf"), "clipboard");
  assert.equal(mapLegacyPluginId("pomodoro"), "pomodoro");
  assert.equal(mapLegacyPluginId("network"), "sysmon");
  assert.equal(mapLegacyPluginId("battery"), "sysmon");
  assert.equal(mapLegacyPluginId("media"), "media");
  assert.equal(mapLegacyPluginId("calendar"), "calendar");
});

test("mergeSavedPlugins falls back to default plugins on invalid payloads and ignores malformed items", () => {
  for (const bad of [null, undefined, "oops", 42, true, { id: "media" }]) {
    const res = mergeSavedPlugins(bad);
    assert.deepEqual(res, DEFAULT_PLUGINS);
    assert.notEqual(res, DEFAULT_PLUGINS);
  }

  const mixed = mergeSavedPlugins([
    null,
    42,
    { id: "media" },
    { id: 123, enabled: false },
    { id: "weather", enabled: "yes" },
    { id: "unknown_widget", enabled: false },
    { id: "weather", enabled: false },
  ]);
  assert.equal(mixed.length, DEFAULT_PLUGINS.length);
  assert.equal(mixed[0].id, "weather");
  assert.equal(mixed[0].enabled, false);
  assert.equal(mixed.find((p) => p.id === "media").enabled, true);
});

test("mergeSavedPlugins migrates legacy groups with OR semantics, deduplicates, and appends missing defaults", () => {
  const migrated = mergeSavedPlugins([
    { id: "dropshelf", enabled: true },
    { id: "clipboard", enabled: false },
    { id: "pomodoro", enabled: false },
    { id: "notes", enabled: false },
    { id: "network", enabled: false },
    { id: "battery", enabled: true },
    { id: "sysmon", enabled: false },
    { id: "media", enabled: false },
    { id: "media", enabled: true },
  ]);

  assert.equal(migrated.length, DEFAULT_PLUGINS.length);
  assert.deepEqual(
    migrated.slice(0, 5).map((p) => [p.id, p.enabled]),
    [
      ["clipboard", true],
      ["pomodoro", false],
      ["notes", false],
      ["sysmon", true],
      ["media", false],
    ]
  );
  // Missing defaults appended without duplication
  assert.equal(new Set(migrated.map((p) => p.id)).size, DEFAULT_PLUGINS.length);
  assert.equal(DEFAULT_PLUGINS.find((p) => p.id === "notes").enabled, true);
  assert.equal(DEFAULT_PLUGINS.find((p) => p.id === "pomodoro").enabled, true);
});

test("mergeSavedJson safely ignores non-object payloads and merges partial preferences", () => {
  for (const bad of [null, undefined, "str", 123, false, ["a", "b"]]) {
    assert.equal(mergeSavedJson(bad, DEFAULT_APPEARANCE_PREFS), DEFAULT_APPEARANCE_PREFS);
  }

  const merged = mergeSavedJson(
    { barOpacity: 60, barZoom: 1.25 },
    DEFAULT_APPEARANCE_PREFS
  );
  assert.equal(merged.barOpacity, 60);
  assert.equal(merged.barZoom, 1.25);
  assert.equal(merged.themeMode, DEFAULT_APPEARANCE_PREFS.themeMode);
  assert.equal(merged.surfaceTheme, DEFAULT_APPEARANCE_PREFS.surfaceTheme);
  assert.equal(DEFAULT_APPEARANCE_PREFS.barOpacity, 100);

  const barMerged = mergeSavedJson({ maxVisibleBarIcons: 8 }, DEFAULT_BAR_BEHAVIOR_PREFS);
  assert.equal(barMerged.maxVisibleBarIcons, 8);
  assert.equal(barMerged.wheelToggleUltraCompact, true);

  const compactMerged = mergeSavedJson({ showBattery: true }, DEFAULT_COMPACT_INDICATORS_PREFS);
  assert.equal(compactMerged.showBattery, true);
  assert.equal(compactMerged.showPrivacyLeds, true);

  const pomMerged = mergeSavedJson({ dialClickEnabled: false }, DEFAULT_POMODORO_PREFS);
  assert.equal(pomMerged.dialClickEnabled, false);
  assert.equal(DEFAULT_POMODORO_PREFS.dialClickEnabled, true);
  assert.equal(pomMerged.soundEnabled, true);
});

test("handles bar/menu placement normalization, legacy migration, and drag helpers", () => {
  assert.equal(normalizePluginPlacement("bar"), "bar");
  assert.equal(normalizePluginPlacement("menu"), "menu");
  assert.equal(normalizePluginPlacement("drawer"), undefined);

  assert.equal(
    hasExplicitPluginPlacements([{ id: "media", enabled: true }]),
    false
  );
  assert.equal(
    hasExplicitPluginPlacements([{ id: "media", enabled: true, placement: "menu" }]),
    true
  );

  const migrated = mergeSavedPlugins([
    { id: "dropshelf", enabled: true, placement: "menu" },
    { id: "clipboard", enabled: false, placement: "bar" },
    { id: "weather", enabled: true, placement: "menu" },
    { id: "pomodoro", enabled: true, placement: "menu" },
  ]);
  assert.equal(
    getPluginPlacement(migrated.find((p) => p.id === "clipboard")),
    "bar"
  );
  assert.equal(
    getPluginPlacement(migrated.find((p) => p.id === "weather")),
    "menu"
  );
  assert.equal(
    getPluginPlacement(migrated.find((p) => p.id === "pomodoro")),
    "menu"
  );

  const base = [
    { id: "dashboard", label: "Dashboard", enabled: true, placement: "bar" },
    { id: "media", label: "Media", enabled: true, placement: "bar" },
    { id: "notes", label: "Notes", enabled: false, placement: "bar" },
    { id: "weather", label: "Weather", enabled: true, placement: "bar" },
    { id: "news", label: "News", enabled: true, placement: "menu" },
  ];

  // Quick limit moves enabled plugins beyond 2 to menu, keeping disabled intact
  const limited = applyQuickMaxVisibleLimit(base, 2);
  assert.deepEqual(
    partitionPluginsByPlacement(limited).bar.map((p) => p.id),
    ["dashboard", "media", "notes"]
  );
  assert.deepEqual(
    partitionPluginsByPlacement(limited).menu.map((p) => p.id),
    ["weather", "news"]
  );
  assert.equal(
    applyQuickMaxVisibleLimit(limited, 0).every((p) => p.placement === "bar"),
    true
  );

  // Move bar -> menu before specific item
  const toMenu = movePluginToPlacement(base, "media", "menu", "news");
  assert.deepEqual(
    partitionPluginsByPlacement(toMenu).menu.map((p) => p.id),
    ["media", "news"]
  );

  // Insert visible index inside bar (skips disabled "notes")
  const fromMenu = insertPluginInZoneAtIndex(
    toMenu,
    "media",
    "bar",
    1,
    (p) => p.enabled
  );
  assert.deepEqual(
    partitionPluginsByPlacement(fromMenu)
      .bar.filter((p) => p.enabled)
      .map((p) => p.id),
    ["dashboard", "media", "weather"]
  );

  // Reorder right inside bar past last visible icon
  const movedEnd = insertPluginInZoneAtIndex(
    fromMenu,
    "dashboard",
    "bar",
    2,
    (p) => p.enabled
  );
  assert.deepEqual(
    partitionPluginsByPlacement(movedEnd)
      .bar.filter((p) => p.enabled)
      .map((p) => p.id),
    ["media", "weather", "dashboard"]
  );
});
