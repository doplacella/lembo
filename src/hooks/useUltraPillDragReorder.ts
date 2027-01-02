import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  type UltraPillLayoutPref,
  type UltraSidePillId,
  type UltraSlotId,
  applyVisibleUltraPillReorder,
} from "../utils/ultraLayout";

interface DragSession {
  id: UltraSidePillId;
  startX: number;
  activated: boolean;
  didReorder: boolean;
}

interface UseUltraPillDragReorderOptions {
  slotElsRef: React.MutableRefObject<Partial<Record<UltraSlotId, HTMLElement | null>>>;
  hasCenter: boolean;
  leftIds: readonly UltraSidePillId[];
  rightIds: readonly UltraSidePillId[];
  customLayout?: UltraPillLayoutPref | null;
  includeExpandOnRight?: boolean;
  onPreviewLayout: (next: UltraPillLayoutPref) => void;
  onCommitLayout: (next: UltraPillLayoutPref) => void;
  onDragActivated?: () => void;
  disabled?: boolean;
}

const DRAG_ACTIVATION_PX = 5;
const SWAP_COOLDOWN_MS = 85;
const CLICK_SUPPRESS_MS = 90;

/**
 * Gestisce il trascinamento orizzontale delle pillole Ultra-compatte tramite
 * Pointer Events (riordino interno o spostamento attraverso i LED privacy centrali).
 */
export function useUltraPillDragReorder({
  slotElsRef,
  hasCenter,
  leftIds,
  rightIds,
  customLayout,
  includeExpandOnRight = true,
  onPreviewLayout,
  onCommitLayout,
  onDragActivated,
  disabled = false,
}: UseUltraPillDragReorderOptions) {
  const [draggingPillId, setDraggingPillId] = useState<UltraSidePillId | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState<number>(0);

  const hasCenterRef = useRef<boolean>(hasCenter);
  hasCenterRef.current = hasCenter;
  const leftRef = useRef<readonly UltraSidePillId[]>(leftIds);
  leftRef.current = leftIds;
  const rightRef = useRef<readonly UltraSidePillId[]>(rightIds);
  rightRef.current = rightIds;
  const customLayoutRef = useRef<UltraPillLayoutPref | null | undefined>(customLayout);
  customLayoutRef.current = customLayout;
  const includeExpandRef = useRef<boolean>(includeExpandOnRight);
  includeExpandRef.current = includeExpandOnRight;
  const onPreviewRef = useRef(onPreviewLayout);
  onPreviewRef.current = onPreviewLayout;
  const onCommitRef = useRef(onCommitLayout);
  onCommitRef.current = onCommitLayout;
  const onActivatedRef = useRef(onDragActivated);
  onActivatedRef.current = onDragActivated;
  const disabledRef = useRef<boolean>(disabled);
  disabledRef.current = disabled;

  const sessionRef = useRef<DragSession | null>(null);
  const dragOffsetXRef = useRef<number>(0);
  const lastPointerXRef = useRef<number>(0);
  const lastSwapAtRef = useRef<number>(0);
  const suppressClickRef = useRef<boolean>(false);
  const suppressTimerRef = useRef<number | null>(null);
  const lastDraftLayoutRef = useRef<UltraPillLayoutPref | null>(null);

  // Ri-ancora la pillola trascinata al puntatore subito dopo il re-render flex
  useLayoutEffect(() => {
    const session = sessionRef.current;
    if (!session || !session.activated) return;
    const el = slotElsRef.current[session.id];
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width <= 0) return;
    const baseCenter = r.left + r.width / 2 - dragOffsetXRef.current;
    const nextOff = Math.max(-180, Math.min(180, lastPointerXRef.current - baseCenter));
    if (Math.abs(nextOff - dragOffsetXRef.current) > 0.5) {
      dragOffsetXRef.current = nextOff;
      setDragOffsetX(nextOff);
    }
  }, [leftIds, rightIds, hasCenter, slotElsRef]);

  useEffect(() => {
    const resetDrag = () => {
      sessionRef.current = null;
      lastDraftLayoutRef.current = null;
      dragOffsetXRef.current = 0;
      setDraggingPillId(null);
      setDragOffsetX(0);
    };

    const handleMove = (e: PointerEvent) => {
      const session = sessionRef.current;
      if (!session) return;
      if (disabledRef.current || e.buttons === 0) {
        if (session.didReorder && lastDraftLayoutRef.current) {
          onCommitRef.current(lastDraftLayoutRef.current);
        }
        resetDrag();
        return;
      }

      lastPointerXRef.current = e.clientX;
      const dx = e.clientX - session.startX;
      if (!session.activated) {
        if (Math.abs(dx) < DRAG_ACTIVATION_PX) return;
        session.activated = true;
        onActivatedRef.current?.();
        setDraggingPillId(session.id);
      }

      const draggedEl = slotElsRef.current[session.id];
      const baseCenterX = draggedEl
        ? draggedEl.getBoundingClientRect().left +
          draggedEl.getBoundingClientRect().width / 2 -
          dragOffsetXRef.current
        : session.startX;
      const clampedOff = Math.max(-180, Math.min(180, e.clientX - baseCenterX));
      dragOffsetXRef.current = clampedOff;
      setDragOffsetX(clampedOff);

      const now = Date.now();
      if (now - lastSwapAtRef.current < SWAP_COOLDOWN_MS) return;

      const curLeft = leftRef.current;
      const curRight = rightRef.current;
      const activeIds: UltraSidePillId[] = [...curLeft, ...curRight];
      if (activeIds.length <= 1 && !hasCenterRef.current) return;

      type Token = { kind: "pill"; id: UltraSidePillId } | { kind: "privacy" };
      const fullTokens: Token[] = hasCenterRef.current
        ? [
            ...curLeft.map((id) => ({ kind: "pill" as const, id })),
            { kind: "privacy" as const },
            ...curRight.map((id) => ({ kind: "pill" as const, id })),
          ]
        : curLeft.map((id) => ({ kind: "pill" as const, id }));

      const withoutDragged = fullTokens.filter(
        (tok) => !(tok.kind === "pill" && tok.id === session.id)
      );

      let insertIdx = 0;
      for (const tok of withoutDragged) {
        const el =
          tok.kind === "privacy"
            ? slotElsRef.current.privacy
            : slotElsRef.current[tok.id];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0) continue;
        const midX = rect.left + rect.width / 2;
        if (e.clientX > midX) {
          insertIdx += 1;
        }
      }

      const candidateTokens: Token[] = [...withoutDragged];
      candidateTokens.splice(insertIdx, 0, { kind: "pill", id: session.id });

      let nextVisibleLeft: UltraSidePillId[] = [];
      let nextVisibleRight: UltraSidePillId[] = [];
      if (hasCenterRef.current) {
        const pIdx = candidateTokens.findIndex((tok) => tok.kind === "privacy");
        nextVisibleLeft = candidateTokens
          .slice(0, pIdx)
          .filter((tok): tok is { kind: "pill"; id: UltraSidePillId } => tok.kind === "pill")
          .map((tok) => tok.id);
        nextVisibleRight = candidateTokens
          .slice(pIdx + 1)
          .filter((tok): tok is { kind: "pill"; id: UltraSidePillId } => tok.kind === "pill")
          .map((tok) => tok.id);
      } else {
        nextVisibleLeft = candidateTokens
          .filter((tok): tok is { kind: "pill"; id: UltraSidePillId } => tok.kind === "pill")
          .map((tok) => tok.id);
        nextVisibleRight = [];
      }

      const sameLeft =
        nextVisibleLeft.length === curLeft.length &&
        nextVisibleLeft.every((id, i) => id === curLeft[i]);
      const sameRight =
        nextVisibleRight.length === curRight.length &&
        nextVisibleRight.every((id, i) => id === curRight[i]);
      if (sameLeft && sameRight) return;

      const nextLayout = applyVisibleUltraPillReorder(
        lastDraftLayoutRef.current ?? customLayoutRef.current,
        activeIds,
        includeExpandRef.current,
        nextVisibleLeft,
        nextVisibleRight
      );

      lastSwapAtRef.current = now;
      lastDraftLayoutRef.current = nextLayout;
      customLayoutRef.current = nextLayout;
      leftRef.current = nextVisibleLeft;
      rightRef.current = nextVisibleRight;
      session.didReorder = true;
      onPreviewRef.current(nextLayout);
    };

    const handleUp = () => {
      const session = sessionRef.current;
      if (!session) return;
      if (session.activated) {
        suppressClickRef.current = true;
        if (suppressTimerRef.current !== null) {
          window.clearTimeout(suppressTimerRef.current);
        }
        suppressTimerRef.current = window.setTimeout(() => {
          suppressClickRef.current = false;
          suppressTimerRef.current = null;
        }, CLICK_SUPPRESS_MS);
        if (session.didReorder && lastDraftLayoutRef.current) {
          onCommitRef.current(lastDraftLayoutRef.current);
        }
      }
      resetDrag();
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    window.addEventListener("blur", resetDrag);
    return () => {
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current);
        suppressTimerRef.current = null;
      }
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
      window.removeEventListener("blur", resetDrag);
    };
  }, [slotElsRef]);

  const beginPillDrag = useCallback(
    (id: UltraSidePillId, clientX: number) => {
      if (disabledRef.current) return;
      lastPointerXRef.current = clientX;
      lastDraftLayoutRef.current = null;
      sessionRef.current = {
        id,
        startX: clientX,
        activated: false,
        didReorder: false,
      };
    },
    []
  );

  const isPillDragActive = useCallback(
    () => Boolean(sessionRef.current?.activated),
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
    draggingPillId,
    dragOffsetX,
    beginPillDrag,
    isPillDragActive,
    consumeSuppressedClick,
  };
}
