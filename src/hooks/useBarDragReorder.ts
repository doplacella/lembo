import { useCallback, useEffect, useRef, useState } from "react";
import type { PluginConfig, PluginId, PluginPlacement } from "../types/plugins";
import {
  getPluginPlacement,
  insertPluginInZoneAtIndex,
  movePluginToPlacement,
} from "../utils/preferencesCore";

interface DragSession {
  id: PluginId;
  source: PluginPlacement;
  startX: number;
  startY: number;
  activated: boolean;
  didReorder: boolean;
  dropZone: PluginPlacement;
  overOverflowButton: boolean;
  overMenuDrawer: boolean;
  menuDropTargetId: PluginId | null;
  menuInsertAfter: boolean;
  barDropTargetIndex: number | null;
}

interface UseBarDragReorderOptions {
  plugins: PluginConfig[];
  isPluginVisible?: (plugin: PluginConfig) => boolean;
  onSetPlugins: (next: PluginConfig[]) => void;
  onSavePlugins: (next: PluginConfig[]) => void;
  onDragActivated: (source: PluginPlacement) => void;
  onDropIntoMenu?: () => void;
  onDropOntoBar?: () => void;
}

function isPointInsideRect(
  x: number,
  y: number,
  rect: DOMRect,
  padX = 0,
  padY = 0
): boolean {
  return (
    x >= rect.left - padX &&
    x <= rect.right + padX &&
    y >= rect.top - padY &&
    y <= rect.bottom + padY
  );
}

/**
 * Gestisce il trascinamento tramite Pointer Events sia nella barra principale
 * sia tra Barra principale e Menu elenco `⋯` (senza HTML5 DnD, evitando conflitti OLE WebView2).
 */
export function useBarDragReorder({
  plugins,
  isPluginVisible = (p) => p.enabled,
  onSetPlugins,
  onSavePlugins,
  onDragActivated,
  onDropIntoMenu,
  onDropOntoBar,
}: UseBarDragReorderOptions) {
  const [draggingPluginId, setDraggingPluginId] = useState<PluginId | null>(null);
  const [dragSource, setDragSource] = useState<PluginPlacement | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState<number>(0);
  const [dragOffsetY, setDragOffsetY] = useState<number>(0);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const [dropZone, setDropZone] = useState<PluginPlacement | null>(null);
  const [dragOverOverflowButton, setDragOverOverflowButton] = useState<boolean>(false);
  const [dragOverMenuDrawer, setDragOverMenuDrawer] = useState<boolean>(false);
  const [menuDropTargetId, setMenuDropTargetId] = useState<PluginId | null>(null);
  const [barDropTargetIndex, setBarDropTargetIndex] = useState<number | null>(null);

  const iconButtonRefs = useRef<Partial<Record<PluginId, HTMLButtonElement | null>>>({});
  const menuTileRefs = useRef<Partial<Record<PluginId, HTMLButtonElement | null>>>({});
  const overflowButtonRef = useRef<HTMLButtonElement | null>(null);
  const iconsRowElRef = useRef<HTMLElement | null>(null);
  const menuDrawerElRef = useRef<HTMLElement | null>(null);

  const pluginsRef = useRef<PluginConfig[]>(plugins);
  pluginsRef.current = plugins;
  const isVisibleRef = useRef(isPluginVisible);
  isVisibleRef.current = isPluginVisible;
  const onSetPluginsRef = useRef(onSetPlugins);
  onSetPluginsRef.current = onSetPlugins;
  const onSavePluginsRef = useRef(onSavePlugins);
  onSavePluginsRef.current = onSavePlugins;
  const onDragActivatedRef = useRef(onDragActivated);
  onDragActivatedRef.current = onDragActivated;
  const onDropIntoMenuRef = useRef(onDropIntoMenu);
  onDropIntoMenuRef.current = onDropIntoMenu;
  const onDropOntoBarRef = useRef(onDropOntoBar);
  onDropOntoBarRef.current = onDropOntoBar;

  const dragSessionRef = useRef<DragSession | null>(null);
  const dragOffsetXRef = useRef<number>(0);
  const suppressClickRef = useRef<boolean>(false);
  const suppressClickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const resetDrag = () => {
      dragSessionRef.current = null;
      dragOffsetXRef.current = 0;
      setDraggingPluginId(null);
      setDragSource(null);
      setDragOffsetX(0);
      setDragOffsetY(0);
      setPointerPos(null);
      setDropZone(null);
      setDragOverOverflowButton(false);
      setDragOverMenuDrawer(false);
      setMenuDropTargetId(null);
      setBarDropTargetIndex(null);
    };

    const findMenuTileTarget = (
      clientX: number,
      clientY: number,
      draggedId: PluginId
    ): { id: PluginId | null; insertAfter: boolean } => {
      const visibleMenu = pluginsRef.current.filter(
        (p) => getPluginPlacement(p) === "menu" && isVisibleRef.current(p)
      );
      if (visibleMenu.length === 0) {
        return { id: null, insertAfter: true };
      }

      for (const candidate of visibleMenu) {
        const el = menuTileRefs.current[candidate.id];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (isPointInsideRect(clientX, clientY, rect, 3, 3)) {
          if (candidate.id === draggedId) {
            return { id: null, insertAfter: false };
          }
          return {
            id: candidate.id,
            insertAfter: clientX > rect.left + rect.width / 2,
          };
        }
      }

      // Altrimenti accoda dopo l'ultimo elemento se sotto/a destra
      return { id: null, insertAfter: true };
    };

    const computeBarInsertIndex = (clientX: number): number => {
      const visibleBar = pluginsRef.current.filter(
        (p) => getPluginPlacement(p) === "bar" && isVisibleRef.current(p)
      );
      for (let i = 0; i < visibleBar.length; i++) {
        const el = iconButtonRefs.current[visibleBar[i].id];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (clientX < rect.left + rect.width / 2) {
          return i;
        }
      }
      return visibleBar.length;
    };

    const handleWindowPointerMove = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session) return;

      if (e.buttons === 0) {
        resetDrag();
        return;
      }

      const deltaX = e.clientX - session.startX;
      const deltaY = e.clientY - session.startY;
      if (!session.activated) {
        if (Math.hypot(deltaX, deltaY) < 5) return;
        session.activated = true;
        onDragActivatedRef.current(session.source);
        setDraggingPluginId(session.id);
        setDragSource(session.source);
      }

      setPointerPos({ x: e.clientX, y: e.clientY });

      const overflowBtn = overflowButtonRef.current;
      const drawerEl = menuDrawerElRef.current;
      const rowEl = iconsRowElRef.current;

      const overOverflow = Boolean(
        overflowBtn &&
          isPointInsideRect(
            e.clientX,
            e.clientY,
            overflowBtn.getBoundingClientRect(),
            8,
            8
          )
      );
      const overDrawer = Boolean(
        drawerEl &&
          isPointInsideRect(
            e.clientX,
            e.clientY,
            drawerEl.getBoundingClientRect(),
            4,
            4
          )
      );
      const rowRect = rowEl ? rowEl.getBoundingClientRect() : null;
      const overBarStrip = Boolean(
        rowRect && e.clientY <= rowRect.bottom + 6 && !overOverflow
      );

      // ----- Sorgente: MENU ELENCO `⋯` -----
      if (session.source === "menu") {
        if (overBarStrip) {
          const idx = computeBarInsertIndex(e.clientX);
          session.dropZone = "bar";
          session.overOverflowButton = false;
          session.overMenuDrawer = false;
          session.menuDropTargetId = null;
          session.barDropTargetIndex = idx;
          setDropZone("bar");
          setDragOverOverflowButton(false);
          setDragOverMenuDrawer(false);
          setMenuDropTargetId(null);
          setBarDropTargetIndex(idx);
        } else {
          const tileHit = findMenuTileTarget(e.clientX, e.clientY, session.id);
          session.dropZone = "menu";
          session.overOverflowButton = false;
          session.overMenuDrawer = overDrawer;
          session.menuDropTargetId = tileHit.id;
          session.menuInsertAfter = tileHit.insertAfter;
          session.barDropTargetIndex = null;
          setDropZone("menu");
          setDragOverOverflowButton(false);
          setDragOverMenuDrawer(overDrawer);
          setMenuDropTargetId(tileHit.id);
          setBarDropTargetIndex(null);
        }
        return;
      }

      // ----- Sorgente: BARRA PRINCIPALE -----
      if (overOverflow || overDrawer) {
        session.dropZone = "menu";
        session.overOverflowButton = overOverflow;
        session.overMenuDrawer = overDrawer;
        session.barDropTargetIndex = null;
        if (overDrawer) {
          const tileHit = findMenuTileTarget(e.clientX, e.clientY, session.id);
          session.menuDropTargetId = tileHit.id;
          session.menuInsertAfter = tileHit.insertAfter;
          setMenuDropTargetId(tileHit.id);
        } else {
          session.menuDropTargetId = null;
          setMenuDropTargetId(null);
        }
        setDropZone("menu");
        setDragOverOverflowButton(overOverflow);
        setDragOverMenuDrawer(overDrawer);
        setBarDropTargetIndex(null);
        setDragOffsetX(Math.max(-420, Math.min(420, deltaX)));
        setDragOffsetY(Math.max(-16, Math.min(180, deltaY)));
        return;
      }

      session.dropZone = "bar";
      session.overOverflowButton = false;
      session.overMenuDrawer = false;
      session.menuDropTargetId = null;
      session.barDropTargetIndex = null;
      setDropZone("bar");
      setDragOverOverflowButton(false);
      setDragOverMenuDrawer(false);
      setMenuDropTargetId(null);
      setBarDropTargetIndex(null);
      setDragOffsetY(Math.max(-8, Math.min(28, deltaY * 0.45)));

      const currentPlugins = pluginsRef.current;
      const barVisible = currentPlugins.filter(
        (p) => getPluginPlacement(p) === "bar" && isVisibleRef.current(p)
      );
      const fromIdx = barVisible.findIndex((p) => p.id === session.id);
      if (fromIdx === -1) return;

      const draggedEl = iconButtonRefs.current[session.id];
      const baseCenterX = draggedEl
        ? draggedEl.getBoundingClientRect().left +
          draggedEl.getBoundingClientRect().width / 2 -
          dragOffsetXRef.current
        : session.startX;

      let targetIdx = fromIdx;
      for (let i = 0; i < barVisible.length; i++) {
        if (i === fromIdx) continue;
        const el = iconButtonRefs.current[barVisible[i].id];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const midX = rect.left + rect.width / 2;
        if (i < fromIdx && e.clientX < midX) {
          targetIdx = i;
          break;
        }
        if (i > fromIdx && e.clientX > midX) {
          targetIdx = i;
        }
      }

      if (targetIdx !== fromIdx) {
        const next = insertPluginInZoneAtIndex(
          currentPlugins,
          session.id,
          "bar",
          targetIdx,
          isVisibleRef.current
        );
        pluginsRef.current = next;
        session.didReorder = true;
        onSetPluginsRef.current(next);

        const targetPluginId = barVisible[targetIdx].id;
        const targetEl = iconButtonRefs.current[targetPluginId];
        if (targetEl) {
          const tRect = targetEl.getBoundingClientRect();
          const updatedOff = e.clientX - (tRect.left + tRect.width / 2);
          dragOffsetXRef.current = updatedOff;
          setDragOffsetX(updatedOff);
          return;
        }
      }

      const clampedOff = Math.max(-420, Math.min(420, e.clientX - baseCenterX));
      dragOffsetXRef.current = clampedOff;
      setDragOffsetX(clampedOff);
    };

    const handleWindowPointerUp = () => {
      const session = dragSessionRef.current;
      if (!session) return;

      if (session.activated) {
        suppressClickRef.current = true;
        if (suppressClickTimerRef.current !== null) {
          window.clearTimeout(suppressClickTimerRef.current);
        }
        suppressClickTimerRef.current = window.setTimeout(() => {
          suppressClickRef.current = false;
          suppressClickTimerRef.current = null;
        }, 70);

        const currentPlugins = pluginsRef.current;

        if (session.source === "bar" && session.dropZone === "menu") {
          let beforeId: PluginId | null = null;
          if (session.menuDropTargetId) {
            const visibleMenu = currentPlugins.filter(
              (p) => getPluginPlacement(p) === "menu" && isVisibleRef.current(p)
            );
            const hitIdx = visibleMenu.findIndex(
              (p) => p.id === session.menuDropTargetId
            );
            if (hitIdx !== -1) {
              if (session.menuInsertAfter) {
                beforeId = visibleMenu[hitIdx + 1]?.id ?? null;
              } else {
                beforeId = visibleMenu[hitIdx].id;
              }
            }
          }
          const next = movePluginToPlacement(
            currentPlugins,
            session.id,
            "menu",
            beforeId
          );
          pluginsRef.current = next;
          onSetPluginsRef.current(next);
          onSavePluginsRef.current(next);
          onDropIntoMenuRef.current?.();
        } else if (session.source === "menu" && session.dropZone === "bar") {
          const targetIdx = session.barDropTargetIndex ?? Number.MAX_SAFE_INTEGER;
          const next = insertPluginInZoneAtIndex(
            currentPlugins,
            session.id,
            "bar",
            targetIdx,
            isVisibleRef.current
          );
          pluginsRef.current = next;
          onSetPluginsRef.current(next);
          onSavePluginsRef.current(next);
          onDropOntoBarRef.current?.();
        } else if (session.source === "menu" && session.dropZone === "menu") {
          if (session.menuDropTargetId) {
            const visibleMenu = currentPlugins.filter(
              (p) => getPluginPlacement(p) === "menu" && isVisibleRef.current(p)
            );
            const hitIdx = visibleMenu.findIndex(
              (p) => p.id === session.menuDropTargetId
            );
            if (hitIdx !== -1) {
              const targetSlot = session.menuInsertAfter ? hitIdx + 1 : hitIdx;
              const fromIdx = visibleMenu.findIndex((p) => p.id === session.id);
              const adjusted =
                fromIdx !== -1 && fromIdx < targetSlot ? targetSlot - 1 : targetSlot;
              const next = insertPluginInZoneAtIndex(
                currentPlugins,
                session.id,
                "menu",
                adjusted,
                isVisibleRef.current
              );
              pluginsRef.current = next;
              onSetPluginsRef.current(next);
              onSavePluginsRef.current(next);
            }
          }
        } else if (session.didReorder) {
          onSavePluginsRef.current(pluginsRef.current);
        }
      }

      resetDrag();
    };

    window.addEventListener("pointermove", handleWindowPointerMove);
    window.addEventListener("pointerup", handleWindowPointerUp);
    window.addEventListener("pointercancel", handleWindowPointerUp);
    window.addEventListener("blur", resetDrag);

    return () => {
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
      window.removeEventListener("pointermove", handleWindowPointerMove);
      window.removeEventListener("pointerup", handleWindowPointerUp);
      window.removeEventListener("pointercancel", handleWindowPointerUp);
      window.removeEventListener("blur", resetDrag);
    };
  }, []);

  const registerIconButton = useCallback(
    (id: PluginId, el: HTMLButtonElement | null) => {
      iconButtonRefs.current[id] = el;
    },
    []
  );

  const registerMenuTile = useCallback(
    (id: PluginId, el: HTMLButtonElement | null) => {
      menuTileRefs.current[id] = el;
    },
    []
  );

  const registerOverflowButton = useCallback((el: HTMLButtonElement | null) => {
    overflowButtonRef.current = el;
  }, []);

  const registerIconsRow = useCallback((el: HTMLElement | null) => {
    iconsRowElRef.current = el;
  }, []);

  const registerMenuDrawer = useCallback((el: HTMLElement | null) => {
    menuDrawerElRef.current = el;
  }, []);

  const beginDragPointerDown = useCallback(
    (
      id: PluginId,
      clientX: number,
      clientY = 0,
      source: PluginPlacement = "bar"
    ) => {
      dragSessionRef.current = {
        id,
        source,
        startX: clientX,
        startY: clientY,
        activated: false,
        didReorder: false,
        dropZone: source,
        overOverflowButton: false,
        overMenuDrawer: false,
        menuDropTargetId: null,
        menuInsertAfter: false,
        barDropTargetIndex: null,
      };
    },
    []
  );

  const isDragActivated = useCallback(
    () => Boolean(dragSessionRef.current?.activated),
    []
  );

  const consumeSuppressedClick = useCallback(() => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return true;
    }
    return false;
  }, []);

  return {
    draggingPluginId,
    dragSource,
    dragOffsetX,
    dragOffsetY,
    pointerPos,
    dropZone,
    dragOverOverflowButton,
    dragOverMenuDrawer,
    menuDropTargetId,
    barDropTargetIndex,
    registerIconButton,
    registerMenuTile,
    registerOverflowButton,
    registerIconsRow,
    registerMenuDrawer,
    beginDragPointerDown,
    isDragActivated,
    consumeSuppressedClick,
  };
}
