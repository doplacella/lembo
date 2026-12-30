export type ModuleShape = "1x1" | "2x1" | "1x2" | "2x2";

export type SlotCellIndex = 0 | 1 | 2 | 3;

export type WidthMode = "dynamic" | "fixed";

export type EmptyPolicy = "collapse" | "keep";

export interface PlacedModule {
  id: string;
  shape: ModuleShape;
  cell: SlotCellIndex;
}

export interface PanelPlaceholder {
  id: string;
  items: PlacedModule[];
}

export interface PanelLayout {
  id: string;
  title: string;
  icon: string;
  placeholders: PanelPlaceholder[];
  custom?: boolean;
}

export interface PanelLayoutsState {
  version: 1;
  gapPx: number;
  widthMode: WidthMode;
  emptyPolicy: EmptyPolicy;
  panels: PanelLayout[];
}

export interface ModuleRegistryEntry {
  id: string;
  label: string;
  supportedShapes: readonly ModuleShape[];
  defaultShape: ModuleShape;
  singleton: boolean;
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
  placeholderWidthsPx: number[];
  visiblePlaceholderCount: number;
  clampedToMax: boolean;
}

export type LayoutMutationReason =
  | "not-found"
  | "invalid-shape"
  | "invalid-cell"
  | "occupied"
  | "no-space"
  | "duplicate"
  | "limit-reached"
  | "protected"
  | "not-empty";

export interface PlaceholderMutationResult {
  ok: boolean;
  reason?: LayoutMutationReason;
  placeholder: PanelPlaceholder;
  movedNeighborIds: string[];
}

export interface StateMutationResult {
  ok: boolean;
  reason?: LayoutMutationReason;
  state: PanelLayoutsState;
  movedNeighborIds?: string[];
}

export const PANEL_LAYOUTS_STORAGE_KEY = "wdi_panel_layouts_v1";
export const PANEL_LAYOUT_VERSION = 1 as const;
export const MAX_PLACEHOLDERS_PER_PANEL = 3;
export const MAX_CUSTOM_PANELS = 6;
export const CELLS_PER_PLACEHOLDER = 4;
export const CELL_WIDTH_PX = 140;
export const CELL_HEIGHT_PX = 88;
export const DEFAULT_MODULE_GAP_PX = 6;
export const MIN_MODULE_GAP_PX = 4;
export const MAX_MODULE_GAP_PX = 14;
export const PANEL_PADDING_X_PX = 28;
export const PLACEHOLDER_WIDTH_PX = CELL_WIDTH_PX * 2 + DEFAULT_MODULE_GAP_PX;
export const PLACEHOLDER_HEIGHT_PX = CELL_HEIGHT_PX * 2 + DEFAULT_MODULE_GAP_PX;
export const CANVAS_MAX_WIDTH_PX = 960;
export const DEFAULT_MAX_INNER_WIDTH_PX = 920;
export const MIN_PANEL_WIDTH_PX = PANEL_PADDING_X_PX + CELL_WIDTH_PX;
export const MAX_PANEL_TITLE_LEN = 24;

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

export const VALID_MODULE_SHAPES: readonly ModuleShape[] = [
  "1x1",
  "2x1",
  "1x2",
  "2x2",
];

export const SHAPE_SLOT_COUNT: Record<ModuleShape, 1 | 2 | 4> = {
  "1x1": 1,
  "2x1": 2,
  "1x2": 2,
  "2x2": 4,
};

export const SHAPE_COLUMNS: Record<ModuleShape, 1 | 2> = {
  "1x1": 1,
  "2x1": 2,
  "1x2": 1,
  "2x2": 2,
};

export const SHAPE_ROWS: Record<ModuleShape, 1 | 2> = {
  "1x1": 1,
  "2x1": 1,
  "1x2": 2,
  "2x2": 2,
};

export const DEFAULT_MODULE_REGISTRY: readonly ModuleRegistryEntry[] = [
  {
    id: "notes",
    label: "Note Rapide",
    supportedShapes: ["2x2", "1x2"],
    defaultShape: "2x2",
    singleton: true,
  },
  {
    id: "pomodoro",
    label: "Timer Pomodoro",
    supportedShapes: ["2x2"],
    defaultShape: "2x2",
    singleton: true,
  },
  {
    id: "clock",
    label: "Orologio",
    supportedShapes: ["1x1", "2x1", "2x2"],
    defaultShape: "1x1",
    singleton: false,
  },
  {
    id: "weather",
    label: "Meteo",
    supportedShapes: ["1x1", "2x1", "2x2"],
    defaultShape: "1x1",
    singleton: true,
  },
  {
    id: "battery",
    label: "Batteria",
    supportedShapes: ["1x1", "2x1"],
    defaultShape: "1x1",
    singleton: true,
  },
  {
    id: "sysmon",
    label: "CPU & RAM",
    supportedShapes: ["1x1", "2x1", "2x2"],
    defaultShape: "1x1",
    singleton: true,
  },
  {
    id: "volume",
    label: "Volume",
    supportedShapes: ["1x1", "2x1", "1x2"],
    defaultShape: "1x1",
    singleton: true,
  },
  {
    id: "quicktoggles",
    label: "Toggle Rapidi",
    supportedShapes: ["2x1", "2x2"],
    defaultShape: "2x1",
    singleton: true,
  },
  {
    id: "colorpicker",
    label: "Color Picker",
    supportedShapes: ["2x2"],
    defaultShape: "2x2",
    singleton: true,
  },
];

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function isModuleShape(raw: unknown): raw is ModuleShape {
  return raw === "1x1" || raw === "2x1" || raw === "1x2" || raw === "2x2";
}

export function isSlotCellIndex(raw: unknown): raw is SlotCellIndex {
  return raw === 0 || raw === 1 || raw === 2 || raw === 3;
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

export function getModuleRegistryEntry(
  moduleId: string,
  registry: readonly ModuleRegistryEntry[] = DEFAULT_MODULE_REGISTRY
): ModuleRegistryEntry | null {
  return registry.find((entry) => entry.id === moduleId) ?? null;
}

export function isShapeSupportedForModule(
  moduleId: string,
  shape: ModuleShape,
  registry: readonly ModuleRegistryEntry[] = DEFAULT_MODULE_REGISTRY
): boolean {
  const entry = getModuleRegistryEntry(moduleId, registry);
  if (!entry) return false;
  return entry.supportedShapes.includes(shape);
}

/**
 * Converte una cella qualsiasi `0..3` nell'ancora canonica per la forma indicata:
 * `0 | 1` (riga superiore), `2 | 3` (riga inferiore).
 */
export function normalizeAnchorCell(
  shape: ModuleShape,
  cell: SlotCellIndex
): SlotCellIndex {
  if (shape === "1x1") return cell;
  if (shape === "2x1") return cell < 2 ? 0 : 2;
  if (shape === "1x2") return cell % 2 === 0 ? 0 : 1;
  return 0;
}

/**
 * Restituisce le celle `0..3` occupate da un modulo con ancora canonica esplicita,
 * oppure `null` se l'ancora non e' valida per quella forma.
 */
export function getOccupiedCells(
  shape: ModuleShape,
  anchorCell: SlotCellIndex
): SlotCellIndex[] | null {
  if (shape === "1x1") {
    return [anchorCell];
  }
  if (shape === "2x1") {
    if (anchorCell === 0) return [0, 1];
    if (anchorCell === 2) return [2, 3];
    return null;
  }
  if (shape === "1x2") {
    if (anchorCell === 0) return [0, 2];
    if (anchorCell === 1) return [1, 3];
    return null;
  }
  if (anchorCell === 0) {
    return [0, 1, 2, 3];
  }
  return null;
}

export function getCandidateAnchors(shape: ModuleShape): SlotCellIndex[] {
  if (shape === "1x1") return [0, 1, 2, 3];
  if (shape === "2x1") return [0, 2];
  if (shape === "1x2") return [0, 1];
  return [0];
}

export function getOccupiedCellSet(
  placeholder: PanelPlaceholder,
  ignoreModuleId?: string
): Set<SlotCellIndex> {
  const occupied = new Set<SlotCellIndex>();
  for (const item of placeholder.items) {
    if (ignoreModuleId !== undefined && item.id === ignoreModuleId) continue;
    const cells = getOccupiedCells(item.shape, item.cell);
    if (!cells) continue;
    for (const c of cells) {
      occupied.add(c);
    }
  }
  return occupied;
}

export function canPlaceShapeAt(
  placeholder: PanelPlaceholder,
  shape: ModuleShape,
  anchorCell: SlotCellIndex,
  ignoreModuleId?: string
): boolean {
  const cells = getOccupiedCells(shape, anchorCell);
  if (!cells) return false;
  const occupied = getOccupiedCellSet(placeholder, ignoreModuleId);
  return cells.every((c) => !occupied.has(c));
}

export function findFirstFreeAnchor(
  placeholder: PanelPlaceholder,
  shape: ModuleShape,
  ignoreModuleId?: string
): SlotCellIndex | null {
  for (const candidate of getCandidateAnchors(shape)) {
    if (canPlaceShapeAt(placeholder, shape, candidate, ignoreModuleId)) {
      return candidate;
    }
  }
  return null;
}

export function findClosestValidAnchor(
  placeholder: PanelPlaceholder,
  shape: ModuleShape,
  preferredCell: SlotCellIndex,
  ignoreModuleId?: string
): SlotCellIndex | null {
  const canonical = normalizeAnchorCell(shape, preferredCell);
  if (canPlaceShapeAt(placeholder, shape, canonical, ignoreModuleId)) {
    return canonical;
  }
  const prefRow = Math.floor(preferredCell / 2);
  const prefCol = preferredCell % 2;
  const candidates = getCandidateAnchors(shape)
    .filter((c) => canPlaceShapeAt(placeholder, shape, c, ignoreModuleId))
    .sort((a, b) => {
      const da = Math.abs(Math.floor(a / 2) - prefRow) + Math.abs((a % 2) - prefCol);
      const db = Math.abs(Math.floor(b / 2) - prefRow) + Math.abs((b % 2) - prefCol);
      return da - db || a - b;
    });
  return candidates.length > 0 ? candidates[0] : null;
}

export function getPlaceholderUsedColumns(placeholder: PanelPlaceholder): 0 | 1 | 2 {
  if (placeholder.items.length === 0) return 0;
  let usesLeft = false;
  let usesRight = false;
  for (const item of placeholder.items) {
    const cells = getOccupiedCells(item.shape, item.cell);
    if (!cells) continue;
    for (const c of cells) {
      if (c % 2 === 0) usesLeft = true;
      else usesRight = true;
    }
  }
  if (usesLeft && usesRight) return 2;
  if (usesLeft || usesRight) return 1;
  return 0;
}

export function computePlaceholderWidthPx(
  placeholder: PanelPlaceholder,
  options: Pick<PanelGeometryOptions, "gapPx" | "widthMode" | "emptyPolicy" | "editMode"> = {}
): number {
  const gapPx = clampGapPx(options.gapPx);
  const widthMode = normalizeWidthMode(options.widthMode);
  const emptyPolicy = normalizeEmptyPolicy(options.emptyPolicy);
  const editMode = Boolean(options.editMode);
  const fullWidth = CELL_WIDTH_PX * 2 + gapPx;

  if (editMode) return fullWidth;
  const usedCols = getPlaceholderUsedColumns(placeholder);
  if (usedCols === 0) {
    return emptyPolicy === "keep" ? fullWidth : 0;
  }
  if (widthMode === "fixed" || usedCols === 2) {
    return fullWidth;
  }
  return CELL_WIDTH_PX;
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

  const placeholderWidthsPx = panel.placeholders.map((ph) =>
    computePlaceholderWidthPx(ph, { gapPx, widthMode, emptyPolicy, editMode })
  );
  const visibleWidths = placeholderWidthsPx.filter((w) => w > 0);
  const visiblePlaceholderCount = visibleWidths.length;

  const contentWidth =
    visiblePlaceholderCount === 0
      ? CELL_WIDTH_PX
      : visibleWidths.reduce((sum, w) => sum + w, 0) +
        gapPx * (visiblePlaceholderCount - 1);
  const innerWidthPx = Math.max(MIN_PANEL_WIDTH_PX, PANEL_PADDING_X_PX + contentWidth);
  const clampedToMax = innerWidthPx > maxInnerWidth;
  const widthPx = clampedToMax ? maxInnerWidth : innerWidthPx;
  const heightPx = CELL_HEIGHT_PX * 2 + gapPx;

  return {
    widthPx,
    innerWidthPx,
    heightPx,
    placeholderWidthsPx,
    visiblePlaceholderCount,
    clampedToMax,
  };
}

function clonePlaceholder(ph: PanelPlaceholder): PanelPlaceholder {
  return {
    id: ph.id,
    items: ph.items.map((item) => ({ ...item })),
  };
}

function clonePanel(panel: PanelLayout): PanelLayout {
  return {
    ...panel,
    placeholders: panel.placeholders.map(clonePlaceholder),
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
        placeholders: [
          {
            id: "focus-ph-1",
            items: [{ id: "notes", shape: "2x2", cell: 0 }],
          },
          {
            id: "focus-ph-2",
            items: [{ id: "pomodoro", shape: "2x2", cell: 0 }],
          },
        ],
      },
      {
        id: "today",
        title: "Oggi",
        icon: "clock",
        placeholders: [
          {
            id: "today-ph-1",
            items: [
              { id: "clock", shape: "1x1", cell: 0 },
              { id: "weather", shape: "1x1", cell: 1 },
              { id: "battery", shape: "1x1", cell: 2 },
            ],
          },
        ],
      },
    ],
  };
}

export function findModuleLocation(
  state: PanelLayoutsState,
  moduleId: string
): { panelIndex: number; placeholderIndex: number; itemIndex: number } | null {
  for (let p = 0; p < state.panels.length; p++) {
    const panel = state.panels[p];
    for (let ph = 0; ph < panel.placeholders.length; ph++) {
      const idx = panel.placeholders[ph].items.findIndex((m) => m.id === moduleId);
      if (idx !== -1) {
        return { panelIndex: p, placeholderIndex: ph, itemIndex: idx };
      }
    }
  }
  return null;
}

export function placeModuleInPlaceholder(
  placeholder: PanelPlaceholder,
  mod: PlacedModule,
  registry?: readonly ModuleRegistryEntry[]
): PlaceholderMutationResult {
  if (!isModuleShape(mod.shape)) {
    return { ok: false, reason: "invalid-shape", placeholder, movedNeighborIds: [] };
  }
  if (registry && !isShapeSupportedForModule(mod.id, mod.shape, registry)) {
    return { ok: false, reason: "invalid-shape", placeholder, movedNeighborIds: [] };
  }
  if (!isSlotCellIndex(mod.cell)) {
    return { ok: false, reason: "invalid-cell", placeholder, movedNeighborIds: [] };
  }
  const canonical = normalizeAnchorCell(mod.shape, mod.cell);
  if (placeholder.items.some((item) => item.id === mod.id)) {
    return { ok: false, reason: "duplicate", placeholder, movedNeighborIds: [] };
  }
  if (!canPlaceShapeAt(placeholder, mod.shape, canonical)) {
    return { ok: false, reason: "occupied", placeholder, movedNeighborIds: [] };
  }
  return {
    ok: true,
    placeholder: {
      id: placeholder.id,
      items: [
        ...placeholder.items.map((i) => ({ ...i })),
        { id: mod.id, shape: mod.shape, cell: canonical },
      ],
    },
    movedNeighborIds: [],
  };
}

function backtrackRelocate(
  queue: PlacedModule[],
  idx: number,
  used: Set<SlotCellIndex>,
  placed: PlacedModule[]
): PlacedModule[] | null {
  if (idx >= queue.length) return placed;
  const item = queue[idx];
  for (const candidate of getCandidateAnchors(item.shape)) {
    const cells = getOccupiedCells(item.shape, candidate);
    if (!cells || cells.some((c) => used.has(c))) continue;
    for (const c of cells) used.add(c);
    placed.push({ id: item.id, shape: item.shape, cell: candidate });
    const res = backtrackRelocate(queue, idx + 1, used, placed);
    if (res) return res;
    placed.pop();
    for (const c of cells) used.delete(c);
  }
  return null;
}

/**
 * Ridimensiona un modulo dentro lo stesso placeholder cercando di mantenere la sua ancora
 * canonica e spostando in automatico gli eventuali vicini che collidono.
 * Se non esiste una configurazione valida senza rimozioni, lascia tutto invariato (`no-space`).
 */
export function resizeModuleWithRelocation(
  placeholder: PanelPlaceholder,
  moduleId: string,
  nextShape: ModuleShape,
  registry?: readonly ModuleRegistryEntry[]
): PlaceholderMutationResult {
  if (!isModuleShape(nextShape)) {
    return { ok: false, reason: "invalid-shape", placeholder, movedNeighborIds: [] };
  }
  const targetIdx = placeholder.items.findIndex((i) => i.id === moduleId);
  if (targetIdx === -1) {
    return { ok: false, reason: "not-found", placeholder, movedNeighborIds: [] };
  }
  if (registry && !isShapeSupportedForModule(moduleId, nextShape, registry)) {
    return { ok: false, reason: "invalid-shape", placeholder, movedNeighborIds: [] };
  }

  const current = placeholder.items[targetIdx];
  if (current.shape === nextShape) {
    return { ok: true, placeholder: clonePlaceholder(placeholder), movedNeighborIds: [] };
  }

  const preferredAnchor = normalizeAnchorCell(nextShape, current.cell);
  const candidateAnchors = [
    preferredAnchor,
    ...getCandidateAnchors(nextShape).filter((a) => a !== preferredAnchor),
  ];
  const others = placeholder.items.filter((i) => i.id !== moduleId);

  for (const anchor of candidateAnchors) {
    const newCells = getOccupiedCells(nextShape, anchor);
    if (!newCells) continue;
    const newCellSet = new Set<SlotCellIndex>(newCells);

    // Mantieni fermi i vicini che non collidono e sposta solo quelli che si sovrappongono
    const fixed: PlacedModule[] = [];
    const colliding: PlacedModule[] = [];
    const used = new Set<SlotCellIndex>(newCells);

    for (const other of others) {
      const otherCells = getOccupiedCells(other.shape, other.cell);
      if (!otherCells) {
        colliding.push(other);
        continue;
      }
      const overlaps = otherCells.some((c) => newCellSet.has(c));
      if (overlaps) {
        colliding.push(other);
      } else {
        fixed.push({ ...other });
        for (const c of otherCells) used.add(c);
      }
    }

    if (colliding.length === 0) {
      const nextItems = placeholder.items.map((item) =>
        item.id === moduleId ? { id: moduleId, shape: nextShape, cell: anchor } : { ...item }
      );
      return {
        ok: true,
        placeholder: { id: placeholder.id, items: nextItems },
        movedNeighborIds: [],
      };
    }

    const sortedColliding = colliding
      .slice()
      .sort((a, b) => SHAPE_SLOT_COUNT[b.shape] - SHAPE_SLOT_COUNT[a.shape]);
    const relocated = backtrackRelocate(sortedColliding, 0, used, []);
    if (relocated) {
      const nextById = new Map<string, PlacedModule>();
      nextById.set(moduleId, { id: moduleId, shape: nextShape, cell: anchor });
      for (const f of fixed) nextById.set(f.id, f);
      for (const r of relocated) nextById.set(r.id, r);
      const nextItems = placeholder.items.map((orig) => nextById.get(orig.id) ?? orig);
      return {
        ok: true,
        placeholder: { id: placeholder.id, items: nextItems },
        movedNeighborIds: relocated.map((r) => r.id),
      };
    }
  }

  return { ok: false, reason: "no-space", placeholder, movedNeighborIds: [] };
}

/**
 * Rimuove un modulo mantenendo intatto il placeholder (anche se resta vuoto).
 */
export function removeModuleFromPanel(
  state: PanelLayoutsState,
  panelId: string,
  placeholderId: string,
  moduleId: string
): StateMutationResult {
  const next = clonePanelLayoutsState(state);
  const panel = next.panels.find((p) => p.id === panelId);
  const ph = panel?.placeholders.find((x) => x.id === placeholderId);
  if (!panel || !ph) {
    return { ok: false, reason: "not-found", state };
  }
  const idx = ph.items.findIndex((i) => i.id === moduleId);
  if (idx === -1) {
    return { ok: false, reason: "not-found", state };
  }
  ph.items.splice(idx, 1);
  return { ok: true, state: next };
}

/**
 * Sposta un modulo (nello stesso placeholder, tra placeholder o tra pannelli diversi).
 * Se la cella di destinazione e' occupata, lascia intatto lo stato originario (`occupied`).
 */
export function moveModuleAcrossPanels(
  state: PanelLayoutsState,
  fromPanelId: string,
  fromPlaceholderId: string,
  moduleId: string,
  toPanelId: string,
  toPlaceholderId: string,
  targetCell: SlotCellIndex
): StateMutationResult {
  if (!isSlotCellIndex(targetCell)) {
    return { ok: false, reason: "invalid-cell", state };
  }
  const next = clonePanelLayoutsState(state);
  const srcPanel = next.panels.find((p) => p.id === fromPanelId);
  const srcPh = srcPanel?.placeholders.find((x) => x.id === fromPlaceholderId);
  const dstPanel = next.panels.find((p) => p.id === toPanelId);
  const dstPh = dstPanel?.placeholders.find((x) => x.id === toPlaceholderId);
  if (!srcPanel || !srcPh || !dstPanel || !dstPh) {
    return { ok: false, reason: "not-found", state };
  }

  const srcIdx = srcPh.items.findIndex((i) => i.id === moduleId);
  if (srcIdx === -1) {
    return { ok: false, reason: "not-found", state };
  }

  const moving = srcPh.items[srcIdx];
  const canonical = normalizeAnchorCell(moving.shape, targetCell);
  const samePlaceholder = fromPanelId === toPanelId && fromPlaceholderId === toPlaceholderId;

  if (!canPlaceShapeAt(dstPh, moving.shape, canonical, samePlaceholder ? moduleId : undefined)) {
    return { ok: false, reason: "occupied", state };
  }
  if (!samePlaceholder && dstPh.items.some((i) => i.id === moduleId)) {
    return { ok: false, reason: "duplicate", state };
  }

  srcPh.items.splice(srcIdx, 1);
  dstPh.items.push({ id: moving.id, shape: moving.shape, cell: canonical });
  return { ok: true, state: next };
}

export function addPlaceholderToPanel(
  state: PanelLayoutsState,
  panelId: string,
  placeholderId?: string
): StateMutationResult {
  const next = clonePanelLayoutsState(state);
  const panel = next.panels.find((p) => p.id === panelId);
  if (!panel) {
    return { ok: false, reason: "not-found", state };
  }
  if (panel.placeholders.length >= MAX_PLACEHOLDERS_PER_PANEL) {
    return { ok: false, reason: "limit-reached", state };
  }

  const existingIds = new Set(
    next.panels.flatMap((p) => p.placeholders.map((ph) => ph.id))
  );
  let newId = placeholderId?.trim() || "";
  if (!newId || existingIds.has(newId)) {
    let seq = panel.placeholders.length + 1;
    do {
      newId = `${panel.id}-ph-${seq}`;
      seq += 1;
    } while (existingIds.has(newId));
  }

  panel.placeholders.push({ id: newId, items: [] });
  return { ok: true, state: next };
}

export function removePlaceholderFromPanel(
  state: PanelLayoutsState,
  panelId: string,
  placeholderId: string,
  options: { allowNonEmpty?: boolean } = {}
): StateMutationResult {
  const next = clonePanelLayoutsState(state);
  const panel = next.panels.find((p) => p.id === panelId);
  if (!panel) {
    return { ok: false, reason: "not-found", state };
  }
  const idx = panel.placeholders.findIndex((ph) => ph.id === placeholderId);
  if (idx === -1) {
    return { ok: false, reason: "not-found", state };
  }
  if (panel.placeholders.length <= 1) {
    return { ok: false, reason: "protected", state };
  }
  if (!options.allowNonEmpty && panel.placeholders[idx].items.length > 0) {
    return { ok: false, reason: "not-empty", state };
  }
  panel.placeholders.splice(idx, 1);
  return { ok: true, state: next };
}

function sanitizePanelTitle(raw: unknown, fallback = "Pannello"): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (!trimmed) return fallback;
  return trimmed.slice(0, MAX_PANEL_TITLE_LEN);
}

function sanitizePanelIcon(raw: unknown): string {
  if (typeof raw === "string" && (CUSTOM_PANEL_ICONS as readonly string[]).includes(raw)) {
    return raw;
  }
  return "grid";
}

export function createCustomPanel(
  state: PanelLayoutsState,
  input: { title?: string; icon?: string; id?: string } = {}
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

  const title = sanitizePanelTitle(input.title, `Pannello ${customCount + 1}`);
  const icon = sanitizePanelIcon(input.icon);
  next.panels.push({
    id: newId,
    title,
    icon,
    custom: true,
    placeholders: [{ id: `${newId}-ph-1`, items: [] }],
  });
  return { ok: true, state: next };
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
  const hasItems = panel.placeholders.some((ph) => ph.items.length > 0);
  if (!options.allowNonEmpty && hasItems) {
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

/**
 * Convalida e normalizza un payload deserializzato da `wdi_panel_layouts_v1`:
 * - ignora payload non validi o versioni diverse ripristinando `fallback`;
 * - elimina ID duplicati, forme non supportate, celle fuori `0..3` e collisioni;
 * - rispetta `singleton` del registro moduli (max 1 istanza globale);
 * - limita i placeholder per pannello a `MAX_PLACEHOLDERS_PER_PANEL`.
 */
export function sanitizePanelLayoutsState(
  raw: unknown,
  fallback: PanelLayoutsState = createDefaultPanelLayoutsState(),
  registry: readonly ModuleRegistryEntry[] = DEFAULT_MODULE_REGISTRY
): PanelLayoutsState {
  if (!isPlainRecord(raw)) {
    return clonePanelLayoutsState(fallback);
  }
  if (raw.version !== undefined && raw.version !== PANEL_LAYOUT_VERSION) {
    return clonePanelLayoutsState(fallback);
  }
  if (!Array.isArray(raw.panels) || raw.panels.length === 0) {
    return clonePanelLayoutsState(fallback);
  }

  const gapPx = clampGapPx(raw.gapPx);
  const widthMode = normalizeWidthMode(raw.widthMode);
  const emptyPolicy = normalizeEmptyPolicy(raw.emptyPolicy);

  const seenPanelIds = new Set<string>();
  const seenPlaceholderIds = new Set<string>();
  const placedSingletons = new Set<string>();
  const panels: PanelLayout[] = [];

  for (const rawPanel of raw.panels) {
    if (!isPlainRecord(rawPanel)) continue;
    if (typeof rawPanel.id !== "string" || !rawPanel.id.trim()) continue;
    const panelId = rawPanel.id.trim().slice(0, 48);
    if (seenPanelIds.has(panelId)) continue;
    seenPanelIds.add(panelId);

    const title = sanitizePanelTitle(rawPanel.title, panelId);
    const icon = sanitizePanelIcon(rawPanel.icon);
    const custom = rawPanel.custom === true;

    const rawPlaceholders = Array.isArray(rawPanel.placeholders)
      ? rawPanel.placeholders.slice(0, MAX_PLACEHOLDERS_PER_PANEL)
      : [];
    const placeholders: PanelPlaceholder[] = [];

    for (let phIdx = 0; phIdx < rawPlaceholders.length; phIdx++) {
      const rawPh = rawPlaceholders[phIdx];
      if (!isPlainRecord(rawPh)) continue;
      let phId =
        typeof rawPh.id === "string" && rawPh.id.trim()
          ? rawPh.id.trim().slice(0, 64)
          : `${panelId}-ph-${phIdx + 1}`;
      if (seenPlaceholderIds.has(phId)) {
        let suffix = 2;
        while (seenPlaceholderIds.has(`${phId}-${suffix}`)) suffix += 1;
        phId = `${phId}-${suffix}`;
      }
      seenPlaceholderIds.add(phId);

      const usedCells = new Set<SlotCellIndex>();
      const localModuleIds = new Set<string>();
      const items: PlacedModule[] = [];

      if (Array.isArray(rawPh.items)) {
        for (const rawItem of rawPh.items) {
          if (!isPlainRecord(rawItem)) continue;
          if (typeof rawItem.id !== "string" || !rawItem.id.trim()) continue;
          const modId = rawItem.id.trim().slice(0, 48);
          const regEntry = getModuleRegistryEntry(modId, registry);
          if (!regEntry) continue;
          if (regEntry.singleton && placedSingletons.has(modId)) continue;
          if (localModuleIds.has(modId)) continue;

          if (!isModuleShape(rawItem.shape) || !isSlotCellIndex(rawItem.cell)) continue;
          if (!regEntry.supportedShapes.includes(rawItem.shape)) continue;

          const anchor = normalizeAnchorCell(rawItem.shape, rawItem.cell);
          const cells = getOccupiedCells(rawItem.shape, anchor);
          if (!cells || cells.some((c) => usedCells.has(c))) continue;

          for (const c of cells) usedCells.add(c);
          localModuleIds.add(modId);
          if (regEntry.singleton) placedSingletons.add(modId);
          items.push({ id: modId, shape: rawItem.shape, cell: anchor });
        }
      }

      placeholders.push({ id: phId, items });
    }

    if (placeholders.length === 0) {
      placeholders.push({ id: `${panelId}-ph-1`, items: [] });
    }

    const panelObj: PanelLayout = custom
      ? { id: panelId, title, icon, custom: true, placeholders }
      : { id: panelId, title, icon, placeholders };
    panels.push(panelObj);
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
