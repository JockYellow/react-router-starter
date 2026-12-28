import { transitBoardingReserve } from "./transit-plan";
import { isLockedSlot, type Slot, type Role } from "./types";
import { isMine, transitIds } from "./plan-v4";
import { clockMinutes, clockLabel } from "./TimeImpact";
export function shortDuration(mins: number) {
  const n = Math.max(0, Math.floor(mins));
  return n >= 60
    ? Math.floor(n / 60) + " 小時" + (n % 60 ? " " + (n % 60) + " 分" : "")
    : n + " 分鐘";
}
export const boardingSlot = (slot: Slot) =>
  transitIds.includes(slot.id) ||
  slot.id === "v4-d3-return" ||
  slot.id === "d1-02";
export function departureReserve(slot: Slot) {
  if (boardingSlot(slot)) return transitBoardingReserve(slot.id);
  if (slot.id === "d1-01" || slot.id === "d3-14") return 15;
  return (slot.travel_minutes ?? 0) + (slot.buffer_minutes ?? 0);
}
export function journeyTiming(slots: Slot[], role: Role, now: number) {
  const pending = slots.filter(
    (s) => isMine(s, role) && !s.skipped && !s.completed_at
  );
  const timed = pending
    .flatMap((s) => {
      const start = clockMinutes(s.start_time),
        end = clockMinutes(s.end_time);
      return start === undefined ? [] : [{ slot: s, start, end }];
    })
    .sort((a, b) => a.start - b.start);
  const current = timed.find(
    (x) => x.start <= now && x.end !== undefined && x.end > now
  );
  const upcoming = timed.find((x) => x.start > now);
  const targets = timed.filter(
    (x) =>
      (boardingSlot(x.slot) || isLockedSlot(x.slot) || !!x.slot.is_required) &&
      x.start >= now
  );
  const target = targets[0] ?? upcoming;
  const fixedNext = timed.find(
    (x) =>
      isLockedSlot(x.slot) && x.start >= now && x.slot.id !== target?.slot.id
  );
  const missed = timed
    .filter(
      (x) =>
        boardingSlot(x.slot) &&
        x.start < now &&
        (x.slot.day === 2 || (x.end ?? x.start + 15) > now - 20)
    )
    .at(-1);
  return {
    current,
    upcoming,
    target,
    fixedNext,
    missed,
    focus:
      current?.slot ?? upcoming?.slot ?? pending.find((s) => !s.start_time),
  };
}
export function journeyTargetText(
  target: NonNullable<ReturnType<typeof journeyTiming>["target"]>,
  now: number
) {
  const reserve = departureReserve(target.slot),
    leave = target.start - reserve;
  return {
    remaining: target.start - now,
    leaveIn: leave - now,
    leave: clockLabel(leave),
    reserve,
    late: now > leave,
  };
}
