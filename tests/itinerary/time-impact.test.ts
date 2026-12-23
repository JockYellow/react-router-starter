import test from "node:test";
import assert from "node:assert/strict";
import {
  clockMinutes,
  clockLabel,
} from "../../app/features/trip-guide/TimeImpact.tsx";

test("clock input validates hours and minutes", () => {
  assert.equal(clockMinutes("09:05"), 545);
  assert.equal(clockMinutes("24:00"), undefined);
  assert.equal(clockMinutes("09:70"), undefined);
  assert.equal(clockMinutes(""), undefined);
});
test("clock labels retain day offsets", () => {
  assert.equal(clockLabel(545), "09:05");
  assert.equal(clockLabel(1450), "+ 1 日 00:10");
  assert.equal(clockLabel(-10), "前 1 日 23:50");
});
test("legacy duration ranges are read without guessing unknown times", async () => {
  const { stayRange } = await import(
    "../../app/features/trip-guide/TimeImpact.tsx"
  );
  assert.deepEqual(stayRange({ duration: "約60–90 分" }), { min: 60, max: 90 });
  assert.deepEqual(stayRange({ duration: "15 分鐘" }), { min: 15, max: 15 });
  assert.equal(stayRange({ duration: "待確認" }), undefined);
  assert.equal(stayRange({ duration: "90–60 分" }), undefined);
  assert.deepEqual(
    stayRange({ duration: "30–60 分", duration_min: 15, duration_max: 20 }),
    { min: 15, max: 20 }
  );
});
