import test from "node:test";
import assert from "node:assert/strict";
import { findFreeWindows } from "../../app/features/itinerary/free-windows.ts";
import { assessCandidateTiming } from "../../app/features/itinerary/candidate-timing.ts";

test("clips, merges and sorts occupied intervals without double counting", () => {
  assert.deepEqual(findFreeWindows({ start: 0, end: 400 }, [
    { start: 100, end: 130 }, { start: 120, end: 180 },
    { start: -10, end: 7 }, { start: 270, end: 300 }, { start: 390, end: 420 }
  ]), [
    { start: 7, end: 100, minutes: 93 },
    { start: 180, end: 270, minutes: 90 },
    { start: 300, end: 390, minutes: 90 }
  ]);
});
test("supports 353-minute window and empty/touching intervals", () => {
  assert.deepEqual(findFreeWindows({ start: 100, end: 453 }, [{ start: 453, end: 500 }]),
    [{ start: 100, end: 453, minutes: 353 }]);
  assert.deepEqual(findFreeWindows({ start: 0, end: 10 }, [{ start: 0, end: 5 }, { start: 5, end: 10 }]), []);
  assert.throws(() => findFreeWindows({ start: 10, end: 0 }, []), RangeError);
});
test("candidate within free window requires travel information", () => {
  const zero = { min: 0, max: 0 };
  const input = { departure: 100, nextFixed: 453, stay: { min: 90, max: 120 },
    wait: zero, returnTrip: zero, requiredActivity: zero, preparation: zero, buffer: zero };
  assert.equal(assessCandidateTiming(input).fit, "資料不足");
  const result = assessCandidateTiming({ ...input, outbound: { min: 20, max: 30 } });
  assert.deepEqual(result.slack, { min: 203, max: 243 });
  assert.equal(result.fit, "充裕");
});
