export type WidthMode = "dynamic" | "fixed";

export type EmptyPolicy = "collapse" | "keep";

/** Legacy v1 aliases retained for backward-compatible parsing & migration. */
export type ModuleShape = "1x1" | "2x1" | "1x2" | "2x2";
export type SlotCellIndex = 0 | 1 | 2 | 3;

export interface PlacedModule {
  id: string;
  /** Persistent instance key for multi-instance modules (e.g. Flip Clock). */
  instanceKey?: string;
  col: number;
  row: number;
  colSpan: number;
  rowSpan: number;
}

export interface PanelLayout {
  id: string;
  title: string;
  icon: string;
  cols: number;
  rows: number;
  items: PlacedModule[];
  custom?: boolean;
}

export interface PanelLayoutsState {
  version: 2;
  gapPx: number;
  widthMode: WidthMode;
  emptyPolicy: EmptyPolicy;
  panels: PanelLayout[];
}

export interface ModuleRegistryEntry {
  id: string;
  label: string;
  minColSpan: number;
  maxColSpan: number;
  minRowSpan: number;
  maxRowSpan: number;
  defaultColSpan: number;
  defaultRowSpan: number;
  singleton: boolean;
  /** Discreet allowed footprints (e.g. ["1x1", "2x1", "3x2"]). */
  allowedSpans?: readonly string[];
}

export interface PanelGeometryOptions {
  gapPx?: number;
  widthMode?: WidthMode;
  emptyPolicy?: EmptyPolicy;
  editMode?: boolean;
  maxInnerWidth?: number;
}

export interface PanelGeometry {
  widthPx: number;
  innerWidthPx: number;
  heightPx: number;
  visibleCols: number;
  visibleRows: number;
  colTrackIndices: number[];
  rowTrackIndices: number[];
  clampedToMax: boolean;
}

export type LayoutMutationReason =
  | "not-found"
  | "invalid-span"
  | "invalid-position"
  | "occupied"
  | "no-space"
  | "duplicate"
  | "limit-reached"
  | "protected"
  | "not-empty";

export interface ResizeModuleOptions {
  /** Spinge i vicini nella direzione di espansione preservando ordine/riga (default: true). */
  directionalPush?: boolean;
  /** Espande automaticamente cols/rows fino a MAX_GRID_COLS x MAX_GRID_ROWS (default: true). */
  autoGrow?: boolean;
  /** Rimuove automaticamente colonne/righe completamente vuote dopo il resize (default: true). */
  autoCompact?: boolean;
}

export interface CompactTracksOptions {
  minCols?: number;
  minRows?: number;
}

export interface CompactTracksResult {
  panel: PanelLayout;
  removedCols: number;
  removedRows: number;
}

export interface PanelMutationResult {
  ok: boolean;
  reason?: LayoutMutationReason;
  panel: PanelLayout;
  movedNeighborIds: string[];
  expandedCols?: number;
  expandedRows?: number;
  compactedCols?: number;
  compactedRows?: number;
}

export interface StateMutationResult {
  ok: boolean;
  reason?: LayoutMutationReason;
  state: PanelLayoutsState;
  movedNeighborIds?: string[];
  createdPanelId?: string;
}

export interface PlacedSingletonLocation {
  panelId: string;
  panelTitle: string;
  moduleKey: string;
  colSpan: number;
  rowSpan: number;
}

export interface PullModuleResult extends StateMutationResult {
  usedDefaultSpan?: boolean;
}

export interface MergePanelResult extends StateMutationResult {
  movedCount: number;
  parkedCount: number;
  expandedTarget?: boolean;
}

export const PANEL_LAYOUTS_STORAGE_KEY = "wdi_panel_layouts_v1";
export const PANEL_LAYOUT_VERSION = 2 as const;
export const MAX_GRID_COLS = 12;
export const SOFT_MAX_GRID_COLS = 8;
export const MAX_GRID_ROWS = 4;
export const MIN_GRID_COLS = 1;
export const MIN_GRID_ROWS = 1;
export const MAX_CUSTOM_PANELS = 6;
export const CELL_WIDTH_PX = 96;
export const CELL_HEIGHT_PX = 96;
export const DEFAULT_MODULE_GAP_PX = 6;
export const MIN_MODULE_GAP_PX = 4;
export const MAX_MODULE_GAP_PX = 14;
export const PANEL_PADDING_X_PX = 28;
export const CANVAS_MAX_WIDTH_PX = 1360;
export const CANVAS_MAX_HEIGHT_PX = 760;
export const DEFAULT_MAX_INNER_WIDTH_PX = 1312;
export const EMPTY_PANEL_HEIGHT_PX = 36;
export const MIN_PANEL_WIDTH_PX = PANEL_PADDING_X_PX + CELL_WIDTH_PX;
export const MAX_PANEL_TITLE_LEN = 24;
export const GALLERY_GAP_OPTIONS = [8, 12, 16] as const;
export const DEFAULT_GALLERY_GAP_PX = 12;

export type GalleryGapPx = (typeof GALLERY_GAP_OPTIONS)[number];

export function clampGalleryGapPx(raw?: number): GalleryGapPx {
  if (raw === 8 || raw === 12 || raw === 16) return raw;
  return DEFAULT_GALLERY_GAP_PX;
}

export const CUSTOM_PANEL_ICONS = [
  "grid",
  "star",
  "bolt",
  "clock",
  "layers",
  "sparkles",
  "pin",
  "sliders",
] as const;

export const DEFAULT_MODULE_REGISTRY: readonly ModuleRegistryEntry[] = [
  {
    id: "notes",
    label: "Note Rapide",
    minColSpan: 1,
    maxColSpan: 3,
    minRowSpan: 1,
    maxRowSpan: 2,
    defaultColSpan: 2,
    defaultRowSpan: 2,
    singleton: true,
    allowedSpans: ["1x1", "2x1", "2x2", "3x2"],
  },
  {
    id: "pomodoro",
    label: "Timer Pomodoro",
    minColSpan: 1,
    maxColSpan: 2,
    minRowSpan: 1,
    maxRowSpan: 2,
    defaultColSpan: 2,
    defaultRowSpan: 2,
    singleton: true,
    allowedSpans: ["1x1", "2x1", "2x2"],
  },
  {
    id: "clock",
    label: "Orologio",
    minColSpan: 1,
    maxColSpan: 12,
    minRowSpan: 1,
    maxRowSpan: 3,
    defaultColSpan: 1,
    defaultRowSpan: 1,
    singleton: true,
  },
  {
    id: "weather",
    label: "Meteo",
    minColSpan: 1,
    maxColSpan: 4,
    minRowSpan: 1,
    maxRowSpan: 3,
    defaultColSpan: 1,
    defaultRowSpan: 1,
    singleton: true,
  },
  {
    id: "battery",
    label: "Batteria",
    minColSpan: 1,
    maxColSpan: 4,
    minRowSpan: 1,
    maxRowSpan: 2,
    defaultColSpan: 1,
    defaultRowSpan: 1,
    singleton: true,
  },
  {
    id: "sysmon",
    label: "CPU & RAM",
    minColSpan: 1,
    maxColSpan: 4,
    minRowSpan: 1,
    maxRowSpan: 3,
    defaultColSpan: 1,
    defaultRowSpan: 1,
    singleton: true,
  },
  {
    id: "volume",
    label: "Volume",
    minColSpan: 1,
    maxColSpan: 4,
    minRowSpan: 1,
    maxRowSpan: 3,
    defaultColSpan: 1,
    defaultRowSpan: 1,
    singleton: true,
  },
  {
    id: "quicktoggles",
    label: "Toggle Rapidi",
    minColSpan: 1,
    maxColSpan: 2,
    minRowSpan: 1,
    maxRowSpan: 1,
    defaultColSpan: 2,
    defaultRowSpan: 1,
    singleton: true,
    allowedSpans: ["1x1", "2x1"],
  },
  {
    id: "colorpicker",
    label: "Color Picker",
    minColSpan: 1,
    maxColSpan: 2,
    minRowSpan: 1,
    maxRowSpan: 2,
    defaultColSpan: 2,
    defaultRowSpan: 2,
    singleton: true,
    allowedSpans: ["1x1", "2x1", "2x2"],
  },
  {
    id: "media",
    label: "Media Player",
    minColSpan: 1,
    maxColSpan: 3,
    minRowSpan: 1,
    maxRowSpan: 2,
    defaultColSpan: 2,
    defaultRowSpan: 1,
    singleton: true,
    allowedSpans: ["1x1", "2x1", "3x1", "3x2"],
  },
  {
    id: "webradio",
    label: "Web Radio",
    minColSpan: 1,
    maxColSpan: 3,
    minRowSpan: 1,
    maxRowSpan: 2,
    defaultColSpan: 2,
    defaultRowSpan: 1,
    singleton: true,
    allowedSpans: ["1x1", "2x1", "3x1", "3x2"],
  },
  {
    id: "karaoke",
    label: "Karaoke",
    minColSpan: 2,
    maxColSpan: 4,
    minRowSpan: 1,
    maxRowSpan: 3,
    defaultColSpan: 3,
    defaultRowSpan: 2,
    singleton: true,
    allowedSpans: ["2x1", "2x2", "3x1", "3x2", "4x2", "4x3"],
  },
  {
    id: "launcher",
    label: "Launcher",
    minColSpan: 1,
    maxColSpan: 3,
    minRowSpan: 1,
    maxRowSpan: 1,
    defaultColSpan: 2,
    defaultRowSpan: 1,
    singleton: true,
    allowedSpans: ["1x1", "2x1", "3x1"],
  },
  {
    id: "calendar",
    label: "Calendario",
    minColSpan: 1,
    maxColSpan: 4,
    minRowSpan: 1,
    maxRowSpan: 2,
    defaultColSpan: 2,
    defaultRowSpan: 1,
    singleton: true,
    allowedSpans: ["1x1", "2x1", "2x2", "3x1", "3x2", "4x2"],
  },
  {
    id: "messages",
    label: "Messaggi",
    minColSpan: 1,
    maxColSpan: 3,
    minRowSpan: 1,
    maxRowSpan: 2,
    defaultColSpan: 2,
    defaultRowSpan: 1,
    singleton: true,
    allowedSpans: ["1x1", "2x1", "2x2", "3x1", "3x2"],
  },
];

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function normalizeWidthMode(raw: unknown): WidthMode {
  return raw === "fixed" ? "fixed" : "dynamic";
}

export function normalizeEmptyPolicy(raw: unknown): EmptyPolicy {
  return raw === "keep" ? "keep" : "collapse";
}

export function clampGapPx(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return DEFAULT_MODULE_GAP_PX;
  }
  return Math.max(MIN_MODULE_GAP_PX, Math.min(MAX_MODULE_GAP_PX, Math.round(raw)));
}

export function clampGridCols(raw: unknown, fallback = 4): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return fallback;
  return Math.max(MIN_GRID_COLS, Math.min(MAX_GRID_COLS, Math.round(raw)));
}

export function clampGridRows(raw: unknown, fallback = 2): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return fallback;
  return Math.max(MIN_GRID_ROWS, Math.min(MAX_GRID_ROWS, Math.round(raw)));
}

export function getModuleRegistryEntry(
  moduleId: string,
  registry: readonly ModuleRegistryEntry[] = DEFAULT_MODULE_REGISTRY
): ModuleRegistryEntry | null {
  return registry.find((entry) => entry.id === moduleId) ?? null;
}

export function getModuleIdentity(mod: Pick<PlacedModule, "id" | "instanceKey">): string {
  return mod.instanceKey && mod.instanceKey.trim() ? mod.instanceKey.trim() : mod.id;
}

export function generateModuleInstanceKey(
  state: PanelLayoutsState,
  moduleId: string
): string {
  const used = new Set<string>();
  for (const p of state.panels) {
    for (const item of p.items) {
      used.add(getModuleIdentity(item));
    }
  }
  let seq = 1;
  while (used.has(`${moduleId}-${seq}`)) {
    seq += 1;
  }
  return `${moduleId}-${seq}`;
}

export function getAllowedSpansForModule(
  moduleId: string,
  registry: readonly ModuleRegistryEntry[] = DEFAULT_MODULE_REGISTRY
): string[] {
  const entry = getModuleRegistryEntry(moduleId, registry);
  if (!entry) return [];
  if (entry.allowedSpans && entry.allowedSpans.length > 0) {
    return [...entry.allowedSpans];
  }
  const out: string[] = [];
  for (let r = entry.minRowSpan; r <= entry.maxRowSpan; r++) {
    for (let c = entry.minColSpan; c <= entry.maxColSpan; c++) {
      out.push(`${c}x${r}`);
    }
  }
  return out;
}

function parseSpanKey(spanKey: string): { colSpan: number; rowSpan: number } | null {
  const match = /^(\d+)x(\d+)$/.exec(spanKey);
  if (!match) return null;
  const colSpan = Number(match[1]);
  const rowSpan = Number(match[2]);
  if (!Number.isInteger(colSpan) || !Number.isInteger(rowSpan)) return null;
  return { colSpan, rowSpan };
}

export function resolveNearestAllowedSpan(
  moduleId: string,
  colSpan: number,
  rowSpan: number,
  maxCols: number,
  maxRows: number,
  registry: readonly ModuleRegistryEntry[] = DEFAULT_MODULE_REGISTRY
): { colSpan: number; rowSpan: number } | null {
  const entry = getModuleRegistryEntry(moduleId, registry);
  if (!entry) return null;
  const allowed = getAllowedSpansForModule(moduleId, registry)
    .map(parseSpanKey)
    .filter((s): s is { colSpan: number; rowSpan: number } => Boolean(s))
    .filter((s) => s.colSpan <= maxCols && s.rowSpan <= maxRows);
  if (allowed.length === 0) return null;
  allowed.sort((a, b) => {
    const da = Math.abs(a.colSpan - colSpan) + Math.abs(a.rowSpan - rowSpan);
    const db = Math.abs(b.colSpan - colSpan) + Math.abs(b.rowSpan - rowSpan);
    if (da !== db) return da - db;
    return b.colSpan * b.rowSpan - a.colSpan * a.rowSpan;
  });
  return allowed[0];
}

export function stepModuleSpan(
  moduleId: string,
  currentColSpan: number,
  currentRowSpan: number,
  axis: "col" | "row",
  delta: -1 | 1,
  maxCols: number,
  maxRows: number,
  registry: readonly ModuleRegistryEntry[] = DEFAULT_MODULE_REGISTRY
): { colSpan: number; rowSpan: number } | null {
  const candidates = getAllowedSpansForModule(moduleId, registry)
    .map(parseSpanKey)
    .filter((s): s is { colSpan: number; rowSpan: number } => Boolean(s))
    .filter((s) => s.colSpan <= maxCols && s.rowSpan <= maxRows)
    .filter((s) => {
      const val = axis === "col" ? s.colSpan : s.rowSpan;
      const cur = axis === "col" ? currentColSpan : currentRowSpan;
      return delta > 0 ? val > cur : val < cur;
    });
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const otherA = axis === "col" ? Math.abs(a.rowSpan - currentRowSpan) : Math.abs(a.colSpan - currentColSpan);
    const otherB = axis === "col" ? Math.abs(b.rowSpan - currentRowSpan) : Math.abs(b.colSpan - currentColSpan);
    if (otherA !== otherB) return otherA - otherB;
    const mainA = axis === "col" ? Math.abs(a.colSpan - currentColSpan) : Math.abs(a.rowSpan - currentRowSpan);
    const mainB = axis === "col" ? Math.abs(b.colSpan - currentColSpan) : Math.abs(b.rowSpan - currentRowSpan);
    return mainA - mainB;
  });
  return candidates[0];
}

export function isSpanSupportedForModule(
  moduleId: string,
  colSpan: number,
  rowSpan: number,
  registry: readonly ModuleRegistryEntry[] = DEFAULT_MODULE_REGISTRY
): boolean {
  const entry = getModuleRegistryEntry(moduleId, registry);
  if (!entry) return false;
  if (!Number.isInteger(colSpan) || !Number.isInteger(rowSpan)) return false;
  if (entry.allowedSpans && entry.allowedSpans.length > 0) {
    return entry.allowedSpans.includes(`${colSpan}x${rowSpan}`);
  }
  return (
    colSpan >= entry.minColSpan &&
    colSpan <= entry.maxColSpan &&
    rowSpan >= entry.minRowSpan &&
    rowSpan <= entry.maxRowSpan
  );
}

export function rectsOverlap(
  a: Pick<PlacedModule, "col" | "row" | "colSpan" | "rowSpan">,
  b: Pick<PlacedModule, "col" | "row" | "colSpan" | "rowSpan">
): boolean {
  return (
    a.col < b.col + b.colSpan &&
    a.col + a.colSpan > b.col &&
    a.row < b.row + b.rowSpan &&
    a.row + a.rowSpan > b.row
  );
}

export function isRectInsideGrid(
  panel: Pick<PanelLayout, "cols" | "rows">,
  col: number,
  row: number,
  colSpan: number,
  rowSpan: number
): boolean {
  return (
    Number.isInteger(col) &&
    Number.isInteger(row) &&
    Number.isInteger(colSpan) &&
    Number.isInteger(rowSpan) &&
    col >= 0 &&
    row >= 0 &&
    colSpan >= 1 &&
    rowSpan >= 1 &&
    col + colSpan <= panel.cols &&
    row + rowSpan <= panel.rows
  );
}

export function canPlaceRectAt(
  panel: PanelLayout,
  col: number,
  row: number,
  colSpan: number,
  rowSpan: number,
  ignoreKey?: string
): boolean {
  if (!isRectInsideGrid(panel, col, row, colSpan, rowSpan)) return false;
  const candidate = { col, row, colSpan, rowSpan };
  for (const item of panel.items) {
    if (ignoreKey !== undefined && getModuleIdentity(item) === ignoreKey) continue;
    if (rectsOverlap(candidate, item)) return false;
  }
  return true;
}

export function findFirstFreeRect(
  panel: PanelLayout,
  colSpan: number,
  rowSpan: number,
  ignoreKey?: string
): { col: number; row: number } | null {
  for (let row = 0; row <= panel.rows - rowSpan; row++) {
    for (let col = 0; col <= panel.cols - colSpan; col++) {
      if (canPlaceRectAt(panel, col, row, colSpan, rowSpan, ignoreKey)) {
        return { col, row };
      }
    }
  }
  return null;
}

export function findClosestValidRect(
  panel: PanelLayout,
  colSpan: number,
  rowSpan: number,
  preferredCol: number,
  preferredRow: number,
  ignoreKey?: string
): { col: number; row: number } | null {
  const maxCol = panel.cols - colSpan;
  const maxRow = panel.rows - rowSpan;
  if (maxCol < 0 || maxRow < 0) return null;

  const clampedCol = Math.max(0, Math.min(maxCol, Math.round(preferredCol)));
  const clampedRow = Math.max(0, Math.min(maxRow, Math.round(preferredRow)));
  if (canPlaceRectAt(panel, clampedCol, clampedRow, colSpan, rowSpan, ignoreKey)) {
    return { col: clampedCol, row: clampedRow };
  }

  let best: { col: number; row: number } | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let row = 0; row <= maxRow; row++) {
    for (let col = 0; col <= maxCol; col++) {
      if (!canPlaceRectAt(panel, col, row, colSpan, rowSpan, ignoreKey)) continue;
      const dist = Math.abs(col - preferredCol) + Math.abs(row - preferredRow);
      if (
        dist < bestDist ||
        (dist === bestDist && best && (row < best.row || (row === best.row && col < best.col)))
      ) {
        bestDist = dist;
        best = { col, row };
      }
    }
  }
  return best;
}

export function getOccupiedBounds(panel: PanelLayout): {
  colIndices: number[];
  rowIndices: number[];
  maxColEnd: number;
  maxRowEnd: number;
} {
  const colSet = new Set<number>();
  const rowSet = new Set<number>();
  let maxColEnd = 0;
  let maxRowEnd = 0;
  for (const item of panel.items) {
    for (let c = item.col; c < item.col + item.colSpan; c++) {
      colSet.add(c);
    }
    for (let r = item.row; r < item.row + item.rowSpan; r++) {
      rowSet.add(r);
    }
    if (item.col + item.colSpan > maxColEnd) maxColEnd = item.col + item.colSpan;
    if (item.row + item.rowSpan > maxRowEnd) maxRowEnd = item.row + item.rowSpan;
  }
  return {
    colIndices: Array.from(colSet).sort((a, b) => a - b),
    rowIndices: Array.from(rowSet).sort((a, b) => a - b),
    maxColEnd,
    maxRowEnd,
  };
}

export function computePanelGeometry(
  panel: PanelLayout,
  options: PanelGeometryOptions = {}
): PanelGeometry {
  const gapPx = clampGapPx(options.gapPx);
  const widthMode = normalizeWidthMode(options.widthMode);
  const emptyPolicy = normalizeEmptyPolicy(options.emptyPolicy);
  const editMode = Boolean(options.editMode);
  const maxInnerWidth =
    typeof options.maxInnerWidth === "number" &&
    Number.isFinite(options.maxInnerWidth) &&
    options.maxInnerWidth > 0
      ? Math.floor(options.maxInnerWidth)
      : DEFAULT_MAX_INNER_WIDTH_PX;

  const fullCols = Array.from({ length: panel.cols }, (_, i) => i);
  const fullRows = Array.from({ length: panel.rows }, (_, i) => i);

  let colTrackIndices = fullCols;
  let rowTrackIndices = fullRows;

  const isCollapsedEmpty =
    !editMode && panel.items.length === 0 && emptyPolicy === "collapse";

  if (!editMode) {
    const bounds = getOccupiedBounds(panel);
    if (emptyPolicy === "collapse") {
      if (isCollapsedEmpty) {
        colTrackIndices = [];
        rowTrackIndices = [];
      } else {
        if (widthMode === "dynamic") {
          colTrackIndices = bounds.colIndices;
        } else {
          colTrackIndices = fullCols;
        }
        rowTrackIndices = bounds.rowIndices.length > 0 ? bounds.rowIndices : [0];
      }
    } else if (widthMode === "dynamic" && bounds.maxColEnd > 0) {
      // In "Mantieni" preserviamo tutte le colonne del pannello così gli slot vuoti restano visibili
      colTrackIndices = fullCols;
      rowTrackIndices = fullRows;
    }
  }

  const visibleCols = colTrackIndices.length;
  const visibleRows = isCollapsedEmpty ? 0 : Math.max(1, rowTrackIndices.length);

  const contentWidth =
    visibleCols === 0
      ? CELL_WIDTH_PX
      : visibleCols * CELL_WIDTH_PX + gapPx * (visibleCols - 1);
  const innerWidthPx = Math.max(MIN_PANEL_WIDTH_PX, PANEL_PADDING_X_PX + contentWidth);
  const clampedToMax = innerWidthPx > maxInnerWidth;
  const widthPx = clampedToMax ? maxInnerWidth : innerWidthPx;
  const heightPx = isCollapsedEmpty
    ? EMPTY_PANEL_HEIGHT_PX
    : visibleRows * CELL_HEIGHT_PX + gapPx * (visibleRows - 1);

  return {
    widthPx,
    innerWidthPx,
    heightPx,
    visibleCols,
    visibleRows,
    colTrackIndices,
    rowTrackIndices,
    clampedToMax,
  };
}

function clonePanel(panel: PanelLayout): PanelLayout {
  return {
    ...panel,
    items: panel.items.map((item) => ({ ...item })),
  };
}

export function clonePanelLayoutsState(state: PanelLayoutsState): PanelLayoutsState {
  return {
    version: PANEL_LAYOUT_VERSION,
    gapPx: state.gapPx,
    widthMode: state.widthMode,
    emptyPolicy: state.emptyPolicy,
    panels: state.panels.map(clonePanel),
  };
}

export function createDefaultPanelLayoutsState(): PanelLayoutsState {
  return {
    version: PANEL_LAYOUT_VERSION,
    gapPx: DEFAULT_MODULE_GAP_PX,
    widthMode: "dynamic",
    emptyPolicy: "collapse",
    panels: [
      {
        id: "focus",
        title: "Focus",
        icon: "layers",
        cols: 4,
        rows: 2,
        items: [
          { id: "notes", col: 0, row: 0, colSpan: 2, rowSpan: 2 },
          { id: "pomodoro", col: 2, row: 0, colSpan: 2, rowSpan: 2 },
        ],
      },
    ],
  };
}

export function findModuleLocation(
  state: PanelLayoutsState,
  moduleIdOrKey: string
): { panelIndex: number; itemIndex: number; panelId: string; item: PlacedModule } | null {
  for (let p = 0; p < state.panels.length; p++) {
    const panel = state.panels[p];
    const idx = panel.items.findIndex(
      (m) => getModuleIdentity(m) === moduleIdOrKey || m.id === moduleIdOrKey
    );
    if (idx !== -1) {
      return {
        panelIndex: p,
        itemIndex: idx,
        panelId: panel.id,
        item: panel.items[idx],
      };
    }
  }
  return null;
}

export function getPlacedSingletonLocations(
  state: PanelLayoutsState,
  registry: readonly ModuleRegistryEntry[] = DEFAULT_MODULE_REGISTRY
): Map<string, PlacedSingletonLocation> {
  const locations = new Map<string, PlacedSingletonLocation>();
  for (const panel of state.panels) {
    for (const item of panel.items) {
      const entry = getModuleRegistryEntry(item.id, registry);
      if (!entry || entry.singleton) {
        if (!locations.has(item.id)) {
          locations.set(item.id, {
            panelId: panel.id,
            panelTitle: panel.title,
            moduleKey: getModuleIdentity(item),
            colSpan: item.colSpan,
            rowSpan: item.rowSpan,
          });
        }
      }
    }
  }
  return locations;
}

export function getPlacedSingletonIds(state: PanelLayoutsState): Set<string> {
  return new Set(getPlacedSingletonLocations(state).keys());
}

export function placeModuleInPanel(
  panel: PanelLayout,
  mod: PlacedModule,
  registry?: readonly ModuleRegistryEntry[]
): PanelMutationResult {
  if (!isRectInsideGrid(panel, mod.col, mod.row, mod.colSpan, mod.rowSpan)) {
    return { ok: false, reason: "invalid-position", panel, movedNeighborIds: [] };
  }
  if (registry && !isSpanSupportedForModule(mod.id, mod.colSpan, mod.rowSpan, registry)) {
    return { ok: false, reason: "invalid-span", panel, movedNeighborIds: [] };
  }
  const key = getModuleIdentity(mod);
  if (panel.items.some((item) => getModuleIdentity(item) === key)) {
    return { ok: false, reason: "duplicate", panel, movedNeighborIds: [] };
  }
  if (!canPlaceRectAt(panel, mod.col, mod.row, mod.colSpan, mod.rowSpan)) {
    return { ok: false, reason: "occupied", panel, movedNeighborIds: [] };
  }
  return {
    ok: true,
    panel: {
      ...clonePanel(panel),
      items: [...panel.items.map((i) => ({ ...i })), { ...mod }],
    },
    movedNeighborIds: [],
  };
}

function backtrackRelocate(
  panel: Pick<PanelLayout, "cols" | "rows">,
  queue: PlacedModule[],
  idx: number,
  fixedList: PlacedModule[]
): PlacedModule[] | null {
  if (idx >= queue.length) return [];
  const item = queue[idx];
  for (let row = 0; row <= panel.rows - item.rowSpan; row++) {
    for (let col = 0; col <= panel.cols - item.colSpan; col++) {
      const cand: PlacedModule = { ...item, col, row };
      if (fixedList.some((other) => rectsOverlap(cand, other))) continue;
      fixedList.push(cand);
      const rest = backtrackRelocate(panel, queue, idx + 1, fixedList);
      if (rest !== null) {
        return [cand, ...rest];
      }
      fixedList.pop();
    }
  }
  return null;
}

/**
 * Elimina colonne e righe completamente vuote dal pannello, spostando gli item
 * residui a sinistra/in alto senza alterare `colSpan`, `rowSpan` né l'ordine relativo.
 */
export function compactPanelTracks(
  panel: PanelLayout,
  options: CompactTracksOptions = {}
): CompactTracksResult {
  const minCols = clampGridCols(options.minCols ?? MIN_GRID_COLS, MIN_GRID_COLS);
  const minRows = clampGridRows(options.minRows ?? MIN_GRID_ROWS, MIN_GRID_ROWS);

  if (panel.items.length === 0) {
    const nextCols = Math.max(MIN_GRID_COLS, Math.min(panel.cols, minCols));
    const nextRows = Math.max(MIN_GRID_ROWS, Math.min(panel.rows, minRows));
    return {
      panel: {
        ...clonePanel(panel),
        cols: nextCols,
        rows: nextRows,
        items: [],
      },
      removedCols: Math.max(0, panel.cols - nextCols),
      removedRows: Math.max(0, panel.rows - nextRows),
    };
  }

  const bounds = getOccupiedBounds(panel);
  const colMap = new Map<number, number>();
  bounds.colIndices.forEach((origCol, compactIdx) => {
    colMap.set(origCol, compactIdx);
  });
  const rowMap = new Map<number, number>();
  bounds.rowIndices.forEach((origRow, compactIdx) => {
    rowMap.set(origRow, compactIdx);
  });

  const compactedItems: PlacedModule[] = panel.items.map((item) => ({
    ...item,
    col: colMap.get(item.col) ?? item.col,
    row: rowMap.get(item.row) ?? item.row,
  }));

  const nextCols = Math.max(
    MIN_GRID_COLS,
    Math.min(MAX_GRID_COLS, Math.max(minCols, bounds.colIndices.length))
  );
  const nextRows = Math.max(
    MIN_GRID_ROWS,
    Math.min(MAX_GRID_ROWS, Math.max(minRows, bounds.rowIndices.length))
  );

  // Evita di allargare il pannello oltre max(panel.cols/rows, tracce occupate)
  const finalCols = Math.max(
    MIN_GRID_COLS,
    Math.min(Math.max(panel.cols, bounds.colIndices.length), nextCols)
  );
  const finalRows = Math.max(
    MIN_GRID_ROWS,
    Math.min(Math.max(panel.rows, bounds.rowIndices.length), nextRows)
  );

  return {
    panel: {
      ...clonePanel(panel),
      cols: finalCols,
      rows: finalRows,
      items: compactedItems,
    },
    removedCols: Math.max(0, panel.cols - finalCols),
    removedRows: Math.max(0, panel.rows - finalRows),
  };
}

type PushDirection = "right" | "down";

function hasAnyOverlap(items: readonly PlacedModule[]): boolean {
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (rectsOverlap(items[i], items[j])) return true;
    }
  }
  return false;
}

function directionalPushRelocate(
  panel: PanelLayout,
  targetIdx: number,
  nextColSpan: number,
  nextRowSpan: number,
  mode: "auto" | "right" | "down",
  autoGrow: boolean
): PanelLayout | null {
  const current = panel.items[targetIdx];
  const dCol = nextColSpan - current.colSpan;
  const dRow = nextRowSpan - current.rowSpan;
  const maxCols = autoGrow ? MAX_GRID_COLS : panel.cols;
  const maxRows = autoGrow ? MAX_GRID_ROWS : panel.rows;

  if (current.col + nextColSpan > maxCols || current.row + nextRowSpan > maxRows) {
    return null;
  }

  const origByKey = new Map<string, PlacedModule>();
  for (const item of panel.items) {
    origByKey.set(getModuleIdentity(item), item);
  }

  const items: PlacedModule[] = panel.items.map((item, idx) =>
    idx === targetIdx
      ? { ...item, colSpan: nextColSpan, rowSpan: nextRowSpan }
      : { ...item }
  );

  const targetKey = getModuleIdentity(current);
  const itemDirs = new Map<string, PushDirection>();
  const pickDirForTargetCollision = (victim: PlacedModule): PushDirection => {
    if (mode === "right") return "right";
    if (mode === "down") return "down";
    const orig = origByKey.get(getModuleIdentity(victim)) ?? victim;
    const startedBelow = orig.row >= current.row + current.rowSpan;
    const startedRight = orig.col >= current.col + current.colSpan;
    if (startedBelow && !startedRight && dRow > 0) return "down";
    if (startedRight && !startedBelow && dCol > 0) return "right";
    if (dCol >= dRow && dCol > 0) return "right";
    return dRow > 0 ? "down" : "right";
  };

  const maxIterations = Math.max(16, items.length * (maxCols + maxRows) * 2);
  let settled = false;

  for (let iter = 0; iter < maxIterations; iter++) {
    let changed = false;

    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        if (!rectsOverlap(a, b)) continue;

        const keyA = getModuleIdentity(a);
        const keyB = getModuleIdentity(b);
        let blocker: PlacedModule;
        let victim: PlacedModule;
        let dir: PushDirection;

        if (keyA === targetKey) {
          blocker = a;
          victim = b;
          dir = itemDirs.get(keyB) ?? pickDirForTargetCollision(victim);
        } else if (keyB === targetKey) {
          blocker = b;
          victim = a;
          dir = itemDirs.get(keyA) ?? pickDirForTargetCollision(victim);
        } else {
          const origA = origByKey.get(keyA) ?? a;
          const origB = origByKey.get(keyB) ?? b;
          const dirA = itemDirs.get(keyA);
          const dirB = itemDirs.get(keyB);
          dir = mode === "auto" ? (dirA ?? dirB ?? (dCol >= dRow ? "right" : "down")) : mode;

          if (dir === "right") {
            const aBefore =
              origA.col < origB.col ||
              (origA.col === origB.col && origA.row < origB.row) ||
              (origA.col === origB.col && origA.row === origB.row && keyA < keyB);
            blocker = aBefore ? a : b;
            victim = aBefore ? b : a;
          } else {
            const aBefore =
              origA.row < origB.row ||
              (origA.row === origB.row && origA.col < origB.col) ||
              (origA.row === origB.row && origA.col === origB.col && keyA < keyB);
            blocker = aBefore ? a : b;
            victim = aBefore ? b : a;
          }
        }

        const victimKey = getModuleIdentity(victim);
        itemDirs.set(victimKey, dir);

        if (dir === "right") {
          const nextCol = blocker.col + blocker.colSpan;
          if (nextCol + victim.colSpan > maxCols) return null;
          if (nextCol > victim.col) {
            victim.col = nextCol;
            changed = true;
          } else {
            return null;
          }
        } else {
          const nextRow = blocker.row + blocker.rowSpan;
          if (nextRow + victim.rowSpan > maxRows) return null;
          if (nextRow > victim.row) {
            victim.row = nextRow;
            changed = true;
          } else {
            return null;
          }
        }
      }
    }

    if (!changed) {
      settled = true;
      break;
    }
  }

  if (!settled || hasAnyOverlap(items)) return null;

  let maxColEnd = panel.cols;
  let maxRowEnd = panel.rows;
  for (const item of items) {
    if (item.col + item.colSpan > maxColEnd) maxColEnd = item.col + item.colSpan;
    if (item.row + item.rowSpan > maxRowEnd) maxRowEnd = item.row + item.rowSpan;
  }
  if (maxColEnd > maxCols || maxRowEnd > maxRows) return null;

  return {
    ...clonePanel(panel),
    cols: maxColEnd,
    rows: maxRowEnd,
    items,
  };
}

function tryBacktrackResizeInBounds(
  panel: PanelLayout,
  targetIdx: number,
  nextColSpan: number,
  nextRowSpan: number,
  tryCols: number,
  tryRows: number
): PanelLayout | null {
  if (nextColSpan > tryCols || nextRowSpan > tryRows) return null;
  const current = panel.items[targetIdx];
  const maxAnchorCol = tryCols - nextColSpan;
  const maxAnchorRow = tryRows - nextRowSpan;
  const anchors: { col: number; row: number; dist: number }[] = [];
  for (let r = 0; r <= maxAnchorRow; r++) {
    for (let c = 0; c <= maxAnchorCol; c++) {
      anchors.push({
        col: c,
        row: r,
        dist: Math.abs(c - current.col) + Math.abs(r - current.row),
      });
    }
  }
  anchors.sort((a, b) => a.dist - b.dist || a.row - b.row || a.col - b.col);

  const others = panel.items.filter((_, idx) => idx !== targetIdx);
  const gridBounds = { cols: tryCols, rows: tryRows };

  for (const anchor of anchors) {
    const resized: PlacedModule = {
      ...current,
      col: anchor.col,
      row: anchor.row,
      colSpan: nextColSpan,
      rowSpan: nextRowSpan,
    };
    const fixed: PlacedModule[] = [resized];
    const colliding: PlacedModule[] = [];

    for (const other of others) {
      if (
        !isRectInsideGrid(gridBounds, other.col, other.row, other.colSpan, other.rowSpan) ||
        rectsOverlap(resized, other)
      ) {
        colliding.push(other);
      } else {
        fixed.push({ ...other });
      }
    }

    if (colliding.length === 0) {
      const nextItems = panel.items.map((item, idx) =>
        idx === targetIdx ? resized : { ...item }
      );
      return {
        ...clonePanel(panel),
        cols: tryCols,
        rows: tryRows,
        items: nextItems,
      };
    }

    const sortedColliding = colliding
      .slice()
      .sort((a, b) => b.colSpan * b.rowSpan - a.colSpan * a.rowSpan);
    const relocated = backtrackRelocate(gridBounds, sortedColliding, 0, [...fixed]);
    if (relocated !== null) {
      const byKey = new Map<string, PlacedModule>();
      byKey.set(getModuleIdentity(resized), resized);
      for (const f of fixed.slice(1)) byKey.set(getModuleIdentity(f), f);
      for (const r of relocated) byKey.set(getModuleIdentity(r), r);
      const nextItems = panel.items.map(
        (orig) => byKey.get(getModuleIdentity(orig)) ?? { ...orig }
      );
      return {
        ...clonePanel(panel),
        cols: tryCols,
        rows: tryRows,
        items: nextItems,
      };
    }
  }
  return null;
}

function finalizeResizeResult(
  originalPanel: PanelLayout,
  targetKey: string,
  candidatePanel: PanelLayout,
  autoCompact: boolean
): PanelMutationResult {
  const finalPanel = autoCompact ? compactPanelTracks(candidatePanel).panel : candidatePanel;
  const origPos = new Map<string, { col: number; row: number }>();
  for (const item of originalPanel.items) {
    origPos.set(getModuleIdentity(item), { col: item.col, row: item.row });
  }
  const movedNeighborIds: string[] = [];
  for (const item of finalPanel.items) {
    const key = getModuleIdentity(item);
    if (key === targetKey) continue;
    const prev = origPos.get(key);
    if (prev && (prev.col !== item.col || prev.row !== item.row)) {
      movedNeighborIds.push(key);
    }
  }
  return {
    ok: true,
    panel: finalPanel,
    movedNeighborIds,
    expandedCols: Math.max(0, finalPanel.cols - originalPanel.cols),
    expandedRows: Math.max(0, finalPanel.rows - originalPanel.rows),
    compactedCols: Math.max(0, originalPanel.cols - finalPanel.cols),
    compactedRows: Math.max(0, originalPanel.rows - finalPanel.rows),
  };
}

/**
 * Ridimensiona un modulo su griglia libera `(col, row, colSpan, rowSpan)`:
 * - Spinge direzionalmente i vicini lungo il lato di espansione preservando l'ordine;
 * - Espande automaticamente `cols`/`rows` fino a `MAX_GRID_COLS x MAX_GRID_ROWS` (`12x4`);
 * - Compatta automaticamente eventuali colonne/righe vuote residue dopo il ridimensionamento.
 */
export function resizeModuleWithRelocation(
  panel: PanelLayout,
  moduleKey: string,
  nextColSpan: number,
  nextRowSpan: number,
  registry?: readonly ModuleRegistryEntry[],
  options: ResizeModuleOptions = {}
): PanelMutationResult {
  const directionalPush = options.directionalPush ?? true;
  const autoGrow = options.autoGrow ?? true;
  const autoCompact = options.autoCompact ?? true;

  const targetIdx = panel.items.findIndex((i) => getModuleIdentity(i) === moduleKey);
  if (targetIdx === -1) {
    return { ok: false, reason: "not-found", panel, movedNeighborIds: [] };
  }
  const current = panel.items[targetIdx];
  if (registry && !isSpanSupportedForModule(current.id, nextColSpan, nextRowSpan, registry)) {
    return { ok: false, reason: "invalid-span", panel, movedNeighborIds: [] };
  }
  const maxColsLimit = autoGrow ? MAX_GRID_COLS : panel.cols;
  const maxRowsLimit = autoGrow ? MAX_GRID_ROWS : panel.rows;
  if (nextColSpan > maxColsLimit || nextRowSpan > maxRowsLimit) {
    return { ok: false, reason: "no-space", panel, movedNeighborIds: [] };
  }
  if (current.colSpan === nextColSpan && current.rowSpan === nextRowSpan) {
    return { ok: true, panel: clonePanel(panel), movedNeighborIds: [] };
  }

  const dCol = nextColSpan - current.colSpan;
  const dRow = nextRowSpan - current.rowSpan;

  // Caso 1: riduzione pura (nessuna collisione possibile, poi eventuale auto-compattazione)
  if (dCol <= 0 && dRow <= 0) {
    const shrunk: PanelLayout = {
      ...clonePanel(panel),
      items: panel.items.map((item, idx) =>
        idx === targetIdx
          ? { ...item, colSpan: nextColSpan, rowSpan: nextRowSpan }
          : { ...item }
      ),
    };
    return finalizeResizeResult(panel, moduleKey, shrunk, autoCompact);
  }

  // Caso 2: push direzionale che mantiene l'ordine relativo e auto-espande il canvas se serve
  if (directionalPush) {
    const modes: ("auto" | "right" | "down")[] =
      dCol > 0 && dRow > 0
        ? ["auto", "right", "down"]
        : dCol > 0
        ? ["right", "down"]
        : ["down", "right"];
    for (const mode of modes) {
      const pushed = directionalPushRelocate(
        panel,
        targetIdx,
        nextColSpan,
        nextRowSpan,
        mode,
        autoGrow
      );
      if (pushed) {
        return finalizeResizeResult(panel, moduleKey, pushed, autoCompact);
      }
    }
  }

  // Caso 3: fallback con anchor backtracking (prima entro panel.cols/rows, poi espansione minima)
  const localHit = tryBacktrackResizeInBounds(
    panel,
    targetIdx,
    nextColSpan,
    nextRowSpan,
    panel.cols,
    panel.rows
  );
  if (localHit) {
    return finalizeResizeResult(panel, moduleKey, localHit, autoCompact);
  }

  if (autoGrow) {
    const dims: { cols: number; rows: number; added: number }[] = [];
    for (let c = panel.cols; c <= MAX_GRID_COLS; c++) {
      for (let r = panel.rows; r <= MAX_GRID_ROWS; r++) {
        if (c === panel.cols && r === panel.rows) continue;
        if (c < nextColSpan || r < nextRowSpan) continue;
        dims.push({ cols: c, rows: r, added: c - panel.cols + (r - panel.rows) });
      }
    }
    dims.sort((a, b) => {
      if (a.added !== b.added) return a.added - b.added;
      if (dCol >= dRow) return b.cols - a.cols || a.rows - b.rows;
      return b.rows - a.rows || a.cols - b.cols;
    });
    for (const dim of dims) {
      const expanded = tryBacktrackResizeInBounds(
        panel,
        targetIdx,
        nextColSpan,
        nextRowSpan,
        dim.cols,
        dim.rows
      );
      if (expanded) {
        return finalizeResizeResult(panel, moduleKey, expanded, autoCompact);
      }
    }
  }

  return { ok: false, reason: "no-space", panel, movedNeighborIds: [] };
}

export function resizePanelGrid(
  state: PanelLayoutsState,
  panelId: string,
  nextCols: number,
  nextRows: number
): StateMutationResult {
  const next = clonePanelLayoutsState(state);
  const panel = next.panels.find((p) => p.id === panelId);
  if (!panel) {
    return { ok: false, reason: "not-found", state };
  }
  const safeCols = clampGridCols(nextCols, panel.cols);
  const safeRows = clampGridRows(nextRows, panel.rows);

  for (const item of panel.items) {
    if (item.col + item.colSpan > safeCols || item.row + item.rowSpan > safeRows) {
      return { ok: false, reason: "occupied", state };
    }
  }
  panel.cols = safeCols;
  panel.rows = safeRows;
  return { ok: true, state: next };
}

export function removeModuleFromPanel(
  state: PanelLayoutsState,
  panelId: string,
  moduleKey: string
): StateMutationResult {
  const next = clonePanelLayoutsState(state);
  const panel = next.panels.find((p) => p.id === panelId);
  if (!panel) {
    return { ok: false, reason: "not-found", state };
  }
  const idx = panel.items.findIndex((i) => getModuleIdentity(i) === moduleKey);
  if (idx === -1) {
    return { ok: false, reason: "not-found", state };
  }
  panel.items.splice(idx, 1);
  return { ok: true, state: next };
}

export function moveModuleAcrossPanels(
  state: PanelLayoutsState,
  fromPanelId: string,
  moduleKey: string,
  toPanelId: string,
  targetCol: number,
  targetRow: number
): StateMutationResult {
  const next = clonePanelLayoutsState(state);
  const srcPanel = next.panels.find((p) => p.id === fromPanelId);
  const dstPanel = next.panels.find((p) => p.id === toPanelId);
  if (!srcPanel || !dstPanel) {
    return { ok: false, reason: "not-found", state };
  }
  const srcIdx = srcPanel.items.findIndex((i) => getModuleIdentity(i) === moduleKey);
  if (srcIdx === -1) {
    return { ok: false, reason: "not-found", state };
  }

  const moving = srcPanel.items[srcIdx];
  const samePanel = fromPanelId === toPanelId;
  if (!canPlaceRectAt(dstPanel, targetCol, targetRow, moving.colSpan, moving.rowSpan, samePanel ? moduleKey : undefined)) {
    return { ok: false, reason: "occupied", state };
  }

  srcPanel.items.splice(srcIdx, 1);
  dstPanel.items.push({ ...moving, col: targetCol, row: targetRow });
  return { ok: true, state: next };
}

export function pullModuleIntoPanel(
  state: PanelLayoutsState,
  fromPanelId: string,
  moduleKey: string,
  toPanelId: string,
  registry: readonly ModuleRegistryEntry[] = DEFAULT_MODULE_REGISTRY
): PullModuleResult {
  if (fromPanelId === toPanelId) {
    return { ok: false, reason: "invalid-position", state };
  }
  const srcPanel = state.panels.find((p) => p.id === fromPanelId);
  const dstPanel = state.panels.find((p) => p.id === toPanelId);
  if (!srcPanel || !dstPanel) {
    return { ok: false, reason: "not-found", state };
  }
  const moving = srcPanel.items.find((i) => getModuleIdentity(i) === moduleKey);
  if (!moving) {
    return { ok: false, reason: "not-found", state };
  }

  // 1) Prova a mantenere la taglia attuale del widget
  const sameSpanSlot = findFirstFreeRect(dstPanel, moving.colSpan, moving.rowSpan);
  if (sameSpanSlot) {
    const moved = moveModuleAcrossPanels(
      state,
      fromPanelId,
      moduleKey,
      toPanelId,
      sameSpanSlot.col,
      sameSpanSlot.row
    );
    return moved.ok ? { ...moved, usedDefaultSpan: false } : moved;
  }

  // 2) Fallback: se entra solo la taglia default del widget, ridimensionalo al volo
  const reg = getModuleRegistryEntry(moving.id, registry);
  if (
    reg &&
    (reg.defaultColSpan !== moving.colSpan || reg.defaultRowSpan !== moving.rowSpan)
  ) {
    const defSlot = findFirstFreeRect(dstPanel, reg.defaultColSpan, reg.defaultRowSpan);
    if (defSlot) {
      const next = clonePanelLayoutsState(state);
      const nSrc = next.panels.find((p) => p.id === fromPanelId);
      const nDst = next.panels.find((p) => p.id === toPanelId);
      if (!nSrc || !nDst) return { ok: false, reason: "not-found", state };
      const idx = nSrc.items.findIndex((i) => getModuleIdentity(i) === moduleKey);
      if (idx === -1) return { ok: false, reason: "not-found", state };
      const [item] = nSrc.items.splice(idx, 1);
      nDst.items.push({
        ...item,
        col: defSlot.col,
        row: defSlot.row,
        colSpan: reg.defaultColSpan,
        rowSpan: reg.defaultRowSpan,
      });
      return { ok: true, state: next, usedDefaultSpan: true };
    }
  }

  return { ok: false, reason: "no-space", state };
}

function tryPlaceWithMinimalGrowth(
  dstPanel: PanelLayout,
  colSpan: number,
  rowSpan: number
): { col: number; row: number; expanded: boolean } | null {
  const existing = findFirstFreeRect(dstPanel, colSpan, rowSpan);
  if (existing) {
    return { col: existing.col, row: existing.row, expanded: false };
  }

  const candidates: Array<{ cols: number; rows: number; added: number }> = [];
  for (let c = Math.max(dstPanel.cols, colSpan); c <= MAX_GRID_COLS; c++) {
    for (let r = Math.max(dstPanel.rows, rowSpan); r <= MAX_GRID_ROWS; r++) {
      if (c === dstPanel.cols && r === dstPanel.rows) continue;
      candidates.push({
        cols: c,
        rows: r,
        added: c * r - dstPanel.cols * dstPanel.rows,
      });
    }
  }
  candidates.sort((a, b) => {
    const aWide = a.cols > SOFT_MAX_GRID_COLS ? 1 : 0;
    const bWide = b.cols > SOFT_MAX_GRID_COLS ? 1 : 0;
    if (aWide !== bWide) return aWide - bWide;
    return a.added - b.added || a.cols - b.cols || a.rows - b.rows;
  });

  for (const cand of candidates) {
    const trial: PanelLayout = { ...dstPanel, cols: cand.cols, rows: cand.rows };
    const slot = findFirstFreeRect(trial, colSpan, rowSpan);
    if (slot) {
      dstPanel.cols = cand.cols;
      dstPanel.rows = cand.rows;
      return { col: slot.col, row: slot.row, expanded: true };
    }
  }
  return null;
}

/**
 * Unisce un pannello personalizzato dentro un pannello di destinazione (es. "focus")
 * espandendolo al minimo necessario (prima entro 8x4, poi fino a 12x4) per non perdere widget; eventuali moduli
 * che non entrano nemmeno a griglia piena rientrano pulitamente nel cassetto.
 */
export function mergeAndDeleteCustomPanel(
  state: PanelLayoutsState,
  sourcePanelId: string,
  targetPanelId = "focus",
  registry: readonly ModuleRegistryEntry[] = DEFAULT_MODULE_REGISTRY
): MergePanelResult {
  if (sourcePanelId === targetPanelId) {
    return { ok: false, reason: "invalid-position", state, movedCount: 0, parkedCount: 0 };
  }
  const next = clonePanelLayoutsState(state);
  const srcIdx = next.panels.findIndex((p) => p.id === sourcePanelId);
  if (srcIdx === -1) {
    return { ok: false, reason: "not-found", state, movedCount: 0, parkedCount: 0 };
  }
  const srcPanel = next.panels[srcIdx];
  if (!srcPanel.custom) {
    return { ok: false, reason: "protected", state, movedCount: 0, parkedCount: 0 };
  }
  const dstPanel = next.panels.find((p) => p.id === targetPanelId);
  if (!dstPanel) {
    return { ok: false, reason: "not-found", state, movedCount: 0, parkedCount: 0 };
  }

  let movedCount = 0;
  let parkedCount = 0;
  let expandedTarget = false;

  for (const item of srcPanel.items) {
    const exact = tryPlaceWithMinimalGrowth(dstPanel, item.colSpan, item.rowSpan);
    if (exact) {
      if (exact.expanded) expandedTarget = true;
      dstPanel.items.push({ ...item, col: exact.col, row: exact.row });
      movedCount += 1;
      continue;
    }

    const reg = getModuleRegistryEntry(item.id, registry);
    if (
      reg &&
      (reg.defaultColSpan !== item.colSpan || reg.defaultRowSpan !== item.rowSpan)
    ) {
      const defFit = tryPlaceWithMinimalGrowth(
        dstPanel,
        reg.defaultColSpan,
        reg.defaultRowSpan
      );
      if (defFit) {
        if (defFit.expanded) expandedTarget = true;
        dstPanel.items.push({
          ...item,
          col: defFit.col,
          row: defFit.row,
          colSpan: reg.defaultColSpan,
          rowSpan: reg.defaultRowSpan,
        });
        movedCount += 1;
        continue;
      }
    }

    parkedCount += 1;
  }

  next.panels.splice(srcIdx, 1);
  return {
    ok: true,
    state: next,
    movedCount,
    parkedCount,
    expandedTarget,
  };
}

function sanitizePanelTitle(raw: unknown, fallback = "Pannello"): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (!trimmed) return fallback;
  return trimmed.slice(0, MAX_PANEL_TITLE_LEN);
}

function sanitizePanelIcon(raw: unknown): string {
  if (
    typeof raw === "string" &&
    (CUSTOM_PANEL_ICONS as readonly string[]).includes(raw)
  ) {
    return raw;
  }
  return "grid";
}

export function createCustomPanel(
  state: PanelLayoutsState,
  input: {
    title?: string;
    icon?: string;
    id?: string;
    cols?: number;
    rows?: number;
    seedItems?: PlacedModule[];
  } = {}
): StateMutationResult {
  const customCount = state.panels.filter((p) => p.custom).length;
  if (customCount >= MAX_CUSTOM_PANELS) {
    return { ok: false, reason: "limit-reached", state };
  }

  const next = clonePanelLayoutsState(state);
  const existingPanelIds = new Set(next.panels.map((p) => p.id));
  let newId = input.id?.trim() || "";
  if (!newId || existingPanelIds.has(newId)) {
    let seq = customCount + 1;
    do {
      newId = `custom-${seq}`;
      seq += 1;
    } while (existingPanelIds.has(newId));
  }

  const cols = clampGridCols(input.cols, 2);
  const rows = clampGridRows(input.rows, 2);
  const title = sanitizePanelTitle(input.title, `Pannello ${customCount + 1}`);
  const icon = sanitizePanelIcon(input.icon);
  const placedSingletons = getPlacedSingletonIds(next);

  const validItems: PlacedModule[] = [];
  if (Array.isArray(input.seedItems)) {
    const tempPanel: PanelLayout = { id: newId, title, icon, cols, rows, items: validItems, custom: true };
    for (const seed of input.seedItems) {
      const reg = getModuleRegistryEntry(seed.id);
      if (!reg) continue;
      if (reg.singleton && placedSingletons.has(seed.id)) continue;
      if (!isSpanSupportedForModule(seed.id, seed.colSpan, seed.rowSpan)) continue;
      if (!canPlaceRectAt(tempPanel, seed.col, seed.row, seed.colSpan, seed.rowSpan)) continue;
      validItems.push({ ...seed });
      if (reg.singleton) placedSingletons.add(seed.id);
    }
  }

  next.panels.push({
    id: newId,
    title,
    icon,
    cols,
    rows,
    custom: true,
    items: validItems,
  });
  return { ok: true, state: next, createdPanelId: newId };
}

export function deleteCustomPanel(
  state: PanelLayoutsState,
  panelId: string,
  options: { allowNonEmpty?: boolean } = {}
): StateMutationResult {
  const next = clonePanelLayoutsState(state);
  const idx = next.panels.findIndex((p) => p.id === panelId);
  if (idx === -1) {
    return { ok: false, reason: "not-found", state };
  }
  const panel = next.panels[idx];
  if (!panel.custom) {
    return { ok: false, reason: "protected", state };
  }
  if (!options.allowNonEmpty && panel.items.length > 0) {
    return { ok: false, reason: "not-empty", state };
  }
  next.panels.splice(idx, 1);
  return { ok: true, state: next };
}

export function renamePanel(
  state: PanelLayoutsState,
  panelId: string,
  title: string,
  icon?: string
): StateMutationResult {
  const next = clonePanelLayoutsState(state);
  const panel = next.panels.find((p) => p.id === panelId);
  if (!panel) {
    return { ok: false, reason: "not-found", state };
  }
  panel.title = sanitizePanelTitle(title, panel.title);
  if (icon !== undefined) {
    panel.icon = sanitizePanelIcon(icon);
  }
  return { ok: true, state: next };
}

function shapeToSpan(shape: unknown): { colSpan: number; rowSpan: number } | null {
  if (shape === "1x1") return { colSpan: 1, rowSpan: 1 };
  if (shape === "2x1") return { colSpan: 2, rowSpan: 1 };
  if (shape === "1x2") return { colSpan: 1, rowSpan: 2 };
  if (shape === "2x2") return { colSpan: 2, rowSpan: 2 };
  return null;
}

/**
 * Migra un payload v1 (placeholder 2x2) nel nuovo modello v2 a griglia libera.
 */
function migrateV1Panel(
  rawPanel: Record<string, unknown>,
  placedSingletons: Set<string>,
  registry: readonly ModuleRegistryEntry[]
): PanelLayout | null {
  if (typeof rawPanel.id !== "string" || !rawPanel.id.trim()) return null;
  const panelId = rawPanel.id.trim().slice(0, 48);
  const title = sanitizePanelTitle(rawPanel.title, panelId);
  const icon = sanitizePanelIcon(rawPanel.icon);
  // Qualsiasi pannello diverso da "focus" deve avere custom: true per essere visibile sulla barra
  const custom = rawPanel.custom === true || panelId !== "focus";

  const rawPhs = Array.isArray(rawPanel.placeholders)
    ? rawPanel.placeholders.slice(0, 3)
    : [];
  const cols = clampGridCols(Math.max(2, rawPhs.length * 2), 4);
  const rows = 2;
  const items: PlacedModule[] = [];
  const tempPanel: PanelLayout = { id: panelId, title, icon, cols, rows, items };

  for (let phIdx = 0; phIdx < rawPhs.length; phIdx++) {
    const rawPh = rawPhs[phIdx];
    if (!isPlainRecord(rawPh) || !Array.isArray(rawPh.items)) continue;
    const phId =
      typeof rawPh.id === "string" && rawPh.id.trim()
        ? rawPh.id.trim().slice(0, 48)
        : `${panelId}-ph-${phIdx + 1}`;
    const baseCol = phIdx * 2;
    for (const rawItem of rawPh.items) {
      if (!isPlainRecord(rawItem) || typeof rawItem.id !== "string") continue;
      const modId = rawItem.id.trim().slice(0, 48);
      const reg = getModuleRegistryEntry(modId, registry);
      if (!reg) continue;
      if (reg.singleton && placedSingletons.has(modId)) continue;
      const span = shapeToSpan(rawItem.shape);
      const cell = rawItem.cell;
      if (!span || (cell !== 0 && cell !== 1 && cell !== 2 && cell !== 3)) continue;
      const col = baseCol + (span.colSpan === 2 ? 0 : cell % 2);
      const row = span.rowSpan === 2 ? 0 : Math.floor(cell / 2);
      if (!isSpanSupportedForModule(modId, span.colSpan, span.rowSpan, registry)) continue;
      if (!canPlaceRectAt(tempPanel, col, row, span.colSpan, span.rowSpan)) continue;
      const instanceKey = !reg.singleton || modId === "clock" ? `${phId}-${modId}` : undefined;
      items.push(
        instanceKey
          ? { id: modId, instanceKey, col, row, colSpan: span.colSpan, rowSpan: span.rowSpan }
          : { id: modId, col, row, colSpan: span.colSpan, rowSpan: span.rowSpan }
      );
      if (reg.singleton) placedSingletons.add(modId);
    }
  }

  return custom
    ? { id: panelId, title, icon, cols, rows, custom: true, items }
    : { id: panelId, title, icon, cols, rows, items };
}

/**
 * Convalida e normalizza un payload deserializzato da `wdi_panel_layouts_v1`.
 * Supporta sia `version: 2` (griglia libera) sia migrazione automatica da `version: 1` (placeholder 2x2).
 */
export function sanitizePanelLayoutsState(
  raw: unknown,
  fallback: PanelLayoutsState = createDefaultPanelLayoutsState(),
  registry: readonly ModuleRegistryEntry[] = DEFAULT_MODULE_REGISTRY
): PanelLayoutsState {
  if (!isPlainRecord(raw)) {
    return clonePanelLayoutsState(fallback);
  }
  if (!Array.isArray(raw.panels) || raw.panels.length === 0) {
    return clonePanelLayoutsState(fallback);
  }

  const gapPx = clampGapPx(raw.gapPx);
  const widthMode = normalizeWidthMode(raw.widthMode);
  const emptyPolicy = normalizeEmptyPolicy(raw.emptyPolicy);

  // Migrazione automatica v1 -> v2
  if (raw.version === 1) {
    const seenIds = new Set<string>();
    const placedSingletons = new Set<string>();
    const panels: PanelLayout[] = [];
    for (const rawPanel of raw.panels) {
      if (!isPlainRecord(rawPanel)) continue;
      const migrated = migrateV1Panel(rawPanel, placedSingletons, registry);
      if (!migrated || seenIds.has(migrated.id)) continue;
      seenIds.add(migrated.id);
      panels.push(migrated);
    }
    if (panels.length === 0) return clonePanelLayoutsState(fallback);
    return {
      version: PANEL_LAYOUT_VERSION,
      gapPx,
      widthMode,
      emptyPolicy,
      panels,
    };
  }

  if (raw.version !== undefined && raw.version !== PANEL_LAYOUT_VERSION) {
    return clonePanelLayoutsState(fallback);
  }

  const seenPanelIds = new Set<string>();
  const placedSingletons = new Set<string>();
  const seenKeys = new Set<string>();
  const panels: PanelLayout[] = [];

  for (const rawPanel of raw.panels) {
    if (!isPlainRecord(rawPanel)) continue;
    if (typeof rawPanel.id !== "string" || !rawPanel.id.trim()) continue;
    const panelId = rawPanel.id.trim().slice(0, 48);
    if (seenPanelIds.has(panelId)) continue;
    seenPanelIds.add(panelId);

    const title = sanitizePanelTitle(rawPanel.title, panelId);
    const icon = sanitizePanelIcon(rawPanel.icon);
    // Recupera eventuali pannelli legacy (es. "Oggi" migrato da v1) rimasti senza custom: true
    const custom = rawPanel.custom === true || panelId !== "focus";
    const cols = clampGridCols(rawPanel.cols, 4);
    const rows = clampGridRows(rawPanel.rows, 2);
    const items: PlacedModule[] = [];
    const tempPanel: PanelLayout = { id: panelId, title, icon, cols, rows, items };

    if (Array.isArray(rawPanel.items)) {
      for (const rawItem of rawPanel.items) {
        if (!isPlainRecord(rawItem)) continue;
        if (typeof rawItem.id !== "string" || !rawItem.id.trim()) continue;
        const modId = rawItem.id.trim().slice(0, 48);
        const reg = getModuleRegistryEntry(modId, registry);
        if (!reg) continue;
        if (reg.singleton && placedSingletons.has(modId)) continue;

        const col = rawItem.col;
        const row = rawItem.row;
        const rawColSpan = rawItem.colSpan;
        const rawRowSpan = rawItem.rowSpan;
        if (
          typeof col !== "number" ||
          typeof row !== "number" ||
          typeof rawColSpan !== "number" ||
          typeof rawRowSpan !== "number"
        ) {
          continue;
        }
        const resolvedSpan = isSpanSupportedForModule(modId, rawColSpan, rawRowSpan, registry)
          ? { colSpan: rawColSpan, rowSpan: rawRowSpan }
          : resolveNearestAllowedSpan(modId, rawColSpan, rawRowSpan, cols, rows, registry);
        if (!resolvedSpan) continue;
        const { colSpan, rowSpan } = resolvedSpan;
        if (!canPlaceRectAt(tempPanel, col, row, colSpan, rowSpan)) continue;

        let instanceKey =
          typeof rawItem.instanceKey === "string" && rawItem.instanceKey.trim()
            ? rawItem.instanceKey.trim().slice(0, 64)
            : undefined;
        if (!reg.singleton && !instanceKey) {
          instanceKey = `${modId}-${seenKeys.size + 1}`;
        }
        const identity = instanceKey ?? modId;
        if (seenKeys.has(identity)) continue;

        seenKeys.add(identity);
        if (reg.singleton) placedSingletons.add(modId);
        items.push(
          instanceKey
            ? { id: modId, instanceKey, col, row, colSpan, rowSpan }
            : { id: modId, col, row, colSpan, rowSpan }
        );
      }
    }

    panels.push(
      custom
        ? { id: panelId, title, icon, cols, rows, custom: true, items }
        : { id: panelId, title, icon, cols, rows, items }
    );
  }

  if (panels.length === 0) {
    return clonePanelLayoutsState(fallback);
  }

  return {
    version: PANEL_LAYOUT_VERSION,
    gapPx,
    widthMode,
    emptyPolicy,
    panels,
  };
}

export function parsePanelLayoutsJson(
  rawJson: string | null | undefined,
  fallback: PanelLayoutsState = createDefaultPanelLayoutsState(),
  registry: readonly ModuleRegistryEntry[] = DEFAULT_MODULE_REGISTRY
): PanelLayoutsState {
  if (typeof rawJson !== "string" || !rawJson.trim()) {
    return clonePanelLayoutsState(fallback);
  }
  try {
    const parsed: unknown = JSON.parse(rawJson);
    return sanitizePanelLayoutsState(parsed, fallback, registry);
  } catch {
    return clonePanelLayoutsState(fallback);
  }
}

export function serializePanelLayoutsState(state: PanelLayoutsState): string {
  return JSON.stringify(state);
}


// ==============================================================================
// Fase 4A — Registro capability runtime per attivazione/sospensione on-demand
// ==============================================================================

export const MODULAR_TO_CAPABILITY_IDS: Record<string, readonly string[]> = {
  clock: ["clock"],
  weather: ["weather"],
  media: ["smtc", "local_media"],
  webradio: ["webradio"],
  pomodoro: ["pomodoro"],
  notes: ["notes"],
  battery: ["battery", "bt_battery"],
  sysmon: ["sysmon", "network"],
  volume: ["volume"],
  quicktoggles: ["quickactions", "bt_manager", "wifi_manager"],
  colorpicker: ["colorpicker"],
  karaoke: ["smtc", "local_media", "webradio"],
  launcher: [],
  calendar: ["google"],
  messages: ["whatsapp"],
};

export const BAR_PLUGIN_TO_CAPABILITY_IDS: Record<string, readonly string[]> = {
  dashboard: ["notes", "pomodoro", "whatsapp", "google", "quickactions"],
  spotlight: ["clipboard", "notes", "recent_files", "dropshelf", "google"],
  translator: ["translator"],
  news: ["news", "webradio"],
  media: ["smtc", "local_media", "webradio"],
  volume: ["volume"],
  meetings: ["meetings", "google"],
  calendar: ["google"],
  drive: ["google", "recent_files", "downloads"],
  clipboard: ["clipboard", "dropshelf", "lan_share"],
  filetools: ["filetools"],
  whatsapp: ["whatsapp", "google"],
  screenshot: ["screenshot", "colorpicker"],
  notes: ["notes", "pomodoro"],
  weather: ["weather"],
  quickactions: ["quickactions", "bt_manager", "wifi_manager", "bt_battery"],
  sysmon: ["sysmon", "network", "battery", "bt_battery"],
  support: ["support"],
};

export const ALL_RUNTIME_CAPABILITY_IDS: readonly string[] = [
  "battery",
  "bt_battery",
  "bt_manager",
  "clipboard",
  "clock",
  "colorpicker",
  "downloads",
  "dropshelf",
  "filetools",
  "google",
  "lan_share",
  "local_media",
  "meetings",
  "network",
  "news",
  "notes",
  "pomodoro",
  "quickactions",
  "recent_files",
  "screenshot",
  "smtc",
  "support",
  "sysmon",
  "translator",
  "volume",
  "weather",
  "webradio",
  "whatsapp",
  "wifi_manager",
];

export interface ActiveModulesInput {
  panels: readonly PanelLayout[];
  enabledBarPluginIds?: readonly string[];
  activePluginId?: string | null;
  activeCustomPanelId?: string | null;
  isLocalMediaPlaying?: boolean;
  isRadioPlaying?: boolean;
  isSmtcPlaying?: boolean;
}

export function computeActiveCapabilityIds(input: ActiveModulesInput): string[] {
  const active = new Set<string>();

  for (const panel of input.panels) {
    for (const item of panel.items) {
      const caps = MODULAR_TO_CAPABILITY_IDS[item.id];
      if (caps) {
        for (const c of caps) active.add(c);
      } else {
        active.add(item.id);
      }
    }
  }

  if (Array.isArray(input.enabledBarPluginIds)) {
    for (const pid of input.enabledBarPluginIds) {
      const caps = BAR_PLUGIN_TO_CAPABILITY_IDS[pid];
      if (caps) {
        for (const c of caps) active.add(c);
      }
    }
  }

  if (input.activePluginId) {
    const caps = BAR_PLUGIN_TO_CAPABILITY_IDS[input.activePluginId];
    if (caps) {
      for (const c of caps) active.add(c);
    }
  }

  if (input.activeCustomPanelId) {
    const target = input.panels.find((p) => p.id === input.activeCustomPanelId);
    if (target) {
      for (const item of target.items) {
        const caps = MODULAR_TO_CAPABILITY_IDS[item.id];
        if (caps) {
          for (const c of caps) active.add(c);
        }
      }
    }
  }

  if (input.isLocalMediaPlaying) active.add("local_media");
  if (input.isRadioPlaying) active.add("webradio");
  if (input.isSmtcPlaying) active.add("smtc");

  return Array.from(active).sort();
}

export function serializeActiveModulesKey(ids: readonly string[]): string {
  return ids.join(",");
}

export function isCapabilityActive(
  activeIds: readonly string[],
  capabilityId: string
): boolean {
  return activeIds.includes(capabilityId);
}
