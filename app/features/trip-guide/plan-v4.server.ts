import { transitKey, availableTransit, reservationTransitMeta } from "./transit-plan";
import { isLockedSlot, type Slot, type Role } from "./types";
import { isExploration, isMine } from "./plan-v4";

export const v4Operations = [
  "visitAdd",
  "visitComplete",
  "visitCheck",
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
          "SELECT 1 FROM trip_guide_slots WHERE id=? AND completed_at IS NOT NULL"
        )
        .bind("v4-d2-beipu")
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
    if (!transitKey[id] || slot.completed_at || slot.skipped)
      return bad("班次無效或時段已結束。");
    const rows = (
      await db
        .prepare(
          "SELECT key,value FROM trip_guide_meta WHERE key LIKE 'trip_v4_%' OR key LIKE 'trip_v5_train_%'"
        )
        .all<{ key: string; value: string }>()
    ).results;
    const regionSlots = (await db.prepare("SELECT * FROM trip_guide_slots WHERE day=2").all<Slot>()).results;
    const meta = reservationTransitMeta(Object.fromEntries(rows.map((r) => [r.key, r.value])), regionSlots);
    if (!availableTransit(id, meta).some((x) => x.id === value))
      return bad("此班次無法與前一段接駁，請選擇其他班次。");
    await db
      .prepare(
        "INSERT INTO trip_guide_meta(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value"
      )
      .bind(transitKey[id], value)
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
  if (op === "visitAdd" || op === "visitCheck") {
    if (op === "visitCheck" && !["0", "1"].includes(value)) return bad("探索狀態無效。");
    if (await db.prepare("SELECT 1 FROM trip_guide_slots WHERE day=? AND selected_place_id=? AND booking_status<>'' AND (kind='fixed' OR time_mode='fixed') AND skipped=0").bind(slot.day, place).first())
      return bad("這個地點已有固定預約時段。");
    const valid = await db
      .prepare(
        "SELECT 1 FROM trip_guide_options o JOIN trip_guide_places p ON p.id=o.place_id WHERE o.slot_id=? AND o.place_id=? AND p.status!='排除'"
      )
      .bind(id, place)
      .first();
    if (!valid) return bad("地點不在這個探索時段。");
    if (op === "visitCheck") {
      if (value === "1") {
        await db.prepare("INSERT INTO trip_guide_visits(slot_id,place_id,position,completed_at) SELECT ?,?,COALESCE(MAX(position),0)+1,CURRENT_TIMESTAMP FROM trip_guide_visits WHERE slot_id=? ON CONFLICT(slot_id,place_id) DO UPDATE SET completed_at=COALESCE(trip_guide_visits.completed_at,CURRENT_TIMESTAMP)").bind(id, place, id).run();
      } else {
        await db.prepare("UPDATE trip_guide_visits SET completed_at=NULL WHERE slot_id=? AND place_id=?").bind(id, place).run();
      }
      return good();
    }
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
