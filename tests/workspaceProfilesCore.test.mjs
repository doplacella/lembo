import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const wp = require("../.tmp-tests/src/utils/workspaceProfilesCore.js");
const plc = require("../.tmp-tests/src/utils/panelLayoutCore.js");

const {
  WORKSPACE_PROFILES_STORAGE_KEY,
  WORKSPACE_PROFILES_VERSION,
  applyPluginEntriesToCurrent,
  buildRecommendedProfilePreset,
  copyProfileInStore,
  createEmptyWorkspaceProfilesStore,
  getOppositeWorkspaceProfile,
  parseWorkspaceProfilesJson,
  sanitizeCompactIndicatorsSnapshot,
  serializeWorkspaceProfilesStore,
  switchProfileInStore,
} = wp;

const {
  DEFAULT_MODULE_REGISTRY,
  createDefaultPanelLayoutsState,
  isSpanSupportedForModule,
  rectsOverlap,
  sanitizePanelLayoutsState,
} = plc;

const BASE_COMPACT = {
  enabled: true,
  showPrivacyLeds: true,
  showMedia: true,
  showPomodoro: true,
  showWeather: true,
  showUnreadMail: true,
  showWhatsApp: false,
  showCalendarEvent: false,
  showBattery: false,
  showDownloads: true,
  customPillLayout: null,
};

const BASE_PLUGINS = [
  { id: "dashboard", label: "Dashboard", enabled: true },
  { id: "media", label: "Media Player", enabled: true },
  { id: "calendar", label: "Google Calendar", enabled: true },
  { id: "meetings", label: "Riunioni", enabled: true },
  { id: "support", label: "Supporto", enabled: false },
];

test("clones live snapshot on first profile switch and restores both profiles cleanly", () => {
  assert.equal(WORKSPACE_PROFILES_STORAGE_KEY, "wdi_workspace_profiles_v1");
  assert.equal(WORKSPACE_PROFILES_VERSION, 1);
  assert.equal(getOppositeWorkspaceProfile("work"), "personal");
  assert.equal(getOppositeWorkspaceProfile("personal"), "work");

  const empty = createEmptyWorkspaceProfilesStore("work");
  const workSnap = {
    panelLayouts: createDefaultPanelLayoutsState(),
    plugins: [
      { id: "dashboard", enabled: true },
      { id: "calendar", enabled: true },
      { id: "media", enabled: false },
    ],
    compactIndicators: { ...BASE_COMPACT, showCalendarEvent: true, showWhatsApp: false },
    updatedAtMs: 1000,
  };

  // First switch to personal clones work baseline (no sudden data loss)
  const s1 = switchProfileInStore(empty, "work", "personal", workSnap, 2000);
  assert.equal(s1.createdFresh, true);
  assert.equal(s1.store.activeProfile, "personal");
  assert.equal(s1.targetSnapshot.compactIndicators.showCalendarEvent, true);
  assert.equal(s1.store.profiles.work.updatedAtMs, 2000);

  // User customizes personal profile
  const personalEdited = {
    panelLayouts: buildRecommendedProfilePreset("personal", 3000).panelLayouts,
    plugins: [
      { id: "media", enabled: true },
      { id: "dashboard", enabled: true },
      { id: "calendar", enabled: false },
    ],
    compactIndicators: {
      ...BASE_COMPACT,
      showCalendarEvent: false,
      showWhatsApp: true,
      customPillLayout: { left: ["weather", "media"], right: ["whatsapp"] },
    },
    updatedAtMs: 3000,
  };

  // Switch back to work -> restores exact work layout/dock/pills
  const s2 = switchProfileInStore(s1.store, "personal", "work", personalEdited, 4000);
  assert.equal(s2.createdFresh, false);
  assert.equal(s2.store.activeProfile, "work");
  assert.equal(s2.targetSnapshot.compactIndicators.showCalendarEvent, true);
  assert.equal(s2.targetSnapshot.compactIndicators.showWhatsApp, false);
  assert.equal(s2.targetSnapshot.plugins[1].id, "calendar");

  // Round-trip JSON persistence + safe recovery on malformed data
  const json = serializeWorkspaceProfilesStore(s2.store);
  const reloaded = parseWorkspaceProfilesJson(
    json,
    "work",
    (raw) => sanitizePanelLayoutsState(raw),
    BASE_COMPACT
  );
  assert.equal(reloaded.activeProfile, "work");
  assert.equal(reloaded.profiles.personal.plugins[0].id, "media");
  assert.deepEqual(reloaded.profiles.personal.compactIndicators.customPillLayout, {
    left: ["weather", "media"],
    right: ["whatsapp"],
  });

  const recovered = parseWorkspaceProfilesJson(
    "{broken",
    "personal",
    (raw) => sanitizePanelLayoutsState(raw),
    BASE_COMPACT
  );
  assert.equal(recovered.activeProfile, "personal");
  assert.deepEqual(recovered.profiles, {});
});

test("applies saved plugin order preserving labels and appending newly added plugins", () => {
  const merged = applyPluginEntriesToCurrent(
    [
      { id: "media", enabled: true },
      { id: "removed_legacy", enabled: true },
      { id: "meetings", enabled: false },
    ],
    BASE_PLUGINS
  );
  assert.deepEqual(
    merged.map((p) => [p.id, p.enabled]),
    [
      ["media", true],
      ["meetings", false],
      ["dashboard", true],
      ["calendar", true],
      ["support", false],
    ]
  );
  assert.equal(merged[0].label, "Media Player");
});

test("copies active profile snapshot into the other profile and sanitizes compact prefs", () => {
  const empty = createEmptyWorkspaceProfilesStore("work");
  const live = buildRecommendedProfilePreset("work", 5000);
  const copied = copyProfileInStore(empty, "work", "personal", live, 6000);
  assert.equal(copied.profiles.work.updatedAtMs, 6000);
  assert.equal(copied.profiles.personal.updatedAtMs, 6000);
  assert.deepEqual(copied.profiles.personal.plugins, live.plugins);

  const san = sanitizeCompactIndicatorsSnapshot(
    {
      enabled: "bad",
      showWhatsApp: true,
      customPillLayout: { left: ["media", "media", 42], right: ["battery"] },
    },
    BASE_COMPACT
  );
  assert.equal(san.enabled, true);
  assert.equal(san.showWhatsApp, true);
  assert.deepEqual(san.customPillLayout, { left: ["media"], right: ["battery"] });
});

test("recommended work and personal presets stay valid and overlap-free on 6x2 grids", () => {
  for (const id of ["work", "personal"]) {
    const preset = buildRecommendedProfilePreset(id, 100);
    assert.equal(preset.panelLayouts.version, 2);
    assert.equal(preset.panelLayouts.panels.length, 1);
    const panel = preset.panelLayouts.panels[0];
    assert.equal(panel.cols, 6);
    assert.equal(panel.rows, 2);
    for (const item of panel.items) {
      assert.ok(
        isSpanSupportedForModule(item.id, item.colSpan, item.rowSpan, DEFAULT_MODULE_REGISTRY),
        `${id}: unsupported span for ${item.id} (${item.colSpan}x${item.rowSpan})`
      );
      assert.ok(item.col >= 0 && item.col + item.colSpan <= panel.cols);
      assert.ok(item.row >= 0 && item.row + item.rowSpan <= panel.rows);
    }
    for (let i = 0; i < panel.items.length; i++) {
      for (let j = i + 1; j < panel.items.length; j++) {
        assert.equal(rectsOverlap(panel.items[i], panel.items[j]), false);
      }
    }
    const pluginIds = preset.plugins.map((p) => p.id);
    assert.equal(pluginIds.length, 18);
    assert.equal(new Set(pluginIds).size, 18);
  }
});
