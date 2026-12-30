import React from "react";
import { EtchedDivider } from "../ui/EtchedDivider";
import {
  CalendarEventItem,
  NoteTag,
  NotesPreferences,
  NotesStatePayload,
  PomodoroFocusTarget,
  PomodoroPhase,
  PomodoroPreferences,
  PomodoroState,
} from "../../types/plugins";
import { NotesExpandedCard } from "./NotesWidget";
import { PomodoroExpandedCard } from "./PomodoroWidget";

interface FocusExpandedCardProps {
  notes: NotesStatePayload;
  notesPrefs: NotesPreferences;
  onAddNote: (text: string, isTodo: boolean, tag?: NoteTag) => void;
  onToggleNoteDone: (id: string) => void;
  onToggleNotePin: (id: string) => void;
  onSetNoteTag?: (id: string, tag: NoteTag) => void;
  onDeleteNote: (id: string) => void;
  onClearCompletedNotes: () => void;
  pomodoro: PomodoroState;
  pomodoroPrefs: PomodoroPreferences;
  onPomodoroToggleRunning: () => void;
  onPomodoroReset: () => void;
  onPomodoroSwitchPhase: (phase: PomodoroPhase) => void;
  onPomodoroSetCustomMinutes?: (minutes: number) => void;
  onPomodoroToggleSound?: () => void;
  todayEvents?: CalendarEventItem[];
  googleAuthenticated?: boolean;
  pomodoroTarget?: PomodoroFocusTarget;
  onPomodoroSelectTarget?: (target: PomodoroFocusTarget) => void;
  eyeBreakEnabled?: boolean;
  onToggleEyeBreak?: () => void;
  eyeBreakDue?: boolean;
  eyeBreakSecondsLeft?: number | null;
  onStartEyeBreak?: () => void;
  onDismissEyeBreak?: () => void;
}

export const FocusExpandedCard: React.FC<FocusExpandedCardProps> = ({
  notes,
  notesPrefs,
  onAddNote,
  onToggleNoteDone,
  onToggleNotePin,
  onSetNoteTag,
  onDeleteNote,
  onClearCompletedNotes,
  pomodoro,
  pomodoroPrefs,
  onPomodoroToggleRunning,
  onPomodoroReset,
  onPomodoroSwitchPhase,
  onPomodoroSetCustomMinutes,
  onPomodoroToggleSound,
  todayEvents = [],
  googleAuthenticated = false,
  pomodoroTarget,
  onPomodoroSelectTarget,
  eyeBreakEnabled,
  onToggleEyeBreak,
  eyeBreakDue,
  eyeBreakSecondsLeft,
  onStartEyeBreak,
  onDismissEyeBreak,
}) => {
  const firstActiveTodo =
    notes.items.find((i) => i.isTodo && !i.done)?.text ?? null;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="grid grid-cols-[minmax(0,1fr)_2px_minmax(0,1fr)] items-stretch gap-3"
    >
      {/* SEZIONE DI SINISTRA: Note Rapide & To-Do (Card Sottile, raggio 16 px) */}
      <div className="flex h-full min-w-0 flex-col rounded-2xl border border-black/10 bg-black/3 p-3.5 dark:border-white/10 dark:bg-white/4">
        <NotesExpandedCard
          notes={notes}
          prefs={notesPrefs}
          onAddItem={onAddNote}
          onToggleDone={onToggleNoteDone}
          onTogglePin={onToggleNotePin}
          onSetItemTag={onSetNoteTag}
          onDeleteItem={onDeleteNote}
          onClearCompleted={onClearCompletedNotes}
        />
      </div>

      <EtchedDivider orientation="vertical" />

      {/* SEZIONE DI DESTRA: Timer Pomodoro (Card Sottile, raggio 16 px, area utile 283 px) */}
      <div className="flex h-full min-w-0 flex-col rounded-2xl border border-black/10 bg-black/3 p-3.5 dark:border-white/10 dark:bg-white/4">
        <PomodoroExpandedCard
          pomodoro={pomodoro}
          prefs={pomodoroPrefs}
          activeTaskTitle={firstActiveTodo}
          noteItems={notes.items}
          todayEvents={todayEvents}
          googleAuthenticated={googleAuthenticated}
          focusTarget={pomodoroTarget}
          onSelectFocusTarget={onPomodoroSelectTarget}
          eyeBreakEnabled={eyeBreakEnabled}
          onToggleEyeBreak={onToggleEyeBreak}
          eyeBreakDue={eyeBreakDue}
          eyeBreakSecondsLeft={eyeBreakSecondsLeft}
          onStartEyeBreak={onStartEyeBreak}
          onDismissEyeBreak={onDismissEyeBreak}
          onToggleRunning={onPomodoroToggleRunning}
          onReset={onPomodoroReset}
          onSwitchPhase={onPomodoroSwitchPhase}
          onSetCustomMinutes={onPomodoroSetCustomMinutes}
          onToggleSound={onPomodoroToggleSound}
        />
      </div>
    </div>
  );
};
