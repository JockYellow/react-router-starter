import type { Place } from "./types";
import { clockMinutes, clockLabel, stayRange } from "./TimeImpact";

export type Meal = "breakfast" | "brunch" | "other";
export const mealNames = { breakfast: "早餐", brunch: "早午餐", other: "其他" };
export function meals(p: Place): Meal[] {
  let tags: unknown;
  try {
    tags = JSON.parse(p.meal_types || "[]");
  } catch {}
  const choices = (["breakfast", "brunch"] as const).filter(
    (x) => Array.isArray(tags) && tags.includes(x)
  );
  if (choices.length) return choices;
  if (p.description.startsWith("早餐備選")) return ["breakfast"];
  if (p.description.startsWith("早午餐備選")) return ["brunch"];
  return ["other"];
}
// D2 falls on Saturday. A planned arrival is already at the restaurant, not departure.
export function mealWindow(p: Place, at: number | null) {
  let periods: unknown;
  try {
    periods = JSON.parse(p.opening_hours || "{}")?.["6"];
  } catch {}
  const windows = Array.isArray(periods)
    ? periods
        .flatMap((w) => {
          const start = clockMinutes(w?.opens),
            end = clockMinutes(w?.closes);
          return start != null && end != null && start < end
            ? [{ start, end }]
            : [];
        })
        .sort((a, b) => a.start - b.start)
    : [];
  const hours = windows
    .map((w) => clockLabel(w.start) + "–" + clockLabel(w.end))
    .join("、");
  const result = (rank: number, label: string) => ({ rank, label, hours });
  if (!hours) return result(2, "營業時間待確認");
  if (at === null) return result(0, "");
  const active = windows.find((w) => at >= w.start && at < w.end);
  if (!active) {
    const next = windows.find((w) => w.start > at);
    return next
      ? result(3, clockLabel(next.start) + " 才開門")
      : result(4, "已過表定營業時間");
  }
  const last = clockMinutes(p.last_order || "");
  if (last != null && at >= last) return result(4, "已過最後點餐時間");
  const stay = stayRange(p);
  const remaining = active.end - at;
  if (!stay || !stay.max || (p.last_order && last == null))
    return result(2, "用餐或點餐時間待確認");
  const wait = p.waiting_minutes ?? 0;
  if (remaining < stay.min + wait)
    return result(4, "距打烊僅剩 " + remaining + " 分");
  if (remaining < stay.max + wait)
    return result(1, "時間偏緊，距打烊 " + remaining + " 分");
  return result(
    0,
    "預計 " +
      clockLabel(at + stay.min + wait) +
      (stay.min !== stay.max ? "–" + clockLabel(at + stay.max + wait) : "") +
      " 離開"
  );
}
export function mealGroups(all: Place[], at: number | null) {
  return (Object.keys(mealNames) as Meal[])
    .map((id) => {
      const members = all
        .filter((p) => meals(p).includes(id))
        .map((p) => ({ place: p, ...mealWindow(p, at) }));
      if (at !== null) members.sort((a, b) => a.rank - b.rank);
      const fits = members.filter((m) => at === null || m.rank === 0);
      return { id, members, fits };
    })
    .filter((g) => g.members.length);
}
