import { isLockedSlot, type Slot, type Role } from "./types";
import {
  isExploration,
  isMine,
  beipuIds,
  busChoices,
  busKey,
  busTime,
} from "./plan-v4";

export const v4Operations = [
  "visitAdd",
  "visitComplete",
  "visitRemove",
  "busChoice",
  "beipuChoice",
] as const;
const read = (f: FormData, k: string) =>
  String(f.get(k) ?? "")
    .trim()
    .slice(0, 100);
const bad = (error: string, status = 400) => ({ error, status });
const good = () => ({ status: 200 });
export async function updateV4(
  db: D1Database,
  role: Role,
  f: FormData
): Promise<{ status: number; error?: string }> {
  const op = read(f, "op"),
    id = read(f, "id"),
    place = read(f, "place"),
    value = read(f, "value");
  const slot = await db
    .prepare("SELECT * FROM trip_guide_slots WHERE id=?")
    .bind(id)
    .first<Slot>();
  if (!slot || !isMine(slot, role)) return bad("此時段無法操作。", 403);
  if (op === "beipuChoice") {
    if (id !== "v4-d2-zhudong" || !["0", "1"].includes(value))
      return bad("北埔行程設定無效。");
    if (
      value === "1" &&
      (await db
        .prepare(
          "SELECT 1 FROM trip_guide_slots WHERE id IN (?,?,?) AND completed_at IS NOT NULL"
        )
        .bind(...beipuIds)
        .first())
    )
      return bad("北埔行程已開始或完成，請先確認狀態。");
    await db
      .prepare(
        "INSERT INTO trip_guide_meta(key,value) VALUES ('trip_v4_skip_beipu',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value"
      )
      .bind(value)
      .run();
    return good();
  }
  if (op === "busChoice") {
    if (!busChoices[id]?.includes(value) || slot.completed_at || slot.skipped)
      return bad("班次無效或時段已結束。");
    const rows = (
      await db
        .prepare(
          "SELECT key,value FROM trip_guide_meta WHERE key IN ('trip_v4_bus_out','trip_v4_bus_back','trip_v4_skip_beipu')"
        )
        .all<{ key: string; value: string }>()
    ).results;
    const meta = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    if (meta.trip_v4_skip_beipu === "1") return bad("請先恢復北埔行程。");
    meta[busKey(id)] = value;
    const out = busTime("v4-d2-to-beipu", meta),
      back = busTime("v4-d2-to-zhudong", meta);
    if (out >= back) return bad("回程需晚於去程，請先選擇適合的回程班次。");
    await db
      .prepare(
        "INSERT INTO trip_guide_meta(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value"
      )
      .bind(busKey(id), value)
      .run();
    return good();
  }
  if (
    !isExploration(id) ||
    isLockedSlot(slot) ||
    slot.skipped ||
    slot.completed_at
  )
    return bad("這個探索時段已關閉。");
  if (
    id === "v4-d2-beipu" &&
    (await db
      .prepare(
        "SELECT 1 FROM trip_guide_meta WHERE key='trip_v4_skip_beipu' AND value='1'"
      )
      .first())
  )
    return bad("請先恢復北埔行程。");
  if (op === "visitAdd") {
    const valid = await db
      .prepare(
        "SELECT 1 FROM trip_guide_options o JOIN trip_guide_places p ON p.id=o.place_id WHERE o.slot_id=? AND o.place_id=? AND p.status!='排除'"
      )
      .bind(id, place)
      .first();
    if (!valid) return bad("地點不在這個探索時段。");
    await db
      .prepare(
        "INSERT OR IGNORE INTO trip_guide_visits(slot_id,place_id,position) SELECT ?,?,COALESCE(MAX(position),0)+1 FROM trip_guide_visits WHERE slot_id=?"
      )
      .bind(id, place, id)
      .run();
    return good();
  }
  if (op === "visitRemove") {
    await db
      .prepare(
        "DELETE FROM trip_guide_visits WHERE slot_id=? AND place_id=? AND completed_at IS NULL"
      )
      .bind(id, place)
      .run();
    return good();
  }
  if (op === "visitComplete" && ["0", "1"].includes(value)) {
    await db
      .prepare(
        "UPDATE trip_guide_visits SET completed_at=CASE WHEN ?='1' THEN COALESCE(completed_at,CURRENT_TIMESTAMP) ELSE NULL END WHERE slot_id=? AND place_id=?"
      )
      .bind(value, id, place)
      .run();
    return good();
  }
  return bad("探索操作無效。");
}
