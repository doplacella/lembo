import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const core = require("../.tmp-tests/src/utils/panelLayoutCore.js");

const {
  ALL_RUNTIME_CAPABILITY_IDS,
  CANVAS_MAX_WIDTH_PX,
  CELL_HEIGHT_PX,
  CELL_WIDTH_PX,
  DEFAULT_GALLERY_GAP_PX,
  DEFAULT_MAX_INNER_WIDTH_PX,
  DEFAULT_MODULE_GAP_PX,
  DEFAULT_MODULE_REGISTRY,
  EMPTY_PANEL_HEIGHT_PX,
  MAX_GRID_COLS,
  MAX_GRID_ROWS,
  MIN_PANEL_WIDTH_PX,
  MODULAR_TO_CAPABILITY_IDS,
  SOFT_MAX_GRID_COLS,
  PANEL_LAYOUTS_STORAGE_KEY,
  PANEL_LAYOUT_VERSION,
  canPlaceRectAt,
  clampGalleryGapPx,
  clampGapPx,
  compactPanelTracks,
  computeActiveCapabilityIds,
  computePanelGeometry,
  createCustomPanel,
  createDefaultPanelLayoutsState,
  deleteCustomPanel,
  findClosestValidRect,
  findFirstFreeRect,
  findModuleLocation,
  getAllowedSpansForModule,
  getModuleIdentity,
  getPlacedSingletonLocations,
  isCapabilityActive,
  isSpanSupportedForModule,
  mergeAndDeleteCustomPanel,
  moveModuleAcrossPanels,
  parsePanelLayoutsJson,
  placeModuleInPanel,
  pullModuleIntoPanel,
  rectsOverlap,
  removeModuleFromPanel,
  renamePanel,
  resizeModuleWithRelocation,
  resizePanelGrid,
  sanitizePanelLayoutsState,
  serializeActiveModulesKey,
  serializePanelLayoutsState,
  stepModuleSpan,
} = core;

test("validates free-grid bounds, overlap detection, and module span rules beyond 2x2", () => {
  assert.equal(PANEL_LAYOUTS_STORAGE_KEY, "wdi_panel_layouts_v1");
  assert.equal(PANEL_LAYOUT_VERSION, 2);
  assert.equal(CELL_WIDTH_PX, 96);
  assert.equal(CELL_HEIGHT_PX, 96);
  assert.equal(CELL_WIDTH_PX, CELL_HEIGHT_PX);
  assert.equal(DEFAULT_MODULE_GAP_PX, 6);
  assert.equal(SOFT_MAX_GRID_COLS, 8);
  assert.equal(MAX_GRID_COLS, 12);
  assert.equal(MAX_GRID_ROWS, 4);

  assert.equal(rectsOverlap({ col: 0, row: 0, colSpan: 2, rowSpan: 2 }, { col: 1, row: 1, colSpan: 2, rowSpan: 1 }), true);
  assert.equal(rectsOverlap({ col: 0, row: 0, colSpan: 2, rowSpan: 2 }, { col: 2, row: 0, colSpan: 2, rowSpan: 2 }), false);
  assert.equal(isSpanSupportedForModule("clock", 3, 1), true);
  assert.equal(isSpanSupportedForModule("clock", 12, 3), true);
  assert.equal(DEFAULT_MODULE_REGISTRY.find((m) => m.id === "clock").singleton, true);
  assert.deepEqual(getAllowedSpansForModule("colorpicker"), ["1x1", "2x1", "2x2"]);
  assert.deepEqual(getAllowedSpansForModule("pomodoro"), ["1x1", "2x1", "2x2"]);
  assert.deepEqual(getAllowedSpansForModule("notes"), ["1x1", "2x1", "2x2", "3x2"]);
  assert.deepEqual(getAllowedSpansForModule("quicktoggles"), ["1x1", "2x1"]);
  assert.deepEqual(getAllowedSpansForModule("webradio"), ["1x1", "2x1", "3x1", "3x2"]);
  assert.deepEqual(getAllowedSpansForModule("media"), ["1x1", "2x1", "3x1", "3x2"]);
  assert.deepEqual(getAllowedSpansForModule("karaoke"), ["2x1", "2x2", "3x1", "3x2", "4x2", "4x3"]);
  assert.deepEqual(getAllowedSpansForModule("launcher"), ["1x1", "2x1", "3x1"]);
  assert.deepEqual(getAllowedSpansForModule("calendar"), ["1x1", "2x1", "2x2", "3x1", "3x2", "4x2"]);
  assert.deepEqual(getAllowedSpansForModule("messages"), ["1x1", "2x1", "2x2", "3x1", "3x2"]);

  assert.equal(isSpanSupportedForModule("pomodoro", 1, 1), true);
  assert.equal(isSpanSupportedForModule("pomodoro", 2, 2), true);
  assert.equal(isSpanSupportedForModule("pomodoro", 2, 3), false);
  assert.equal(isSpanSupportedForModule("pomodoro", 3, 1), false);
  assert.equal(isSpanSupportedForModule("colorpicker", 2, 2), true);
  assert.equal(isSpanSupportedForModule("colorpicker", 2, 3), false);
  assert.equal(isSpanSupportedForModule("notes", 3, 2), true);
  assert.equal(isSpanSupportedForModule("notes", 2, 4), false);
  assert.equal(DEFAULT_MODULE_REGISTRY.find((m) => m.id === "media").singleton, true);
  assert.equal(DEFAULT_MODULE_REGISTRY.find((m) => m.id === "webradio").singleton, true);
  assert.equal(DEFAULT_MODULE_REGISTRY.find((m) => m.id === "karaoke").singleton, true);
  assert.equal(DEFAULT_MODULE_REGISTRY.find((m) => m.id === "launcher").singleton, true);
  assert.equal(DEFAULT_MODULE_REGISTRY.find((m) => m.id === "calendar").singleton, true);
  assert.equal(DEFAULT_MODULE_REGISTRY.find((m) => m.id === "messages").singleton, true);
  assert.equal(isSpanSupportedForModule("media", 1, 1), true);
  assert.equal(isSpanSupportedForModule("media", 3, 2), true);
  assert.equal(isSpanSupportedForModule("media", 4, 2), false);
  assert.equal(isSpanSupportedForModule("webradio", 3, 1), true);
  assert.equal(isSpanSupportedForModule("webradio", 1, 2), false);
  assert.equal(isSpanSupportedForModule("webradio", 4, 2), false);
  assert.deepEqual(stepModuleSpan("webradio", 3, 1, "row", 1, 4, 3), { colSpan: 3, rowSpan: 2 });
  assert.deepEqual(stepModuleSpan("karaoke", 3, 2, "col", 1, 4, 3), { colSpan: 4, rowSpan: 2 });
  assert.deepEqual(stepModuleSpan("launcher", 2, 1, "row", 1, 4, 3), null);
  assert.deepEqual(stepModuleSpan("launcher", 2, 1, "col", 1, 4, 3), { colSpan: 3, rowSpan: 1 });
  assert.equal(clampGapPx(2), 4);
  assert.equal(clampGapPx(25), 14);
  assert.equal(clampGapPx(Number.NaN), 6);
});

test("computes dynamic vs fixed geometry for square 96x96 grids up to 8x4", () => {
  const focus = createDefaultPanelLayoutsState().panels[0];
  const gFocus = computePanelGeometry(focus, { gapPx: 6, widthMode: "dynamic", emptyPolicy: "collapse" });
  assert.equal(gFocus.widthPx, 430);
  assert.equal(gFocus.heightPx, 198);
  assert.equal(gFocus.visibleCols, 4);
  assert.equal(gFocus.visibleRows, 2);

  // Removing Notes collapses dynamic width to 2 cols (226 px), keep mode holds 4 cols (430 px)
  const onlyPom = { ...focus, items: [focus.items[1]] };
  assert.equal(computePanelGeometry(onlyPom, { widthMode: "dynamic", emptyPolicy: "collapse" }).widthPx, 226);
  assert.equal(computePanelGeometry(onlyPom, { widthMode: "dynamic", emptyPolicy: "keep" }).widthPx, 430);
  assert.equal(computePanelGeometry(onlyPom, { widthMode: "dynamic", emptyPolicy: "collapse", editMode: true }).widthPx, 430);

  // 8x4 full panel fits within 920px max inner width & 560px canvas height
  const big = {
    id: "big",
    title: "Big",
    icon: "grid",
    cols: 8,
    rows: 4,
    items: [{ id: "clock", col: 0, row: 0, colSpan: 8, rowSpan: 3 }],
  };
  const gBig = computePanelGeometry(big, { gapPx: 6, maxInnerWidth: 920 });
  assert.equal(gBig.widthPx, 838);
  assert.equal(gBig.heightPx, 300);
  assert.equal(gBig.clampedToMax, false);

  // 12x4 clamps cleanly on current 960px canvas (scroll) and expands natively on wide canvas (1360px)
  const ultraWide = {
    id: "wide",
    title: "Wide",
    icon: "grid",
    cols: 12,
    rows: 4,
    items: [{ id: "clock", col: 0, row: 0, colSpan: 12, rowSpan: 3 }],
  };
  const gWideClamped = computePanelGeometry(ultraWide, { gapPx: 6, maxInnerWidth: 920 });
  assert.equal(gWideClamped.innerWidthPx, 1246);
  assert.equal(gWideClamped.widthPx, 920);
  assert.equal(gWideClamped.clampedToMax, true);
  const gWideNative = computePanelGeometry(ultraWide, { gapPx: 6, maxInnerWidth: 1320 });
  assert.equal(gWideNative.widthPx, 1246);
  assert.equal(gWideNative.clampedToMax, false);

  const gEmpty = computePanelGeometry({ id: "e", title: "E", icon: "grid", cols: 2, rows: 2, items: [] });
  assert.equal(gEmpty.widthPx, MIN_PANEL_WIDTH_PX);
  assert.equal(gEmpty.visibleCols, 0);
  assert.equal(gEmpty.visibleRows, 0);
  assert.equal(gEmpty.heightPx, EMPTY_PANEL_HEIGHT_PX);
});

test("places modules across former 2x2 boundaries and resolves closest free anchors", () => {
  const panel = {
    id: "p",
    title: "P",
    icon: "grid",
    cols: 4,
    rows: 2,
    items: [
      { id: "clock", instanceKey: "c1", col: 0, row: 0, colSpan: 1, rowSpan: 1 },
      { id: "weather", col: 3, row: 0, colSpan: 1, rowSpan: 1 },
    ],
  };

  assert.equal(canPlaceRectAt(panel, 1, 0, 2, 2), true);
  const placed = placeModuleInPanel(
    panel,
    { id: "pomodoro", col: 1, row: 0, colSpan: 2, rowSpan: 2 },
    DEFAULT_MODULE_REGISTRY
  );
  assert.equal(placed.ok, true);
  assert.equal(findFirstFreeRect(placed.panel, 2, 1), null);
  assert.deepEqual(findClosestValidRect(placed.panel, 1, 1, 1, 0), { col: 0, row: 1 });
});

test("resizes modules freely (3x1, 2x3) with neighbor relocation and blocks on overflow", () => {
  const panel = {
    id: "free",
    title: "Free",
    icon: "grid",
    cols: 4,
    rows: 2,
    items: [
      { id: "clock", instanceKey: "c1", col: 0, row: 0, colSpan: 1, rowSpan: 1 },
      { id: "weather", col: 1, row: 0, colSpan: 1, rowSpan: 1 },
      { id: "battery", col: 2, row: 0, colSpan: 1, rowSpan: 1 },
    ],
  };

  // Directional right push + auto-grow (4->5 cols) + auto-compact (2->1 rows) keeping order
  const r1 = resizeModuleWithRelocation(panel, "c1", 3, 1, DEFAULT_MODULE_REGISTRY);
  assert.equal(r1.ok, true);
  assert.equal(r1.movedNeighborIds.length, 2);
  assert.equal(r1.panel.cols, 5);
  assert.equal(r1.panel.rows, 1);
  assert.equal(r1.expandedCols, 1);
  assert.equal(r1.compactedRows, 1);
  const cAfter = r1.panel.items.find((i) => getModuleIdentity(i) === "c1");
  const wAfter = r1.panel.items.find((i) => getModuleIdentity(i) === "weather");
  const bAfter = r1.panel.items.find((i) => getModuleIdentity(i) === "battery");
  assert.deepEqual(
    { col: cAfter.col, row: cAfter.row, colSpan: cAfter.colSpan, rowSpan: cAfter.rowSpan },
    { col: 0, row: 0, colSpan: 3, rowSpan: 1 }
  );
  assert.deepEqual({ col: wAfter.col, row: wAfter.row }, { col: 3, row: 0 });
  assert.deepEqual({ col: bAfter.col, row: bAfter.row }, { col: 4, row: 0 });
  for (let i = 0; i < r1.panel.items.length; i++) {
    for (let j = i + 1; j < r1.panel.items.length; j++) {
      assert.equal(rectsOverlap(r1.panel.items[i], r1.panel.items[j]), false);
    }
  }

  // Shrinking back to 1x1 auto-compacts empty columns (5->3 cols)
  const rBack = resizeModuleWithRelocation(r1.panel, "c1", 1, 1, DEFAULT_MODULE_REGISTRY);
  assert.equal(rBack.ok, true);
  assert.equal(rBack.panel.cols, 3);
  assert.equal(rBack.panel.rows, 1);
  assert.equal(rBack.compactedCols, 2);

  // Auto-grow expands a 2x2 grid to 3x2 when growing notes 2x2->3x2
  const rGrow = resizeModuleWithRelocation(
    { id: "p", title: "P", icon: "grid", cols: 2, rows: 2, items: [{ id: "notes", col: 0, row: 0, colSpan: 2, rowSpan: 2 }] },
    "notes",
    3,
    2,
    DEFAULT_MODULE_REGISTRY
  );
  assert.equal(rGrow.ok, true);
  assert.equal(rGrow.panel.cols, 3);
  assert.equal(rGrow.expandedCols, 1);

  // Respects autoGrow: false when space is exceeded
  const rBlocked = resizeModuleWithRelocation(
    { id: "p", title: "P", icon: "grid", cols: 2, rows: 2, items: [{ id: "notes", col: 0, row: 0, colSpan: 2, rowSpan: 2 }] },
    "notes",
    3,
    2,
    DEFAULT_MODULE_REGISTRY,
    { autoGrow: false }
  );
  assert.equal(rBlocked.ok, false);
  assert.equal(rBlocked.reason, "no-space");

  // Diagonal 1x1->2x2 pushes right neighbor right and bottom neighbor down symmetrically
  const diag = {
    id: "diag",
    title: "Diag",
    icon: "grid",
    cols: 2,
    rows: 2,
    items: [
      { id: "clock", instanceKey: "d-c", col: 0, row: 0, colSpan: 1, rowSpan: 1 },
      { id: "weather", col: 1, row: 0, colSpan: 1, rowSpan: 1 },
      { id: "battery", col: 0, row: 1, colSpan: 1, rowSpan: 1 },
    ],
  };
  const rDiag = resizeModuleWithRelocation(diag, "d-c", 2, 2, DEFAULT_MODULE_REGISTRY);
  assert.equal(rDiag.ok, true);
  assert.equal(rDiag.panel.cols, 3);
  assert.equal(rDiag.panel.rows, 3);
  assert.deepEqual(
    { col: rDiag.panel.items[1].col, row: rDiag.panel.items[1].row },
    { col: 2, row: 0 }
  );
  assert.deepEqual(
    { col: rDiag.panel.items[2].col, row: rDiag.panel.items[2].row },
    { col: 0, row: 2 }
  );

  // compactPanelTracks eliminates completely empty interior column while keeping spans
  const sparse = {
    id: "sp",
    title: "Sp",
    icon: "grid",
    cols: 4,
    rows: 2,
    items: [
      { id: "clock", instanceKey: "s1", col: 0, row: 0, colSpan: 1, rowSpan: 1 },
      { id: "weather", col: 2, row: 0, colSpan: 2, rowSpan: 1 },
    ],
  };
  const compacted = compactPanelTracks(sparse);
  assert.equal(compacted.removedCols, 1);
  assert.equal(compacted.removedRows, 1);
  assert.equal(compacted.panel.cols, 3);
  assert.equal(compacted.panel.rows, 1);
  assert.deepEqual(
    { col: compacted.panel.items[1].col, colSpan: compacted.panel.items[1].colSpan },
    { col: 1, colSpan: 2 }
  );
});

test("resizes grid cols/rows safely without clipping placed items", () => {
  const state = createDefaultPanelLayoutsState();
  assert.equal(resizePanelGrid(state, "focus", 3, 2).reason, "occupied");
  const grown = resizePanelGrid(state, "focus", 5, 3);
  assert.equal(grown.ok, true);
  assert.equal(grown.state.panels[0].cols, 5);
  assert.equal(grown.state.panels[0].rows, 3);
  const clamped = resizePanelGrid(grown.state, "focus", 99, 99);
  assert.equal(clamped.state.panels[0].cols, 12);
  assert.equal(clamped.state.panels[0].rows, 4);
});

test("supports neutral custom panels, singleton locations, dock pull, and merge/dissolve", () => {
  const s0 = createDefaultPanelLayoutsState();
  const s1 = createCustomPanel(s0, {
    title: "Extra",
    icon: "clock",
    cols: 4,
    rows: 2,
    seedItems: [
      { id: "clock", instanceKey: "extra-clock", col: 0, row: 0, colSpan: 2, rowSpan: 1 },
      { id: "weather", col: 2, row: 0, colSpan: 1, rowSpan: 1 },
      { id: "battery", col: 3, row: 0, colSpan: 1, rowSpan: 1 },
    ],
  });
  assert.equal(s1.ok, true);
  const extraId = s1.createdPanelId;
  assert.ok(extraId);
  assert.equal(s1.state.panels[1].custom, true);

  const locs = getPlacedSingletonLocations(s1.state);
  assert.equal(locs.get("weather").panelId, extraId);
  assert.equal(locs.get("weather").panelTitle, "Extra");
  assert.equal(locs.get("clock").moduleKey, "extra-clock");
  assert.equal(locs.get("pomodoro").panelId, "focus");

  const expanded = resizePanelGrid(s1.state, extraId, 6, 2);
  const moved = moveModuleAcrossPanels(expanded.state, "focus", "pomodoro", extraId, 4, 0);
  assert.equal(moved.ok, true);
  assert.equal(findModuleLocation(moved.state, "pomodoro").panelId, extraId);
  assert.equal(moved.state.panels[0].items.length, 1);

  // Pull diretto dal cassetto: conserva span e instanceKey quando c'è spazio
  const pulled = pullModuleIntoPanel(moved.state, extraId, "extra-clock", "focus");
  assert.equal(pulled.ok, true);
  assert.equal(pulled.usedDefaultSpan, false);
  const clockLoc = findModuleLocation(pulled.state, "extra-clock");
  assert.equal(clockLoc.panelId, "focus");
  assert.equal(clockLoc.item.colSpan, 2);
  assert.equal(clockLoc.item.instanceKey, "extra-clock");

  // Pull con fallback alla taglia default (1x1) se manca spazio per 2x1
  const tight = createCustomPanel(s0, {
    title: "Stretto",
    icon: "grid",
    cols: 1,
    rows: 1,
  });
  const tightWithWideClock = createCustomPanel(tight.state, {
    title: "Orologi",
    icon: "clock",
    cols: 2,
    rows: 1,
    seedItems: [{ id: "clock", instanceKey: "c-wide", col: 0, row: 0, colSpan: 2, rowSpan: 1 }],
  });
  const pulledFallback = pullModuleIntoPanel(
    tightWithWideClock.state,
    tightWithWideClock.createdPanelId,
    "c-wide",
    tight.createdPanelId
  );
  assert.equal(pulledFallback.ok, true);
  assert.equal(pulledFallback.usedDefaultSpan, true);
  assert.equal(findModuleLocation(pulledFallback.state, "c-wide").item.colSpan, 1);

  // Pull bloccato senza perdita dati se il pannello di destinazione è pieno
  const fullPull = pullModuleIntoPanel(pulledFallback.state, "focus", "pomodoro", tight.createdPanelId);
  assert.equal(fullPull.ok, false);
  assert.equal(fullPull.reason, "no-space");

  const renamed = renamePanel(moved.state, extraId, "  Dashboard   Mini  ", "bolt");
  assert.equal(renamed.state.panels[1].title, "Dashboard Mini");
  assert.equal(renamed.state.panels[1].icon, "bolt");

  assert.equal(deleteCustomPanel(renamed.state, "focus").reason, "protected");
  assert.equal(deleteCustomPanel(renamed.state, extraId).reason, "not-empty");

  // Merge/scioglimento di un pannello extra dentro Focus (espande al minimo se serve)
  assert.equal(mergeAndDeleteCustomPanel(renamed.state, "focus", extraId).reason, "protected");
  const merged = mergeAndDeleteCustomPanel(renamed.state, extraId, "focus");
  assert.equal(merged.ok, true);
  assert.equal(merged.movedCount, 4);
  assert.equal(merged.parkedCount, 0);
  assert.equal(merged.expandedTarget, true);
  assert.equal(merged.state.panels.length, 1);
  assert.equal(findModuleLocation(merged.state, "extra-clock").panelId, "focus");
  assert.equal(findModuleLocation(merged.state, "weather").panelId, "focus");
  assert.equal(deleteCustomPanel(renamed.state, extraId, { allowNonEmpty: true }).ok, true);

  // Merge con destinazione completamente piena (12x4): eccedenze tornano nel cassetto senza overlap
  const fullFocus = {
    ...s1.state,
    panels: [
      {
        id: "focus",
        title: "Focus",
        icon: "layers",
        cols: 12,
        rows: 4,
        items: [{ id: "notes", col: 0, row: 0, colSpan: 12, rowSpan: 4 }],
      },
      s1.state.panels[1],
    ],
  };
  const mergedFull = mergeAndDeleteCustomPanel(fullFocus, extraId, "focus");
  assert.equal(mergedFull.ok, true);
  assert.equal(mergedFull.movedCount, 0);
  assert.equal(mergedFull.parkedCount, 3);
  assert.equal(mergedFull.state.panels.length, 1);

  const blank = createCustomPanel(s0, { title: "Palette", icon: "sparkles", cols: 2, rows: 3 });
  assert.equal(blank.ok, true);
  assert.equal(blank.state.panels[1].rows, 3);
});

test("migrates legacy v1 2x2 placeholder layouts cleanly into v2 free grids", () => {
  const v1 = {
    version: 1,
    gapPx: 8,
    widthMode: "dynamic",
    emptyPolicy: "keep",
    panels: [
      {
        id: "focus",
        title: "Focus",
        icon: "layers",
        placeholders: [
          { id: "focus-ph-1", items: [{ id: "notes", shape: "2x2", cell: 0 }] },
          { id: "focus-ph-2", items: [{ id: "clock", shape: "2x1", cell: 0 }, { id: "weather", shape: "1x1", cell: 3 }] },
        ],
      },
    ],
  };

  const migrated = sanitizePanelLayoutsState(v1);
  assert.equal(migrated.version, 2);
  assert.equal(migrated.gapPx, 8);
  assert.equal(migrated.emptyPolicy, "keep");
  assert.equal(migrated.panels[0].cols, 4);
  assert.equal(migrated.panels[0].rows, 2);
  assert.deepEqual(migrated.panels[0].items, [
    { id: "notes", col: 0, row: 0, colSpan: 2, rowSpan: 2 },
    { id: "clock", instanceKey: "focus-ph-2-clock", col: 2, row: 0, colSpan: 2, rowSpan: 1 },
    { id: "weather", col: 3, row: 1, colSpan: 1, rowSpan: 1 },
  ]);
});

test("sanitizes corrupt JSON, deduplicates singletons, and round-trips v2 safely", () => {
  const def = createDefaultPanelLayoutsState();
  for (const bad of [null, undefined, "", "{bad", "[]"]) {
    assert.deepEqual(parsePanelLayoutsJson(bad), def);
  }
  const dirty = {
    version: 2,
    gapPx: 40,
    widthMode: "bogus",
    emptyPolicy: "collapse",
    panels: [
      {
        id: "focus",
        title: "Focus",
        icon: "layers",
        cols: 6,
        rows: 3,
        items: [
          { id: "notes", col: 0, row: 0, colSpan: 2, rowSpan: 2 },
          { id: "notes", col: 2, row: 0, colSpan: 2, rowSpan: 2 },
          { id: "colorpicker", col: 2, row: 0, colSpan: 2, rowSpan: 3 },
          { id: "pomodoro", col: 3, row: 0, colSpan: 2, rowSpan: 2 },
          { id: "clock", instanceKey: "focus-ph-2-clock", col: 4, row: 0, colSpan: 1, rowSpan: 1 },
          { id: "clock", col: 5, row: 0, colSpan: 1, rowSpan: 1 },
          { id: "ghost", col: 4, row: 2, colSpan: 1, rowSpan: 1 },
        ],
      },
    ],
  };

  const clean = sanitizePanelLayoutsState(dirty);
  assert.equal(clean.gapPx, 14);
  assert.equal(clean.widthMode, "dynamic");
  // colorpicker legacy 2x3 clamps cleanly to 2x2 instead of vanishing
  assert.equal(clean.panels[0].items.length, 3);
  assert.equal(clean.panels[0].items[1].id, "colorpicker");
  assert.equal(clean.panels[0].items[1].colSpan, 2);
  assert.equal(clean.panels[0].items[1].rowSpan, 2);
  assert.equal(clean.panels[0].items[2].id, "clock");
  assert.equal(clean.panels[0].items[2].instanceKey, "focus-ph-2-clock");
  assert.deepEqual(parsePanelLayoutsJson(serializePanelLayoutsState(clean)), clean);

  // Pannello legacy non-focus (es. "Oggi" da v1/v2 senza custom: true) viene recuperato sulla barra
  const orphanV2 = {
    version: 2,
    gapPx: 6,
    widthMode: "dynamic",
    emptyPolicy: "collapse",
    panels: [
      { id: "focus", title: "Focus", icon: "layers", cols: 4, rows: 2, items: [] },
      {
        id: "oggi",
        title: "Oggi",
        icon: "clock",
        cols: 4,
        rows: 2,
        items: [{ id: "weather", col: 0, row: 0, colSpan: 1, rowSpan: 1 }],
      },
    ],
  };
  const recovered = sanitizePanelLayoutsState(orphanV2);
  assert.equal(recovered.panels[0].custom, undefined);
  assert.equal(recovered.panels[1].custom, true);
  assert.equal(recovered.panels[1].items[0].id, "weather");
});

test("computes deduplicated active capability IDs for Phase 4 on-demand sync", () => {
  const def = createDefaultPanelLayoutsState();
  const minCaps = computeActiveCapabilityIds({ panels: def.panels });
  assert.deepEqual(minCaps, ["notes", "pomodoro"]);
  assert.equal(serializeActiveModulesKey(minCaps), "notes,pomodoro");
  assert.equal(isCapabilityActive(minCaps, "notes"), true);
  assert.equal(isCapabilityActive(minCaps, "weather"), false);
  assert.ok(ALL_RUNTIME_CAPABILITY_IDS.length >= 25);
  assert.deepEqual(MODULAR_TO_CAPABILITY_IDS.calendar, ["google"]);
  assert.deepEqual(MODULAR_TO_CAPABILITY_IDS.messages, ["whatsapp"]);

  const mixedCaps = computeActiveCapabilityIds({
    panels: [
      {
        id: "focus",
        title: "Focus",
        icon: "layers",
        cols: 6,
        rows: 2,
        items: [
          { id: "clock", instanceKey: "c1", col: 0, row: 0, colSpan: 1, rowSpan: 1 },
          { id: "weather", col: 1, row: 0, colSpan: 1, rowSpan: 1 },
          { id: "media", col: 2, row: 0, colSpan: 2, rowSpan: 1 },
          { id: "launcher", col: 4, row: 0, colSpan: 2, rowSpan: 1 },
        ],
      },
    ],
    enabledBarPluginIds: ["weather"],
    isRadioPlaying: true,
  });
  assert.deepEqual(mixedCaps, ["clock", "local_media", "smtc", "weather", "webradio"]);
});

test("exposes 1360px canvas ceiling, minimal empty collapse, and gallery gap helper", () => {
  assert.equal(CANVAS_MAX_WIDTH_PX, 1360);
  assert.equal(DEFAULT_MAX_INNER_WIDTH_PX, 1312);
  assert.equal(EMPTY_PANEL_HEIGHT_PX, 36);
  assert.equal(DEFAULT_GALLERY_GAP_PX, 12);
  assert.equal(clampGalleryGapPx(8), 8);
  assert.equal(clampGalleryGapPx(12), 12);
  assert.equal(clampGalleryGapPx(16), 16);
  assert.equal(clampGalleryGapPx(99), 12);

  const emptyPanel = { id: "empty", title: "Empty", icon: "grid", cols: 4, rows: 2, items: [] };
  const gRest = computePanelGeometry(emptyPanel, { emptyPolicy: "collapse", editMode: false });
  assert.equal(gRest.visibleCols, 0);
  assert.equal(gRest.visibleRows, 0);
  assert.equal(gRest.heightPx, 36);
  assert.equal(gRest.clampedToMax, false);

  const gKeep = computePanelGeometry(emptyPanel, { emptyPolicy: "keep", editMode: false });
  assert.equal(gKeep.visibleCols, 4);
  assert.equal(gKeep.visibleRows, 2);

  const gEdit = computePanelGeometry(emptyPanel, { emptyPolicy: "collapse", editMode: true });
  assert.equal(gEdit.visibleCols, 4);
  assert.equal(gEdit.visibleRows, 2);
});
