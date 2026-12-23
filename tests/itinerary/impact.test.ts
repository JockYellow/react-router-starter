import test from "node:test";
import assert from "node:assert/strict";
import { calculateScheduleImpact } from "../../app/features/itinerary/impact.ts";

test("merges overlapping reservations and conflicts", () => {
  const result = calculateScheduleImpact({
    activity: { start: 100, end: 160 },
    reservations: [{ kind: "buffer", start: 150, end: 170 }, { kind: "travel", start: 90, end: 110 }],
    occupied: [{ start: 95, end: 120 }, { start: 110, end: 130 }],
    deadline: 165,
  });
  assert.deepEqual(result.ranges, [{ start: 90, end: 170 }]);
  assert.equal(result.reservedMinutes, 80);
  assert.equal(result.conflictMinutes, 35);
  assert.equal(result.deadlineExceeded, true);
});
test("does not invent travel or assume touching intervals conflict", () => {
  const result = calculateScheduleImpact({ activity: { start: 10, end: 20 }, occupied: [{ start: 20, end: 30 }], travelRequired: true });
  assert.equal(result.missingTravel, true);
  assert.equal(result.conflictMinutes, 0);
  assert.equal(result.deadlineExceeded, null);
});
test("reports unplaced travel and rejects invalid ranges", () => {
  assert.equal(calculateScheduleImpact({ activity: { start: 0, end: 5 }, travelRequired: true, travelMinutes: 10 }).needsTravelPlacement, true);
  assert.throws(() => calculateScheduleImpact({ activity: { start: 5, end: 0 } }), RangeError);
});
