import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "../../i18n";
import {
  CELL_HEIGHT_PX,
  CELL_WIDTH_PX,
  DEFAULT_MODULE_REGISTRY,
  MAX_MODULE_GAP_PX,
  MAX_PLACEHOLDERS_PER_PANEL,
  MIN_MODULE_GAP_PX,
  type ModuleShape,
  type PanelLayout,
  type PanelLayoutsState,
  type PanelPlaceholder,
  type PlacedModule,
  type SlotCellIndex,
  addPlaceholderToPanel,
  clampGapPx,
  computePanelGeometry,
  createDefaultPanelLayoutsState,
  findClosestValidAnchor,
  findFirstFreeAnchor,
  getModuleRegistryEntry,
  moveModuleAcrossPanels,
  placeModuleInPlaceholder,
  removeModuleFromPanel,
  removePlaceholderFromPanel,
  resizeModuleWithRelocation,
} from "../../utils/panelLayoutCore";
import type {
  CalendarEventItem,
  NoteTag,
  NotesPreferences,
  NotesStatePayload,
  PomodoroFocusTarget,
  PomodoroPhase,
  PomodoroPreferences,
  PomodoroState,
} from "../../types/plugins";
import { NotesExpandedCard } from "./NotesWidget";
import { PomodoroExpandedCard } from "./PomodoroWidget";
import { ClockModuleCard } from "./ClockModuleCard";

const PILOT_MODULE_IDS = ["notes", "pomodoro", "clock"] as const;
const MAGNET_PAD_PX = 42;
const DOCK_PAD_PX = 10;

interface DragSession {
  source: "cell" | "dock";
  moduleId: string;
  shape: ModuleShape;
  fromPhId: string | null;
  startX: number;
  startY: number;
  activated: boolean;
  overDock: boolean;
  snapPhId: string | null;
  snapCell: SlotCellIndex | null;
  lastSnapKey: string;
}

interface SnapPreview {
  phId: string;
  cell: SlotCellIndex;
  shape: ModuleShape;
  moduleId: string;
  centerX: number;
  centerY: number;
}

function getGridPlacementStyle(
  shape: ModuleShape,
  cell: SlotCellIndex
): React.CSSProperties {
  if (shape === "2x2") {
    return { gridColumn: "1 / span 2", gridRow: "1 / span 2" };
  }
  if (shape === "2x1") {
    return {
      gridColumn: "1 / span 2",
      gridRow: cell === 0 ? "1 / span 1" : "2 / span 1",
    };
  }
  if (shape === "1x2") {
    return {
      gridColumn: cell === 0 ? "1 / span 1" : "2 / span 1",
      gridRow: "1 / span 2",
    };
  }
  const col = (cell % 2) + 1;
  const row = Math.floor(cell / 2) + 1;
  return {
    gridColumn: `${col} / span 1`,
    gridRow: `${row} / span 1`,
  };
}

function getShapeShortLabel(shape: ModuleShape): string {
  if (shape === "1x1") return "1";
  if (shape === "2x1") return "2═";
  if (shape === "1x2") return "2║";
  return "4";
}

function getModuleDisplayName(
  moduleId: string,
  t: ReturnType<typeof useI18n>["t"]
): string {
  if (moduleId === "notes") return t("focusLayout.modNotes");
  if (moduleId === "pomodoro") return t("focusLayout.modPomodoro");
  if (moduleId === "clock") return t("focusLayout.modClock");
  return getModuleRegistryEntry(moduleId)?.label ?? moduleId;
}

function getCellGeometry(
  phRect: DOMRect,
  gapPx: number,
  shape: ModuleShape,
  cell: SlotCellIndex
): { left: number; top: number; width: number; height: number } {
  const col = shape === "2x1" || shape === "2x2" ? 0 : cell % 2;
  const row = shape === "1x2" || shape === "2x2" ? 0 : Math.floor(cell / 2);
  const colSpan = shape === "2x1" || shape === "2x2" ? 2 : 1;
  const rowSpan = shape === "1x2" || shape === "2x2" ? 2 : 1;
  const width = CELL_WIDTH_PX * colSpan + gapPx * (colSpan - 1);
  const height = CELL_HEIGHT_PX * rowSpan + gapPx * (rowSpan - 1);
  return {
    left: phRect.left + col * (CELL_WIDTH_PX + gapPx),
    top: phRect.top + row * (CELL_HEIGHT_PX + gapPx),
    width,
    height,
  };
}

function ModuleMicroIcon({ id }: { id: string }) {
  if (id === "pomodoro") {
    return (
      <svg
        className="h-3.5 w-3.5 shrink-0 text-[#d97706] dark:text-[#f59e0b]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        viewBox="0 0 24 24"
      >
        <circle cx="12" cy="13" r="7" />
        <path d="M10 3h4M12 3v3M12 13v-3" />
      </svg>
    );
  }
  if (id === "clock") {
    return (
      <svg
        className="h-3.5 w-3.5 shrink-0 wdi-accent-icon"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        viewBox="0 0 24 24"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    );
  }
  return (
    <svg
      className="h-3.5 w-3.5 shrink-0 wdi-accent-icon"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
    >
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  );
}

interface FocusExpandedCardProps {
  notes: NotesStatePayload;
  notesPrefs: NotesPreferences;
  onAddNote: (text: string, isTodo: boolean, tag?: NoteTag) => void;
  onToggleNoteDone: (id: string) => void;
  onToggleNotePin: (id: string) => void;
  onSetNoteTag?: (id: string, tag: NoteTag) => void;
  onDeleteNote: (id: string) => void;
  onClearCompletedNotes: () => void;
  pomodoro: PomodoroState;
  pomodoroPrefs: PomodoroPreferences;
  onPomodoroToggleRunning: () => void;
  onPomodoroReset: () => void;
  onPomodoroSwitchPhase: (phase: PomodoroPhase) => void;
  onPomodoroSetCustomMinutes?: (minutes: number) => void;
  onPomodoroToggleSound?: () => void;
  todayEvents?: CalendarEventItem[];
  googleAuthenticated?: boolean;
  pomodoroTarget?: PomodoroFocusTarget;
  onPomodoroSelectTarget?: (target: PomodoroFocusTarget) => void;
  eyeBreakEnabled?: boolean;
  onToggleEyeBreak?: () => void;
  eyeBreakDue?: boolean;
  eyeBreakSecondsLeft?: number | null;
  onStartEyeBreak?: () => void;
  onDismissEyeBreak?: () => void;
  layoutsState?: PanelLayoutsState;
  onChangeLayoutsState?: (next: PanelLayoutsState) => void;
  onResetFocusLayout?: () => void;
  editMode?: boolean;
  onEditModeChange?: (next: boolean) => void;
  snapSoundEnabled?: boolean;
  onToggleSnapSound?: () => void;
  onPlaySnapTick?: () => void;
}

export const FocusExpandedCard: React.FC<FocusExpandedCardProps> = ({
  notes,
  notesPrefs,
  onAddNote,
  onToggleNoteDone,
  onToggleNotePin,
  onSetNoteTag,
  onDeleteNote,
  onClearCompletedNotes,
  pomodoro,
  pomodoroPrefs,
  onPomodoroToggleRunning,
  onPomodoroReset,
  onPomodoroSwitchPhase,
  onPomodoroSetCustomMinutes,
  onPomodoroToggleSound,
  todayEvents = [],
  googleAuthenticated = false,
  pomodoroTarget,
  onPomodoroSelectTarget,
  eyeBreakEnabled,
  onToggleEyeBreak,
  eyeBreakDue,
  eyeBreakSecondsLeft,
  onStartEyeBreak,
  onDismissEyeBreak,
  layoutsState: externalLayoutsState,
  onChangeLayoutsState,
  onResetFocusLayout,
  editMode: externalEditMode,
  onEditModeChange,
  snapSoundEnabled = true,
  onToggleSnapSound,
  onPlaySnapTick,
}) => {
  const { t } = useI18n();
  const [localLayoutsState, setLocalLayoutsState] = useState<PanelLayoutsState>(
    createDefaultPanelLayoutsState
  );
  const [localEditMode, setLocalEditMode] = useState<boolean>(false);

  const layoutsState = externalLayoutsState ?? localLayoutsState;
  const setLayouts = useCallback(
    (next: PanelLayoutsState) => {
      if (onChangeLayoutsState) {
        onChangeLayoutsState(next);
      } else {
        setLocalLayoutsState(next);
      }
    },
    [onChangeLayoutsState]
  );

  const editMode = externalEditMode ?? localEditMode;
  const setEditMode = useCallback(
    (next: boolean) => {
      if (onEditModeChange) {
        onEditModeChange(next);
      } else {
        setLocalEditMode(next);
      }
    },
    [onEditModeChange]
  );

  const focusPanel: PanelLayout = useMemo(() => {
    return (
      layoutsState.panels.find((p) => p.id === "focus") ??
      createDefaultPanelLayoutsState().panels[0]
    );
  }, [layoutsState.panels]);

  const restGeometry = useMemo(
    () =>
      computePanelGeometry(focusPanel, {
        gapPx: layoutsState.gapPx,
        widthMode: layoutsState.widthMode,
        emptyPolicy: layoutsState.emptyPolicy,
        editMode: false,
      }),
    [focusPanel, layoutsState.gapPx, layoutsState.widthMode, layoutsState.emptyPolicy]
  );

  const activeGeometry = useMemo(
    () =>
      computePanelGeometry(focusPanel, {
        gapPx: layoutsState.gapPx,
        widthMode: layoutsState.widthMode,
        emptyPolicy: layoutsState.emptyPolicy,
        editMode,
      }),
    [focusPanel, layoutsState.gapPx, layoutsState.widthMode, layoutsState.emptyPolicy, editMode]
  );

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [draggingSourcePhId, setDraggingSourcePhId] = useState<string | null>(null);
  const [draggingLabel, setDraggingLabel] = useState<string>("");
  const [draggingShape, setDraggingShape] = useState<ModuleShape>("1x1");
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);
  const [snapPreview, setSnapPreview] = useState<SnapPreview | null>(null);
  const [overDock, setOverDock] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusWarn, setStatusWarn] = useState<boolean>(false);
  const [shakeKey, setShakeKey] = useState<string | null>(null);

  const phRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dockRef = useRef<HTMLDivElement | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const suppressClickRef = useRef<boolean>(false);
  const suppressTimerRef = useRef<number | null>(null);
  const statusTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  const layoutsRef = useRef(layoutsState);
  layoutsRef.current = layoutsState;
  const focusPanelRef = useRef(focusPanel);
  focusPanelRef.current = focusPanel;
  const setLayoutsRef = useRef(setLayouts);
  setLayoutsRef.current = setLayouts;
  const playSnapTickRef = useRef(onPlaySnapTick);
  playSnapTickRef.current = onPlaySnapTick;
  const tRef = useRef(t);
  tRef.current = t;

  const flashStatus = useCallback((msg: string, warn = false) => {
    setStatusMsg(msg);
    setStatusWarn(warn);
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => {
      statusTimerRef.current = null;
      setStatusMsg(null);
      setStatusWarn(false);
    }, 2200);
  }, []);

  const flashStatusRef = useRef(flashStatus);
  flashStatusRef.current = flashStatus;

  const triggerShake = useCallback((key: string) => {
    setShakeKey(key);
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
    }
    shakeTimerRef.current = window.setTimeout(() => {
      shakeTimerRef.current = null;
      setShakeKey(null);
    }, 360);
  }, []);

  useEffect(() => {
    return () => {
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
      if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  // Motore drag 100% Pointer Events con calamita consapevole della forma
  useEffect(() => {
    if (!editMode) {
      dragSessionRef.current = null;
      setDraggingId(null);
      setDraggingSourcePhId(null);
      setGhostPos(null);
      setSnapPreview(null);
      setOverDock(false);
      return;
    }

    const resetDragVisuals = () => {
      dragSessionRef.current = null;
      setDraggingId(null);
      setDraggingSourcePhId(null);
      setGhostPos(null);
      setSnapPreview(null);
      setOverDock(false);
    };

    const onPointerMove = (e: PointerEvent) => {
      const ds = dragSessionRef.current;
      if (!ds) return;
      if (e.buttons === 0) {
        resetDragVisuals();
        return;
      }

      if (!ds.activated) {
        if (Math.hypot(e.clientX - ds.startX, e.clientY - ds.startY) < 4) {
          return;
        }
        ds.activated = true;
        setDraggingId(ds.moduleId);
        setDraggingSourcePhId(ds.fromPhId);
        setDraggingShape(ds.shape);
        setDraggingLabel(getModuleDisplayName(ds.moduleId, tRef.current));
      }

      const dockEl = dockRef.current;
      const isOverDock = Boolean(
        ds.source === "cell" &&
          dockEl &&
          (() => {
            const dr = dockEl.getBoundingClientRect();
            return (
              e.clientX >= dr.left - DOCK_PAD_PX &&
              e.clientX <= dr.right + DOCK_PAD_PX &&
              e.clientY >= dr.top - DOCK_PAD_PX &&
              e.clientY <= dr.bottom + DOCK_PAD_PX
            );
          })()
      );

      if (isOverDock) {
        ds.overDock = true;
        ds.snapPhId = null;
        ds.snapCell = null;
        setOverDock(true);
        setSnapPreview(null);
        setGhostPos({ x: e.clientX, y: e.clientY });
        if (ds.lastSnapKey !== "dock") {
          ds.lastSnapKey = "dock";
          playSnapTickRef.current?.();
        }
        return;
      }

      ds.overDock = false;
      setOverDock(false);

      const curPanel = focusPanelRef.current;
      let bestPh: PanelPlaceholder | null = null;
      let bestRect: DOMRect | null = null;
      let bestDist = Number.POSITIVE_INFINITY;

      for (const ph of curPanel.placeholders) {
        const el = phRefs.current[ph.id];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const inside =
          e.clientX >= rect.left - MAGNET_PAD_PX &&
          e.clientX <= rect.right + MAGNET_PAD_PX &&
          e.clientY >= rect.top - MAGNET_PAD_PX &&
          e.clientY <= rect.bottom + MAGNET_PAD_PX;
        if (!inside) continue;
        const dx = e.clientX - (rect.left + rect.width / 2);
        const dy = e.clientY - (rect.top + rect.height / 2);
        const dist = Math.hypot(dx, dy);
        if (dist < bestDist) {
          bestDist = dist;
          bestPh = ph;
          bestRect = rect;
        }
      }

      if (bestPh && bestRect) {
        const col = e.clientX < bestRect.left + bestRect.width / 2 ? 0 : 1;
        const row = e.clientY < bestRect.top + bestRect.height / 2 ? 0 : 1;
        const rawCell = (row * 2 + col) as SlotCellIndex;
        const ignoreId =
          ds.source === "cell" && ds.fromPhId === bestPh.id
            ? ds.moduleId
            : undefined;
        const canDropIntoPh =
          ignoreId !== undefined ||
          !bestPh.items.some((item) => item.id === ds.moduleId);
        const anchor = canDropIntoPh
          ? findClosestValidAnchor(bestPh, ds.shape, rawCell, ignoreId)
          : null;

        if (anchor !== null) {
          ds.snapPhId = bestPh.id;
          ds.snapCell = anchor;
          const g = getCellGeometry(
            bestRect,
            layoutsRef.current.gapPx,
            ds.shape,
            anchor
          );
          const centerX = g.left + g.width / 2;
          const centerY = g.top + g.height / 2;
          setSnapPreview({
            phId: bestPh.id,
            cell: anchor,
            shape: ds.shape,
            moduleId: ds.moduleId,
            centerX,
            centerY,
          });
          // Leggera attrazione calamita sul ghost verso il centro dello slot agganciato
          setGhostPos({
            x: e.clientX + (centerX - e.clientX) * 0.22,
            y: e.clientY + (centerY - e.clientY) * 0.22,
          });
          const key = `${bestPh.id}:${anchor}`;
          if (ds.lastSnapKey !== key) {
            ds.lastSnapKey = key;
            playSnapTickRef.current?.();
          }
          return;
        }
      }

      ds.snapPhId = null;
      ds.snapCell = null;
      ds.lastSnapKey = "";
      setSnapPreview(null);
      setGhostPos({ x: e.clientX, y: e.clientY });
    };

    const onPointerUp = () => {
      const ds = dragSessionRef.current;
      if (!ds) return;

      if (ds.activated) {
        suppressClickRef.current = true;
        if (suppressTimerRef.current !== null) {
          window.clearTimeout(suppressTimerRef.current);
        }
        suppressTimerRef.current = window.setTimeout(() => {
          suppressClickRef.current = false;
          suppressTimerRef.current = null;
        }, 80);

        const curState = layoutsRef.current;
        if (ds.source === "cell" && ds.fromPhId && ds.overDock) {
          const res = removeModuleFromPanel(
            curState,
            "focus",
            ds.fromPhId,
            ds.moduleId
          );
          if (res.ok) {
            setLayoutsRef.current(res.state);
            flashStatusRef.current(tRef.current("focusLayout.parkedToast"));
          }
        } else if (ds.snapPhId && ds.snapCell !== null) {
          if (ds.source === "cell" && ds.fromPhId) {
            const res = moveModuleAcrossPanels(
              curState,
              "focus",
              ds.fromPhId,
              ds.moduleId,
              "focus",
              ds.snapPhId,
              ds.snapCell
            );
            if (res.ok) {
              setLayoutsRef.current(res.state);
              playSnapTickRef.current?.();
            } else {
              flashStatusRef.current(tRef.current("focusLayout.noSpace"), true);
            }
          } else if (ds.source === "dock") {
            const next = {
              ...curState,
              panels: curState.panels.map((p) => {
                if (p.id !== "focus") return p;
                return {
                  ...p,
                  placeholders: p.placeholders.map((ph) => {
                    if (ph.id !== ds.snapPhId) return ph;
                    const placed = placeModuleInPlaceholder(
                      ph,
                      { id: ds.moduleId, shape: ds.shape, cell: ds.snapCell! },
                      DEFAULT_MODULE_REGISTRY
                    );
                    return placed.ok ? placed.placeholder : ph;
                  }),
                };
              }),
            };
            setLayoutsRef.current(next);
            playSnapTickRef.current?.();
          }
        }
      }

      resetDragVisuals();
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("blur", resetDragVisuals);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("blur", resetDragVisuals);
    };
  }, [editMode]);

  const placedSingletonSet = useMemo(() => {
    const out = new Set<string>();
    for (const ph of focusPanel.placeholders) {
      for (const item of ph.items) {
        out.add(item.id);
      }
    }
    return out;
  }, [focusPanel.placeholders]);

  const handleResizeModule = (
    phId: string,
    moduleId: string,
    nextShape: ModuleShape
  ) => {
    const ph = focusPanel.placeholders.find((x) => x.id === phId);
    if (!ph) return;
    const res = resizeModuleWithRelocation(
      ph,
      moduleId,
      nextShape,
      DEFAULT_MODULE_REGISTRY
    );
    if (!res.ok) {
      triggerShake(`${phId}:${moduleId}`);
      flashStatus(t("focusLayout.noSpace"), true);
      return;
    }
    const next: PanelLayoutsState = {
      ...layoutsState,
      panels: layoutsState.panels.map((p) =>
        p.id === "focus"
          ? {
              ...p,
              placeholders: p.placeholders.map((x) =>
                x.id === phId ? res.placeholder : x
              ),
            }
          : p
      ),
    };
    setLayouts(next);
    onPlaySnapTick?.();
    if (res.movedNeighborIds.length > 0) {
      flashStatus(t("focusLayout.relocatedToast"));
    }
  };

  const handleParkModule = (phId: string, moduleId: string) => {
    const res = removeModuleFromPanel(layoutsState, "focus", phId, moduleId);
    if (res.ok) {
      setLayouts(res.state);
      flashStatus(t("focusLayout.parkedToast"));
    }
  };

  const handleQuickAddFromDock = (moduleId: string) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    const entry = getModuleRegistryEntry(moduleId, DEFAULT_MODULE_REGISTRY);
    if (!entry) return;
    if (entry.singleton && placedSingletonSet.has(moduleId)) {
      flashStatus(t("focusLayout.alreadyPlaced"), true);
      return;
    }
    for (const ph of focusPanel.placeholders) {
      if (ph.items.some((i) => i.id === moduleId)) continue;
      const anchor = findFirstFreeAnchor(ph, entry.defaultShape);
      if (anchor !== null) {
        const res = placeModuleInPlaceholder(
          ph,
          { id: moduleId, shape: entry.defaultShape, cell: anchor },
          DEFAULT_MODULE_REGISTRY
        );
        if (res.ok) {
          const next: PanelLayoutsState = {
            ...layoutsState,
            panels: layoutsState.panels.map((p) =>
              p.id === "focus"
                ? {
                    ...p,
                    placeholders: p.placeholders.map((x) =>
                      x.id === ph.id ? res.placeholder : x
                    ),
                  }
                : p
            ),
          };
          setLayouts(next);
          onPlaySnapTick?.();
          return;
        }
      }
    }
    flashStatus(t("focusLayout.noFreeSlot"), true);
  };

  const handleAddPlaceholder = () => {
    const res = addPlaceholderToPanel(layoutsState, "focus");
    if (!res.ok) {
      flashStatus(t("focusLayout.maxPlaceholders"), true);
      return;
    }
    setLayouts(res.state);
    onPlaySnapTick?.();
  };

  const handleRemovePlaceholder = (phId: string) => {
    const res = removePlaceholderFromPanel(layoutsState, "focus", phId);
    if (!res.ok) {
      flashStatus(
        res.reason === "not-empty"
          ? t("focusLayout.emptyBeforeDelete")
          : t("focusLayout.minOnePlaceholder"),
        true
      );
      return;
    }
    setLayouts(res.state);
  };

  const firstActiveTodo =
    notes.items.find((i) => i.isTodo && !i.done)?.text ?? null;

  const renderModuleBody = (phId: string, mod: PlacedModule) => {
    if (mod.id === "notes") {
      return (
        <NotesExpandedCard
          notes={notes}
          prefs={notesPrefs}
          compact={mod.shape === "1x2"}
          onAddItem={onAddNote}
          onToggleDone={onToggleNoteDone}
          onTogglePin={onToggleNotePin}
          onSetItemTag={onSetNoteTag}
          onDeleteItem={onDeleteNote}
          onClearCompleted={onClearCompletedNotes}
        />
      );
    }
    if (mod.id === "pomodoro") {
      return (
        <PomodoroExpandedCard
          pomodoro={pomodoro}
          prefs={pomodoroPrefs}
          activeTaskTitle={firstActiveTodo}
          noteItems={notes.items}
          todayEvents={todayEvents}
          googleAuthenticated={googleAuthenticated}
          focusTarget={pomodoroTarget}
          onSelectFocusTarget={onPomodoroSelectTarget}
          eyeBreakEnabled={eyeBreakEnabled}
          onToggleEyeBreak={onToggleEyeBreak}
          eyeBreakDue={eyeBreakDue}
          eyeBreakSecondsLeft={eyeBreakSecondsLeft}
          onStartEyeBreak={onStartEyeBreak}
          onDismissEyeBreak={onDismissEyeBreak}
          onToggleRunning={onPomodoroToggleRunning}
          onReset={onPomodoroReset}
          onSwitchPhase={onPomodoroSwitchPhase}
          onSetCustomMinutes={onPomodoroSetCustomMinutes}
          onToggleSound={onPomodoroToggleSound}
        />
      );
    }
    return (
      <ClockModuleCard
        shape={mod.shape}
        instanceKey={`${phId}-clock`}
        editMode={editMode}
      />
    );
  };

  const gridGap = layoutsState.gapPx;
  const fullPlaceholderW = CELL_WIDTH_PX * 2 + gridGap;
  const gridHeight = CELL_HEIGHT_PX * 2 + gridGap;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="group/focus-panel relative flex w-full min-w-0 flex-col items-center"
    >
      {/* Pulsante discreto Modifica layout (zero ingombro verticale a riposo) */}
      {!editMode && (
        <button
          type="button"
          onClick={() => setEditMode(true)}
          title={t("focusLayout.editTitle")}
          aria-label={t("focusLayout.editAria")}
          className="absolute -top-[10px] right-0.5 z-30 flex h-[18px] items-center gap-1 rounded-full border border-black/12 bg-white/95 px-1.5 text-[9.5px] font-bold text-zinc-600 opacity-35 shadow-xs transition hover:border-[var(--wdi-accent)] hover:text-[var(--wdi-accent)] hover:opacity-100 group-hover/focus-panel:opacity-90 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--wdi-accent)] dark:border-white/14 dark:bg-zinc-900/95 dark:text-zinc-300 cursor-pointer"
        >
          <svg
            className="h-2.5 w-2.5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
          >
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
          </svg>
          <span>{t("focusLayout.editShort")}</span>
        </button>
      )}

      {/* Griglia orizzontale dei placeholder 2×2 */}
      <div
        style={{ gap: `${gridGap}px` }}
        className="mx-auto flex items-stretch justify-center"
      >
        {focusPanel.placeholders.map((ph, phIndex) => {
          const phWidth = activeGeometry.placeholderWidthsPx[phIndex] ?? fullPlaceholderW;
          if (!editMode && phWidth <= 0) return null;

          const isSingleCol = !editMode && phWidth < fullPlaceholderW;
          const isEmpty = ph.items.length === 0;
          const snapHere = snapPreview?.phId === ph.id ? snapPreview : null;
          const isSnapAmber = snapHere?.moduleId === "pomodoro";

          return (
            <div
              key={ph.id}
              ref={(el) => {
                phRefs.current[ph.id] = el;
              }}
              style={{
                width: `${phWidth}px`,
                height: `${gridHeight}px`,
                gap: `${gridGap}px`,
                gridTemplateColumns: isSingleCol
                  ? `${CELL_WIDTH_PX}px`
                  : `${CELL_WIDTH_PX}px ${CELL_WIDTH_PX}px`,
                gridTemplateRows: `${CELL_HEIGHT_PX}px ${CELL_HEIGHT_PX}px`,
              }}
              className="relative grid shrink-0"
            >
              {/* Celle calamita tratteggiate (solo in modalita' Modifica) */}
              {editMode &&
                ([0, 1, 2, 3] as SlotCellIndex[]).map((cellIdx) => (
                  <div
                    key={cellIdx}
                    style={getGridPlacementStyle("1x1", cellIdx)}
                    className="pointer-events-none flex items-center justify-center rounded-2xl border border-dashed border-black/14 bg-black/2 dark:border-white/14 dark:bg-white/2"
                  >
                    {isEmpty && cellIdx === 0 ? null : (
                      <span className="h-1 w-1 rounded-full bg-black/15 dark:bg-white/15" />
                    )}
                  </div>
                ))}

              {/* Bordo discreto placeholder vuoto in modalita' normale ("Mantieni") */}
              {!editMode && isEmpty && (
                <div
                  style={{ gridColumn: "1 / span 2", gridRow: "1 / span 2" }}
                  className="flex items-center justify-center rounded-2xl border border-dashed border-black/10 bg-black/2 text-[10px] font-medium opacity-45 dark:border-white/10 dark:bg-white/2"
                >
                  {t("focusLayout.emptyPlaceholderRest")}
                </div>
              )}

              {/* Indicazione placeholder vuoto + rimozione esplicita (solo in Modifica) */}
              {editMode && isEmpty && (
                <>
                  <div
                    style={{ gridColumn: "1 / span 2", gridRow: "1 / span 2" }}
                    className="pointer-events-none z-10 flex items-center justify-center px-4 text-center text-[10px] font-semibold opacity-50"
                  >
                    {t("focusLayout.dropEmptyPlaceholder")}
                  </div>
                  {focusPanel.placeholders.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemovePlaceholder(ph.id)}
                      title={t("focusLayout.removePlaceholderTitle")}
                      aria-label={t("focusLayout.removePlaceholderTitle")}
                      className="absolute right-1.5 top-1.5 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500/15 text-[11px] font-bold text-rose-600 transition hover:bg-rose-500 hover:text-white dark:text-rose-300 cursor-pointer"
                    >
                      ×
                    </button>
                  )}
                </>
              )}

              {/* Anteprima calamita consapevole della forma */}
              {editMode && snapHere && (
                <div
                  style={getGridPlacementStyle(snapHere.shape, snapHere.cell)}
                  className={`pointer-events-none relative z-20 rounded-2xl border-2 border-dashed transition-all duration-75 ${
                    isSnapAmber
                      ? "border-[#f59e0b] bg-[#f59e0b]/12 shadow-[inset_0_0_0_1px_rgba(245,158,11,0.3)]"
                      : "border-[var(--wdi-accent)] bg-[var(--wdi-accent)]/12"
                  }`}
                >
                  <span
                    className={`absolute left-1.5 top-1.5 h-2.5 w-2.5 rounded-tl-md border-l-2 border-t-2 ${
                      isSnapAmber ? "border-[#f59e0b]" : "border-[var(--wdi-accent)]"
                    }`}
                  />
                  <span
                    className={`absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-tr-md border-r-2 border-t-2 ${
                      isSnapAmber ? "border-[#f59e0b]" : "border-[var(--wdi-accent)]"
                    }`}
                  />
                  <span
                    className={`absolute bottom-1.5 left-1.5 h-2.5 w-2.5 rounded-bl-md border-b-2 border-l-2 ${
                      isSnapAmber ? "border-[#f59e0b]" : "border-[var(--wdi-accent)]"
                    }`}
                  />
                  <span
                    className={`absolute bottom-1.5 right-1.5 h-2.5 w-2.5 rounded-br-md border-b-2 border-r-2 ${
                      isSnapAmber ? "border-[#f59e0b]" : "border-[var(--wdi-accent)]"
                    }`}
                  />
                </div>
              )}

              {/* Card Sottili (16 px) posizionate negli slot */}
              {ph.items.map((mod) => {
                const entry = getModuleRegistryEntry(mod.id, DEFAULT_MODULE_REGISTRY);
                const isPomodoro = mod.id === "pomodoro";
                const isDraggedSelf =
                  draggingId === mod.id && draggingSourcePhId === ph.id;
                const isShaking = shakeKey === `${ph.id}:${mod.id}`;
                const cardPadding =
                  mod.id === "clock"
                    ? "p-0"
                    : mod.shape === "1x1"
                    ? "p-2"
                    : mod.shape === "1x2"
                    ? "p-2"
                    : "p-2.5";
                const baseStyle = getGridPlacementStyle(mod.shape, mod.cell);
                const placementStyle: React.CSSProperties =
                  isSingleCol && (mod.shape === "1x1" || mod.shape === "1x2")
                    ? {
                        ...baseStyle,
                        gridColumn: "1 / span 1",
                      }
                    : baseStyle;

                return (
                  <div
                    key={`${ph.id}:${mod.id}`}
                    style={placementStyle}
                    onPointerDown={(e) => {
                      if (!editMode || e.button !== 0) return;
                      if ((e.target as HTMLElement).closest("button")) return;
                      e.stopPropagation();
                      dragSessionRef.current = {
                        source: "cell",
                        moduleId: mod.id,
                        shape: mod.shape,
                        fromPhId: ph.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        activated: false,
                        overDock: false,
                        snapPhId: null,
                        snapCell: null,
                        lastSnapKey: "",
                      };
                    }}
                    className={`relative z-10 flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border transition-all duration-150 ${cardPadding} ${
                      editMode
                        ? isDraggedSelf
                          ? "scale-[0.96] border-dashed border-black/25 bg-black/2 opacity-35 dark:border-white/25 dark:bg-white/2"
                          : isPomodoro
                          ? "scale-[0.985] border-dashed border-[#f59e0b]/65 bg-black/4 cursor-grab active:cursor-grabbing dark:bg-white/5"
                          : "scale-[0.985] border-dashed border-[var(--wdi-accent)]/60 bg-black/4 cursor-grab active:cursor-grabbing dark:bg-white/5"
                        : "border-black/10 bg-black/3 dark:border-white/10 dark:bg-white/4"
                    } ${isShaking ? "translate-x-1 ring-2 ring-rose-500/70" : ""}`}
                  >
                    <div
                      className={`flex h-full min-h-0 w-full min-w-0 flex-col ${
                        editMode ? "pointer-events-none select-none opacity-65" : ""
                      }`}
                    >
                      {renderModuleBody(ph.id, mod)}
                    </div>

                    {/* Barra controlli inline (solo modalita' Modifica) */}
                    {editMode && (
                      <div className="absolute inset-x-1.5 top-1.5 z-20 flex items-center justify-between gap-1 rounded-xl border border-black/12 bg-white/92 px-1.5 py-0.5 shadow-sm backdrop-blur-sm dark:border-white/14 dark:bg-zinc-900/92">
                        <span
                          aria-hidden="true"
                          className="shrink-0 text-[10px] font-bold leading-none opacity-55"
                        >
                          ⋮⋮
                        </span>

                        {entry && entry.supportedShapes.length > 1 ? (
                          <div className="flex items-center gap-0.5">
                            {entry.supportedShapes.map((sh) => {
                              const active = mod.shape === sh;
                              return (
                                <button
                                  key={sh}
                                  type="button"
                                  onClick={() => handleResizeModule(ph.id, mod.id, sh)}
                                  title={t("focusLayout.shapeBtnTitle", {
                                    shape: sh.replace("x", "×"),
                                  })}
                                  className={`rounded px-1 py-px text-[9px] font-extrabold leading-tight transition cursor-pointer ${
                                    active
                                      ? isPomodoro
                                        ? "bg-[#b45309] text-white"
                                        : "wdi-accent-solid"
                                      : "bg-black/6 text-zinc-700 hover:bg-black/14 dark:bg-white/10 dark:text-zinc-200 dark:hover:bg-white/20"
                                  }`}
                                >
                                  {getShapeShortLabel(sh)}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-[9px] font-bold opacity-55 tabular-nums">
                            {getShapeShortLabel(mod.shape)}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => handleParkModule(ph.id, mod.id)}
                          title={t("focusLayout.parkTitle")}
                          aria-label={t("focusLayout.parkAria")}
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-500/15 text-[10px] font-bold leading-none text-rose-600 transition hover:bg-rose-500 hover:text-white dark:text-rose-300 cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Feedback rapido di stato in modalita' Modifica */}
      {editMode && statusMsg && (
        <div
          role="status"
          className={`mt-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
            statusWarn
              ? "bg-rose-500/15 text-rose-600 dark:text-rose-300"
              : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
          }`}
        >
          {statusMsg}
        </div>
      )}

      {/* Toolbar & Dock Libreria Moduli (visibili SOLO in modalita' Modifica) */}
      {editMode && (
        <div className="mt-2 w-full space-y-1.5">
          {/* Toolbar compatta */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-black/10 bg-black/4 px-2 py-1 text-[10px] dark:border-white/10 dark:bg-white/4">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                disabled={focusPanel.placeholders.length >= MAX_PLACEHOLDERS_PER_PANEL}
                onClick={handleAddPlaceholder}
                title={t("focusLayout.addSlotTitle")}
                className="rounded-lg bg-black/6 px-2 py-0.5 font-bold transition hover:bg-black/12 disabled:opacity-40 dark:bg-white/10 dark:hover:bg-white/16 cursor-pointer"
              >
                {t("focusLayout.addSlot")}
              </button>

              <button
                type="button"
                onClick={() =>
                  setLayouts({
                    ...layoutsState,
                    widthMode:
                      layoutsState.widthMode === "dynamic" ? "fixed" : "dynamic",
                  })
                }
                title={t("focusLayout.widthModeTitle")}
                className="rounded-lg bg-black/6 px-2 py-0.5 font-semibold transition hover:bg-black/12 dark:bg-white/10 dark:hover:bg-white/16 cursor-pointer"
              >
                {layoutsState.widthMode === "dynamic"
                  ? t("focusLayout.widthDynamic")
                  : t("focusLayout.widthFixed")}
              </button>

              <button
                type="button"
                onClick={() =>
                  setLayouts({
                    ...layoutsState,
                    emptyPolicy:
                      layoutsState.emptyPolicy === "collapse" ? "keep" : "collapse",
                  })
                }
                title={t("focusLayout.emptyPolicyTitle")}
                className="rounded-lg bg-black/6 px-2 py-0.5 font-semibold transition hover:bg-black/12 dark:bg-white/10 dark:hover:bg-white/16 cursor-pointer"
              >
                {layoutsState.emptyPolicy === "collapse"
                  ? t("focusLayout.emptyCollapse")
                  : t("focusLayout.emptyKeep")}
              </button>

              <label
                className="flex items-center gap-1 rounded-lg bg-black/6 px-1.5 py-0.5 font-semibold dark:bg-white/10"
                title={t("focusLayout.gapTitle")}
              >
                <span className="opacity-65">{t("focusLayout.gapLabel")}</span>
                <input
                  type="range"
                  min={MIN_MODULE_GAP_PX}
                  max={MAX_MODULE_GAP_PX}
                  value={layoutsState.gapPx}
                  onChange={(e) =>
                    setLayouts({
                      ...layoutsState,
                      gapPx: clampGapPx(Number(e.target.value)),
                    })
                  }
                  className="h-1 w-12 accent-[var(--wdi-accent)] cursor-pointer"
                />
                <span className="w-5 text-right tabular-nums opacity-80">
                  {layoutsState.gapPx}
                </span>
              </label>

              {onToggleSnapSound && (
                <button
                  type="button"
                  onClick={onToggleSnapSound}
                  aria-pressed={snapSoundEnabled}
                  title={
                    snapSoundEnabled
                      ? t("focusLayout.snapSoundOn")
                      : t("focusLayout.snapSoundOff")
                  }
                  className={`flex h-5 w-5 items-center justify-center rounded-lg transition cursor-pointer ${
                    snapSoundEnabled
                      ? "wdi-accent-chip"
                      : "bg-black/6 opacity-55 dark:bg-white/10"
                  }`}
                >
                  <svg
                    className="h-3 w-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    viewBox="0 0 24 24"
                  >
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    {snapSoundEnabled ? (
                      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    ) : (
                      <path d="M22 9l-6 6M16 9l6 6" />
                    )}
                  </svg>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="rounded bg-black/5 px-1.5 py-0.5 font-mono text-[9.5px] font-bold tabular-nums opacity-75 dark:bg-white/8">
                {restGeometry.widthPx} px
              </span>
              <button
                type="button"
                onClick={() => {
                  if (onResetFocusLayout) {
                    onResetFocusLayout();
                  } else {
                    setLayouts(createDefaultPanelLayoutsState());
                  }
                  flashStatus(t("focusLayout.resetToast"));
                }}
                className="rounded-lg bg-black/6 px-2 py-0.5 font-semibold opacity-80 transition hover:bg-black/12 hover:opacity-100 dark:bg-white/10 dark:hover:bg-white/16 cursor-pointer"
              >
                {t("focusLayout.resetBtn")}
              </button>
              <button
                type="button"
                onClick={() => setEditMode(false)}
                className="rounded-lg wdi-accent-solid px-2.5 py-0.5 font-bold shadow-sm transition hover:opacity-90 cursor-pointer"
              >
                {t("focusLayout.doneBtn")}
              </button>
            </div>
          </div>

          {/* Dock Libreria Moduli (anche zona drop per parcheggiare una card) */}
          <div
            ref={dockRef}
            className={`flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-dashed px-2 py-1.5 transition ${
              overDock
                ? "border-rose-500/80 bg-rose-500/12"
                : "border-black/12 bg-black/2 dark:border-white/12 dark:bg-white/2"
            }`}
          >
            {overDock ? (
              <span className="py-1 text-[10.5px] font-bold text-rose-600 dark:text-rose-300">
                {t("focusLayout.dropToPark")}
              </span>
            ) : (
              PILOT_MODULE_IDS.map((modId) => {
                const entry = getModuleRegistryEntry(modId, DEFAULT_MODULE_REGISTRY);
                if (!entry) return null;
                const isPlacedSingleton =
                  entry.singleton && placedSingletonSet.has(modId);
                const label = getModuleDisplayName(modId, t);

                return (
                  <button
                    key={modId}
                    type="button"
                    disabled={isPlacedSingleton}
                    onPointerDown={(e) => {
                      if (e.button !== 0 || isPlacedSingleton) return;
                      e.stopPropagation();
                      dragSessionRef.current = {
                        source: "dock",
                        moduleId: modId,
                        shape: entry.defaultShape,
                        fromPhId: null,
                        startX: e.clientX,
                        startY: e.clientY,
                        activated: false,
                        overDock: false,
                        snapPhId: null,
                        snapCell: null,
                        lastSnapKey: "",
                      };
                    }}
                    onClick={() => handleQuickAddFromDock(modId)}
                    title={
                      isPlacedSingleton
                        ? t("focusLayout.alreadyPlaced")
                        : t("focusLayout.dockItemTitle", { name: label })
                    }
                    className={`flex touch-none select-none items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[10.5px] font-semibold transition ${
                      isPlacedSingleton
                        ? "border-black/6 bg-black/3 opacity-45 cursor-not-allowed dark:border-white/6 dark:bg-white/3"
                        : "border-black/12 bg-white/70 hover:border-[var(--wdi-accent)] hover:bg-white cursor-grab active:cursor-grabbing dark:border-white/12 dark:bg-white/6 dark:hover:bg-white/12"
                    }`}
                  >
                    <ModuleMicroIcon id={modId} />
                    <span>{label}</span>
                    <span className="rounded bg-black/6 px-1 py-px text-[8.5px] font-bold opacity-65 dark:bg-white/10">
                      {isPlacedSingleton
                        ? t("focusLayout.inPanelTag")
                        : entry.supportedShapes.map(getShapeShortLabel).join("·")}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Ghost fluttuante durante il trascinamento (fuori da overflow-hidden) */}
      {editMode && draggingId && ghostPos && (
        <div
          aria-hidden="true"
          style={{ left: ghostPos.x, top: ghostPos.y }}
          className={`pointer-events-none fixed z-50 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-bold text-white shadow-xl backdrop-blur-md ${
            overDock
              ? "border-rose-400 bg-rose-950/92"
              : draggingId === "pomodoro"
              ? "border-[#f59e0b] bg-zinc-900/92"
              : "border-[var(--wdi-accent)] bg-zinc-900/92"
          }`}
        >
          <ModuleMicroIcon id={draggingId} />
          <span>{draggingLabel}</span>
          <span className="rounded bg-white/15 px-1 py-px text-[8.5px]">
            {overDock ? t("focusLayout.ghostPark") : getShapeShortLabel(draggingShape)}
          </span>
        </div>
      )}
    </div>
  );
};
