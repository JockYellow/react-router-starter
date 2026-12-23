import type { MinuteRange } from "./impact";

export type FreeWindow = MinuteRange & { minutes: number };

// Returns the complement of occupied intervals inside the requested window.
// All times must share the same minute axis. Intervals are half-open.
export function findFreeWindows(window: MinuteRange, occupied: MinuteRange[]): FreeWindow[] {
  for (const r of [window, ...occupied]) {
    if (!Number.isFinite(r.start) || !Number.isFinite(r.end) || r.end < r.start)
      throw new RangeError("Invalid minute range");
  }
  const busy = occupied.map(r => ({ start: Math.max(window.start, r.start), end: Math.min(window.end, r.end) }))
    .filter(r => r.start < r.end).sort((a, b) => a.start - b.start);
  const free: FreeWindow[] = [];
  let cursor = window.start;
  for (const r of busy) {
    if (r.start > cursor) free.push({ start: cursor, end: r.start, minutes: r.start - cursor });
    cursor = Math.max(cursor, r.end);
  }
  if (cursor < window.end) free.push({ start: cursor, end: window.end, minutes: window.end - cursor });
  return free;
}
