import { safeUrl } from "./types";
// Only map known Commons files. Changing a place's URL must replace its image.
const copies = new Map(
  Object.entries({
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
