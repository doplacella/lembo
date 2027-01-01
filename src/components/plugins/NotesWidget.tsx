import React, { useState } from "react";
import { type TranslationKey, useI18n } from "../../i18n";
import { NoteTag, NotesPreferences, NotesStatePayload } from "../../types/plugins";
import {
  CardGearButton,
  DEFAULT_NOTES_CARD_PREFS,
  type NotesCardPrefs,
} from "./utility/utilityCardTypes";

const TAG_LABEL_KEYS: Record<Exclude<NoteTag, "none">, TranslationKey> = {
  lavoro: "notes.tag.work",
  personale: "notes.tag.personal",
  urgente: "notes.tag.urgent",
};

const TAG_META: Record<NoteTag, { label: string; dot: string; badge: string }> = {
  none: { label: "—", dot: "bg-zinc-400/50", badge: "" },
  lavoro: {
    label: "Lavoro",
    dot: "bg-sky-500",
    badge: "bg-sky-500/18 text-sky-700 dark:text-sky-300",
  },
  personale: {
    label: "Personale",
    dot: "bg-emerald-500",
    badge: "bg-emerald-500/18 text-emerald-700 dark:text-emerald-300",
  },
  urgente: {
    label: "Urgente",
    dot: "bg-rose-500",
    badge: "bg-rose-500/18 text-rose-700 dark:text-rose-300",
  },
};

const TAG_CYCLE: NoteTag[] = ["none", "lavoro", "personale", "urgente"];

interface NotesExpandedCardProps {
  notes: NotesStatePayload;
  prefs: NotesPreferences;
  onAddItem: (text: string, isTodo: boolean, tag?: NoteTag) => void;
  onToggleDone: (id: string) => void;
  onTogglePin: (id: string) => void;
  onSetItemTag?: (id: string, tag: NoteTag) => void;
  onDeleteItem: (id: string) => void;
  onClearCompleted: () => void;
  compact?: boolean;
  colSpan?: number;
  rowSpan?: number;
  cardPrefs?: NotesCardPrefs;
  editMode?: boolean;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}

export const NotesExpandedCard: React.FC<NotesExpandedCardProps> = ({
  notes,
  prefs,
  onAddItem,
  onToggleDone,
  onTogglePin,
  onSetItemTag,
  onDeleteItem,
  onClearCompleted,
  compact = false,
  colSpan,
  rowSpan,
  cardPrefs = DEFAULT_NOTES_CARD_PREFS,
  editMode = false,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const [draft, setDraft] = useState("");
  const [isTodo, setIsTodo] = useState<boolean>(prefs.defaultIsTodo);
  const [newTag, setNewTag] = useState<NoteTag>(cardPrefs.defaultTag);

  React.useEffect(() => {
    setNewTag(cardPrefs.defaultTag);
  }, [cardPrefs.defaultTag]);

  React.useEffect(() => {
    setIsTodo(prefs.defaultIsTodo);
  }, [prefs.defaultIsTodo]);
  const [tagFilter, setTagFilter] = useState<"all" | NoteTag>("all");
  const [quickOpen, setQuickOpen] = useState<boolean>(false);
  const [copiedList, setCopiedList] = useState(false);

  const baseItems = prefs.showCompleted
    ? notes.items
    : notes.items.filter((i) => !i.done);

  const visibleItems =
    tagFilter === "all"
      ? baseItems
      : baseItems.filter((i) => (i.tag ?? "none") === tagFilter);

  const pendingTodosCount = notes.items.filter((i) => i.isTodo && !i.done).length;
  const completedCount = notes.items.filter((i) => i.done).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onAddItem(draft.trim(), isTodo, newTag);
    setDraft("");
  };

  const handleCopyList = () => {
    if (visibleItems.length === 0) return;
    const text = visibleItems
      .map((i) => {
        const prefix = i.isTodo ? (i.done ? "[x] " : "[ ] ") : "- ";
        const tagPart = i.tag && i.tag !== "none" ? ` [${t(TAG_LABEL_KEYS[i.tag])}]` : "";
        return `${prefix}${i.text}${tagPart}`;
      })
      .join("\n");
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedList(true);
    window.setTimeout(() => setCopiedList(false), 1500);
  };

  const cycleTag = (cur: NoteTag): NoteTag => {
    const idx = TAG_CYCLE.indexOf(cur);
    return TAG_CYCLE[(idx + 1) % TAG_CYCLE.length];
  };

  if (colSpan === 1 && rowSpan === 1) {
    return (
      <div
        ref={rootRef}
        className="group/notes relative flex h-full min-h-0 w-full flex-col justify-between p-1.5"
      >
        {!editMode && onOpenSettings && (
          <CardGearButton
            title={t("notesPopover.title")}
            hoverGroupClass="group-hover/notes:opacity-100"
            onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
          />
        )}
        <div className={`flex items-center justify-between gap-1 ${onOpenSettings ? "pr-4" : ""}`}>
          <span className="truncate text-[9.5px] font-extrabold leading-none">{t("notes.titleShort")}</span>
          <span className="shrink-0 rounded bg-amber-400/20 px-1 py-px text-[8px] font-bold tabular-nums text-amber-300">
            {pendingTodosCount}
          </span>
        </div>

        <div className="my-1 min-h-0 flex-1 space-y-0.5 overflow-hidden">
          {visibleItems.slice(0, 2).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.isTodo) onToggleDone(item.id);
              }}
              className="flex w-full items-center gap-1 rounded px-0.5 py-px text-left text-[8px] leading-tight hover:bg-black/6 dark:hover:bg-white/8 cursor-pointer"
            >
              <span className="shrink-0 opacity-75">
                {item.isTodo ? (item.done ? "☑" : "☐") : "•"}
              </span>
              <span className={`truncate ${item.done ? "line-through opacity-50" : ""}`}>
                {item.text}
              </span>
            </button>
          ))}
        </div>

        {quickOpen ? (
          <form
            onSubmit={(e) => {
              handleSubmit(e);
              setQuickOpen(false);
            }}
            className="flex items-center gap-0.5"
          >
            <input
              type="text"
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t("notes.newNotePlaceholder")}
              className="min-w-0 flex-1 rounded bg-black/8 px-1 py-0.5 text-[8.5px] outline-none dark:bg-white/10"
            />
            <button
              type="submit"
              className="rounded bg-amber-400/25 px-1 py-0.5 text-[8.5px] font-bold text-amber-300 cursor-pointer"
            >
              +
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            className="w-full rounded-md bg-amber-400/18 py-0.5 text-[8px] font-bold text-amber-700 transition hover:bg-amber-400/28 dark:text-amber-300 cursor-pointer"
          >
            {t("notes.quickAddBtn")}
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      onClick={(e) => e.stopPropagation()}
      className={`group/notes relative flex h-full min-h-0 min-w-0 flex-col ${compact ? "p-1.5" : "p-2"}`}
    >
      {!editMode && onOpenSettings && (
        <CardGearButton
          title={t("notesPopover.title")}
          hoverGroupClass="group-hover/notes:opacity-100"
          onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
        />
      )}
      {(pendingTodosCount > 0 || visibleItems.length > 0 || completedCount > 0) && (
        <div className={`flex items-center justify-between gap-1.5 ${onOpenSettings ? "pr-5" : ""}`}>
          <div className="flex items-center gap-1.5 min-w-0">
            {pendingTodosCount > 0 && (
              <span
                title={t("notes.pendingTodosTitle", { count: pendingTodosCount })}
                className="shrink-0 rounded wdi-accent-chip px-1.5 py-0.2 text-[10px] font-bold tabular-nums"
              >
                {pendingTodosCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {visibleItems.length > 0 && (
              <button
                type="button"
                onClick={handleCopyList}
                title={t("notes.copyListTitle")}
                className="rounded-lg bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold opacity-80 transition hover:opacity-100 dark:bg-white/10 cursor-pointer"
              >
                {copiedList ? t("notes.copied") : t("notes.copy")}
              </button>
            )}
            {completedCount > 0 && (
              <button
                type="button"
                onClick={onClearCompleted}
                className="rounded-lg px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 opacity-80 transition hover:bg-rose-500/15 hover:opacity-100 dark:text-rose-400 cursor-pointer"
              >
                {t("notes.clearCompletedCount", { count: completedCount })}
              </button>
            )}
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className={`${
          pendingTodosCount > 0 || visibleItems.length > 0 || completedCount > 0
            ? "mt-1.5"
            : ""
        } flex items-center gap-1`}
      >
        <button
          type="button"
          onClick={() => setIsTodo((v) => !v)}
          title={
            isTodo
              ? t("notes.modeTodoTitle")
              : t("notes.modeNoteTitle")
          }
          className={`wdi-accent-chip wdi-accent-chip-hover flex shrink-0 items-center justify-center rounded-lg text-[10px] font-bold transition cursor-pointer ${compact ? "h-5 w-5" : "h-6 w-6"}`}
        >
          {isTodo ? "☑" : "✎"}
        </button>
        {!compact && (
          <button
            type="button"
            onClick={() => setNewTag((cur) => cycleTag(cur))}
            title={t("notes.tagCycleTitle", { tag: newTag === "none" ? t("notes.tag.none") : t(TAG_LABEL_KEYS[newTag]) })}
            className="flex h-6 w-5 shrink-0 items-center justify-center rounded-lg bg-black/5 transition hover:bg-black/10 dark:bg-white/8 dark:hover:bg-white/14 cursor-pointer"
          >
            <span className={`h-2 w-2 rounded-full ${TAG_META[newTag].dot}`} />
          </button>
        )}
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={isTodo ? t("notes.newTodoPlaceholder") : t("notes.newNotePlaceholder")}
          className={`w-full min-w-0 rounded-lg border border-transparent wdi-accent-border-focus bg-black/5 outline-none placeholder:opacity-80 dark:bg-white/8 ${compact ? "px-1 py-0.5 text-[9.5px]" : "px-1.5 py-0.5 text-[10.5px]"}`}
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className={`shrink-0 rounded-lg wdi-accent-solid font-bold shadow-sm transition disabled:opacity-35 cursor-pointer ${compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-1 text-[11px]"}`}
        >
          +
        </button>
      </form>

      {!compact && cardPrefs.showTagFilter && notes.items.some((i) => i.tag && i.tag !== "none") && (
        <div className="mt-1 flex flex-wrap items-center gap-1">
          {(["all", "lavoro", "personale", "urgente"] as const).map((tf) => {
            const active = tagFilter === tf;
            return (
              <button
                key={tf}
                type="button"
                onClick={() => setTagFilter(tf)}
                className={`rounded px-1.5 py-0.2 text-[10px] font-bold transition cursor-pointer ${
                  active
                    ? "wdi-accent-solid"
                    : "bg-black/5 opacity-75 hover:opacity-100 dark:bg-white/10"
                }`}
              >
                {tf === "all" ? t("notes.filterAll") : t(TAG_LABEL_KEYS[tf])}
              </button>
            );
          })}
        </div>
      )}

      {visibleItems.length === 0 ? (
        <div className="my-2 flex flex-1 flex-col items-center justify-center rounded-xl bg-black/3 px-3 py-3.5 text-center dark:bg-white/4">
          <div className="text-[11px] font-semibold opacity-80">
            {tagFilter === "all" ? t("notes.emptyAll") : t("notes.emptyFiltered")}
          </div>
          <div className="mt-0.5 text-[10px] opacity-75">
            {t("notes.emptyHint")}
          </div>
        </div>
      ) : (
        <div className="mt-1.5 min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
          {visibleItems.map((item) => {
            const itemTag: NoteTag = item.tag ?? "none";
            return (
              <div
                key={item.id}
                className={`group flex items-start justify-between gap-1 rounded-xl px-1.5 py-1 transition ${
                  item.pinned
                    ? "wdi-accent-soft"
                    : "bg-black/3 hover:bg-black/6 dark:bg-white/4 dark:hover:bg-white/8"
                }`}
              >
                <div
                  onClick={() => {
                    if (item.isTodo) onToggleDone(item.id);
                  }}
                  className={`flex items-start gap-1.5 min-w-0 flex-1 ${
                    item.isTodo ? "cursor-pointer" : ""
                  }`}
                >
                  {item.isTodo ? (
                    <span
                      className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border text-[10px] font-bold transition ${
                        item.done
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "wdi-accent-border-strong"
                      }`}
                    >
                      {item.done ? "✓" : ""}
                    </span>
                  ) : (
                    <span className="mt-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full wdi-accent-bg" />
                  )}

                  <div className="min-w-0 flex-1">
                    <div
                      className={`wrap-break-word text-[10px] font-medium leading-snug ${
                        item.done ? "line-through opacity-50" : ""
                      }`}
                    >
                      {item.text}
                    </div>
                    {!compact && (
                      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] opacity-75">
                        {item.pinned && (
                          <span className="font-bold wdi-accent-text">
                            {t("notes.pinnedBadge")}
                          </span>
                        )}
                        {itemTag !== "none" && (
                          <span className={`rounded px-1 font-bold ${TAG_META[itemTag].badge}`}>
                            {t(TAG_LABEL_KEYS[itemTag])}
                          </span>
                        )}
                        {cardPrefs.showTimestamps && <span>{item.timeLabel}</span>}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  {!compact && onSetItemTag && (
                    <button
                      type="button"
                      onClick={() => onSetItemTag(item.id, cycleTag(itemTag))}
                      title={t("notes.changeTagTitle")}
                      className="rounded p-1 opacity-70 transition hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <span className={`block h-2 w-2 rounded-full ${TAG_META[itemTag].dot}`} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onTogglePin(item.id)}
                    title={item.pinned ? t("notes.unpinTitle") : t("notes.pinTitle")}
                    className={`rounded p-1 transition cursor-pointer ${
                      item.pinned
                        ? "wdi-accent-text opacity-100"
                        : "opacity-65 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10"
                    }`}
                  >
                    <svg
                      className="h-3 w-3"
                      fill={item.pinned ? "currentColor" : "none"}
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 17v5M9 3h6l-1 7 3 3v2H7v-2l3-3-1-7z"
                      />
                    </svg>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.id)}
                    title={t("notes.deleteTitle")}
                    className="rounded p-1 text-rose-500 opacity-65 transition hover:bg-rose-500/15 hover:opacity-100 cursor-pointer"
                  >
                    <svg
                      className="h-3 w-3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M18 6L6 18M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
