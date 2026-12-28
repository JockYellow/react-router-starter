import type { Slot, Role } from "./types";

export const lakeIds = ["v4-d1-lake", "v4-d2-lake"];
export const beipuIds = ["v4-d2-to-beipu", "v4-d2-beipu", "v4-d2-to-zhudong"];
export const transitIds = [
  "v4-d2-outbound",
  "v4-d2-to-beipu",
  "v4-d2-to-zhudong",
  "v4-d2-return",
];
export const isExploration = (id: string) =>
  [
    "v4-d1-city",
    "v4-d2-zhudong",
    "v4-d2-beipu",
    "v4-d3-guest",
    "v4-d3-afternoon",
  ].includes(id);
export const isMine = (slot: Slot, role: Role) =>
  !slot.participant || slot.participant === "both" || slot.participant === role;
export const busChoices: Record<string, string[]> = {
  "v4-d2-to-beipu": ["10:50", "11:20", "11:50", "12:50", "13:50"],
  "v4-d2-to-zhudong": ["13:45", "14:45", "15:45", "17:15"],
};
export const busKey = (id: string) =>
  id === "v4-d2-to-beipu" ? "trip_v4_bus_out" : "trip_v4_bus_back";
export const busTime = (id: string, meta: Record<string, string>) => {
  const selected = meta[busKey(id)];
  return busChoices[id]?.includes(selected)
    ? selected
    : id === "v4-d2-to-beipu"
    ? "10:50"
    : "14:45";
};

export const busRideMinutes = (id: string, time: string) =>
  id === "v4-d2-to-zhudong" ? 17 : time === "11:20" ? 25 : 14;
