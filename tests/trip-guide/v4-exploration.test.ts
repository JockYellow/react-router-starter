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
  assert.equal(w.available, 93);
  assert.equal(activityFit(p, w.available).rank, 1);
  const later = explorationWindow(
    slot,
    { trip_v4_bus_out: "12:50" },
    null,
    [],
    [p]
  );
  assert.equal(later.available, 213);
  assert.equal(activityFit(p, later.available).rank, 0);
  const visit = {
    slot_id: slot.id,
    place_id: "p",
    position: 1,
    completed_at: null,
  } as Visit;
  assert.equal(
    explorationWindow(slot, { trip_v4_bus_out: "12:50" }, null, [visit], [p])
      .available,
    113
  );
  assert.equal(
    explorationWindow(
      slot,
      { trip_v4_bus_out: "12:50" },
      10 * 60,
      [{ ...visit, completed_at: "done" }],
      [p]
    ).available,
    155
  );
  assert.equal(
    explorationWindow(slot, { trip_v4_skip_beipu: "1" }, null, [], [p])
      .available,
    93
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
import {
  transitPlan,
  availableTransit,
  adjustTransitSlots,
  suggestedTransit,
  reservationTransitMeta,
} from "../../app/features/trip-guide/transit-plan";
import {
  journeyTiming,
  journeyTargetText,
} from "../../app/features/trip-guide/journey-clock";
test("dated railway and bus connections automatically recompute both regions", () => {
  const plan = transitPlan({});
  assert.equal(plan["v4-d2-outbound"]?.departure, "08:08");
  assert.deepEqual(
    plan["v4-d2-outbound"]?.legs.map((x) => x.line),
    ["1790 次", "1808 次"]
  );
  assert.equal(plan["v4-d2-return"]?.departure, "15:12");
  assert.equal(plan["v4-d3-return"]?.arrival, "20:48");
  assert(!availableTransit("v4-d2-to-beipu", {}).some((x) => x.id === "11:50"));
  assert.equal(
    transitPlan({ trip_v5_train_out: "10:29" })["v4-d2-to-beipu"]?.departure,
    "12:50"
  );
  assert.equal(
    transitPlan({ trip_v4_bus_back: "15:45" })["v4-d2-return"]?.departure,
    "16:12"
  );
  assert.equal(
    suggestedTransit("v4-d2-outbound", {}, 9 * 60)?.departure,
    "09:29"
  );
  const adjusted = adjustTransitSlots([slot], { trip_v5_train_out: "10:29" });
  assert.equal(adjusted[0].start_time, "11:07");
  assert.equal(adjusted[0].end_time, "12:50");
});
test("live countdown uses boarding deadlines and keeps solo activities separate", () => {
  const bus = {
    ...slot,
    id: "v4-d2-to-beipu",
    start_time: "10:50",
    end_time: "11:04",
  } as Slot;
  const timing = journeyTiming([slot, bus], "owner", 10 * 60 + 23);
  assert.equal(timing.current?.slot.id, slot.id);
  assert.equal(timing.target?.slot.id, bus.id);
  assert.equal(journeyTargetText(timing.target!, 10 * 60 + 23).remaining, 27);
  assert.equal(journeyTargetText(timing.target!, 10 * 60 + 23).leaveIn, 12);
  assert.equal(
    journeyTiming([{ ...bus, participant: "guest" }], "owner", 600).target,
    undefined
  );
});

test("a fixed region booking bounds exploration and all selectable connections", () => {
  const beipu = { ...slot, id: "v4-d2-beipu", sort_order: 40 };
  const bus = { ...slot, id: "v4-d2-to-zhudong", sort_order: 50 };
  const reserved = { ...slot, id: "reservation", kind: "fixed", sort_order: 45, booking_status: "已預約", start_time: "14:15", end_time: "15:15", travel_minutes: 15, buffer_minutes: 15 } as Slot;
  const meta = reservationTransitMeta({}, [beipu, bus, reserved]);
  const plan = transitPlan(meta);
  assert.equal(plan["v4-d2-to-zhudong"]?.departure, "15:45");
  assert.equal(plan["v4-d2-return"]?.departure, "16:12");
  assert.equal(explorationWindow(beipu, meta, null, [], [p]).end, 13 * 60 + 45);
  assert.equal(explorationWindow(beipu, meta, null, [], [p]).available, 161);
  assert(!availableTransit("v4-d2-to-beipu", meta).some(x => x.id === "13:50"));
  assert(!availableTransit("v4-d2-to-zhudong", meta).some(x => x.id === "14:45"));
  assert(!availableTransit("v4-d2-outbound", meta).some(x => x.id === "13:29"));
  const stale = transitPlan({...meta, trip_v5_train_out:"13:29",trip_v4_bus_out:"13:50",trip_v4_bus_back:"14:45",trip_v4_skip_beipu:"1"});
  assert.equal(stale["v4-d2-outbound"]?.departure,"08:08");
  assert.equal(stale["v4-d2-to-beipu"]?.departure,"10:50");
  assert.equal(stale["v4-d2-to-zhudong"]?.departure,"15:45");
});
