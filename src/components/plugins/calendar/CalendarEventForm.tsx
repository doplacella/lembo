import React from "react";
import { useI18n } from "../../../i18n";
import { GlassSelect } from "../../ui/GlassSelect";
import {
  CalendarEventItem,
  GoogleWorkspacePayload,
} from "../../../types/plugins";

export interface CalendarEventFormProps {
  google: GoogleWorkspacePayload;
  displayedEvents: CalendarEventItem[];
  writableCalendars: NonNullable<GoogleWorkspacePayload["calendars"]>;
  editingEventId: string | null;
  canMoveEditingEvent: boolean;
  newTitle: string;
  setNewTitle: React.Dispatch<React.SetStateAction<string>>;
  newCalendarId: string;
  setNewCalendarId: React.Dispatch<React.SetStateAction<string>>;
  newDateIso: string;
  setNewDateIso: React.Dispatch<React.SetStateAction<string>>;
  setSelectedIso: React.Dispatch<React.SetStateAction<string>>;
  newAllDay: boolean;
  setNewAllDay: React.Dispatch<React.SetStateAction<boolean>>;
  newStartTime: string;
  setNewStartTime: React.Dispatch<React.SetStateAction<string>>;
  newDuration: number;
  setNewDuration: React.Dispatch<React.SetStateAction<number>>;
  newAddMeet: boolean;
  setNewAddMeet: React.Dispatch<React.SetStateAction<boolean>>;
  creatingEvent: boolean;
  createError: string | null;
  setShowCreateForm: React.Dispatch<React.SetStateAction<boolean>>;
  handleCreateSubmit: (e: React.FormEvent) => Promise<void>;
  onConnect: () => void;
}

export const CalendarEventForm: React.FC<CalendarEventFormProps> = ({
  google,
  displayedEvents,
  writableCalendars,
  editingEventId,
  canMoveEditingEvent,
  newTitle,
  setNewTitle,
  newCalendarId,
  setNewCalendarId,
  newDateIso,
  setNewDateIso,
  setSelectedIso,
  newAllDay,
  setNewAllDay,
  newStartTime,
  setNewStartTime,
  newDuration,
  setNewDuration,
  newAddMeet,
  setNewAddMeet,
  creatingEvent,
  createError,
  setShowCreateForm,
  handleCreateSubmit,
  onConnect,
}) => {
  const { t } = useI18n();
  return (
            <form
              onSubmit={handleCreateSubmit}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setShowCreateForm(false);
                }
              }}
              className={`${
                displayedEvents.length > 0 ? "mb-2" : "mb-0"
              } flex min-h-48 flex-1 flex-col gap-2.5 rounded-xl border wdi-accent-border-strong bg-white/85 p-3 pb-3.5 shadow-2xs dark:bg-zinc-900/90`}
            >
              <input
                type="text"
                autoFocus
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={t("calendar.form.titlePh")}
                className="w-full rounded-lg border wdi-accent-border wdi-accent-border-focus bg-white px-2.5 py-1.5 text-[11px] font-medium outline-none placeholder:opacity-80 dark:bg-zinc-950"
              />

              {writableCalendars.length > 1 && (!editingEventId || canMoveEditingEvent) && (
                <div className="space-y-0.5">
                  {editingEventId && (
                    <div className="px-0.5 text-[10px] font-semibold opacity-65">
                      Calendario (sposta se cambiato)
                    </div>
                  )}
                  <GlassSelect
                    value={newCalendarId}
                    onChange={setNewCalendarId}
                    options={writableCalendars.map((c) => ({
                      value: c.primary ? "primary" : c.id,
                      label: c.primary ? `${c.summary} (${t("settings.calendar.primaryBadge")})` : c.summary,
                    }))}
                    ariaLabel={
                      editingEventId
                        ? t("calendar.form.moveCalAria")
                        : t("calendar.form.destCalAria")
                    }
                    size="xs"
                    className="w-full"
                  />
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={newDateIso}
                  onChange={(e) => {
                    setNewDateIso(e.target.value);
                    if (e.target.value) setSelectedIso(e.target.value);
                  }}
                  className="min-w-0 flex-1 rounded-lg border border-black/10 bg-black/3 px-2 py-1.5 text-[10px] font-medium outline-none dark:border-white/15 dark:bg-white/5"
                />

                <button
                  type="button"
                  onClick={() => setNewAllDay((v) => !v)}
                  className={`shrink-0 rounded-lg px-2 py-1.5 text-[10px] font-semibold transition cursor-pointer ${
                    newAllDay
                      ? "wdi-accent-solid"
                      : "bg-black/5 opacity-75 hover:opacity-100 dark:bg-white/10"
                  }`}
                >
                  {t("calendar.allDay")}
                </button>
              </div>

              {!newAllDay && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="time"
                    value={newStartTime}
                    onChange={(e) => setNewStartTime(e.target.value)}
                    className="w-22 shrink-0 rounded-lg border border-black/10 bg-black/3 px-2 py-1.5 text-[10px] font-semibold tabular-nums outline-none dark:border-white/15 dark:bg-white/5"
                  />
                  <div className="flex flex-1 items-center gap-1">
                    {[
                      { mins: 30, label: "30m" },
                      { mins: 60, label: "1h" },
                      { mins: 90, label: "1.5h" },
                      { mins: 120, label: "2h" },
                    ].map((d) => (
                      <button
                        key={d.mins}
                        type="button"
                        onClick={() => setNewDuration(d.mins)}
                        className={`flex-1 rounded-lg py-1.5 text-[10px] font-bold transition cursor-pointer ${
                          newDuration === d.mins
                            ? "wdi-accent-chip wdi-accent-ring"
                            : "bg-black/5 opacity-70 hover:opacity-100 dark:bg-white/10"
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-auto space-y-1.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  {!editingEventId ? (
                    <button
                      type="button"
                      onClick={() => setNewAddMeet((v) => !v)}
                      className={`rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition cursor-pointer ${
                        newAddMeet
                          ? "bg-emerald-500/20 text-emerald-700 ring-1 ring-emerald-500/40 dark:text-emerald-300"
                          : "bg-black/5 opacity-75 hover:opacity-100 dark:bg-white/10"
                      }`}
                    >
                      + Google Meet
                    </button>
                  ) : (
                    <span className="text-[10px] font-semibold opacity-65">
                      {t("calendar.form.editMode")}
                    </span>
                  )}

                  <button
                    type="submit"
                    disabled={!newTitle.trim() || creatingEvent}
                    className="rounded-lg wdi-accent-solid px-3 py-1.5 text-[10px] font-bold shadow-sm transition disabled:opacity-40 cursor-pointer"
                  >
                    {creatingEvent
                      ? t("calendar.form.saving")
                      : editingEventId
                      ? t("calendar.form.saveChanges")
                      : t("calendar.form.createBtn")}
                  </button>
                </div>

                {createError && (
                  <div className="space-y-1 rounded-lg bg-rose-500/10 p-1.5 text-[10px] text-rose-600 dark:text-rose-300">
                    <div className="line-clamp-2">{createError}</div>
                    {!google.canWriteCalendar && (
                      <button
                        type="button"
                        onClick={onConnect}
                        className="rounded wdi-accent-solid px-2 py-0.5 text-[10px] font-bold cursor-pointer"
                      >
                        {t("calendar.form.reauthBtn")}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </form>
  );
};
