import test from "node:test";
import assert from "node:assert/strict";
import { assessCandidateTiming } from "../../app/features/itinerary/candidate-timing.ts";
const zero = { min: 0, max: 0 };
const base = {
  departure: 600, nextFixed: 720, outbound: { min: 10, max: 15 },
  stay: { min: 30, max: 40 }, wait: { min: 5, max: 10 },
  returnTrip: { min: 10, max: 15 }, requiredActivity: { min: 5, max: 5 },
  preparation: { min: 5, max: 5 }, buffer: { min: 5, max: 5 }
};
test("sums distinct components once and preserves ranges", () => {
  const result = assessCandidateTiming(base);
  assert.deepEqual(result.arrival, { min: 610, max: 615 });
  assert.deepEqual(result.finish, { min: 645, max: 665 });
  assert.deepEqual(result.slack, { min: 25, max: 50 });
  assert.equal(result.fit, "合適");
});
test("classifies all levels using worst and best case", () => {
  for (const [nextFixed, fit] of [[725, "充裕"], [720, "合適"], [699, "偏緊"], [690, "可能衝突"], [669, "明確衝突"]] as const)
    assert.equal(assessCandidateTiming({ ...base, nextFixed }).fit, fit);
});
test("unknown travel is not zero and explicit zero is accepted", () => {
  const unknown = assessCandidateTiming({ ...base, outbound: undefined });
  assert.equal(unknown.fit, "資料不足");
  assert.equal(unknown.arrival, null);
  assert.equal(unknown.finish, null);
  assert.deepEqual(unknown.missing, ["outbound"]);
  assert.equal(assessCandidateTiming({ ...base, outbound: zero }).fit, "充裕");
});
test("missing deadline and invalid durations", () => {
  assert.equal(assessCandidateTiming({ ...base, nextFixed: undefined }).fit, "資料不足");
  assert.throws(() => assessCandidateTiming({ ...base, stay: { min: 20, max: 10 } }), RangeError);
});
