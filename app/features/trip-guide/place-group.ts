import type { Place } from "./types";

export type PlaceGroup = "sightseeing" | "dining" | "essentials";
export const placeGroupLabels: Record<PlaceGroup, string> = {
  sightseeing: "景點與活動",
  dining: "美食與飲品",
  essentials: "交通與住宿",
};
export const placeGroupOrder: PlaceGroup[] = ["sightseeing", "dining", "essentials"];

/** Explicit place categories take precedence over names containing food or market terms. */
export function placeGroup(place: Pick<Place, "name" | "category" | "tags">): PlaceGroup {
  const category = (place.category || "").trim();
  if (/交通|住宿|飯店|旅館|車站|站牌|停車|換電|接駁|旅宿|民宿/.test(category)) return "essentials";
  if (/餐廳|餐飲|美食|農產商店|小吃|早餐|午餐|晚餐|咖啡|甜點|茶館|茶點|料理|麵食|糕餅|飲料|飲品|冰品|食堂|麵店|飲食/.test(category)) return "dining";
  if (/景點|景觀|地標|地景|散步|戶外|遊憩|農村|水圳|雕塑|歷史街區|選物|市場|古蹟|老街|公園|博物館|美術館|藝文|藝術|展覽|步道|寺廟|建築|商圈|百貨|購物|文化|公眾藝術|公共藝術|遊樂|景觀|動物園/.test(category)) return "sightseeing";
  const name = place.name || "";
  if (/車站|站牌|旅館|飯店|民宿|接駁站|換電站/.test(name)) return "essentials";
  if (/餐廳|食堂|小吃|美食|麵店|餃子|咖啡|甜點|茶館|擂茶|飲料|冰品|早餐|便當|烘焙|茶坊/.test(name)) return "dining";
  if (/市場|老街|公園|古蹟|博物館|美術館|藝文|藝術|展覽|步道|商圈|百貨|購物|寺|廟|祠|景點|園區/.test(name)) return "sightseeing";
  let tags: unknown;
  try { tags = JSON.parse(place.tags || "[]"); } catch {}
  if (Array.isArray(tags) && tags.some(t => typeof t === "string" && /午餐|早餐|小吃|咖啡甜點|茶館甜點/.test(t))) return "dining";
  return "sightseeing";
}


