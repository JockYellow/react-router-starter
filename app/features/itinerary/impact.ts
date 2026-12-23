export type MinuteRange = { start: number; end: number };
export type Reservation = MinuteRange & { kind: "travel" | "buffer" | "preparation" };
export type ImpactInput = {
  activity: MinuteRange;
  reservations?: Reservation[];
  occupied?: MinuteRange[];
  deadline?: number;
  travelRequired?: boolean;
  travelMinutes?: number;
};

function validate(range: MinuteRange) {
  if (!Number.isFinite(range.start) || !Number.isFinite(range.end) || range.end < range.start)
    throw new RangeError("Invalid minute range");
}

// All intervals use the same absolute minute axis and are half-open.
export function calculateScheduleImpact(input: ImpactInput) {
  validate(input.activity);
  const reservations = input.reservations ?? [];
  const occupied = input.occupied ?? [];
  [...reservations, ...occupied].forEach(validate);
  if (input.deadline !== undefined && !Number.isFinite(input.deadline))
    throw new RangeError("Invalid deadline");
  if (input.travelMinutes !== undefined && (!Number.isFinite(input.travelMinutes) || input.travelMinutes < 0))
    throw new RangeError("Invalid travel duration");
  const ranges = [input.activity, ...reservations].filter(r => r.end > r.start)
    .sort((a, b) => a.start - b.start);
  const merged: MinuteRange[] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) last.end = Math.max(last.end, range.end);
    else merged.push({ start: range.start, end: range.end });
  }
  const conflicts: MinuteRange[] = [];
  for (const range of merged) for (const busy of occupied) {
    const start = Math.max(range.start, busy.start);
    const end = Math.min(range.end, busy.end);
    if (start < end) conflicts.push({ start, end });
  }
  conflicts.sort((a, b) => a.start - b.start);
  const mergedConflicts: MinuteRange[] = [];
  for (const range of conflicts) {
    const last = mergedConflicts[mergedConflicts.length - 1];
    if (last && range.start <= last.end) last.end = Math.max(last.end, range.end);
    else mergedConflicts.push({ ...range });
  }
  const end = Math.max(input.activity.end, ...reservations.map(r => r.end));
  const missingTravel = Boolean(input.travelRequired && input.travelMinutes === undefined);
  return {
    ranges: merged,
    reservedMinutes: merged.reduce((sum, r) => sum + r.end - r.start, 0),
    conflicts: mergedConflicts,
    conflictMinutes: mergedConflicts.reduce((sum, r) => sum + r.end - r.start, 0),
    deadlineExceeded: input.deadline === undefined ? null : end > input.deadline,
    missingTravel,
    // A duration alone cannot place travel on the timeline.
    needsTravelPlacement: Boolean(input.travelRequired && !missingTravel && !reservations.some(r => r.kind === "travel")),
  };
}
