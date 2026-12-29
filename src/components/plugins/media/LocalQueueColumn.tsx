import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "../../../i18n";
import { LocalMediaTrack } from "../../../types/plugins";
import {
  computeDragReorderIds,
  formatFileSizeCompact,
} from "../../../utils/localMediaCore";

interface TrackDragSession {
  id: string;
  startY: number;
  activated: boolean;
  didReorder: boolean;
  order: string[];
}

interface LocalQueueColumnProps {
  items: LocalMediaTrack[];
  activeTrackId: string | null;
  isDragOver?: boolean;
  errorMsg: string | null;
  noticeMsg: string | null;
  getCoverUrl: (track: LocalMediaTrack) => string | null;
  onPlayTrack: (id: string) => void;
  onReorderTracks: (orderedIds: string[]) => void;
  onRemoveTrack: (id: string) => void;
  onDismissNotice: () => void;
}

export const LocalQueueColumn: React.FC<LocalQueueColumnProps> = ({
  items,
  activeTrackId,
  isDragOver = false,
  errorMsg,
  noticeMsg,
  getCoverUrl,
  onPlayTrack,
  onReorderTracks,
  onRemoveTrack,
  onDismissNotice,
}) => {
  const { t } = useI18n();
  const bannerText = errorMsg || noticeMsg;
  const listRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragSessionRef = useRef<TrackDragSession | null>(null);
  const dragOffsetYRef = useRef<number>(0);
  const suppressClickRef = useRef<boolean>(false);
  const suppressClickTimerRef = useRef<number | null>(null);
  const itemsRef = useRef<LocalMediaTrack[]>(items);
  itemsRef.current = items;
  const onReorderTracksRef = useRef(onReorderTracks);
  onReorderTracksRef.current = onReorderTracks;

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOrder, setDragOrder] = useState<string[] | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState<number>(0);

  const resetDrag = useCallback(() => {
    dragSessionRef.current = null;
    dragOffsetYRef.current = 0;
    setDraggingId(null);
    setDragOrder(null);
    setDragOffsetY(0);
  }, []);

  // Se parte un drag-and-drop esterno di file da Windows, annulla un eventuale riordino locale
  useEffect(() => {
    if (isDragOver && dragSessionRef.current) {
      resetDrag();
    }
  }, [isDragOver, resetDrag]);

  // Riordino tramite Pointer Events (evita conflitti con dragDropEnabled: true su WebView2)
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session) return;

      if (e.buttons === 0) {
        resetDrag();
        return;
      }

      const deltaY = e.clientY - session.startY;
      if (!session.activated) {
        if (Math.abs(deltaY) < 5) return;
        session.activated = true;
        setDraggingId(session.id);
        setDragOrder(session.order);
      }

      // Auto-scroll verticale dolce quando il cursore si avvicina ai bordi della lista
      const listEl = listRef.current;
      if (listEl) {
        const listRect = listEl.getBoundingClientRect();
        if (e.clientY < listRect.top + 22 && listEl.scrollTop > 0) {
          listEl.scrollTop = Math.max(0, listEl.scrollTop - 8);
        } else if (
          e.clientY > listRect.bottom - 22 &&
          listEl.scrollTop + listEl.clientHeight < listEl.scrollHeight
        ) {
          listEl.scrollTop = Math.min(
            listEl.scrollHeight - listEl.clientHeight,
            listEl.scrollTop + 8
          );
        }
      }

      const currentOrder = session.order;
      const fromIdx = currentOrder.indexOf(session.id);
      if (fromIdx === -1) return;

      const draggedEl = rowRefs.current[session.id];
      const baseCenterY = draggedEl
        ? draggedEl.getBoundingClientRect().top +
          draggedEl.getBoundingClientRect().height / 2 -
          dragOffsetYRef.current
        : session.startY;

      let targetIdx = fromIdx;
      for (let i = 0; i < currentOrder.length; i++) {
        if (i === fromIdx) continue;
        const candidateEl = rowRefs.current[currentOrder[i]];
        if (!candidateEl) continue;
        const rect = candidateEl.getBoundingClientRect();
        const midY = rect.top + rect.height / 2;
        if (i < fromIdx && e.clientY < midY) {
          targetIdx = i;
          break;
        }
        if (i > fromIdx && e.clientY > midY) {
          targetIdx = i;
        }
      }

      if (targetIdx !== fromIdx) {
        const targetId = currentOrder[targetIdx];
        const targetEl = rowRefs.current[targetId];
        const targetRect = targetEl ? targetEl.getBoundingClientRect() : null;
        const nextOrder = computeDragReorderIds(
          currentOrder,
          session.id,
          targetId
        );
        if (nextOrder !== currentOrder) {
          session.order = nextOrder;
          session.didReorder = true;
          setDragOrder(nextOrder);

          if (targetRect) {
            const newSlotCenter = targetRect.top + targetRect.height / 2;
            const updatedOff = Math.max(
              -64,
              Math.min(64, e.clientY - newSlotCenter)
            );
            dragOffsetYRef.current = updatedOff;
            setDragOffsetY(updatedOff);
            return;
          }
        }
      }

      const clampedOff = Math.max(-64, Math.min(64, e.clientY - baseCenterY));
      dragOffsetYRef.current = clampedOff;
      setDragOffsetY(clampedOff);
    };

    const handlePointerUp = () => {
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
        }, 80);

        if (session.didReorder) {
          onReorderTracksRef.current(session.order);
        }
      }

      resetDrag();
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    window.addEventListener("blur", resetDrag);

    return () => {
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      window.removeEventListener("blur", resetDrag);
    };
  }, [resetDrag]);

  const beginRowDrag = useCallback(
    (trackId: string, e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || itemsRef.current.length <= 1) return;
      dragSessionRef.current = {
        id: trackId,
        startY: e.clientY,
        activated: false,
        didReorder: false,
        order: itemsRef.current.map((it) => it.id),
      };
    },
    []
  );

  const consumeSuppressedClick = useCallback(() => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return true;
    }
    return false;
  }, []);

  const displayedItems = useMemo(() => {
    if (!dragOrder || dragOrder.length === 0) return items;
    const byId = new Map(items.map((it) => [it.id, it]));
    const ordered: LocalMediaTrack[] = [];
    for (const id of dragOrder) {
      const found = byId.get(id);
      if (found) {
        ordered.push(found);
        byId.delete(id);
      }
    }
    for (const rest of byId.values()) {
      ordered.push(rest);
    }
    return ordered;
  }, [items, dragOrder]);

  return (
    <div
      className={`flex h-full min-h-0 min-w-0 flex-col gap-1.5 rounded-xl transition ${
        isDragOver
          ? "border-2 border-dashed border-sky-500/75 bg-sky-500/8 p-1.5"
          : ""
      }`}
    >
      {isDragOver && items.length > 0 && (
        <div className="mx-1 mt-1 shrink-0 rounded-lg bg-sky-500/15 px-2 py-1 text-center text-[10px] font-semibold text-sky-700 dark:text-sky-300">
          {t("queue.dropHere")}
        </div>
      )}

      {/* Lista tracce o stato vuoto con dropzone */}
      {items.length === 0 ? (
        <div
          className={`mx-1 my-1 flex min-h-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-3 text-center transition ${
            isDragOver
              ? "border-sky-500/75 bg-sky-500/10"
              : "border-black/15 bg-black/2 dark:border-white/15 dark:bg-white/3"
          }`}
        >
          <div className="text-[11px] font-semibold opacity-85">
            {isDragOver
              ? t("queue.dropToAdd")
              : t("queue.dragPrompt")}
          </div>
          <div className="text-[9.5px] leading-snug opacity-55">
            {t("queue.formatsHint")}
          </div>
        </div>
      ) : (
        <div
          ref={listRef}
          className="min-h-0 flex-1 space-y-1 overflow-y-auto py-1 pl-1 pr-1.5"
        >
          {displayedItems.map((track) => {
            const isSelected = track.id === activeTrackId;
            const isDraggingThis = track.id === draggingId;
            const coverUrl = getCoverUrl(track);
            const metaParts = [
              track.artist || "",
              track.ext.toUpperCase(),
              formatFileSizeCompact(track.sizeBytes),
            ].filter(Boolean);

            return (
              <div
                key={track.id}
                ref={(el) => {
                  rowRefs.current[track.id] = el;
                }}
                draggable={false}
                onPointerDown={(e) => beginRowDrag(track.id, e)}
                style={
                  isDraggingThis
                    ? {
                        transform: `translateY(${dragOffsetY}px) scale(1.01)`,
                        zIndex: 20,
                      }
                    : undefined
                }
                className={`group flex select-none items-center gap-1.5 rounded-xl px-1.5 py-1 ${
                  isDraggingThis
                    ? "relative shadow-md transition-none cursor-grabbing ring-1 ring-black/15 dark:ring-white/20"
                    : "transition"
                } ${
                  isSelected
                    ? "wdi-accent-soft wdi-accent-ring"
                    : isDraggingThis
                    ? "bg-white/90 dark:bg-zinc-800/90"
                    : "bg-black/3 hover:bg-black/7 dark:bg-white/4 dark:hover:bg-white/9"
                }`}
              >
                <button
                  type="button"
                  draggable={false}
                  onClick={() => {
                    if (consumeSuppressedClick()) return;
                    onPlayTrack(track.id);
                  }}
                  className={`flex min-w-0 flex-1 items-center gap-1.5 text-left ${
                    isDraggingThis ? "cursor-grabbing" : "cursor-pointer"
                  }`}
                  title={
                    items.length > 1
                      ? t("queue.playAndDragTitle", { title: track.title })
                      : t("queue.playTitle", { title: track.title })
                  }
                >
                  {coverUrl ? (
                    <img
                      src={coverUrl}
                      alt=""
                      draggable={false}
                      className="h-7 w-7 shrink-0 rounded-lg object-cover ring-1 ring-black/10 dark:ring-white/15"
                    />
                  ) : (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-black/8 text-[8.5px] font-bold uppercase opacity-75 dark:bg-white/10">
                      {track.ext.slice(0, 4)}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[10.5px] font-semibold leading-tight">
                      {track.title || track.fileName}
                    </div>
                    <div className="mt-0.5 truncate text-[9px] leading-tight opacity-60">
                      {metaParts.join(" · ")}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveTrack(track.id);
                  }}
                  aria-label={t("queue.removeAria")}
                  title={t("queue.removeAria")}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-zinc-500 opacity-60 transition hover:bg-black/8 hover:text-zinc-800 hover:opacity-100 dark:text-zinc-400 dark:hover:bg-white/12 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <svg
                    aria-hidden="true"
                    className="h-3 w-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    viewBox="0 0 24 24"
                  >
                    <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6" />
                  </svg>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Banner errori o avvisi */}
      {bannerText && (
        <div
          className={`mx-1 mb-1 flex shrink-0 items-center justify-between gap-1.5 rounded-xl border px-2 py-1 text-[9.5px] font-medium leading-snug ${
            errorMsg
              ? "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300"
              : "border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-300"
          }`}
        >
          <span className="min-w-0 flex-1 truncate" title={bannerText}>
            {bannerText}
          </span>
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label={t("queue.dismissNoticeAria")}
            className="shrink-0 rounded px-0.5 py-0.5 text-[9.5px] opacity-70 hover:opacity-100 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
};
