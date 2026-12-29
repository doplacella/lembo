import React from "react";
import { useI18n } from "../../../i18n";
import { AnimatePresence, motion, type Variants } from "motion/react";
import {
  CalendarEventItem,
  CreateCalendarEventInput,
  GoogleWorkspacePayload,
} from "../../../types/plugins";

export interface CalendarHeaderProps {
  google: GoogleWorkspacePayload;
  monthTitle: string;
  monthTitleKey: string;
  navDirection: 1 | -1;
  titleVariants: Variants;
  calendarView: "month" | "week";
  setCalendarView: React.Dispatch<React.SetStateAction<"month" | "week">>;
  showCreateForm: boolean;
  showSearch: boolean;
  isSearching: boolean;
  isSyncing: boolean;
  needsSetup: boolean;
  setShowConfig: React.Dispatch<React.SetStateAction<boolean>>;
  onCreateEvent?: (input: CreateCalendarEventInput) => Promise<CalendarEventItem>;
  onRefresh: () => void;
  resetToToday: () => void;
  handleToggleCreateForm: () => void;
  handleToggleSearch: () => void;
  isExpandedView?: boolean;
  onToggleExpandedView?: () => void;
}

export const CalendarHeader: React.FC<CalendarHeaderProps> = ({
  google,
  monthTitle,
  monthTitleKey,
  navDirection,
  titleVariants,
  calendarView,
  setCalendarView,
  showCreateForm,
  showSearch,
  isSearching,
  isSyncing,
  needsSetup,
  setShowConfig,
  onCreateEvent,
  onRefresh,
  resetToToday,
  handleToggleCreateForm,
  handleToggleSearch,
  isExpandedView = false,
  onToggleExpandedView,
}) => {
  const { t } = useI18n();
  return (
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={resetToToday}
            className="shrink-0 rounded-full bg-black/8 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-800 transition hover:bg-black/14 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/16 cursor-pointer"
          >
            {t("calendar.today")}
          </button>
          <span className="relative inline-flex overflow-hidden align-middle">
            <AnimatePresence mode="wait" initial={false} custom={navDirection}>
              <motion.span
                key={monthTitleKey}
                custom={navDirection}
                variants={titleVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="inline-block truncate text-[13px] font-medium text-zinc-500 dark:text-zinc-400"
              >
                {monthTitle}
              </motion.span>
            </AnimatePresence>
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {google.authenticated && onCreateEvent && (
            <button
              type="button"
              onClick={handleToggleCreateForm}
              aria-label={showCreateForm ? t("calendar.closeCreateAria") : t("calendar.newEventAria")}
              title={showCreateForm ? t("common.cancel") : t("calendar.createEventTitle")}
              className={`flex h-6.5 w-6.5 items-center justify-center rounded-lg transition cursor-pointer ${
                showCreateForm
                  ? "wdi-accent-soft wdi-accent-text"
                  : "text-zinc-500 opacity-70 hover:bg-black/6 hover:opacity-100 dark:text-zinc-400 dark:hover:bg-white/10"
              }`}
            >
              <svg
                className={`h-3.5 w-3.5 transition-transform ${
                  showCreateForm ? "rotate-45" : ""
                }`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" d="M12 5v14M5 12h14" />
              </svg>
            </button>
          )}

          {google.authenticated && (
            <button
              type="button"
              onClick={onRefresh}
              aria-label={t("calendar.refreshEvents")}
              title={t("calendar.refreshEvents")}
              className="flex h-6.5 w-6.5 items-center justify-center rounded-lg text-zinc-500 opacity-70 transition hover:bg-black/6 hover:opacity-100 dark:text-zinc-400 dark:hover:bg-white/10 cursor-pointer"
            >
              <svg
                className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin wdi-accent-icon" : ""}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 4v5h5M20 20v-5h-5M5.64 18.36A9 9 0 0 0 19.95 13M18.36 5.64A9 9 0 0 0 4.05 11"
                />
              </svg>
            </button>
          )}

          <button
            type="button"
            onClick={() => setCalendarView("month")}
            aria-label={t("calendar.monthView")}
            title={t("calendar.monthView")}
            className={`flex h-6.5 w-6.5 items-center justify-center rounded-lg transition cursor-pointer ${
              calendarView === "month"
                ? "wdi-accent-soft wdi-accent-text"
                : "text-zinc-500 hover:bg-black/6 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
            }`}
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              viewBox="0 0 24 24"
            >
              <rect x="3" y="4" width="18" height="17" rx="2.5" />
              <path strokeLinecap="round" d="M8 2.5v3M16 2.5v3M3 9.5h18" />
              <circle cx="8" cy="14" r="0.9" fill="currentColor" stroke="none" />
              <circle cx="12" cy="14" r="0.9" fill="currentColor" stroke="none" />
              <circle cx="16" cy="14" r="0.9" fill="currentColor" stroke="none" />
              <circle cx="8" cy="17.5" r="0.9" fill="currentColor" stroke="none" />
              <circle cx="12" cy="17.5" r="0.9" fill="currentColor" stroke="none" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => setCalendarView("week")}
            aria-label={t("calendar.weekView")}
            title={t("calendar.weekView")}
            className={`flex h-6.5 w-6.5 items-center justify-center rounded-lg transition cursor-pointer ${
              calendarView === "week"
                ? "wdi-accent-soft wdi-accent-text"
                : "text-zinc-500 hover:bg-black/6 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
            }`}
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <circle cx="4.5" cy="7" r="1.2" fill="currentColor" stroke="none" />
              <circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
              <circle cx="4.5" cy="17" r="1.2" fill="currentColor" stroke="none" />
              <path strokeLinecap="round" d="M9 7h11M9 12h11M9 17h11" />
            </svg>
          </button>


          {onToggleExpandedView && (
            <button
              type="button"
              onClick={onToggleExpandedView}
              aria-pressed={isExpandedView}
              aria-label={
                isExpandedView
                  ? t("calendar.collapseView")
                  : t("calendar.expandView")
              }
              title={
                isExpandedView
                  ? t("calendar.collapseView")
                  : t("calendar.expandView")
              }
              className={`flex h-6.5 w-6.5 items-center justify-center rounded-lg transition cursor-pointer ${
                isExpandedView
                  ? "wdi-accent-soft wdi-accent-text"
                  : "text-zinc-500 hover:bg-black/6 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
              }`}
            >
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.95"
                strokeLinecap="round"
                strokeLinejoin="round"
                viewBox="0 0 24 24"
              >
                {isExpandedView ? (
                  <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />
                ) : (
                  <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                )}
              </svg>
            </button>
          )}
          {google.authenticated ? (
            <button
              type="button"
              onClick={handleToggleSearch}
              aria-label={t("calendar.searchEvents")}
              title={t("calendar.searchEvents")}
              className={`flex h-6.5 w-6.5 items-center justify-center rounded-lg transition cursor-pointer ${
                showSearch || isSearching
                  ? "wdi-accent-soft wdi-accent-text"
                  : "text-zinc-500 hover:bg-black/6 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
              }`}
            >
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                viewBox="0 0 24 24"
              >
                <circle cx="11" cy="11" r="6.5" />
                <path strokeLinecap="round" d="m19.5 19.5-3.6-3.6" />
              </svg>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowConfig((v) => !v)}
              aria-label={t("calendar.configOauth")}
              title={needsSetup ? t("calendar.closeConfig") : t("calendar.configOauth")}
              className={`flex h-6.5 w-6.5 items-center justify-center rounded-lg transition cursor-pointer ${
                needsSetup
                  ? "wdi-accent-soft wdi-accent-text"
                  : "text-zinc-500 hover:bg-black/6 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
              }`}
            >
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                viewBox="0 0 24 24"
              >
                <circle cx="12" cy="12" r="3" />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
                />
              </svg>
            </button>
          )}
        </div>
      </div>
  );
};
