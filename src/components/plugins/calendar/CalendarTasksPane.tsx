import React, { useMemo, useState } from "react";
import { useI18n } from "../../../i18n";
import { GlassSelect } from "../../ui/GlassSelect";
import type {
  CreateGoogleTaskInput,
  GoogleTaskItem,
  GoogleWorkspacePayload,
  UpdateGoogleTaskInput,
} from "../../../types/plugins";

export interface CalendarTasksPaneProps {
  google: GoogleWorkspacePayload;
  selectedIso: string;
  todayIso: string;
  isExpandedView?: boolean;
  onConnect: () => void;
  onOpenUrl: (url: string | null) => void;
  onCreateTask?: (input: CreateGoogleTaskInput) => Promise<GoogleTaskItem>;
  onUpdateTask?: (input: UpdateGoogleTaskInput) => Promise<GoogleTaskItem>;
  onDeleteTask?: (taskId: string, taskListId?: string | null) => Promise<void>;
}

function formatDueShort(iso: string, locale: "it" | "en"): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "it-IT", {
    day: "numeric",
    month: "short",
  }).format(dt);
}

export const CalendarTasksPane: React.FC<CalendarTasksPaneProps> = ({
  google,
  selectedIso,
  todayIso,
  isExpandedView = false,
  onConnect,
  onOpenUrl,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
}) => {
  const { locale, t } = useI18n();
  const taskLists = google.taskLists ?? [];
  const allTasks = google.tasks ?? [];

  const [selectedListId, setSelectedListId] = useState<string>("all");
  const [showCompleted, setShowCompleted] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>("");
  const [newDueIso, setNewDueIso] = useState<string>("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const visibleTasks = useMemo(() => {
    return allTasks.filter((item) => {
      if (!showCompleted && item.completed) return false;
      if (selectedListId !== "all" && item.taskListId !== selectedListId) {
        return false;
      }
      return true;
    });
  }, [allTasks, selectedListId, showCompleted]);

  const completedCount = useMemo(
    () =>
      allTasks.filter(
        (item) =>
          item.completed &&
          (selectedListId === "all" || item.taskListId === selectedListId)
      ).length,
    [allTasks, selectedListId]
  );

  const targetCreateListId =
    selectedListId !== "all"
      ? selectedListId
      : taskLists[0]?.id ?? "@default";

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateTask || !newTitle.trim() || creating) return;
    try {
      setCreating(true);
      setErrorMsg(null);
      await onCreateTask({
        taskListId: targetCreateListId,
        title: newTitle.trim(),
        dueIso: newDueIso || null,
      });
      setNewTitle("");
      setNewDueIso("");
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (item: GoogleTaskItem) => {
    if (!onUpdateTask || busyId) return;
    try {
      setBusyId(item.id);
      setErrorMsg(null);
      await onUpdateTask({
        taskListId: item.taskListId,
        taskId: item.id,
        completed: !item.completed,
      });
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: GoogleTaskItem) => {
    if (!onDeleteTask || busyId) return;
    try {
      setBusyId(item.id);
      setErrorMsg(null);
      await onDeleteTask(item.id, item.taskListId);
      setConfirmDeleteId(null);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusyId(null);
    }
  };

  if (google.hasTasksAccess === false) {
    return (
      <div className="my-auto flex flex-col items-center justify-center rounded-xl border border-dashed border-amber-500/40 bg-amber-500/8 px-3 py-4 text-center">
        <div className="text-[10.5px] font-bold text-amber-800 dark:text-amber-300">
          {t("calendar.tasks.scopeTitle")}
        </div>
        <div className="mt-1 wrap-break-word text-[10px] leading-snug opacity-80">
          {google.tasksError || t("calendar.tasks.scopeHint")}
        </div>
        <button
          type="button"
          onClick={onConnect}
          disabled={google.authInProgress}
          className="mt-2.5 rounded-lg bg-amber-500 px-2.5 py-1 text-[10px] font-bold text-zinc-950 shadow-2xs transition hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
        >
          {google.authInProgress
            ? t("drive.browserWait")
            : t("contacts.reconnectGoogle")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {taskLists.length > 1 && (
        <div className="flex items-center gap-1.5">
          <GlassSelect
            value={selectedListId}
            onChange={setSelectedListId}
            options={[
              { value: "all", label: t("calendar.tasks.allLists") },
              ...taskLists.map((l) => ({ value: l.id, label: l.title })),
            ]}
            ariaLabel={t("calendar.tasks.listAria")}
            size="xs"
            className="min-w-0 flex-1"
          />
        </div>
      )}

      {onCreateTask && (
        <form onSubmit={handleAdd} className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={t("calendar.tasks.addPh")}
              aria-label={t("calendar.tasks.addAria")}
              className="min-w-0 flex-1 rounded-lg border border-black/10 bg-black/3 px-2.5 py-1.5 text-[10.5px] font-medium outline-none transition placeholder:opacity-75 focus:bg-white wdi-accent-border-focus dark:border-white/15 dark:bg-white/5 dark:focus:bg-zinc-950"
            />
            <button
              type="submit"
              disabled={!newTitle.trim() || creating}
              aria-label={t("calendar.tasks.addBtnAria")}
              className="wdi-accent-solid flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[13px] font-bold shadow-2xs transition disabled:opacity-40 cursor-pointer"
            >
              +
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={newDueIso}
              onChange={(e) => setNewDueIso(e.target.value)}
              aria-label={t("calendar.tasks.dueAria")}
              className="min-w-0 flex-1 rounded-lg border border-black/10 bg-black/3 px-2 py-1 text-[10px] font-medium outline-none dark:border-white/15 dark:bg-white/5"
            />
            <button
              type="button"
              onClick={() => setNewDueIso(selectedIso)}
              title={t("calendar.tasks.useSelectedDateTitle")}
              className="shrink-0 rounded-lg bg-black/5 px-2 py-1 text-[10px] font-semibold opacity-75 transition hover:opacity-100 dark:bg-white/10 cursor-pointer"
            >
              {selectedIso === todayIso
                ? t("calendar.today")
                : formatDueShort(selectedIso, locale)}
            </button>
            {newDueIso && (
              <button
                type="button"
                onClick={() => setNewDueIso("")}
                aria-label={t("calendar.tasks.clearDueAria")}
                className="shrink-0 rounded-lg px-1.5 py-1 text-[10px] font-bold opacity-60 transition hover:opacity-100 cursor-pointer"
              >
                ×
              </button>
            )}
          </div>
        </form>
      )}

      {(errorMsg || google.tasksError) && (
        <div className="line-clamp-2 rounded-lg bg-rose-500/12 px-2 py-1 text-[10px] font-medium text-rose-600 dark:text-rose-300">
          {errorMsg || google.tasksError}
        </div>
      )}

      {visibleTasks.length === 0 ? (
        <div className="flex min-h-24 flex-1 flex-col items-center justify-center rounded-xl bg-black/3 px-3 py-3 text-center text-[10.5px] opacity-65 dark:bg-white/4">
          {t("calendar.tasks.empty")}
        </div>
      ) : (
        <div
          className={`${
            isExpandedView ? "max-h-[260px]" : "max-h-36"
          } space-y-1 overflow-y-auto pr-0.5`}
        >
          {visibleTasks.map((item) => {
            const isOverdue =
              !item.completed && Boolean(item.dueIso && item.dueIso < todayIso);
            const isDueToday =
              !item.completed && Boolean(item.dueIso && item.dueIso === todayIso);
            return (
              <div
                key={item.id}
                className={`group flex items-start gap-2 rounded-lg px-1.5 py-1.5 transition wdi-accent-row-hover ${
                  item.completed ? "opacity-55" : ""
                }`}
              >
                <button
                  type="button"
                  disabled={busyId === item.id || !onUpdateTask}
                  onClick={() => handleToggle(item)}
                  aria-label={
                    item.completed
                      ? t("calendar.tasks.markOpenAria")
                      : t("calendar.tasks.markDoneAria")
                  }
                  className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border transition cursor-pointer disabled:opacity-40 ${
                    item.completed
                      ? "wdi-accent-solid border-transparent text-[9px]"
                      : "border-zinc-400/75 hover:border-current dark:border-white/35"
                  }`}
                >
                  {item.completed ? "✓" : ""}
                </button>
                <div className="min-w-0 flex-1">
                  <div
                    title={item.notes || item.title}
                    className={`truncate text-[11px] font-semibold leading-tight ${
                      item.completed ? "line-through opacity-75" : ""
                    }`}
                  >
                    {item.title}
                  </div>
                  {(item.dueIso || taskLists.length > 1) && (
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[9.5px] font-medium">
                      {item.dueIso && (
                        <span
                          className={
                            isOverdue
                              ? "font-bold text-rose-500"
                              : isDueToday
                              ? "font-bold wdi-accent-text"
                              : "opacity-65"
                          }
                        >
                          {isDueToday
                            ? t("calendar.today")
                            : formatDueShort(item.dueIso, locale)}
                        </span>
                      )}
                      {taskLists.length > 1 && selectedListId === "all" && (
                        <span className="truncate opacity-55">
                          {item.taskListTitle}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  {item.webViewLink && (
                    <button
                      type="button"
                      onClick={() => onOpenUrl(item.webViewLink ?? null)}
                      title={t("calendar.tasks.openWebTitle")}
                      className="rounded px-1 py-0.5 text-[10px] opacity-0 transition hover:bg-black/8 group-hover:opacity-80 hover:opacity-100! dark:hover:bg-white/10 cursor-pointer"
                    >
                      ↗
                    </button>
                  )}
                  {onDeleteTask &&
                    (confirmDeleteId === item.id ? (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleDelete(item)}
                        title={t("calendar.confirmDeleteTitle")}
                        className="rounded bg-rose-500 px-1 py-0.5 text-[9.5px] font-bold text-white cursor-pointer"
                      >
                        OK
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        title={t("calendar.tasks.deleteTitle")}
                        className="rounded px-1 py-0.5 text-[10px] font-bold text-rose-500 opacity-0 transition hover:bg-rose-500/20 group-hover:opacity-85 hover:opacity-100! cursor-pointer"
                      >
                        ×
                      </button>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {completedCount > 0 && (
        <div className="flex justify-end pt-0.5">
          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            className="text-[10px] font-semibold opacity-65 transition hover:opacity-100 cursor-pointer"
          >
            {showCompleted
              ? t("calendar.tasks.hideCompleted")
              : t("calendar.tasks.showCompleted", { count: completedCount })}
          </button>
        </div>
      )}
    </div>
  );
};
