import data from "./transit-data.json";
import type { Slot } from "./types";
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
  initial?: string
) {
  const valid = options(id, min);
  return (
    valid.find((x) => x.id === meta[transitKey[id]]) ??
    valid.find((x) => x.id === initial) ??
    valid.find((x) => !initial || x.departure >= initial) ??
    valid[0]
  );
}
export function transitPlan(meta: Record<string, string>) {
  const out = pick("v4-d2-outbound", meta, 0, "08:08");
  const busOut = out
    ? pick("v4-d2-to-beipu", meta, timeMinutes(out.arrival) + 15, "10:50")
    : undefined;
  const busBack = busOut
    ? pick("v4-d2-to-zhudong", meta, timeMinutes(busOut.arrival) + 15, "14:45")
    : undefined;
  const skipping = meta.trip_v4_skip_beipu === "1";
  const backMin = skipping
    ? timeMinutes("14:45") + 10
    : busBack
    ? timeMinutes(busBack.arrival) + 10
    : 1440;
  const back = pick("v4-d2-return", meta, backMin);
  return {
    "d1-02": pick("d1-02", meta, timeMinutes("13:21"), "14:02"),
    "v4-d2-outbound": out,
    "v4-d2-to-beipu": busOut,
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
        ? timeMinutes(plan["v4-d2-to-beipu"]!.arrival) + 15
        : 1440;
    case "v4-d2-return":
      return meta.trip_v4_skip_beipu === "1"
        ? timeMinutes("14:45") + 10
        : plan["v4-d2-to-zhudong"]
        ? timeMinutes(plan["v4-d2-to-zhudong"]!.arrival) + 10
        : 1440;
    default:
      return 0;
  }
}
export function availableTransit(id: string, meta: Record<string, string>) {
  return options(id, transitEarliest(id, meta));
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
  const plan = transitPlan(meta),
    skipping = meta.trip_v4_skip_beipu === "1";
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
        end_time: skipping ? "14:45" : busOut?.departure ?? "",
      };
    if (s.id === "v4-d2-beipu")
      return {
        ...s,
        start_time: busOut?.arrival ?? "",
        end_time: busBack?.departure ?? "",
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
