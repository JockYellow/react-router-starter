import { clockMinutes, stayRange } from "./TimeImpact";
import { explorationWindow } from "./exploration";
import { distanceMetres, distanceLabel, type LocationFix } from "./nearby";
import { placeTopic, placeRegion } from "./place-topics";
import { placeGroup } from "./place-group";
import { isLockedSlot, type GuideData, type Place, type Slot } from "./types";
import { isMine, transitIds } from "./plan-v4";

export type DiscoveryContext = {
  day: number; slot?: Slot; start: number | null; available: number | null;
  next?: Slot; nextPlace?: Place; active: boolean; past: boolean;
  origin: LocationFix | null; data: GuideData;
};

const regionSlots: Record<string, string[]> = {
  北埔: ["v4-d2-beipu"], 竹東: ["v4-d2-zhudong"],
  新竹市區: ["v4-d1-city", "v4-d3-guest", "v4-d3-afternoon"],
};

export function discoveryContext(data: GuideData, slots: Slot[], day: number, now: number | null,
  origin: LocationFix | null, region?: string, explicitSlot?: Slot): DiscoveryContext {
  const usable = slots.filter(s => !s.skipped && isMine(s, data.role));
  const regional = usable.filter(s => regionSlots[region ?? ""]?.includes(s.id));
  const candidates = regional.filter(s => s.day === day && !s.completed_at);
  const slot = explicitSlot ?? candidates.find(s => now !== null &&
    (clockMinutes(s.start_time) ?? Infinity) <= now && now < (clockMinutes(s.end_time) ?? -1)) ??
    candidates.find(s => now === null || (clockMinutes(s.end_time) ?? -1) > now) ??
    candidates[0] ?? regional.find(s => !s.completed_at);
  const contextDay = slot?.day ?? day;
  const reference = contextDay === day ? now : null;
  const window = slot ? explorationWindow(slot, data.meta, reference,
    (data.visits ?? []).filter(v => v.slot_id === slot.id), data.places) : undefined;
  const start = window?.start ?? reference;
  const active = reference !== null && !!slot && reference >= (clockMinutes(slot.start_time) ?? Infinity)
    && reference < (clockMinutes(slot.end_time) ?? -1) && !slot.completed_at;
  const past = reference !== null && !!slot && (!!slot.completed_at || reference >= (window?.end ?? Infinity));
  const inProgress = reference !== null ? usable.find(s => s.day === contextDay && isLockedSlot(s) && !s.completed_at &&
    (clockMinutes(s.start_time) ?? Infinity) <= reference && reference < (clockMinutes(s.end_time) ?? -1)) : undefined;
  const next = inProgress ?? usable.filter(s => s.day === contextDay && s.id !== slot?.id && !s.completed_at &&
    (isLockedSlot(s) || transitIds.includes(s.id)) && clockMinutes(s.start_time) !== undefined &&
    (start === null || clockMinutes(s.start_time)! >= start))
    .sort((a,b) => clockMinutes(a.start_time)! - clockMinutes(b.start_time)!)[0];
  let available = window?.available ?? null;
  if (next && next !== inProgress && start !== null) {
    const until = Math.max(0, clockMinutes(next.start_time)! - start - (next.travel_minutes ?? 15) - (next.buffer_minutes ?? 10));
    available = available === null ? null : Math.min(available, until);
  }
  if (past || (active && inProgress && slot?.participant !== "guest")) available = 0;
  return { data, day: contextDay, slot, start, available, next,
    nextPlace: data.places.find(p => p.id === next?.selected_place_id), active, past,
    origin: active ? origin : null };
}

const highlightReasons: Record<string, string> = {
  "D1-027": "同行旅人很喜歡動物園，值得特別留一段時間一起看動物、慢慢散步。",
  "v4-beipu-street": "北埔最有代表性的老街，客家小吃、古蹟和茶館集中在這一帶。",
  "v4-citian": "位於老街核心，能順路欣賞廟宇與傳統街屋，停留時間也較容易掌握。",
  "v4-jiang": "北埔代表性的洋樓建築，適合欣賞拱窗、立面和地方歷史。",
  "v4-zhudong-market": "從在地市場感受竹東的客家生活，也能順便吃點東西。",
  "v4-xiaorusong": "日式木造宿舍與畫家故居，有展覽及具有特色的建築。",
  "v4-well": "老街巷弄中的歷史水井，適合與市場安排在同一段散步。",
};
function preference(p: Place, data: GuideData) {
  return new Set(data.reactions.filter(r => r.place_id === p.id && (r.vote || r.favorite)).map(r => r.role)).size;
}
function visited(p: Place, data: GuideData) {
  return data.visits?.some(v => v.place_id === p.id && v.completed_at) ||
    data.slots.some(s => s.selected_place_id === p.id && s.completed_at && !s.skipped);
}
function pendingReservation(p: Place, data: GuideData) {
  return data.slots.find(s => s.selected_place_id === p.id && isLockedSlot(s) && !s.skipped && !s.completed_at && s.booking_status);
}
function rainFriendly(p: Place) {
  const tag = `${p.indoor_type ?? ""} ${p.weather_tags ?? ""}`;
  return !/outdoor|戶外/.test(tag) && (/indoor|室內|雨天|rain/i.test(tag) ||
    /藝文・文化場館/.test(placeTopic(p)) || placeGroup(p) === "dining" || /百貨|購物中心/.test(p.name));
}
function photoFriendly(p: Place) {
  return placeGroup(p) === "sightseeing" && /古蹟|歷史|公共藝術|地景|自然|散步|特色地標|老街/.test(placeTopic(p));
}
function walkReserve(m: number | null) {
  return m === null ? 10 : Math.max(5, Math.ceil(m / 1000 * 20));
}
function hoursRank(p: Place, day: number, arrival: number | null, duration: number | null) {
  if (arrival === null) return { rank: 1, text: "營業時間待確認" };
  try {
    const hours = JSON.parse(p.opening_hours || "{}");
    const windows = hours?.[String((day + 4) % 7)]; // D1 Fri, D2 Sat, D3 Sun
    if (!Array.isArray(windows)) return { rank: 1, text: "營業時間待確認" };
    if (!windows.length) return { rank: 3, text: "該日表定休息" };
    const valid = windows.flatMap(w => {
      const start = clockMinutes(w.opens), end = clockMinutes(w.closes);
      return start !== undefined && end !== undefined && end > start ? [{start,end}] : [];
    });
    if (!valid.length) return { rank: 1, text: "營業時間待確認" };
    const open = valid.find(w => w.start <= arrival && arrival < w.end);
    if (!open) return { rank: 3, text: "預計抵達時未營業" };
    const last = clockMinutes(p.last_order || "");
    if (last !== undefined && arrival >= last) return { rank: 3, text: "已過表定最後點餐" };
    if (duration === null || arrival + duration > open.end) return { rank: 2, text: "需確認打烊前能否留足時間" };
    return { rank: 0, text: "表定營業時段內" };
  } catch { return { rank: 1, text: "營業時間待確認" }; }
}
export function assessPlace(p: Place, c: DiscoveryContext) {
  const stay = stayRange(p);
  const distance = distanceMetres(c.origin, p);
  const travel = walkReserve(distance);
  const wait = p.waiting_minutes ?? 0;
  const duration = stay ? stay.max + wait : null;
  const required = duration === null ? null : duration + travel;
  const hours = hoursRank(p, c.day, c.start === null ? null : c.start + travel, duration);
  const reserved = pendingReservation(p,c.data);
  const seen = Boolean(visited(p,c.data));
  const queued = Boolean(c.data.visits?.some(v=>v.slot_id===c.slot?.id && v.place_id===p.id && !v.completed_at));
  const planned = c.data.slots.some(s=>s.selected_place_id===p.id && !s.skipped && !s.completed_at);
  const liked = preference(p,c.data);
  const distant = /需交通|郊區|步行較遠|另行交通/.test(p.area) || (distance !== null && distance > 2500);
  const fit = c.available === null || required === null || distant ? 2 : required <= c.available ? 0 :
    stay!.min + wait + travel <= c.available ? 1 : 3;
  const rank = reserved || seen || queued || c.past || c.available === 0 || hours.rank === 3 || fit === 3 ? 4 :
    p.reservation_required ? 3 : Math.max(fit, hours.rank === 2 ? 2 : 0);
  const recommended = p.rank === "S" || p.rank === "A" || Boolean(highlightReasons[p.id]);
  const special = p.id === "D1-027";
  const score = (special ? 100 : 0) + (p.rank === "S" ? 28 : p.rank === "A" ? 20 : p.rank === "B" ? 8 : 0) +
    (highlightReasons[p.id] ? 22 : 0) + (planned ? 12 : 0) + liked * 20 + (distance === null ? 0 : Math.max(0, 15 - distance / 100)) +
    (hours.rank === 0 ? 5 : 0);
  const reason = highlightReasons[p.id] ?? (p.description || p.notes || placeTopic(p)).split(/。|\n/)[0].trim();
  const status = reserved ? "已預約，依固定時間前往" : seen ? "已走訪" : queued ? "已加入本段探索" : c.past ? "本段探索時間已過" :
    hours.rank === 3 ? hours.text : p.reservation_required ? "需先確認預約" : distant ? "需另外確認交通" :
    fit === 0 && hours.rank===2 ? hours.text : fit === 0 ? "預估可安排" : fit === 1 ? "時間偏緊，需縮短停留" : fit === 3 ? "空檔不足，留待稍後" : "停留或空檔待確認";
  return { place:p, rank, score, recommended, special, liked, seen, queued, reserved, planned, required, distance, travel, duration, hours, reason, status };
}
export type Recommendation = ReturnType<typeof assessPlace>;
export function rankPlaces(places: Place[], c: DiscoveryContext) {
  return places.map(p => assessPlace(p,c)).sort((a,b) => a.rank-b.rank || b.score-a.score || a.place.name.localeCompare(b.place.name,"zh-Hant"));
}

export function scenarioMatches(p: Place, label: string, c: DiscoveryContext) {
  switch(label) {
    case "第一次來必去": return placeGroup(p) === "sightseeing" && assessPlace(p,c).recommended;
    case "想拍照": return photoFriendly(p);
    case "雨天備案": return rainFriendly(p);
    case "只剩半小時": { const a=assessPlace(p,c); return a.required !== null && a.required <= 30 && a.rank < 3; }
    case "我們都想去": return preference(p,c.data) === 2;
    default: return true;
  }
}
export const discoveryScenarios = ["第一次來必去", "想拍照", "雨天備案", "只剩半小時", "我們都想去"];

/** Use supplied coordinates or the documented old-street / market group for a short route. */
const walkClusters = [
  ["v4-beipu-street", "v4-citian", "v4-jiang", "v4-leicha", "v4-banmiao"],
  ["v4-zhudong-market", "v4-well"],
];
function sameCluster(a: Place,b: Place) {
  return walkClusters.some(ids=>ids.includes(a.id)&&ids.includes(b.id));
}
function segment(a: Place,b: Place) {
  if (a.lat!==null && a.lng!==null) return distanceMetres({lat:a.lat,lng:a.lng,accuracy:0,timestamp:0},b);
  return null;
}
export function suggestedWalk(ranked: Recommendation[], c: DiscoveryContext) {
  const eligible = ranked.filter(r => r.rank <= 1 && !r.seen && !r.reserved && !r.queued && r.required !== null &&
    placeGroup(r.place) === "sightseeing");
  const first = eligible[0];
  if (!first || c.available === null || first.required! > c.available) return [];
  const sequence = [first.place];
  let remaining = c.available - first.required!;
  let clock = c.start === null ? null : c.start + first.required!;
  for (let i=0; i<2; i++) {
    const last=sequence.at(-1)!;
    const next=eligible.filter(r => !sequence.includes(r.place)).map(r => {
      const distance=segment(last,r.place);
      return {r,distance,travel:walkReserve(distance)};
    }).filter(x=>(x.distance!==null ? x.distance<=800 : sameCluster(last,x.r.place)) &&
      x.r.duration!==null && x.r.duration+x.travel<=remaining &&
      hoursRank(x.r.place,c.day,clock===null?null:clock+x.travel,x.r.duration).rank<2)
      .sort((a,b)=>(a.distance??500)-(b.distance??500) || b.r.score-a.r.score)[0];
    if(!next) break;
    sequence.push(next.r.place);
    const consumed=next.r.duration!+next.travel; remaining-=consumed;
    if(clock!==null) clock+=consumed;
  }
  // The fixed stop already has a separate travel reserve in the context.
  if(c.nextPlace && !sequence.includes(c.nextPlace) && placeRegion(c.nextPlace)===placeRegion(sequence.at(-1)!) &&
    (sameCluster(sequence.at(-1)!,c.nextPlace) || (segment(sequence.at(-1)!,c.nextPlace)??Infinity)<=800)) sequence.push(c.nextPlace);
  return sequence.length > 1 ? sequence : [];
}
export function nearLabel(r: Recommendation) { return r.distance === null ? "移動先預留約 10 分" : `直線約 ${distanceLabel(r.distance)} · 步行粗估 ${r.travel} 分`; }
