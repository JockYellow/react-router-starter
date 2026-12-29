import { safeUrl } from "./types";
import photoCache from "./photo-cache.json";
// Only map known Commons files. Changing a place's URL must replace its image.
const copies = new Map(
  Object.entries({
    "Big_City_shopping_mall_2022-12-11.jpg": "giant.jpg",
    "新竹公園_湖畔料亭.jpg": "lake-pavilion.jpg",
    "國立新竹生活美學館整體建築.jpg": "aesthetic.jpg",
    "Lei_cha_at_Beipu,_Taiwan_2023-04-09.jpg": "leicha.jpg",
    "北埔姜阿新洋樓.jpg": "jiang.jpg",
    "北埔慈天宮.jpg": "citian.jpg",
    "北埔老街巷角一.jpg": "beipu.jpg",
    "竹東百年涼井.jpg": "well.jpg",
    "蕭如松藝術園區日式建築.jpg": "xiao.jpg",
    "2022_Green_Grass_Lake_in_East_District,_Hsinchu_City.jpg": "lake.jpg",
    "2018_Hsinchu_City_God_Temple_i.jpg": "temple.jpg",
    "新竹市護城河_2022-12-28.jpg": "moat.jpg",
    "Hsinchu_City_East_Gate_at_night.jpg": "eastgate.jpg",
    "新竹市南大路警察宿舍(北)近照.jpg": "residence.jpg",
    "Hsinchu_City_Art_Gallery_新竹市美術館.jpg": "gallery.jpg",
    "新竹市立玻璃工藝博物館.jpg": "glass.jpg",
    "Entrance_of_Hsinchu_Zoo.jpg": "zoo.jpg",
    "新埔潘屋.jpg": "pan.jpg",
    "新埔陳氏宗祠.jpg": "chen.jpg",
    "新埔劉氏雙堂屋_(1).jpg": "liu.jpg",
    "新竹關西東安古橋.jpg": "bridge.jpg",
    "新竹關西分駐所.jpg": "police.jpg",
    "202510_藍染方巾與柿染方巾.jpg": "dye.jpg",
    "Hsinchu_Dongmen_Market.jpg": "market.jpg",
  })
);
export function photoSrc(value: string): string {
  const original = safeUrl(value);
  if (!original) return "";
  const cached = (photoCache as Record<string, string>)[original];
  if (cached) return "/trip-photos/" + cached;
  const url = new URL(original);
  if (
    url.hostname === "thumb.wikimedia.org" &&
    url.pathname.startsWith("/wikipedia/commons/thumb/")
  ) {
    try {
      const copy = copies.get(
        decodeURIComponent(url.pathname.split("/").at(-2) ?? "")
      );
      if (copy) return "/trip-photos/" + copy;
    } catch {
      return original;
    }
  }
  return original;
}
export function retryOriginal(
  img: HTMLImageElement,
  original: string,
  failed: () => void
) {
  const url = safeUrl(original);
  if (url && img.getAttribute("src")?.startsWith("/trip-photos/"))
    img.src = url;
  else failed();
}
