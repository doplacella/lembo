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
  newLocation: string;
  setNewLocation: React.Dispatch<React.SetStateAction<string>>;
  newReminderValue: string;
  setNewReminderValue: React.Dispatch<React.SetStateAction<string>>;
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
  newLocation,
  setNewLocation,
  newReminderValue,
  setNewReminderValue,
  newAddMeet,
  setNewAddMeet,
  creatingEvent,
  createError,
  setShowCreateForm,
  handleCreateSubmit,
  onConnect,
}) => {
  const { t } = useI18n();
  const presetMinutes = [0, 5, 10, 15, 30, 60, 1440];
  const parsedCustomMin =
    newReminderValue !== "default" && newReminderValue !== "none"
      ? Number(newReminderValue)
      : NaN;
  const hasCustomMin =
    Number.isFinite(parsedCustomMin) &&
    parsedCustomMin >= 0 &&
    !presetMinutes.includes(parsedCustomMin);
  const reminderOptions = [
    { value: "default", label: t("calendar.reminder.default") },
    { value: "none", label: t("calendar.reminder.none") },
    { value: "0", label: t("calendar.reminder.atStart") },
    { value: "5", label: t("calendar.reminder.minutesBefore", { count: 5 }) },
    { value: "10", label: t("calendar.reminder.minutesBefore", { count: 10 }) },
    { value: "15", label: t("calendar.reminder.minutesBefore", { count: 15 }) },
    { value: "30", label: t("calendar.reminder.minutesBefore", { count: 30 }) },
    { value: "60", label: t("calendar.reminder.hoursBefore", { count: 1 }) },
    { value: "1440", label: t("calendar.reminder.daysBefore", { count: 1 }) },
    ...(hasCustomMin
      ? [
          {
            value: String(parsedCustomMin),
            label: t("calendar.reminder.minutesBefore", { count: parsedCustomMin }),
          },
        ]
      : []),
  ];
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
              } flex min-h-48 flex-1 flex-col gap-2 rounded-xl border wdi-accent-border-strong bg-white/85 p-3 pb-3.5 shadow-2xs dark:bg-zinc-900/90`}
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
                      {t("calendar.form.moveCalendarHint")}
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


              <div className="relative">
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 opacity-50"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"
                  />
                  <circle cx="12" cy="11" r="2" />
                </svg>
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder={t("calendar.form.locationPh")}
                  aria-label={t("calendar.form.locationAria")}
                  className="w-full rounded-lg border border-black/10 bg-black/3 py-1.5 pl-7 pr-6 text-[10px] font-medium outline-none transition placeholder:opacity-75 focus:bg-white wdi-accent-border-focus dark:border-white/15 dark:bg-white/5 dark:focus:bg-zinc-950"
                />
                {newLocation && (
                  <button
                    type="button"
                    onClick={() => setNewLocation("")}
                    aria-label={t("calendar.form.clearLocationAria")}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded px-1 text-[10px] font-bold opacity-55 transition hover:opacity-100 cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>


              <div className="flex items-center gap-1.5">
                <svg
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 opacity-55"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  viewBox="0 0 24 24"
                >
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                <GlassSelect
                  value={newReminderValue}
                  onChange={setNewReminderValue}
                  options={reminderOptions}
                  ariaLabel={t("calendar.reminder.aria")}
                  size="xs"
                  className="min-w-0 flex-1"
                />
              </div>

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
