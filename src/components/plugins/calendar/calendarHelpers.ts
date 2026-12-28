export const CALENDAR_WHEEL_THRESHOLD = 36;
export const CALENDAR_WHEEL_COOLDOWN_MS = 230;
export const CALENDAR_EASE_SMOOTH: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function isInsideScrollableArea(
  target: EventTarget | null,
  root: HTMLElement | null
): boolean {
  if (!(target instanceof HTMLElement) || !root) return false;
  if (target.closest("form, input, textarea, select")) return true;
  let el: HTMLElement | null = target;
  while (el && el !== root) {
    const style = window.getComputedStyle(el);
    if (
      (style.overflowY === "auto" || style.overflowY === "scroll") &&
      el.scrollHeight > el.clientHeight + 1
    ) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}
