import { guestSettings, type GuestSettings } from "./guest-policy";

export async function loadGuestSettings(db: D1Database): Promise<GuestSettings> {
  const rows = (await db.prepare("SELECT key,value FROM trip_guide_meta WHERE key IN ('guest_chapter','guest_wishes_visible','guest_preparation_visible','guest_flirt_visible','guest_intimacy_visible')").all<{key:string;value:string}>()).results ?? [];
  return guestSettings(Object.fromEntries(rows.map(row => [row.key, row.value])));
}
export async function saveGuestSettings(db: D1Database, settings: GuestSettings): Promise<void> {
  await db.batch([
    ["guest_chapter", settings.chapter],
    ["guest_wishes_visible", settings.wishesVisible ? "1" : "0"],
    ["guest_preparation_visible", settings.preparationVisible ? "1" : "0"],
    ["guest_flirt_visible", settings.flirtVisible ? "1" : "0"],
    ["guest_intimacy_visible", settings.intimacyVisible ? "1" : "0"],
  ].map(([key, value]) => db.prepare("INSERT INTO trip_guide_meta(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(key,value)));
}
