import React from "react";
import { EtchedDivider } from "../../ui/EtchedDivider";
import { useI18n } from "../../../i18n";
import { ToggleSwitch } from "../shared";
import type { SettingsSectionsContext } from "../context";

{/* 9. WIDGET: NOTE RAPIDE / TO-DO */}
export const FocusSettingsSection: React.FC<{ ctx: SettingsSectionsContext }> = ({ ctx }) => {
  const { t } = useI18n();
  const {
    activeSection,
    selectedPluginObj,
    notes,
    notesPrefs,
    updateNotesPrefs,
    newNoteDraft,
    setNewNoteDraft,
    newNoteIsTodo,
    setNewNoteIsTodo,
    addNoteItem,
    toggleNoteDone,
    toggleNotePin,
    deleteNoteItem,
    clearCompletedNotes,
    pomodoroPrefs,
    updatePomodoroPrefs,
  } = ctx;

  if (activeSection !== "notes" || !selectedPluginObj) return null;

  const dialClickEnabled = pomodoroPrefs.dialClickEnabled ?? true;

  return (
    <div className="w-full space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold">{t("plugins.notes")}</h1>
        </div>
      </div>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_2px_minmax(0,1fr)] md:items-stretch">
          <div>
            <div className="mb-1.5 text-xs font-semibold">
              {t("settings.focus.defaultModeTitle")}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: true, label: t("settings.focus.modeTodoLong") },
                { id: false, label: t("settings.focus.modeNoteLong") },
              ].map((opt) => (
                <button
                  key={String(opt.id)}
                  type="button"
                  onClick={() => {
                    setNewNoteIsTodo(opt.id);
                    updateNotesPrefs({ defaultIsTodo: opt.id });
                  }}
                  className={`rounded-xl py-1.5 text-xs font-semibold transition cursor-pointer ${
                    notesPrefs.defaultIsTodo === opt.id
                      ? "wdi-accent-solid shadow-sm"
                      : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <EtchedDivider orientation="vertical" className="hidden md:block" />

          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold">
                {t("settings.focus.showCompletedTitle")}
              </div>
              <div className="text-[11px] opacity-60">
                {t("settings.focus.showCompletedDesc")}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                updateNotesPrefs({
                  showCompleted: !notesPrefs.showCompleted,
                })
              }
              className="cursor-pointer"
            >
              <ToggleSwitch checked={notesPrefs.showCompleted} />
            </button>
          </div>
        </div>

        {/* Aggiungi nota o attività */}
        <EtchedDivider />
        <form
 onSubmit={(e) => {
 e.preventDefault();
 if (!newNoteDraft.trim()) return;
 addNoteItem(newNoteDraft.trim(), newNoteIsTodo);
 setNewNoteDraft("");
 }}
 className="flex gap-2 pt-3"
 >
          <button
            type="button"
            onClick={() => setNewNoteIsTodo((v) => !v)}
            className="shrink-0 rounded-xl border wdi-accent-tile border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer"
          >
            {newNoteIsTodo ? t("settings.focus.modeTodoShort") : t("settings.focus.modeNoteShort")}
          </button>
          <input
            type="text"
            value={newNoteDraft}
            onChange={(e) => setNewNoteDraft(e.target.value)}
            placeholder={t("settings.focus.inputPlaceholder")}
            className="w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs outline-none wdi-accent-border-focus dark:border-zinc-700 dark:bg-zinc-950"
          />
          <button
            type="submit"
            disabled={!newNoteDraft.trim()}
            className="shrink-0 rounded-xl wdi-accent-solid px-3.5 py-1.5 text-xs font-bold transition disabled:opacity-40 cursor-pointer"
          >
            {t("settings.focus.addBtn")}
          </button>
        </form>
      </section>

      {/* Elenco completo note */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-end">
          {notes.items.some((i) => i.done) && (
            <button
              type="button"
              onClick={clearCompletedNotes}
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400 cursor-pointer"
            >
              {t("settings.focus.clearCompleted")}
            </button>
          )}
        </div>

        {notes.items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 p-4 text-center text-xs opacity-65 dark:border-zinc-700">
            {t("settings.focus.emptyList")}
          </div>
        ) : (
          <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
            {notes.items.map((item) => (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                  item.pinned
                    ? "wdi-accent-border-strong wdi-accent-soft"
                    : "border-zinc-200/80 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/50"
                }`}
              >
                <div
                  onClick={() => {
                    if (item.isTodo) toggleNoteDone(item.id);
                  }}
                  className={`flex items-center gap-2.5 min-w-0 flex-1 ${
                    item.isTodo ? "cursor-pointer" : ""
                  }`}
                >
                  {item.isTodo ? (
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold ${
                        item.done
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-zinc-400"
                      }`}
                    >
                      {item.done ? "✓" : ""}
                    </span>
                  ) : (
                    <span className="h-2 w-2 shrink-0 rounded-full wdi-accent-bg" />
                  )}

                  <div className="min-w-0 flex-1">
                    <div
                      className={`truncate text-xs font-medium ${
                        item.done ? "line-through opacity-50" : ""
                      }`}
                    >
                      {item.text}
                    </div>
                    <div className="text-[10px] opacity-60">
                      {item.isTodo ? t("settings.focus.tagTodo") : t("settings.focus.tagNote")} · {item.timeLabel}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleNotePin(item.id)}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      item.pinned
                        ? "wdi-accent-tile border"
                        : "border-zinc-200 bg-white opacity-75 hover:opacity-100 dark:border-zinc-700 dark:bg-zinc-800"
                    }`}
                  >
                    {item.pinned ? t("settings.focus.pinned") : t("settings.focus.pin")}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNoteItem(item.id)}
                    className="rounded-lg border border-rose-500/25 px-2 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-500/15 dark:text-rose-400 cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">{t("settings.focus.pomodoroHeading")}</h2>
        <div>
          <div className="mb-2 text-xs font-semibold">
            {t("settings.focus.focusDuration")}
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {[5, 10, 15, 25, 45, 60].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() =>
                  updatePomodoroPrefs({ focusMinutes: mins })
                }
                className={`rounded-xl py-2 text-xs font-semibold tabular-nums transition cursor-pointer ${
                  pomodoroPrefs.focusMinutes === mins
                    ? "bg-[#b45309] text-white shadow-sm"
                    : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                }`}
              >
                {mins} min
              </button>
            ))}
          </div>
        </div>

        <EtchedDivider />
        <div className="grid grid-cols-2 gap-4 pt-3">
          <div>
            <div className="mb-2 text-xs font-semibold">{t("settings.focus.shortBreak")}</div>
            <div className="grid grid-cols-2 gap-1.5">
              {[5, 10].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() =>
                    updatePomodoroPrefs({ shortBreakMinutes: mins })
                  }
                  className={`rounded-xl py-1.5 text-xs font-semibold transition cursor-pointer ${
                    pomodoroPrefs.shortBreakMinutes === mins
                      ? "bg-[#b45309] text-white shadow-sm"
                      : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold">{t("settings.focus.longBreak")}</div>
            <div className="grid grid-cols-3 gap-1.5">
              {[15, 20, 30].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() =>
                    updatePomodoroPrefs({ longBreakMinutes: mins })
                  }
                  className={`rounded-xl py-1.5 text-xs font-semibold transition cursor-pointer ${
                    pomodoroPrefs.longBreakMinutes === mins
                      ? "bg-[#b45309] text-white shadow-sm"
                      : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          </div>
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-between pt-3">
          <div>
            <div className="text-xs font-semibold">
              {t("settings.focus.soundTitle")}
            </div>
            <div className="text-[11px] opacity-60">
              {t("settings.focus.soundDesc")}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              updatePomodoroPrefs({
                soundEnabled: !pomodoroPrefs.soundEnabled,
              })
            }
            className="cursor-pointer"
          >
            <ToggleSwitch checked={pomodoroPrefs.soundEnabled} />
          </button>
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-between pt-3">
          <div>
            <div className="text-xs font-semibold">
              {t("settings.focus.dialClickTitle")}
            </div>
            <div className="text-[11px] opacity-60">
              {t("settings.focus.dialClickDesc")}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              updatePomodoroPrefs({
                dialClickEnabled: !dialClickEnabled,
              })
            }
            className="cursor-pointer"
          >
            <ToggleSwitch checked={dialClickEnabled} />
          </button>
        </div>
      </section>
    </div>
  );
};
