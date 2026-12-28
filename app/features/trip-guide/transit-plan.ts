import data from "./transit-data.json";
import { isLockedSlot, type Slot } from "./types";
export type TransitLeg = {
  line: string;
  from: string;
  to: string;
  departure: string;
  arrival: string;
};
export type TransitOption = {
  id: string;
  departure: string;
  arrival: string;
  kind: "rail" | "bus";
  legs: TransitLeg[];
  source: string;
  estimated?: boolean;
};
export const schedules = data as Record<string, TransitOption[]>;
export const transitKey: Record<string, string> = {
  "d1-02": "trip_v5_train_d1",
  "v4-d2-outbound": "trip_v5_train_out",
  "v4-d2-to-beipu": "trip_v4_bus_out",
  "v4-d2-to-zhudong": "trip_v4_bus_back",
  "v4-d2-return": "trip_v5_train_back",
  "v4-d3-return": "trip_v5_train_d3",
};
export const timeMinutes = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
};
export const timeText = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
function options(id: string, min: number) {
  return (schedules[id] ?? []).filter((x) => timeMinutes(x.departure) >= min);
}
function pick(
  id: string,
  meta: Record<string, string>,
  min = 0,
  initial?: string,
  accepts: (option: TransitOption) => boolean = () => true
) {
  const valid = options(id, min).filter(accepts);
  return (
    valid.find((x) => x.id === meta[transitKey[id]]) ??
    valid.find((x) => x.id === initial) ??
    valid.find((x) => !initial || x.departure >= initial) ??
    valid[0]
  );
}
// Derive the region's transportation constraints from private fixed reservations.
// This is shared by the guide loader and the write-side transit validation.
export function reservationTransitMeta(meta: Record<string, string>, slots: Slot[]) {
  const exploration = slots.find((s) => s.id === "v4-d2-beipu");
  const returnBus = slots.find((s) => s.id === "v4-d2-to-zhudong");
  const reservations = slots.filter((s) => s.day === 2 && isLockedSlot(s) && !s.skipped &&
    s.booking_status && s.sort_order != null && exploration?.sort_order != null && returnBus?.sort_order != null &&
    s.sort_order > exploration.sort_order && s.sort_order < returnBus.sort_order &&
    Number.isFinite(timeMinutes(s.start_time)) && Number.isFinite(timeMinutes(s.end_time)));
  if (!reservations.length) return meta;
  const arriveBy = Math.min(...reservations.map((s) => timeMinutes(s.start_time) - (s.travel_minutes ?? 15) - (s.buffer_minutes ?? 15)));
  const leaveAfter = Math.max(...reservations.map((s) => timeMinutes(s.end_time) + 15));
  return { ...meta, trip_v6_region_arrive_by: timeText(arriveBy), trip_v6_region_leave_after: timeText(leaveAfter) };
}
export const beipuArrivalLimit = (meta: Record<string, string>) =>
  meta.trip_v6_region_arrive_by ? timeMinutes(meta.trip_v6_region_arrive_by) : 1440;
export const beipuReturnLimit = (meta: Record<string, string>) =>
  meta.trip_v6_region_leave_after ? timeMinutes(meta.trip_v6_region_leave_after) : 0;
function eligibleOutbound(meta: Record<string, string>) {
  const lastBus = (schedules["v4-d2-to-beipu"] ?? []).filter(
    (x) => timeMinutes(x.arrival) <= beipuArrivalLimit(meta)
  ).at(-1);
  return (schedules["v4-d2-outbound"] ?? []).filter(
    (x) => !!lastBus && timeMinutes(x.arrival) + 15 <= timeMinutes(lastBus.departure)
  );
}
export function transitPlan(meta: Record<string, string>) {
  const viableOut = eligibleOutbound(meta);
  const selectedOut = viableOut.find((x) => x.id === meta[transitKey["v4-d2-outbound"]])
    ?? viableOut.find((x) => x.id === "08:08") ?? viableOut[0];
  const eligibleBusOut = selectedOut
    ? pick("v4-d2-to-beipu", meta, timeMinutes(selectedOut.arrival) + 15,
      "10:50", (x) => timeMinutes(x.arrival) <= beipuArrivalLimit(meta))
    : undefined;
  const busBack = eligibleBusOut
    ? pick("v4-d2-to-zhudong", meta,
      Math.max(timeMinutes(eligibleBusOut.arrival) + 15, beipuReturnLimit(meta)), "14:45")
    : undefined;
  const back = busBack
    ? pick("v4-d2-return", meta, timeMinutes(busBack.arrival) + 10)
    : undefined;
  return {
    "d1-02": pick("d1-02", meta, timeMinutes("13:21"), "14:02"),
    "v4-d2-outbound": selectedOut,
    "v4-d2-to-beipu": eligibleBusOut,
    "v4-d2-to-zhudong": busBack,
    "v4-d2-return": back,
    "v4-d3-return": pick("v4-d3-return", meta, timeMinutes("19:53"), "20:29"),
  } as Record<string, TransitOption | undefined>;
}
export function transitEarliest(id: string, meta: Record<string, string>) {
  const plan = transitPlan(meta);
  switch (id) {
    case "d1-02":
      return timeMinutes("13:21");
    case "v4-d3-return":
      return timeMinutes("19:53");
    case "v4-d2-to-beipu":
      return plan["v4-d2-outbound"]
        ? timeMinutes(plan["v4-d2-outbound"]!.arrival) + 15
        : 1440;
    case "v4-d2-to-zhudong":
      return plan["v4-d2-to-beipu"]
        ? Math.max(timeMinutes(plan["v4-d2-to-beipu"]!.arrival) + 15, beipuReturnLimit(meta))
        : 1440;
    case "v4-d2-return":
      return plan["v4-d2-to-zhudong"]
        ? timeMinutes(plan["v4-d2-to-zhudong"]!.arrival) + 10
        : 1440;
    default:
      return 0;
  }
}
export function availableTransit(id: string, meta: Record<string, string>) {
  const valid = options(id, transitEarliest(id, meta));
  if (id === "v4-d2-to-beipu")
    return valid.filter((x) => timeMinutes(x.arrival) <= beipuArrivalLimit(meta));
  if (id === "v4-d2-outbound")
    return eligibleOutbound(meta);
  return valid;
}
export const transitBoardingReserve = (id: string) =>
  id === "v4-d2-return" ? 10 : 15;
export function suggestedTransit(
  id: string,
  meta: Record<string, string>,
  now: number | null
) {
  return availableTransit(id, meta).find(
    (x) =>
      now === null ||
      timeMinutes(x.departure) >= now + transitBoardingReserve(id)
  );
}
export function adjustTransitSlots(
  slots: Slot[],
  meta: Record<string, string>
) {
  const plan = transitPlan(meta);
  const out = plan["v4-d2-outbound"],
    busOut = plan["v4-d2-to-beipu"],
    busBack = plan["v4-d2-to-zhudong"],
    back = plan["v4-d2-return"];
  return slots.map((s) => {
    if (s.id in schedules) {
      const option = plan[s.id];
      return {
        ...s,
        start_time: option?.departure ?? "",
        end_time: option?.arrival ?? "",
      };
    }
    if (s.id === "d1-03" && plan["d1-02"]) {
      const start = timeMinutes(plan["d1-02"]!.arrival) + 10;
      return {
        ...s,
        start_time: timeText(start),
        end_time: timeText(start + 15),
      };
    }
    if (s.id === "v4-d2-zhudong")
      return {
        ...s,
        start_time: out?.arrival ?? "",
        end_time: busOut?.departure ?? "",
      };
    if (s.id === "v4-d2-beipu")
      return {
        ...s,
        start_time: busOut?.arrival ?? "",
        end_time: busOut && busBack ? timeText(Math.min(beipuArrivalLimit(meta), timeMinutes(busBack.departure))) : "",
      };
    if (s.id === "v4-d2-rest" && back)
      return {
        ...s,
        start_time: timeText(timeMinutes(back.arrival) + 10),
        end_time: "",
      };
    if (s.id === "d3-13" && plan["v4-d3-return"])
      return { ...s, start_time: plan["v4-d3-return"]!.arrival };
    return s;
  });
}
