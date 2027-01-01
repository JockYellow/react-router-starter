import type { Place } from "./types";
import { placeGroup } from "./place-group";

const cityTeaIds = new Set([
  "want-100tastes", "want-yamada", "want-river-cat", "want-xidafa", "v4-jiumu", "d2-breakfast-basement",
]);
export function isCityTea(p: Place) {
  return cityTeaIds.has(p.id);
}

export function placeTopic(p: Place): string {
  const kind = placeGroup(p), name = p.name + " " + p.category;
  if (kind === "essentials") return "交通與重要地點";
  if (kind === "dining") {
    if (isCityTea(p)) return "下午茶";
    const text = name + " " + p.description;
    if (/早餐|早午餐|breakfast|brunch/i.test(name + (p.meal_types ?? ""))) {
      if (/蛋餅|豆漿|米粉|水餃|麵|饅頭|包子|飯糰|燒餅|中式/.test(text)) return "台式早點";
      return "早午餐・西式早餐";
    }
    if (/擂茶|茶館|咖啡|甜點|冰品|茶飲|手工餅|烘焙|糕餅|伴手禮/.test(text)) return "茶飲・甜點・伴手禮";
    if (/早午餐|Brunch|早餐|蛋餅|吐司|咖啡羊行/i.test(text)) return "早餐・早午餐";
    if (/客家|粄條|米苔目|菜包|湯圓|油蔥/.test(text)) return "客家料理・米食";
    if (/義式|法式|歐陸|印度|越南|韓式|西餐|日式料理|日式定食|異國/.test(text)) return "異國料理";
    if (/市場|小吃|餃子|麵店|麵食|米粉|滷味/.test(text)) return "市場小吃・麵食";
    return "特色餐廳・合菜";
  }
  if (/裝置|地景|雕塑|公共藝術|公眾藝術|彩虹屋/.test(name)) return "公共藝術・地景";
  if (/古蹟|寺廟|寺|宮|古宅|洋樓|官舍|宿舍|州廳|州圖書館|故居|教堂|歷史建築/.test(name)) return "古蹟・歷史建築";
  if (/博物館|藝文|藝術|美術館|文化館|影像|展覽|創生|展示館|紀念館|文化會館/.test(name)) return "藝文・文化場館";
  if (/市場|老街|商圈|購物|百貨|選物|大街/.test(name)) return "老街・市場・商圈";
  if (/公園|散步|戶外|動物園|河|湖|水圳|冷泉|農村|生態|自然|步道/.test(name)) return "自然・散步";
  return "特色地標";
}
export function placeRegion(p: Place): string {
  const text = p.address + " " + p.area;
  for (const region of ["竹東", "北埔", "竹北", "新埔", "關西"]) if (text.includes(region)) return region;
  return "新竹市區";
}
export function topicGroups(places: Place[]) {
  const groups = new Map<string, Place[]>();
  for (const p of places) { const label = placeTopic(p); const group = groups.get(label) ?? []; group.push(p); groups.set(label, group); }
  return [...groups].map(([label, members]) => ({label, members}));
}
export function openingLines(place: Place): string[] {
  try {
    const hours = JSON.parse(place.opening_hours || "{}");
    if (!hours || typeof hours !== "object") return [];
    return ["日","一","二","三","四","五","六"].flatMap((day,i) => {
      const windows = hours[String(i)];
      if (!Array.isArray(windows)) return [];
      const times = windows.filter(w => w && /^\d{2}:\d{2}$/.test(w.opens) && /^\d{2}:\d{2}$/.test(w.closes)).map(w => `${w.opens}–${w.closes}`);
      return times.length ? [`週${day} ${times.join("、")}`] : [];
    });
  } catch {
    const text = (place.opening_hours || "").trim();
    return /\d{1,2}:\d{2}|休館|公休|全日開放/.test(text) && !/^[{[]/.test(text) ? [text] : [];
  }
}


