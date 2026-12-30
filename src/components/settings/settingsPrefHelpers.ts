import type { Dispatch, KeyboardEvent, SetStateAction } from "react";
import type { CalendarListItem, SharedDriveItem } from "../../types/plugins";
import { savePrefJson } from "../../utils/preferences";

export function createPrefUpdater<T extends object>(
  setter: Dispatch<SetStateAction<T>>,
  storageKey: string,
  onAfterUpdate?: (patch: Partial<T>, next: T) => void
): (patch: Partial<T>) => void {
  return (patch: Partial<T>) => {
    setter((prev) => {
      const next = { ...prev, ...patch };
      savePrefJson(storageKey, next);
      onAfterUpdate?.(patch, next);
      return next;
    });
  };
}

export function computeNextCalendarIds(
  allCals: CalendarListItem[],
  enabledCalendarIds: string[] | null | undefined,
  calendarId: string
): string[] | null {
  if (allCals.length === 0) return null;
  const defaultIds = allCals
    .filter((c) => c.selected || c.primary)
    .map((c) => (c.primary ? "primary" : c.id));
  const currentSet = new Set(
    enabledCalendarIds === null || enabledCalendarIds === undefined
      ? defaultIds.length > 0
        ? defaultIds
        : [allCals[0].primary ? "primary" : allCals[0].id]
      : enabledCalendarIds
  );
  if (currentSet.has(calendarId)) {
    if (currentSet.size <= 1) return null;
    currentSet.delete(calendarId);
  } else {
    currentSet.add(calendarId);
  }
  return Array.from(currentSet);
}

export function computeNextSharedDriveIds(
  sharedDrives: SharedDriveItem[],
  enabledSharedDriveIds: string[] | null,
  driveId: string
): string[] | null {
  const allIds = sharedDrives.map((d) => d.id);
  const currentSet = new Set(
    enabledSharedDriveIds === null ? allIds : enabledSharedDriveIds
  );
  if (currentSet.has(driveId)) {
    currentSet.delete(driveId);
  } else {
    currentSet.add(driveId);
  }
  const nextIds = Array.from(currentSet);
  return nextIds.length === allIds.length ? null : nextIds;
}

export function buildHotkeyComboFromEvent(
  e: KeyboardEvent<HTMLButtonElement>
): string | null {
  if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return null;

  const parts: string[] = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  if (e.metaKey) parts.push("Win");
  if (parts.length === 0) return null;

  let mainKey = e.key === " " ? "Space" : e.key.toUpperCase();
  if (mainKey.startsWith("ARROW")) mainKey = mainKey.replace("ARROW", "");
  parts.push(mainKey);

  return parts.join("+");
}
