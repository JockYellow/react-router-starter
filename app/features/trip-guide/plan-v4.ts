import type { Slot, Role } from "./types";
import { schedules, transitPlan } from "./transit-plan";

export const lakeIds = ["v4-d1-lake", "v4-d2-lake"];
export const beipuIds = ["v4-d2-to-beipu", "v4-d2-beipu", "v4-d2-to-zhudong"];
export const transitIds = Object.keys(schedules);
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
export const busTime = (id: string, meta: Record<string, string>) =>
  transitPlan(meta)[id]?.departure ?? "";
