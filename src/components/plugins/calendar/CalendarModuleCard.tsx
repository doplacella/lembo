import React, { useMemo } from "react";
import { useI18n } from "../../../i18n";
import type { CalendarEventItem, GoogleWorkspacePayload } from "../../../types/plugins";
import { formatShortItalianDate, parseTimeParts, toLocalIsoDate } from "../../../utils/calendarCore";
import { pickTodayCalendarEvents } from "../../../utils/pomodoroCore";

interface CalendarModuleCardProps {
  colSpan: number;
  rowSpan: number;
  google?: GoogleWorkspacePayload | null;
  isSyncing?: boolean;
  onRefresh?: () => void;
  onConnect?: () => void;
  onOpenUrl?: (url: string) => void;
  onOpenSettings?: () => void;
}

function parseClockMinutes(timeStr: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min) || h > 23 || min > 59) return null;
  return h * 60 + min;
}

function formatCountdown(startsInMin: number | null, isPast: boolean): string {
  if (isPast || startsInMin === null) return "";
  if (startsInMin <= 0) return "Live";
  if (startsInMin < 60) return `${startsInMin} min`;
  const h = Math.floor(startsInMin / 60);
  const rem = startsInMin % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}

export const CalendarModuleCard: React.FC<CalendarModuleCardProps> = ({
  colSpan,
  rowSpan,
  google,
  isSyncing = false,
  onRefresh,
  onConnect,
  onOpenUrl,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const now = new Date();
  const todayIso = toLocalIsoDate(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const todayEvents = useMemo(
    () =>
      google?.authenticated
        ? pickTodayCalendarEvents(google.events, todayIso, 12)
        : [],
    [google?.authenticated, google?.events, todayIso]
  );

  const upcomingEvents = useMemo(
    () =>
      google?.authenticated
        ? google.events
            .filter((ev) => !ev.isPast)
            .slice()
            .sort((a, b) => a.dateIso.localeCompare(b.dateIso) || a.timeRange.localeCompare(b.timeRange))
            .slice(0, 8)
        : [],
    [google?.authenticated, google?.events]
  );

  const listEvents = todayEvents.length > 0 ? todayEvents : upcomingEvents;
  const nextEvent = listEvents[0] ?? null;

  const timedEvents = useMemo(() => {
    const out: { ev: CalendarEventItem; startMin: number; endMin: number }[] = [];
    for (const ev of todayEvents) {
      if (ev.isAllDay) continue;
      const parts = parseTimeParts(ev);
      const startMin = parseClockMinutes(parts.start);
      if (startMin === null) continue;
      const rawEnd = parts.end ? parseClockMinutes(parts.end) : null;
      const endMin = rawEnd !== null && rawEnd > startMin ? rawEnd : startMin + 45;
      out.push({ ev, startMin, endMin });
    }
    return out;
  }, [todayEvents]);

  const handleOpenEvent = (ev: CalendarEventItem) => {
    const url = ev.meetLink || ev.htmlLink;
    if (url && onOpenUrl) {
      onOpenUrl(url);
    }
  };

  if (!google?.authenticated) {
    return (
      <div className="flex h-full min-h-0 w-full flex-col items-center justify-center gap-1.5 p-2 text-center">
        <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
          {t("plugins.calendar")}
        </span>
        <button
          type="button"
          onClick={() => (onConnect ? onConnect() : onOpenSettings?.())}
          className="wdi-accent-solid rounded-full px-2.5 py-1 text-[9.5px] font-bold transition cursor-pointer"
        >
          {t("settings.pills.connectGoogle")}
        </button>
      </div>
    );
  }

  const weekdayShort = new Intl.DateTimeFormat("it-IT", { weekday: "short" })
    .format(now)
    .replace(".", "")
    .toUpperCase();

  // Vista 1x1: giorno + prossimo evento compatto
  if (colSpan === 1 && rowSpan === 1) {
    return (
      <button
        type="button"
        onClick={() => (nextEvent ? handleOpenEvent(nextEvent) : onRefresh?.())}
        className="flex h-full min-h-0 w-full flex-col items-start justify-between p-2 text-left transition hover:bg-black/4 dark:hover:bg-white/5 cursor-pointer"
      >
        <div className="flex w-full items-center justify-between">
          <span className="text-[9px] font-extrabold tracking-wide text-rose-500">
            {weekdayShort}
          </span>
          <span className="text-[10px] font-bold tabular-nums opacity-60">
            {todayEvents.length}
          </span>
        </div>
        <div className="text-[22px] font-black leading-none tabular-nums">
          {now.getDate()}
        </div>
        <div className="w-full min-w-0">
          {nextEvent ? (
            <>
              <div className="truncate text-[8.5px] font-bold leading-tight">
                {nextEvent.title}
              </div>
              <div className="truncate text-[7.5px] tabular-nums opacity-65">
                {nextEvent.isAllDay
                  ? t("calendarMod.allDay")
                  : parseTimeParts(nextEvent).start}
              </div>
            </>
          ) : (
            <div className="truncate text-[8px] opacity-55">
              {t("calendarMod.noEvents")}
            </div>
          )}
        </div>
      </button>
    );
  }

  // Vista orizzontale timeline (2x1 / 3x1) stile dashboard
  if (rowSpan === 1) {
    const startHour = Math.max(0, Math.min(20, now.getHours()));
    const spanHours = colSpan >= 3 ? 5 : 3;
    const windowStartMin = startHour * 60;
    const windowTotalMin = spanHours * 60;
    const nowPct = Math.max(0, Math.min(100, ((nowMin - windowStartMin) / windowTotalMin) * 100));
    const hours = Array.from({ length: spanHours }, (_, i) => startHour + i);
    const countdown = nextEvent
      ? formatCountdown(nextEvent.startsInMinutes, nextEvent.isPast)
      : "";

    return (
      <div className="flex h-full min-h-0 w-full flex-col justify-between gap-1 overflow-hidden p-2">
        <div className="flex items-center justify-between gap-1.5 min-w-0">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-[10.5px] font-bold leading-tight">
              {nextEvent ? nextEvent.title : t("calendarMod.noEventsToday")}
            </span>
            {countdown && (
              <span className="shrink-0 text-[9.5px] font-bold tabular-nums text-sky-500 dark:text-sky-400">
                {countdown}
              </span>
            )}
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              title={t("calendarMod.refreshTitle")}
              className={`shrink-0 rounded-full p-0.5 opacity-60 hover:opacity-100 cursor-pointer ${
                isSyncing ? "animate-spin" : ""
              }`}
            >
              <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M5.64 18.36A9 9 0 0 0 19.95 13M18.36 5.64A9 9 0 0 0 4.05 11" />
              </svg>
            </button>
          )}
        </div>

        <div className="relative flex-1 min-h-[42px] overflow-hidden rounded-xl bg-black/4 dark:bg-white/5">
          {hours.map((h, i) => (
            <div
              key={h}
              style={{ left: `${(i / spanHours) * 100}%` }}
              className="pointer-events-none absolute inset-y-0 border-l border-black/8 pl-1 pt-0.5 text-[7.5px] font-semibold tabular-nums opacity-45 dark:border-white/10"
            >
              {String(h).padStart(2, "0")}
            </div>
          ))}

          {/* Indicatore ora corrente */}
          <div
            aria-hidden="true"
            style={{ left: `${nowPct}%` }}
            className="pointer-events-none absolute inset-y-1 z-20 w-[2px] rounded-full bg-rose-500"
          />

          {timedEvents.map(({ ev, startMin, endMin }) => {
            if (endMin <= windowStartMin || startMin >= windowStartMin + windowTotalMin) {
              return null;
            }
            const leftPct = Math.max(0, ((startMin - windowStartMin) / windowTotalMin) * 100);
            const rightPct = Math.min(100, ((endMin - windowStartMin) / windowTotalMin) * 100);
            const widthPct = Math.max(12, rightPct - leftPct);
            const color = ev.calendarColor || "#0ea5e9";
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => handleOpenEvent(ev)}
                title={`${ev.title} (${ev.timeRange})`}
                style={{
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  backgroundColor: `${color}38`,
                  borderColor: `${color}88`,
                }}
                className="absolute bottom-1.5 top-4 z-10 flex items-center overflow-hidden rounded-lg border px-1.5 text-left text-[8.5px] font-bold transition hover:brightness-110 cursor-pointer"
              >
                <span className="truncate">{ev.title}</span>
              </button>
            );
          })}

          {timedEvents.length === 0 && nextEvent && (
            <button
              type="button"
              onClick={() => handleOpenEvent(nextEvent)}
              className="absolute inset-x-2 bottom-1.5 top-4 z-10 flex items-center justify-between gap-1 rounded-lg bg-sky-500/18 px-2 text-left text-[8.5px] font-bold text-sky-700 dark:text-sky-200 cursor-pointer"
            >
              <span className="truncate">{nextEvent.title}</span>
              <span className="shrink-0 opacity-75">
                {nextEvent.isAllDay ? t("calendarMod.allDay") : formatShortItalianDate(nextEvent.dateIso)}
              </span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // Vista estesa (2x2 / 3x2 / 4x2): intestazione + lista agenda compatta
  const maxRows = colSpan >= 4 ? 6 : rowSpan >= 2 ? 5 : 4;
  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-1.5 overflow-hidden p-2">
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-rose-500/18 text-[10px] font-black tabular-nums text-rose-500">
            {now.getDate()}
          </span>
          <span className="truncate text-[10px] font-bold uppercase tracking-wider opacity-70">
            {todayEvents.length > 0 ? t("calendarMod.todayHeading") : t("calendarMod.upcomingHeading")}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span className="rounded-full bg-black/6 px-1.5 py-px text-[8.5px] font-bold tabular-nums opacity-70 dark:bg-white/10">
            {listEvents.length}
          </span>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              title={t("calendarMod.refreshTitle")}
              className={`rounded-full p-0.5 opacity-65 hover:opacity-100 cursor-pointer ${
                isSyncing ? "animate-spin" : ""
              }`}
            >
              <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M5.64 18.36A9 9 0 0 0 19.95 13M18.36 5.64A9 9 0 0 0 4.05 11" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {listEvents.length === 0 ? (
        <div className="my-auto text-center text-[9.5px] opacity-60">
          {t("calendarMod.noEvents")}
        </div>
      ) : (
        <div className="flex-1 min-h-0 space-y-1 overflow-y-auto pr-0.5">
          {listEvents.slice(0, maxRows).map((ev) => {
            const parts = parseTimeParts(ev);
            const dotColor = ev.calendarColor || "#0ea5e9";
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => handleOpenEvent(ev)}
                className="flex w-full items-center gap-2 rounded-lg bg-black/4 px-2 py-1 text-left transition hover:bg-black/8 dark:bg-white/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: dotColor }}
                  className="h-4 w-1 shrink-0 rounded-full"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[9.5px] font-bold leading-tight">
                    {ev.title}
                  </div>
                  <div className="flex items-center gap-1 text-[8px] opacity-65 tabular-nums">
                    <span>
                      {ev.dateIso !== todayIso
                        ? formatShortItalianDate(ev.dateIso)
                        : ev.isAllDay
                        ? t("calendarMod.allDay")
                        : parts.start}
                    </span>
                    {ev.meetLink && (
                      <span className="rounded bg-sky-500/20 px-1 text-[7.5px] font-bold text-sky-600 dark:text-sky-300">
                        Meet
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
