import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCandidateSchedule } from "../../app/features/itinerary/candidate-schedule.ts";
const zero = { min: 0, max: 0 };
const input = { departure: 840, nextFixed: 1193, outbound: { min: 15, max: 20 },
  stay: { min: 60, max: 90 }, wait: zero, returnTrip: { min: 40, max: 40 },
  requiredActivity: { min: 80, max: 80 }, preparation: zero, buffer: zero };
test("D3 reserved time and interval scenarios", () => {
  const r = analyzeCandidateSchedule(input);
  assert.deepEqual(r.latestLeave, { min: 1073, max: 1073 });
  assert.deepEqual(r.end, { min: 915, max: 950 });
  assert.deepEqual(r.slack, { min: 123, max: 158 });
});
test("opening and session delay start, crossing deadline is possible conflict", () => {
  const r = analyzeCandidateSchedule({ ...input, opening: 880, sessions: [900], nextFixed: 1080 });
  assert.deepEqual(r.start, { min: 900, max: 900 });
  assert.deepEqual(r.end, { min: 960, max: 990 });
  assert.equal(r.fit, "可能衝突");
});
test("unknown transport remains unknown", () => {
  const r = analyzeCandidateSchedule({ ...input, outbound: undefined });
  assert.equal(r.fit, "資料不足");
  assert.equal(r.end, null);
});


import { describeCandidateImpact } from "../../app/features/itinerary/candidate-schedule.ts";
test("explanations use computed risk and avoid invented arrival", () => {
  assert.match(describeCandidateImpact({ ...input, outbound: undefined }), /無法確認/);
  assert.match(describeCandidateImpact({ ...input, nextFixed: 900 }, "回程火車"), /回程火車/);
});

test("candidate end remains available without next fixed time or return reserves", () => {
  for (const missing of [{ nextFixed: undefined }, { returnTrip: undefined }, { buffer: undefined }]) {
    const r = analyzeCandidateSchedule({ ...input, ...missing });
    assert.equal(r.fit, "資料不足");
    assert.deepEqual(r.end, { min: 915, max: 950 });
    assert.deepEqual(r.finish, r.end);
    assert.equal(r.slack, null);
  }
});
test("unknown wait cannot produce a fit or end", () => {
  const r = analyzeCandidateSchedule({ ...input, wait: undefined });
  assert.equal(r.fit, "資料不足");
  assert.equal(r.end, null);
  assert.equal(r.slack, null);
});
