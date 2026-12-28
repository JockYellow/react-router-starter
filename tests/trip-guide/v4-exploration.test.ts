import test from "node:test";
import assert from "node:assert/strict";
import {
  activityFit,
  explorationWindow,
  explorationGroups,
} from "../../app/features/trip-guide/exploration";
import { busTime, isMine } from "../../app/features/trip-guide/plan-v4";
import type { Place, Slot, Visit } from "../../app/features/trip-guide/types";
const slot = {
  id: "v4-d2-zhudong",
  day: 2,
  start_time: "09:10",
  end_time: "10:50",
  kind: "flex",
} as Slot;
const p = {
  id: "p",
  name: "藝術園區",
  category: "藝文",
  duration: "60–90 分鐘",
} as Place;
test("region time follows chosen bus and reserves boarding plus pending visits", () => {
  const w = explorationWindow(slot, {}, null, [], [p]);
  assert.equal(w.available, 85);
  assert.equal(activityFit(p, w.available).rank, 1);
  const later = explorationWindow(
    slot,
    { trip_v4_bus_out: "11:50" },
    null,
    [],
    [p]
  );
  assert.equal(later.available, 145);
  assert.equal(activityFit(p, later.available).rank, 0);
  const visit = {
    slot_id: slot.id,
    place_id: "p",
    position: 1,
    completed_at: null,
  } as Visit;
  assert.equal(
    explorationWindow(slot, { trip_v4_bus_out: "11:50" }, null, [visit], [p])
      .available,
    45
  );
  assert.equal(
    explorationWindow(
      slot,
      { trip_v4_bus_out: "11:50" },
      10 * 60,
      [{ ...visit, completed_at: "done" }],
      [p]
    ).available,
    95
  );
  assert.equal(
    explorationWindow(slot, { trip_v4_skip_beipu: "1" }, null, [], [p])
      .available,
    320
  );
});
test("groups sort by fit and preserve all options; solo roles and defaults are explicit", () => {
  const short = { ...p, id: "q", duration: "20–30 分鐘" };
  const groups = explorationGroups([p, short], slot.id, 85);
  assert.deepEqual(
    groups[0].members.map((x) => x.place.id),
    ["q", "p"]
  );
  assert.deepEqual(
    groups[0].fits.map((x) => x.place.id),
    ["q"]
  );
  assert.equal(
    busTime("v4-d2-to-beipu", { trip_v4_bus_out: "invalid" }),
    "10:50"
  );
  assert.equal(isMine({ ...slot, participant: "guest" }, "owner"), false);
});
