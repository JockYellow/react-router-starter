import type { Role, Slot } from "./types";
import type { DuoDeck } from "./duo-types";
import { transitPlan, transitKey } from "./transit-plan";

export type GuestChapter = "before" | "journey" | "full";
export type GuestSettings = { chapter: GuestChapter; wishesVisible: boolean; preparationVisible: boolean; flirtVisible:boolean; intimacyVisible:boolean };
export type GuestTransit = { day:number; title:string; departure:string; arrival:string; legs:{line:string;from:string;to:string}[]; estimated:boolean; selected:boolean };
export function guestTransit(slots: Slot[], meta: Record<string,string>): GuestTransit[] {
  const plan = transitPlan(meta);
  return slots.flatMap(slot => {
    const key = transitKey[slot.id];
    if (!key || slot.skipped) return [];
    const selected = plan[slot.id];
    if (!selected) return [];
    return [{day:slot.day, title:slot.title, departure:selected.departure, arrival:selected.arrival,
      estimated:!!selected.estimated, selected:!!meta[key] && selected.id === meta[key], legs:selected.legs.map(({line,from,to})=>({line,from,to}))}];
  }).sort((a,b) => a.day-b.day || a.departure.localeCompare(b.departure));
}
export function guestSettings(meta: Record<string, string>): GuestSettings {
  return {
    chapter: meta.guest_chapter === "journey" || meta.guest_chapter === "full" ? meta.guest_chapter : "before",
    wishesVisible: meta.guest_wishes_visible !== "0",
    preparationVisible: meta.guest_preparation_visible !== "0",
    flirtVisible: meta.guest_flirt_visible === "1",
    intimacyVisible: meta.guest_intimacy_visible === "1",
  };
}
export function deckVisible(role: Role, settings: GuestSettings, deck: DuoDeck): boolean {
  if (role === "owner") return true;
  if (settings.chapter === "before") return false;
  if (deck === "photo" || deck === "talk") return true;
  return settings.chapter === "full" && (deck === "flirt" ? settings.flirtVisible : settings.intimacyVisible);
}
export function guestOperationAllowed(settings: GuestSettings, op: string): boolean {
  if (op.startsWith("duoTodo")) return settings.wishesVisible;
  if (op === "check" || ["prepAdd","prepEdit","prepDelete"].includes(op)) return settings.preparationVisible;
  return settings.chapter !== "before";
}
/** A summary contains only the public day and time, with transit kept in the separate schedule. */
export function basicSlots(slots: Slot[]): Slot[] {
  return slots.map((s, index) => ({
    id: "summary-" + index, day: s.day, start_time: s.start_time, end_time: s.end_time,
    title: "行程安排", notes: "", kind: s.kind, time_mode: s.time_mode, period: s.period,
    sort_order: s.sort_order, selected_place_id: null, skipped: s.skipped,
  }));
}
export function guestMeta(meta: Record<string,string>, chapter: GuestChapter): Record<string,string> {
  if (chapter !== "before") return Object.fromEntries(Object.entries(meta).filter(([k]) =>
    k === "title" || k === "notice" || k === "google_map_url" || k.startsWith("trip_v4_") ||
    k.startsWith("trip_v5_train_") || k.startsWith("trip_v6_") || k.startsWith("trip_map_")));
  // Only the transportation selections and public guide identity are needed in the summary.
  return Object.fromEntries(Object.entries(meta).filter(([k]) =>
    k === "title" || k.startsWith("trip_v5_train_") ||
    k === "trip_v4_bus_out" || k === "trip_v4_bus_back" ||
    k === "trip_v6_region_arrive_by" || k === "trip_v6_region_leave_after"));
}
