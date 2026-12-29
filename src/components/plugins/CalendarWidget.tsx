import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { useI18n } from "../../i18n";
import { normalizeWheelDeltaY } from "../island/constants";
import {
  CalendarEventItem,
  CalendarPreferences,
  CalendarReminderSetting,
  CreateCalendarEventInput,
  CreateGoogleTaskInput,
  GoogleTaskItem,
  GoogleWorkspacePayload,
  UpdateCalendarEventInput,
  UpdateGoogleTaskInput,
} from "../../types/plugins";
import {
  WEEKDAY_SHORT,
  buildMonthGridCells,
  buildMonthRail,
  buildWeekDays,
  capitalize,
  enumerateIsoRange,
  filterDisplayedCalendarEvents,
  getNextRoundedHalfHour,
  isEventOnDate,
  parseTimeParts,
  toLocalIsoDate,
} from "../../utils/calendarCore";

import {
  CALENDAR_EASE_SMOOTH,
  CALENDAR_WHEEL_COOLDOWN_MS,
  CALENDAR_WHEEL_THRESHOLD,
  isInsideScrollableArea,
} from "./calendar/calendarHelpers";
import { CalendarHeader } from "./calendar/CalendarHeader";
import { CalendarEventForm } from "./calendar/CalendarEventForm";
import { CalendarSetupForm } from "./calendar/CalendarSetupForm";
import { CalendarTasksPane } from "./calendar/CalendarTasksPane";

function formatShortDateLocale(iso: string, locale: "it" | "en"): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "it-IT", { weekday: "short", day: "numeric", month: "short" }).format(dt);
}

function formatFullDateLocale(iso: string, locale: "it" | "en"): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return capitalize(
    new Intl.DateTimeFormat(locale === "en" ? "en-US" : "it-IT", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(dt)
  );
}

export const CalendarCompact: React.FC<{
  google: GoogleWorkspacePayload;
  prefs: CalendarPreferences;
}> = ({ google, prefs }) => {
  const { t } = useI18n();
  if (!google.authenticated) {
    return null;
  }

  const todayIso = toLocalIsoDate(new Date());
  const todaysEvents = google.events.filter((e) => isEventOnDate(e, todayIso));
  const visibleEvents = prefs.showPastEvents
    ? todaysEvents
    : todaysEvents.filter((e) => !e.isPast);

  if (visibleEvents.length === 0) {
    return null;
  }

  const next = visibleEvents[0];
  const badge = next.isPast
    ? t("calendar.doneShort")
    : next.startsInMinutes !== null &&
      next.startsInMinutes >= 0 &&
      next.startsInMinutes <= 60
    ? `${next.startsInMinutes}m`
    : next.timeRange.split(" - ")[0];

  return (
    <div className="flex items-center gap-1 truncate text-[11px]">
      <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full wdi-accent-bg" />
      <span className="max-w-20 truncate">{next.title}</span>
      <span className="opacity-65">·{badge}</span>
    </div>
  );
};

interface CalendarExpandedCardProps {
  google: GoogleWorkspacePayload;
  prefs: CalendarPreferences;
  isSyncing?: boolean;
  animationsEnabled?: boolean;
  onConnect: () => void;
  onRefresh: () => void;
  onSaveCredentialsAndConnect: (clientId: string, clientSecret: string) => void;
  onCreateEvent?: (input: CreateCalendarEventInput) => Promise<CalendarEventItem>;
  onUpdateEvent?: (input: UpdateCalendarEventInput) => Promise<CalendarEventItem>;
  onDeleteEvent?: (eventId: string, calendarId?: string | null) => Promise<void>;
  onCreateTask?: (input: CreateGoogleTaskInput) => Promise<GoogleTaskItem>;
  onUpdateTask?: (input: UpdateGoogleTaskInput) => Promise<GoogleTaskItem>;
  onDeleteTask?: (taskId: string, taskListId?: string | null) => Promise<void>;
  onOpenUrl: (url: string | null) => void;
  isExpandedView?: boolean;
  onToggleExpandedView?: () => void;
}

export const CalendarExpandedCard: React.FC<CalendarExpandedCardProps> = ({
  google,
  prefs,
  isSyncing = false,
  animationsEnabled = true,
  onConnect,
  onRefresh,
  onSaveCredentialsAndConnect,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onOpenUrl,
  isExpandedView = false,
  onToggleExpandedView,
}) => {
  const { locale, t } = useI18n();
  const [todayIso, setTodayIso] = useState<string>(() =>
    toLocalIsoDate(new Date())
  );
  const [calendarView, setCalendarView] = useState<"month" | "week">("month");
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [navDirection, setNavDirection] = useState<1 | -1>(1);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const wheelAccumRef = useRef<number>(0);
  const wheelCooldownUntilRef = useRef<number>(0);
  const wheelResetTimerRef = useRef<number | null>(null);
  const [selectedIso, setSelectedIso] = useState<string>(() =>
    toLocalIsoDate(new Date())
  );
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [showConfig, setShowConfig] = useState(false);
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");

  // Stato creazione/modifica/eliminazione rapida evento
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editingCalendarId, setEditingCalendarId] = useState<string>("primary");
  const [newCalendarId, setNewCalendarId] = useState<string>("primary");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newReminderValue, setNewReminderValue] = useState<string>("default");
  const [rightPaneTab, setRightPaneTab] = useState<"agenda" | "tasks">("agenda");
  const [newDateIso, setNewDateIso] = useState<string>(() =>
    toLocalIsoDate(new Date())
  );
  const [newStartTime, setNewStartTime] = useState<string>(() =>
    getNextRoundedHalfHour(new Date())
  );
  const [newDuration, setNewDuration] = useState<number>(60);
  const [newAllDay, setNewAllDay] = useState<boolean>(false);
  const [newAddMeet, setNewAddMeet] = useState<boolean>(false);
  const [creatingEvent, setCreatingEvent] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const nextIso = toLocalIsoDate(new Date());
      setTodayIso((prev) => (prev === nextIso ? prev : nextIso));
    }, 60000);
    return () => {
      window.clearInterval(timer);
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
    };
  }, []);

  const isTodaySelected = selectedIso === todayIso;
  const needsSetup = !google.hasClientCredentials || showConfig;

  const eventsCountByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of google.events) {
      for (const iso of enumerateIsoRange(ev.dateIso, ev.endDateIso)) {
        map.set(iso, (map.get(iso) ?? 0) + 1);
      }
    }
    return map;
  }, [google.events]);

  const trimmedSearch = searchQuery.trim().toLowerCase();
  const isSearching = trimmedSearch.length > 0;
  const hasMultipleCalendars = (google.calendars?.length ?? 0) > 1;
  const hasTasksSupport = Boolean(onCreateTask || onUpdateTask || onDeleteTask);
  const openTasksCount = (google.tasks ?? []).filter((tk) => !tk.completed).length;
  const selectedEventsCount = eventsCountByDate.get(selectedIso) ?? 0;

  useEffect(() => {
    if (!isExpandedView || !onToggleExpandedView) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showSearch || showCreateForm || showConfig) return;
      onToggleExpandedView();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isExpandedView, onToggleExpandedView, showSearch, showCreateForm, showConfig]);

  const displayedEvents = useMemo(
    () =>
      filterDisplayedCalendarEvents(google.events, {
        selectedIso,
        isTodaySelected,
        showPastEvents: prefs.showPastEvents,
        maxItems: isExpandedView ? Math.max(prefs.maxItems, 20) : prefs.maxItems,
        searchQuery,
      }),
    [
      google.events,
      selectedIso,
      isTodaySelected,
      prefs.showPastEvents,
      prefs.maxItems,
      isExpandedView,
      searchQuery,
    ]
  );

  const monthRail = useMemo(() => buildMonthRail(cursorDate), [cursorDate]);

  const monthDays = useMemo(() => buildMonthGridCells(cursorDate), [cursorDate]);

  const weekDays = useMemo(() => buildWeekDays(cursorDate), [cursorDate]);

  const monthTitle = useMemo(() => {
    return capitalize(
      new Intl.DateTimeFormat(locale === "en" ? "en-US" : "it-IT", {
        month: "long",
        year: "numeric",
      }).format(cursorDate)
    );
  }, [cursorDate, locale]);

  const stepMonth = (delta: number) => {
    setNavDirection(delta >= 0 ? 1 : -1);
    setCursorDate(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1)
    );
  };

  const stepWeek = (delta: number) => {
    setNavDirection(delta >= 0 ? 1 : -1);
    setCursorDate(
      (prev) =>
        new Date(
          prev.getFullYear(),
          prev.getMonth(),
          prev.getDate() + delta * 7
        )
    );
  };

  const resetToToday = () => {
    const fresh = new Date();
    const iso = toLocalIsoDate(fresh);
    setNavDirection(fresh.getTime() >= cursorDate.getTime() ? 1 : -1);
    setTodayIso(iso);
    setCursorDate(fresh);
    setSelectedIso(iso);
    setNewDateIso(iso);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY === 0) return;
    if (isInsideScrollableArea(e.target, rootRef.current)) return;

    e.stopPropagation();

    const nowMs = Date.now();
    const dy = normalizeWheelDeltaY(e);
    if (dy === 0) return;

    // Reset accumulatore se cambia direzione dello scroll
    if (
      (wheelAccumRef.current > 0 && dy < 0) ||
      (wheelAccumRef.current < 0 && dy > 0)
    ) {
      wheelAccumRef.current = 0;
    }

    wheelAccumRef.current += dy;
    if (wheelResetTimerRef.current !== null) {
      window.clearTimeout(wheelResetTimerRef.current);
    }
    wheelResetTimerRef.current = window.setTimeout(() => {
      wheelAccumRef.current = 0;
      wheelResetTimerRef.current = null;
    }, 160);

    if (
      Math.abs(wheelAccumRef.current) >= CALENDAR_WHEEL_THRESHOLD &&
      nowMs >= wheelCooldownUntilRef.current
    ) {
      const dir: 1 | -1 = wheelAccumRef.current > 0 ? 1 : -1;
      wheelAccumRef.current = 0;
      wheelCooldownUntilRef.current = nowMs + CALENDAR_WHEEL_COOLDOWN_MS;
      if (calendarView === "month") {
        stepMonth(dir);
      } else {
        stepWeek(dir);
      }
    }
  };

  const periodKey =
    calendarView === "month"
      ? `month-${cursorDate.getFullYear()}-${cursorDate.getMonth()}`
      : `week-${weekDays[0]?.iso ?? toLocalIsoDate(cursorDate)}`;
  const monthTitleKey = `${cursorDate.getFullYear()}-${cursorDate.getMonth()}`;

  const periodVariants = useMemo<Variants>(
    () => ({
      enter: (dir: number) =>
        animationsEnabled ? { opacity: 0, y: dir * 16 } : { opacity: 1, y: 0 },
      center: {
        opacity: 1,
        y: 0,
        transition: animationsEnabled
          ? { duration: 0.22, ease: CALENDAR_EASE_SMOOTH }
          : { duration: 0 },
      },
      exit: (dir: number) =>
        animationsEnabled
          ? {
              opacity: 0,
              y: dir * -16,
              transition: { duration: 0.12, ease: "easeIn" },
            }
          : { opacity: 0, y: 0, transition: { duration: 0 } },
    }),
    [animationsEnabled]
  );

  const titleVariants = useMemo<Variants>(
    () => ({
      enter: (dir: number) =>
        animationsEnabled ? { opacity: 0, y: dir * 7 } : { opacity: 1, y: 0 },
      center: {
        opacity: 1,
        y: 0,
        transition: animationsEnabled
          ? { duration: 0.18, ease: CALENDAR_EASE_SMOOTH }
          : { duration: 0 },
      },
      exit: (dir: number) =>
        animationsEnabled
          ? {
              opacity: 0,
              y: dir * -7,
              transition: { duration: 0.1, ease: "easeIn" },
            }
          : { opacity: 0, y: 0, transition: { duration: 0 } },
    }),
    [animationsEnabled]
  );

  const handleSelectDate = (iso: string) => {
    setSelectedIso(iso);
    setNewDateIso(iso);
  };

  const handleToggleSearch = () => {
    setRightPaneTab("agenda");
    setShowCreateForm(false);
    setShowSearch((prev) => {
      const next = !prev;
      if (!next) {
        setSearchQuery("");
      }
      return next;
    });
  };

  const handleToggleCreateForm = () => {
    setRightPaneTab("agenda");
    setCreateError(null);
    setCreateSuccess(null);
    setEditingEventId(null);
    setConfirmDeleteId(null);
    setShowSearch(false);
    setShowCreateForm((prev) => {
      const next = !prev;
      if (next) {
        setNewTitle("");
        setNewLocation("");
        setNewReminderValue("default");
        setNewAllDay(false);
        setNewAddMeet(false);
        const defaultTarget =
          writableCalendars.some((c) => c.primary)
            ? "primary"
            : writableCalendars[0]
            ? writableCalendars[0].id
            : "primary";
        setNewCalendarId(defaultTarget);
        setNewDateIso(selectedIso);
        setNewStartTime(getNextRoundedHalfHour(new Date()));
      }
      return next;
    });
  };

  const handleStartEditEvent = (ev: CalendarEventItem) => {
    setCreateError(null);
    setCreateSuccess(null);
    setConfirmDeleteId(null);
    setShowSearch(false);
    const rawSrcCal = ev.calendarId || "primary";
    const matchedCal = (google.calendars ?? []).find(
      (c) => c.id === rawSrcCal || (c.primary && rawSrcCal === "primary")
    );
    const canonicalSrc = matchedCal
      ? matchedCal.primary
        ? "primary"
        : matchedCal.id
      : rawSrcCal;
    setEditingEventId(ev.id);
    setEditingCalendarId(canonicalSrc);
    setNewCalendarId(canonicalSrc);
    setRightPaneTab("agenda");
    setNewTitle(ev.title);
    setNewLocation(ev.location?.trim() ?? "");
    if (ev.useDefaultReminder === false) {
      setNewReminderValue(
        ev.reminderMinutes != null && ev.reminderMinutes >= 0
          ? String(ev.reminderMinutes)
          : "none"
      );
    } else {
      setNewReminderValue("default");
    }
    setNewDateIso(ev.dateIso);
    setNewAllDay(ev.isAllDay);
    setNewAddMeet(false);
    if (!ev.isAllDay && ev.timeRange.includes(":")) {
      const startPart = ev.timeRange.split(" - ")[0].trim();
      if (/^\d{2}:\d{2}$/.test(startPart)) {
        setNewStartTime(startPart);
      }
    }
    setShowCreateForm(true);
  };

  const handleDeleteConfirm = async (eventId: string, calendarId?: string) => {
    if (!onDeleteEvent) return;
    try {
      setCreateError(null);
      await onDeleteEvent(eventId, calendarId || "primary");
      setConfirmDeleteId(null);
      if (editingEventId === eventId) {
        setEditingEventId(null);
        setShowCreateForm(false);
      }
      setCreateSuccess(t("calendar.deletedOk"));
      window.setTimeout(() => setCreateSuccess(null), 2000);
    } catch (err) {
      setCreateError(String(err));
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || creatingEvent) return;
    try {
      setCreatingEvent(true);
      setCreateError(null);
      const cleanLocation = newLocation.trim();
      const reminderPayload: CalendarReminderSetting =
        newReminderValue === "default"
          ? { mode: "default" }
          : newReminderValue === "none"
          ? { mode: "none" }
          : { mode: "minutes", minutes: Math.max(0, Number(newReminderValue) || 0) };
      if (editingEventId && onUpdateEvent) {
        const moved =
          Boolean(newCalendarId) &&
          newCalendarId !== (editingCalendarId || "primary");
        await onUpdateEvent({
          eventId: editingEventId,
          calendarId: editingCalendarId || "primary",
          destinationCalendarId: newCalendarId || editingCalendarId || "primary",
          title: newTitle.trim(),
          dateIso: newDateIso || selectedIso,
          startTime: newAllDay ? null : newStartTime,
          durationMinutes: newDuration,
          isAllDay: newAllDay,
          location: cleanLocation,
          reminder: reminderPayload,
        });
        setCreateSuccess(moved ? t("calendar.updatedMovedOk") : t("calendar.updatedOk"));
      } else if (onCreateEvent) {
        await onCreateEvent({
          calendarId: newCalendarId || "primary",
          title: newTitle.trim(),
          dateIso: newDateIso || selectedIso,
          startTime: newAllDay ? null : newStartTime,
          durationMinutes: newDuration,
          isAllDay: newAllDay,
          addGoogleMeet: newAddMeet,
          location: cleanLocation || null,
          reminder: reminderPayload,
        });
        setCreateSuccess(t("calendar.createdOk"));
      } else {
        return;
      }
      setSelectedIso(newDateIso || selectedIso);
      setNewTitle("");
      setNewLocation("");
      setNewReminderValue("default");
      setNewAddMeet(false);
      setEditingEventId(null);
      setShowCreateForm(false);
      window.setTimeout(() => setCreateSuccess(null), 2400);
    } catch (err) {
      setCreateError(String(err));
    } finally {
      setCreatingEvent(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId.trim()) return;
    onSaveCredentialsAndConnect(clientId.trim(), clientSecret.trim());
    setShowConfig(false);
  };

  const writableCalendars = (google.calendars ?? []).filter(
    (c) => c.accessRole === "owner" || c.accessRole === "writer"
  );
  const canMoveEditingEvent =
    Boolean(editingEventId) &&
    writableCalendars.some(
      (c) => (c.primary ? "primary" : c.id) === (editingCalendarId || "primary")
    );

  return (
    <div
      ref={rootRef}
      onWheel={handleWheel}
      onClick={(e) => e.stopPropagation()}
      className="flex flex-col px-1.5 pb-0 pt-0.5"
    >
      {/* INTESTAZIONE MINIMALE: pillola Oggi, mese/anno e icone vista/ricerca/espansione */}
      <CalendarHeader
        google={google}
        monthTitle={monthTitle}
        monthTitleKey={monthTitleKey}
        navDirection={navDirection}
        titleVariants={titleVariants}
        calendarView={calendarView}
        setCalendarView={setCalendarView}
        showCreateForm={showCreateForm}
        showSearch={showSearch}
        isSearching={isSearching}
        isSyncing={isSyncing}
        needsSetup={needsSetup}
        setShowConfig={setShowConfig}
        onCreateEvent={onCreateEvent}
        onRefresh={onRefresh}
        resetToToday={resetToToday}
        handleToggleCreateForm={handleToggleCreateForm}
        handleToggleSearch={handleToggleSearch}
        isExpandedView={isExpandedView}
        onToggleExpandedView={onToggleExpandedView}
      />

      {/* CORPO BORDERLESS A DUE COLONNE */}
      <div
        className={`grid items-stretch ${
          isExpandedView
            ? "grid-cols-[316px_minmax(0,1fr)] gap-5"
            : "grid-cols-[1.15fr_1fr] gap-4"
        }`}
      >
        {/* COLONNA SINISTRA: Rail verticale 3 mesi + Griglia mensile / striscia settimanale */}
        <div className="min-w-0">
          {calendarView === "month" ? (
            <div className="flex items-stretch gap-2.5">
              {/* Rail verticale 3 mesi */}
              <div className="flex w-10 shrink-0 flex-col items-center justify-center gap-2.5 pt-3">
                {monthRail.map((m) => (
                  <button
                    key={`${m.label}-${m.num}`}
                    type="button"
                    onClick={() => {
                      setNavDirection(m.offset >= 0 ? 1 : -1);
                      setCursorDate(m.date);
                    }}
                    title={t("calendar.goToMonth", { month: capitalize(new Intl.DateTimeFormat(locale === "en" ? "en-US" : "it-IT", { month: "short" }).format(m.date)), year: m.date.getFullYear() })}
                    className={`flex flex-col items-center leading-none transition-all duration-200 ease-out cursor-pointer ${
                      m.active
                        ? "wdi-accent-text"
                        : "text-zinc-500 opacity-65 hover:opacity-100 dark:text-zinc-400"
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      {new Intl.DateTimeFormat(locale === "en" ? "en-US" : "it-IT", { month: "short" }).format(m.date).replace(".", "")}
                    </span>
                    <span
                      className={`mt-1 tabular-nums ${
                        m.active
                          ? "text-[15px] font-extrabold"
                          : "text-[13px] font-bold"
                      }`}
                    >
                      {m.num}
                    </span>
                    <span
                      className={`mt-1 h-1 w-1 rounded-full ${
                        m.active ? "wdi-accent-bg" : "bg-transparent"
                      }`}
                    />
                  </button>
                ))}
              </div>

              {/* Griglia mensile senza bordi né giorni fuori mese */}
              <div className="min-w-0 flex-1">
                <div className="grid grid-cols-7 text-center text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-400/80">
                  {(locale === "en" ? ["M", "T", "W", "T", "F", "S", "S"] : WEEKDAY_SHORT).map((d, idx) => (
                    <span key={idx}>{d}</span>
                  ))}
                </div>

                <div className="mt-1.5 overflow-hidden px-0.5 pt-0.5 pb-1.5">
                  <AnimatePresence mode="wait" initial={false} custom={navDirection}>
                    <motion.div
                      key={periodKey}
                      custom={navDirection}
                      variants={periodVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      className="grid grid-cols-7 gap-y-1.5 text-center"
                    >
                      {monthDays.map((cell) => {
                        if (!cell.inMonth) {
                          return (
                            <div
                              key={cell.iso}
                              aria-hidden="true"
                              className={isExpandedView ? "h-9" : "h-7.5"}
                            />
                          );
                        }
                        const isToday = cell.iso === todayIso;
                        const isSelected = cell.iso === selectedIso;
                        const dayEvCount = eventsCountByDate.get(cell.iso) ?? 0;
                        const hasEvents = dayEvCount > 0;
                        const dotsToShow = isExpandedView ? Math.min(3, dayEvCount) : hasEvents ? 1 : 0;

                        return (
                          <div
                            key={cell.iso}
                            className={`relative flex items-center justify-center ${
                              isExpandedView ? "h-9" : "h-7.5"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectDate(cell.iso)}
                              className={`flex items-center justify-center rounded-full tabular-nums transition cursor-pointer ${
                                isExpandedView
                                  ? "h-8 w-8 text-[12.5px]"
                                  : "h-7 w-7 text-[12px]"
                              } ${
                                isSelected
                                  ? "bg-zinc-950 font-extrabold text-white shadow-xs dark:bg-white dark:text-zinc-950"
                                  : isToday
                                  ? "wdi-accent-text font-extrabold ring-1 ring-current/45 hover:bg-black/6 dark:hover:bg-white/10"
                                  : "font-semibold text-zinc-800 hover:bg-black/6 dark:text-zinc-100 dark:hover:bg-white/10"
                              }`}
                            >
                              {cell.date.getDate()}
                            </button>
                            {dotsToShow > 0 && (
                              <span className="pointer-events-none absolute -bottom-1 left-1/2 flex -translate-x-1/2 items-center gap-[3px]">
                                {Array.from({ length: dotsToShow }).map((_, dotIdx) => (
                                  <span
                                    key={dotIdx}
                                    className="wdi-accent-bg h-1 w-1 rounded-full"
                                  />
                                ))}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3 pt-2">
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={() => stepWeek(-1)}
                  aria-label={t("calendar.prevWeek")}
                  title={t("calendar.prevWeek")}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-sm font-bold text-zinc-500 transition hover:bg-black/6 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                >
                  ‹
                </button>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {isTodaySelected
                    ? t("calendar.thisWeek")
                    : formatShortDateLocale(selectedIso, locale)}
                </span>
                <button
                  type="button"
                  onClick={() => stepWeek(1)}
                  aria-label={t("calendar.nextWeek")}
                  title={t("calendar.nextWeek")}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-sm font-bold text-zinc-500 transition hover:bg-black/6 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                >
                  ›
                </button>
              </div>

              <div className="overflow-hidden px-0.5 py-0.5">
                <AnimatePresence mode="wait" initial={false} custom={navDirection}>
                  <motion.div
                    key={periodKey}
                    custom={navDirection}
                    variants={periodVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    className="grid grid-cols-7 gap-1 text-center"
                  >
                    {weekDays.map((day) => {
                      const isToday = day.iso === todayIso;
                      const isSelected = day.iso === selectedIso;
                      const evCount = eventsCountByDate.get(day.iso) ?? 0;

                      return (
                        <div
                          key={day.iso}
                          className="relative flex flex-col items-center gap-1.5 pb-1.5"
                        >
                          <span className="text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-400/80">
                            {day.dayName}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleSelectDate(day.iso)}
                            className={`flex h-7 w-7 items-center justify-center rounded-full text-[12px] tabular-nums transition cursor-pointer ${
                              isSelected
                                ? "bg-zinc-950 font-extrabold text-white shadow-xs dark:bg-white dark:text-zinc-950"
                                : isToday
                                ? "wdi-accent-text font-extrabold ring-1 ring-current/45 hover:bg-black/6 dark:hover:bg-white/10"
                                : "font-semibold text-zinc-800 hover:bg-black/6 dark:text-zinc-100 dark:hover:bg-white/10"
                            }`}
                          >
                            {day.date.getDate()}
                          </button>
                          {evCount > 0 && (
                            <span className="wdi-accent-bg pointer-events-none absolute bottom-0 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full" />
                          )}
                        </div>
                      );
                    })}
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="flex items-center justify-between px-1.5 text-[10px]">
                <span className="font-medium text-zinc-500 dark:text-zinc-400">
                  {isTodaySelected ? t("calendar.today") : formatShortDateLocale(selectedIso, locale)}
                </span>
                <span className="font-bold wdi-accent-text tabular-nums">
                  {t(
                    selectedEventsCount === 1
                      ? "calendar.eventOne"
                      : "calendar.eventMany",
                    { count: selectedEventsCount }
                  )}
                </span>
              </div>
            </div>
          )}

          {isExpandedView && hasMultipleCalendars && (google.calendars?.length ?? 0) > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-t border-black/8 pt-2.5 dark:border-white/10">
              {(google.calendars ?? [])
                .filter((c) => {
                  const activeIds = google.enabledCalendarIds;
                  if (activeIds === null || activeIds === undefined) {
                    return c.selected || c.primary;
                  }
                  return activeIds.includes(c.id) || (c.primary && activeIds.includes("primary"));
                })
                .slice(0, 6)
                .map((cal) => (
                  <span
                    key={cal.id}
                    className="inline-flex max-w-[140px] items-center gap-1.5 text-[10px] font-medium text-zinc-600 dark:text-zinc-300"
                  >
                    <span
                      style={{ backgroundColor: cal.backgroundColor || "var(--wdi-accent)" }}
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                    />
                    <span className="truncate">{cal.summary}</span>
                  </span>
                ))}
            </div>
          )}
        </div>

        {/* COLONNA DESTRA: Agenda o Google Tasks */}
        <div className="flex min-w-0 flex-col">
          {google.authenticated && hasTasksSupport && !showCreateForm && (
            <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-black/5 p-0.5 text-[10px] font-bold dark:bg-white/8">
              <button
                type="button"
                onClick={() => setRightPaneTab("agenda")}
                className={`rounded-lg py-1 transition cursor-pointer ${
                  rightPaneTab === "agenda"
                    ? "wdi-accent-solid shadow-2xs"
                    : "opacity-70 hover:opacity-100"
                }`}
              >
                {t("calendar.tab.agenda")}
              </button>
              <button
                type="button"
                onClick={() => setRightPaneTab("tasks")}
                className={`flex items-center justify-center gap-1 rounded-lg py-1 transition cursor-pointer ${
                  rightPaneTab === "tasks"
                    ? "wdi-accent-solid shadow-2xs"
                    : "opacity-70 hover:opacity-100"
                }`}
              >
                <span>{t("calendar.tab.tasks")}</span>
                {openTasksCount > 0 && (
                  <span
                    className={`rounded-full px-1 text-[9px] tabular-nums ${
                      rightPaneTab === "tasks"
                        ? "wdi-accent-on-solid-badge"
                        : "bg-black/10 dark:bg-white/15"
                    }`}
                  >
                    {openTasksCount}
                  </span>
                )}
              </button>
            </div>
          )}

          {google.authenticated && hasTasksSupport && rightPaneTab === "tasks" && !showCreateForm ? (
            <CalendarTasksPane
              google={google}
              selectedIso={selectedIso}
              todayIso={todayIso}
              isExpandedView={isExpandedView}
              onConnect={onConnect}
              onOpenUrl={onOpenUrl}
              onCreateTask={onCreateTask}
              onUpdateTask={onUpdateTask}
              onDeleteTask={onDeleteTask}
            />
          ) : (
            <>
          {isExpandedView && !showCreateForm && !isSearching && (
            <div className="mb-2 flex items-center justify-between gap-2 border-b border-black/8 pb-1.5 dark:border-white/10">
              <span className="truncate text-[12px] font-bold text-zinc-900 dark:text-white">
                {formatFullDateLocale(selectedIso, locale)}
              </span>
              <span className="wdi-accent-chip shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums">
                {t(
                  selectedEventsCount === 1
                    ? "calendar.eventOne"
                    : "calendar.eventMany",
                  { count: selectedEventsCount }
                )}
              </span>
            </div>
          )}
          {google.authenticated && (showSearch || isSearching) && !showCreateForm && (
            <div className="relative mb-2">
              <svg
                className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 opacity-50"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                viewBox="0 0 24 24"
              >
                <circle cx="11" cy="11" r="6.5" />
                <path strokeLinecap="round" d="m19.5 19.5-3.6-3.6" />
              </svg>
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.stopPropagation();
                    setSearchQuery("");
                    setShowSearch(false);
                  }
                }}
                placeholder={t("calendar.searchPh")}
                aria-label={t("calendar.searchAria")}
                className="w-full rounded-full bg-black/6 py-1.5 pl-7 pr-7 text-[11px] font-medium outline-none transition placeholder:opacity-80 focus:bg-black/10 dark:bg-white/8 dark:focus:bg-white/12"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setShowSearch(false);
                }}
                aria-label={t("calendar.closeSearchAria")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold opacity-55 hover:opacity-100 cursor-pointer"
              >
                ×
              </button>
            </div>
          )}

          {createSuccess && (
            <div className="mb-1.5 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
              {createSuccess}
            </div>
          )}

          {/* FORM CREAZIONE / MODIFICA RAPIDA EVENTO */}
          {google.authenticated && showCreateForm && (
            <CalendarEventForm
              google={google}
              displayedEvents={displayedEvents}
              writableCalendars={writableCalendars}
              editingEventId={editingEventId}
              canMoveEditingEvent={canMoveEditingEvent}
              newTitle={newTitle}
              setNewTitle={setNewTitle}
              newCalendarId={newCalendarId}
              setNewCalendarId={setNewCalendarId}
              newDateIso={newDateIso}
              setNewDateIso={setNewDateIso}
              setSelectedIso={setSelectedIso}
              newAllDay={newAllDay}
              setNewAllDay={setNewAllDay}
              newStartTime={newStartTime}
              setNewStartTime={setNewStartTime}
              newDuration={newDuration}
              setNewDuration={setNewDuration}
              newLocation={newLocation}
              setNewLocation={setNewLocation}
              newReminderValue={newReminderValue}
              setNewReminderValue={setNewReminderValue}
              newAddMeet={newAddMeet}
              setNewAddMeet={setNewAddMeet}
              creatingEvent={creatingEvent}
              createError={createError}
              setShowCreateForm={setShowCreateForm}
              handleCreateSubmit={handleCreateSubmit}
              onConnect={onConnect}
            />
          )}

          {!google.authenticated ? (
            needsSetup ? (
              <CalendarSetupForm
                google={google}
                clientId={clientId}
                setClientId={setClientId}
                clientSecret={clientSecret}
                setClientSecret={setClientSecret}
                handleSave={handleSave}
              />
            ) : (
              <div className="flex flex-col items-start gap-2 pt-3">
                <p className="w-full truncate text-[11px] opacity-70">
                  {google.configuredClientIdPreview
                    ? `ID: ${google.configuredClientIdPreview}`
                    : t("calendar.connectAccount")}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onConnect}
                    disabled={google.authInProgress}
                    className="rounded-lg wdi-accent-solid px-2.5 py-1 text-[10px] font-semibold shadow-sm transition disabled:opacity-50 cursor-pointer"
                  >
                    {google.authInProgress ? t("drive.browserWait") : t("calendar.connectBtn")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowConfig(true)}
                    className="rounded-lg bg-black/6 px-2 py-1 text-[10px] font-medium opacity-80 hover:opacity-100 dark:bg-white/10 cursor-pointer"
                  >
                    {t("calendar.editBtn")}
                  </button>
                </div>
                {google.lastError && (
                  <span className="line-clamp-1 text-[10px] text-rose-500">
                    {google.lastError}
                  </span>
                )}
              </div>
            )
          ) : displayedEvents.length === 0 ? (
            !showCreateForm && (
              <div className="flex min-h-32 flex-1 flex-col items-center justify-center gap-2 px-2 py-3 text-center">
                <div className="text-[11px] opacity-60">
                  {isSearching
                    ? t("calendar.emptySearch")
                    : !isTodaySelected
                    ? t("calendar.emptyDate")
                    : prefs.showPastEvents
                    ? t("calendar.emptyToday")
                    : t("calendar.emptyUpcoming")}
                </div>
                {!isSearching && onCreateEvent && (
                  <button
                    type="button"
                    onClick={handleToggleCreateForm}
                    className="wdi-accent-chip wdi-accent-chip-hover rounded-full px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
                  >
                    {t("calendar.newEventCta")}
                  </button>
                )}
              </div>
            )
          ) : (
            <div
              className={`${
                isExpandedView
                  ? showCreateForm
                    ? "max-h-[168px]"
                    : "max-h-[340px]"
                  : showCreateForm
                  ? "max-h-22"
                  : "max-h-46"
              } space-y-2 overflow-y-auto pr-0.5`}
            >
              {displayedEvents.map((ev) => {
                const { start, end } = parseTimeParts(ev);
                const metaParts: string[] = [];
                if (isSearching) {
                  metaParts.push(formatShortDateLocale(ev.dateIso, locale));
                }
                if (ev.meetLink) {
                  metaParts.push("Google Meet");
                }
                if (ev.location?.trim()) {
                  metaParts.push(ev.location.trim());
                }
                if (ev.useDefaultReminder === false) {
                  if (ev.reminderMinutes != null && ev.reminderMinutes >= 0) {
                    const rm = ev.reminderMinutes;
                    const remLabel =
                      rm === 0
                        ? t("calendar.reminder.atStartShort")
                        : rm % 1440 === 0
                        ? `${rm / 1440}d`
                        : rm % 60 === 0
                        ? `${rm / 60}h`
                        : `${rm}m`;
                    metaParts.push(`🔔 ${remLabel}`);
                  } else {
                    metaParts.push(t("calendar.reminder.mutedShort"));
                  }
                }
                if (hasMultipleCalendars && ev.calendarName) {
                  metaParts.push(ev.calendarName);
                }
                const metaLine = metaParts.join(" · ");

                return (
                  <div
                    key={ev.id}
                    onClick={() => onOpenUrl(ev.meetLink || ev.htmlLink)}
                    className={`group grid items-start gap-2.5 rounded-xl px-1.5 py-1.5 transition wdi-accent-row-hover cursor-pointer ${
                      isExpandedView
                        ? "grid-cols-[54px_minmax(0,1fr)] px-2 py-2"
                        : "grid-cols-[42px_minmax(0,1fr)]"
                    } ${ev.isPast && !isSearching ? "opacity-50" : ""}`}
                  >
                    {/* Colonna orari impilati */}
                    <div className="shrink-0 leading-tight tabular-nums">
                      <div className="text-[11px] font-bold wdi-accent-text">
                        {start}
                      </div>
                      {end && (
                        <div className="mt-0.5 text-[10px] font-medium text-zinc-500 dark:text-zinc-400/80">
                          {end}
                        </div>
                      )}
                    </div>

                    {/* Colonna titolo + metadati */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <span
                          className={`min-w-0 flex-1 text-[12px] font-bold leading-tight text-zinc-950 wdi-group-hover-accent-text dark:text-white ${
                            isExpandedView ? "line-clamp-2" : "truncate"
                          }`}
                        >
                          {ev.title}
                        </span>

                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex shrink-0 items-center gap-1"
                        >
                          {isExpandedView && ev.meetLink && (
                            <button
                              type="button"
                              onClick={() => onOpenUrl(ev.meetLink)}
                              className="wdi-accent-chip wdi-accent-chip-hover rounded-full px-2 py-0.5 text-[10px] font-bold transition cursor-pointer"
                            >
                              {t("meetings.joinBtn")}
                            </button>
                          )}
                          {onUpdateEvent && (
                            <button
                              type="button"
                              onClick={() => handleStartEditEvent(ev)}
                              title={t("calendar.editEventTitle")}
                              className={`rounded px-1 py-0.5 text-[10px] font-bold transition wdi-accent-soft-hover group-hover:opacity-90 hover:opacity-100! cursor-pointer ${
                                isExpandedView ? "opacity-55" : "opacity-0"
                              }`}
                            >
                              ✎
                            </button>
                          )}
                          {onDeleteEvent &&
                            (confirmDeleteId === ev.id ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteConfirm(ev.id, ev.calendarId)
                                }
                                title={t("calendar.confirmDeleteTitle")}
                                className="rounded bg-rose-500 px-1 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                              >
                                OK
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(ev.id)}
                                title={t("calendar.deleteEventTitle")}
                                className={`rounded px-1 py-0.5 text-[10px] font-bold text-rose-500 transition hover:bg-rose-500/20 group-hover:opacity-90 hover:opacity-100! cursor-pointer ${
                                  isExpandedView ? "opacity-55" : "opacity-0"
                                }`}
                              >
                                ×
                              </button>
                            ))}
                        </div>
                      </div>

                      {metaLine && (
                        <div className="mt-1 flex min-w-0 items-center gap-1 text-[10px] font-medium leading-tight text-zinc-500 dark:text-zinc-400">
                          {ev.meetLink ? (
                            <svg
                              aria-hidden="true"
                              className="h-2.5 w-2.5 shrink-0 opacity-75"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              viewBox="0 0 24 24"
                            >
                              <rect x="2" y="6" width="14" height="12" rx="2" />
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="m16 10 6-3v10l-6-3"
                              />
                            </svg>
                          ) : ev.location?.trim() ? (
                            <svg
                              aria-hidden="true"
                              className="h-2.5 w-2.5 shrink-0 opacity-75"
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
                          ) : (
                            hasMultipleCalendars && (
                              <span
                                style={{
                                  backgroundColor:
                                    ev.calendarColor || "var(--wdi-accent)",
                                }}
                                className="h-1.5 w-1.5 shrink-0 rounded-full"
                              />
                            )
                          )}
                          <span className="truncate">{metaLine}</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
