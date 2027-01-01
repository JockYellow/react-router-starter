import { isCityTea } from "./place-topics";
import type { Place, Slot, Visit } from "./types";
import { placeGroup } from "./place-group";
import { clockMinutes, clockLabel, stayRange } from "./TimeImpact";
import { beipuArrivalLimit, transitPlan } from "./transit-plan";
const labels = [
  "市場巡覽",
  "公共藝術",
  "較遠景點",
  "市場小吃",
  "客家午餐",
  "日式建築",
  "藝文展覽",
  "老街古蹟",
  "動物園",
  "散步拍照",
  "茶館甜點",
  "下午茶",
  "咖啡甜點",
  "商圈逛街",
  "其他",
  "交通住宿",
];
function requiresTravelCheck(p: Place) {
  return /需交通|郊區|步行較遠|另行交通/.test(p.area ?? "");
}
export function activityGroup(p: Place, id: string) {
  const section = placeGroup(p);
  if (section === "essentials") return "交通住宿";
  if (section === "sightseeing" && requiresTravelCheck(p)) return "較遠景點";
  if (section === "dining" && isCityTea(p)) return "下午茶";
  const name = p.name + " " + p.category;
  if (section === "sightseeing" && /市場/.test(name)) return "市場巡覽";
  if (section === "sightseeing" && /公共藝術|公眾藝術|藝術裝置/.test(name)) return "公共藝術";
  let tags: unknown;
  try {
    tags = JSON.parse(p.tags || "[]");
  } catch {}
  const diningLabels = ["下午茶", "市場小吃", "客家午餐", "茶館甜點", "咖啡甜點"];
  const group = labels.find(
    (label) => label !== "交通住宿" && (section === "dining") === diningLabels.includes(label) &&
      Array.isArray(tags) && tags.includes(label)
  );
  if (group) return group;
  if (section === "dining") {
    if (/咖啡|甜點|冰品|茶館|擂茶|飲料|茶坊/.test(name))
      return id === "v4-d2-beipu" ? "茶館甜點" : "咖啡甜點";
    return id === "v4-d2-beipu" ? "客家午餐" : "市場小吃";
  }
  if (/動物園/.test(name)) return "動物園";
  if (/美學館|美術館|博物館|藝文|展覽|藝術園區/.test(name)) return "藝文展覽";
  if (/日式|宿舍|林業/.test(name)) return "日式建築";
  if (/古蹟|老街|寺|廟|祠|古宅/.test(name))
    return id === "v4-d1-city" ? "商圈逛街" : "老街古蹟";
  if (/百貨|購物|商圈/.test(name)) return "商圈逛街";
  if (/景點|公園|步道|河|門|湖|街景|散步/.test(name)) return "散步拍照";
  return "其他";
}
export function explorationWindow(
  slot: Slot,
  meta: Record<string, string>,
  now: number | null,
  pending: Visit[],
  places: Place[]
) {
  let start = clockMinutes(slot.start_time);
  let end = clockMinutes(slot.end_time);
  let reserve = 0;
  if (slot.id === "v4-d2-zhudong" || slot.id === "v4-d2-beipu") {
    const plan = transitPlan(meta);
    const outgoing =
      plan[slot.id === "v4-d2-zhudong" ? "v4-d2-outbound" : "v4-d2-to-beipu"];
    const next = plan[slot.id === "v4-d2-zhudong" ? "v4-d2-to-beipu" : "v4-d2-to-zhudong"];
    start = outgoing ? clockMinutes(outgoing.arrival) : undefined;
    const reserved = slot.id === "v4-d2-beipu" && beipuArrivalLimit(meta) < 1440;
    end = next && outgoing
      ? Math.min(clockMinutes(next.departure) ?? 1440, reserved ? beipuArrivalLimit(meta) : 1440)
      : undefined;
    reserve = reserved ? 0 : 15;
  }
  if (now !== null) start = Math.max(start ?? now, now);
  const durations = pending
    .filter((v) => !v.completed_at)
    .map((v) => places.find((p) => p.id === v.place_id))
    .map((p) => p && !requiresTravelCheck(p) ? stayRange(p) : undefined);
  const known = durations.every(Boolean);
  const planned = durations.reduce((n, d) => n + (d?.max ?? 0) + 10, 0);
  const available =
    start !== undefined && end !== undefined && known
      ? Math.max(0, end - start - reserve - planned)
      : null;
  return { start, end, reserve, planned, available, known };
}
export function activityFit(p: Place, available: number | null) {
  const stay = stayRange(p);
  if (requiresTravelCheck(p)) return { rank: 2, label: "需確認額外交通時間", stay };
  if (!stay || available === null)
    return { rank: 2, label: "時間待確認", stay };
  if (stay.max + 10 <= available)
    return { rank: 0, label: "預估時間合適", stay };
  if (stay.min + 10 <= available)
    return { rank: 1, label: "建議縮短停留", stay };
  return { rank: 3, label: "可能超過預計空檔", stay };
}
export function explorationGroups(
  all: Place[],
  id: string,
  available: number | null
) {
  return labels.flatMap((label) => {
    const members = all
      .filter((p) => activityGroup(p, id) === label)
      .map((place) => ({ place, ...activityFit(place, available) }))
      .sort((a, b) => a.rank - b.rank);
    return members.length
      ? [{ id: label, section: placeGroup(members[0].place), members, fits: members.filter((m) => m.rank === 0) }]
      : [];
  });
}
export function windowLabel(w: ReturnType<typeof explorationWindow>) {
  return w.start !== undefined && w.end !== undefined
    ? clockLabel(w.start) + "–" + clockLabel(w.end)
    : "自由安排";
}
