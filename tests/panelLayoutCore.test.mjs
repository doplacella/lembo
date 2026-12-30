import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const core = require("../.tmp-tests/src/utils/panelLayoutCore.js");

const {
  CELL_WIDTH_PX,
  DEFAULT_MODULE_GAP_PX,
  DEFAULT_MODULE_REGISTRY,
  MAX_PLACEHOLDERS_PER_PANEL,
  MIN_PANEL_WIDTH_PX,
  PANEL_LAYOUTS_STORAGE_KEY,
  PANEL_LAYOUT_VERSION,
  addPlaceholderToPanel,
  canPlaceShapeAt,
  clampGapPx,
  computePanelGeometry,
  computePlaceholderWidthPx,
  createCustomPanel,
  createDefaultPanelLayoutsState,
  deleteCustomPanel,
  findClosestValidAnchor,
  findFirstFreeAnchor,
  findModuleLocation,
  getOccupiedCells,
  moveModuleAcrossPanels,
  normalizeAnchorCell,
  parsePanelLayoutsJson,
  placeModuleInPlaceholder,
  removeModuleFromPanel,
  removePlaceholderFromPanel,
  renamePanel,
  resizeModuleWithRelocation,
  sanitizePanelLayoutsState,
  serializePanelLayoutsState,
} = core;

test("validates 2x2 cell anchors, occupied cells, and default geometry constants", () => {
  assert.equal(PANEL_LAYOUTS_STORAGE_KEY, "wdi_panel_layouts_v1");
  assert.equal(PANEL_LAYOUT_VERSION, 1);
  assert.equal(CELL_WIDTH_PX, 140);
  assert.equal(DEFAULT_MODULE_GAP_PX, 6);
  assert.equal(MAX_PLACEHOLDERS_PER_PANEL, 3);

  assert.equal(normalizeAnchorCell("1x1", 3), 3);
  assert.equal(normalizeAnchorCell("2x1", 1), 0);
  assert.equal(normalizeAnchorCell("2x1", 3), 2);
  assert.equal(normalizeAnchorCell("1x2", 2), 0);
  assert.equal(normalizeAnchorCell("1x2", 3), 1);
  assert.equal(normalizeAnchorCell("2x2", 3), 0);

  assert.deepEqual(getOccupiedCells("1x1", 2), [2]);
  assert.deepEqual(getOccupiedCells("2x1", 0), [0, 1]);
  assert.deepEqual(getOccupiedCells("2x1", 1), null);
  assert.deepEqual(getOccupiedCells("1x2", 1), [1, 3]);
  assert.deepEqual(getOccupiedCells("1x2", 2), null);
  assert.deepEqual(getOccupiedCells("2x2", 0), [0, 1, 2, 3]);
  assert.deepEqual(getOccupiedCells("2x2", 2), null);

  assert.equal(clampGapPx(2), 4);
  assert.equal(clampGapPx(20), 14);
  assert.equal(clampGapPx(Number.NaN), 6);
  assert.equal(clampGapPx(7.6), 8);
});

test("computes dynamic vs fixed widths and empty placeholder collapse cleanly", () => {
  const oneCell = {
    id: "p1",
    items: [{ id: "clock", shape: "1x1", cell: 0 }],
  };
  const stackedCol = {
    id: "p2",
    items: [
      { id: "clock", shape: "1x1", cell: 0 },
      { id: "battery", shape: "1x1", cell: 2 },
    ],
  };
  const emptyPh = { id: "p3", items: [] };
  const fullPh = {
    id: "p4",
    items: [{ id: "pomodoro", shape: "2x2", cell: 0 }],
  };

  assert.equal(computePlaceholderWidthPx(oneCell, { widthMode: "dynamic" }), 140);
  assert.equal(computePlaceholderWidthPx(stackedCol, { widthMode: "dynamic" }), 140);
  assert.equal(computePlaceholderWidthPx(oneCell, { widthMode: "fixed" }), 286);
  assert.equal(computePlaceholderWidthPx(emptyPh, { emptyPolicy: "collapse" }), 0);
  assert.equal(computePlaceholderWidthPx(emptyPh, { emptyPolicy: "keep" }), 286);
  assert.equal(computePlaceholderWidthPx(emptyPh, { emptyPolicy: "collapse", editMode: true }), 286);

  // 1 slot panel (140 + 28 = 168)
  const g1 = computePanelGeometry(
    { id: "t", title: "T", icon: "clock", placeholders: [oneCell] },
    { gapPx: 6, widthMode: "dynamic", emptyPolicy: "collapse" }
  );
  assert.equal(g1.widthPx, 168);
  assert.equal(g1.visiblePlaceholderCount, 1);

  // 2 full placeholders (286 + 6 + 286 + 28 = 606)
  const g2 = computePanelGeometry(
    { id: "f", title: "Focus", icon: "layers", placeholders: [fullPh, fullPh] },
    { gapPx: 6, widthMode: "dynamic", emptyPolicy: "collapse" }
  );
  assert.equal(g2.widthPx, 606);
  assert.equal(g2.heightPx, 182);

  // 3 full placeholders (286*3 + 6*2 + 28 = 898 <= 920 maxInnerW)
  const g3 = computePanelGeometry(
    { id: "w", title: "Wide", icon: "grid", placeholders: [fullPh, fullPh, fullPh] },
    { gapPx: 6, widthMode: "dynamic", emptyPolicy: "collapse", maxInnerWidth: 920 }
  );
  assert.equal(g3.widthPx, 898);
  assert.equal(g3.clampedToMax, false);

  // Clamp when maxInnerWidth is tighter
  const gClamped = computePanelGeometry(
    { id: "w", title: "Wide", icon: "grid", placeholders: [fullPh, fullPh, fullPh] },
    { gapPx: 6, widthMode: "dynamic", maxInnerWidth: 700 }
  );
  assert.equal(gClamped.widthPx, 700);
  assert.equal(gClamped.clampedToMax, true);

  // All empty + collapsed keeps safe minimum width
  const gEmpty = computePanelGeometry(
    { id: "e", title: "Empty", icon: "grid", placeholders: [emptyPh] },
    { emptyPolicy: "collapse" }
  );
  assert.equal(gEmpty.widthPx, MIN_PANEL_WIDTH_PX);
  assert.equal(gEmpty.visiblePlaceholderCount, 0);
});

test("places modules and computes free/closest anchors without overlap", () => {
  const ph = {
    id: "ph-1",
    items: [
      { id: "clock", shape: "1x1", cell: 0 },
      { id: "weather", shape: "1x1", cell: 1 },
    ],
  };

  assert.equal(canPlaceShapeAt(ph, "1x1", 0), false);
  assert.equal(canPlaceShapeAt(ph, "1x1", 2), true);
  assert.equal(canPlaceShapeAt(ph, "2x1", 0), false);
  assert.equal(canPlaceShapeAt(ph, "2x1", 2), true);
  assert.equal(findFirstFreeAnchor(ph, "2x1"), 2);
  assert.equal(findFirstFreeAnchor(ph, "2x2"), null);
  assert.equal(findClosestValidAnchor(ph, "1x1", 1), 3);

  const dup = placeModuleInPlaceholder(ph, { id: "clock", shape: "1x1", cell: 2 });
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, "duplicate");

  const badShape = placeModuleInPlaceholder(
    ph,
    { id: "pomodoro", shape: "1x1", cell: 2 },
    DEFAULT_MODULE_REGISTRY
  );
  assert.equal(badShape.ok, false);
  assert.equal(badShape.reason, "invalid-shape");

  const placed = placeModuleInPlaceholder(
    ph,
    { id: "battery", shape: "1x1", cell: 2 },
    DEFAULT_MODULE_REGISTRY
  );
  assert.equal(placed.ok, true);
  assert.equal(placed.placeholder.items.length, 3);
  assert.equal(ph.items.length, 2); // immutable
});

test("resizes multi-shape modules with neighbor relocation and blocks on full collision", () => {
  // Clock (1x1 @ 0) + Weather (1x1 @ 1) -> expand Clock to 2x1 relocates Weather to row 2
  const ph1 = {
    id: "ph-1",
    items: [
      { id: "clock", shape: "1x1", cell: 0 },
      { id: "weather", shape: "1x1", cell: 1 },
    ],
  };
  const r1 = resizeModuleWithRelocation(ph1, "clock", "2x1", DEFAULT_MODULE_REGISTRY);
  assert.equal(r1.ok, true);
  assert.deepEqual(r1.movedNeighborIds, ["weather"]);
  assert.deepEqual(r1.placeholder.items.find((i) => i.id === "clock"), {
    id: "clock",
    shape: "2x1",
    cell: 0,
  });
  const wPos = r1.placeholder.items.find((i) => i.id === "weather");
  assert.ok(wPos.cell === 2 || wPos.cell === 3);

  // Unsupported shape for battery (only 1x1 / 2x1) and clock (no 1x2)
  const rBad = resizeModuleWithRelocation(
    { id: "ph-b", items: [{ id: "battery", shape: "1x1", cell: 0 }] },
    "battery",
    "2x2",
    DEFAULT_MODULE_REGISTRY
  );
  assert.equal(rBad.ok, false);
  assert.equal(rBad.reason, "invalid-shape");

  const rBadClock = resizeModuleWithRelocation(
    ph1,
    "clock",
    "1x2",
    DEFAULT_MODULE_REGISTRY
  );
  assert.equal(rBadClock.ok, false);
  assert.equal(rBadClock.reason, "invalid-shape");

  // Orthogonal collision blocks cleanly: clock(1x1@0) + volume(1x2@1) -> clock 2x1
  const phOrtho = {
    id: "ph-ortho",
    items: [
      { id: "clock", shape: "1x1", cell: 0 },
      { id: "volume", shape: "1x2", cell: 1 },
    ],
  };
  const rOrtho = resizeModuleWithRelocation(phOrtho, "clock", "2x1", DEFAULT_MODULE_REGISTRY);
  assert.equal(rOrtho.ok, false);
  assert.equal(rOrtho.reason, "no-space");

  // Full 4/4 placeholder blocks expansion cleanly without dropping any item
  const phFull = {
    id: "ph-full",
    items: [
      { id: "clock", shape: "1x1", cell: 0 },
      { id: "weather", shape: "1x1", cell: 1 },
      { id: "battery", shape: "1x1", cell: 2 },
      { id: "sysmon", shape: "1x1", cell: 3 },
    ],
  };
  const rFull = resizeModuleWithRelocation(phFull, "clock", "2x1", DEFAULT_MODULE_REGISTRY);
  assert.equal(rFull.ok, false);
  assert.equal(rFull.reason, "no-space");
  assert.equal(rFull.placeholder.items.length, 4);
});

test("removes modules leaving placeholder empty, moves cross-panel, and manages custom panels", () => {
  const state = createDefaultPanelLayoutsState();
  assert.deepEqual(findModuleLocation(state, "pomodoro"), {
    panelIndex: 0,
    placeholderIndex: 1,
    itemIndex: 0,
  });

  // Remove pomodoro keeps focus-ph-2 empty!
  const rem = removeModuleFromPanel(state, "focus", "focus-ph-2", "pomodoro");
  assert.equal(rem.ok, true);
  assert.equal(rem.state.panels[0].placeholders.length, 2);
  assert.equal(rem.state.panels[0].placeholders[1].items.length, 0);

  // Move clock from Today -> empty Focus placeholder 2
  const mv = moveModuleAcrossPanels(
    rem.state,
    "today",
    "today-ph-1",
    "clock",
    "focus",
    "focus-ph-2",
    2
  );
  assert.equal(mv.ok, true);
  assert.deepEqual(mv.state.panels[0].placeholders[1].items, [
    { id: "clock", shape: "1x1", cell: 2 },
  ]);

  // Refuses move into occupied cell
  const blocked = moveModuleAcrossPanels(
    mv.state,
    "today",
    "today-ph-1",
    "weather",
    "focus",
    "focus-ph-2",
    2
  );
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, "occupied");

  // Add placeholder up to max 3
  const add1 = addPlaceholderToPanel(mv.state, "focus");
  assert.equal(add1.ok, true);
  assert.equal(add1.state.panels[0].placeholders.length, 3);
  const add2 = addPlaceholderToPanel(add1.state, "focus");
  assert.equal(add2.ok, false);
  assert.equal(add2.reason, "limit-reached");

  // Cannot delete non-empty placeholder without opt-in
  const rmPhBusy = removePlaceholderFromPanel(add1.state, "focus", "focus-ph-2");
  assert.equal(rmPhBusy.ok, false);
  assert.equal(rmPhBusy.reason, "not-empty");

  // Custom panel create / rename / delete
  const c1 = createCustomPanel(add1.state, { title: "  Studio   Audio ", icon: "bolt" });
  assert.equal(c1.ok, true);
  const customPanel = c1.state.panels[c1.state.panels.length - 1];
  assert.equal(customPanel.custom, true);
  assert.equal(customPanel.title, "Studio Audio");

  const ren = renamePanel(c1.state, customPanel.id, "Audio Live", "invalid_icon");
  assert.equal(ren.ok, true);
  assert.equal(ren.state.panels[ren.state.panels.length - 1].title, "Audio Live");
  assert.equal(ren.state.panels[ren.state.panels.length - 1].icon, "grid");

  // Built-in panel cannot be deleted
  assert.equal(deleteCustomPanel(ren.state, "focus").reason, "protected");
  const del = deleteCustomPanel(ren.state, customPanel.id);
  assert.equal(del.ok, true);
  assert.equal(del.state.panels.length, 2);
});

test("sanitizes corrupt JSON, deduplicates singletons, and drops overlapping or invalid entries", () => {
  const def = createDefaultPanelLayoutsState();
  for (const bad of [null, undefined, "", "{broken", "[]", "42"]) {
    assert.deepEqual(parsePanelLayoutsJson(bad), def);
  }
  assert.deepEqual(sanitizePanelLayoutsState({ version: 99, panels: [] }), def);

  const dirty = {
    version: 1,
    gapPx: 99,
    widthMode: "weird",
    emptyPolicy: "keep",
    panels: [
      {
        id: "focus",
        title: "Focus",
        icon: "layers",
        placeholders: [
          {
            id: "ph-a",
            items: [
              { id: "notes", shape: "2x2", cell: 0 },
              { id: "pomodoro", shape: "2x2", cell: 0 }, // overlap with notes -> dropped
              { id: "unknown", shape: "1x1", cell: 0 }, // unknown module -> dropped
            ],
          },
          {
            id: "ph-b",
            items: [
              { id: "notes", shape: "2x2", cell: 0 }, // duplicate singleton -> dropped
              { id: "clock", shape: "2x1", cell: 1 }, // snaps to canonical 0
              { id: "clock", shape: "1x1", cell: 2 }, // duplicate inside same placeholder -> dropped
              { id: "battery", shape: "2x2", cell: 0 }, // unsupported shape -> dropped
            ],
          },
          { id: "ph-c", items: [] },
          { id: "ph-d", items: [] }, // exceeds max 3 -> truncated
        ],
      },
      {
        id: "today",
        title: "Oggi",
        icon: "clock",
        placeholders: [
          {
            id: "ph-t1",
            items: [
              { id: "clock", shape: "1x1", cell: 3 }, // allowed because clock is non-singleton
            ],
          },
        ],
      },
    ],
  };

  const clean = sanitizePanelLayoutsState(dirty);
  assert.equal(clean.gapPx, 14);
  assert.equal(clean.widthMode, "dynamic");
  assert.equal(clean.emptyPolicy, "keep");
  assert.equal(clean.panels[0].placeholders.length, 3);
  assert.deepEqual(clean.panels[0].placeholders[0].items, [
    { id: "notes", shape: "2x2", cell: 0 },
  ]);
  assert.deepEqual(clean.panels[0].placeholders[1].items, [
    { id: "clock", shape: "2x1", cell: 0 },
  ]);
  assert.deepEqual(clean.panels[1].placeholders[0].items, [
    { id: "clock", shape: "1x1", cell: 3 },
  ]);

  // Round-trip serialization preserves exact state
  const roundTrip = parsePanelLayoutsJson(serializePanelLayoutsState(clean));
  assert.deepEqual(roundTrip, clean);
});
