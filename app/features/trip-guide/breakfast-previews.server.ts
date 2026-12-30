import type { Place } from "./types";
// Link previews stay on the publisher's site. Don't persist them to shared trip data.
const previews = new Map(
  Object.entries({
    "d2-breakfast-xinming": {
      name: "新銘早餐店",
      address: "新竹市東區南大路159號",
      url: "https://janetchen0707.com/hsinchu-xinming-breakfast/",
      image:
        "https://janetchen0707.com/wp-content/uploads/2026/04/20251206-z4ti1.jpg",
      caption: "janetchen0707.com",
    },
    "d2-breakfast-shuba": {
      name: "薯霸早餐",
      address: "新竹市東區世界街88號",
      url: "https://brianviews.com/hsinchu_shubabk/",
      image:
        "https://brianviews.com/wp-content/uploads/2026/05/hsinchu_shubabk.jpg",
      caption: "brianviews.com",
    },
    "d2-breakfast-laochenjia": {
      name: "老陳家中央市場糯米水餃",
      address: "新竹市北區西門街2巷2號中央市場92攤",
      url: "https://appletrees.tw/blog/post/laochenjia",
      image:
        "https://appletrees.tw/wp-content/uploads/2024/11/1732456694-7f2bf4743c45e5ced532f44855a275da.jpg",
      caption: "appletrees.tw",
    },
    "d2-breakfast-apo": {
      name: "阿婆早餐麵店",
      address: "新竹市東區東山街6號",
      url: "https://supertaste.tvbs.com.tw/infocard/4755",
      image:
        "https://supertaste-images.tvbs.com.tw/api/v1/legacy/img/program/upload/2025/10/30/20251030180304-d71341f3.jpg",
      caption: "supertaste.tvbs.com.tw",
    },
    "d2-breakfast-tree": {
      name: "在樹上早午餐",
      address: "新竹市東區東門街89號",
      url: "https://ifoodie.tw/post/5382ae7e2a5a9c56a0000089",
      image:
        "https://lh3.googleusercontent.com/UocD0uSTLbsqzfeoiPbbbFVSbxxQ_HEA9j4DrvpMTwgJX2IztjJKdHy8-aH-AxK0VqgHwp3NGdjrfwZ6FsXgT9WS2shtGgk=s600",
      caption: "ifoodie.tw",
    },
    "d2-breakfast-basement": {
      name: "Basement Cafe",
      address: "新竹市北區公道五路四段513號",
      url: "https://nowhot01.com/basement/",
      image: "https://nowhot01.com/wp-content/uploads/2024/03/basement01.jpg",
      caption: "nowhot01.com",
    },
    "d2-breakfast-jerry": {
      name: "JerryBrunch 奢華早午餐",
      address: "新竹市東區中央路261號",
      url: "https://taiwantravelers.com.tw/jerrybrunch/",
      image:
        "https://taiwantravelers.com.tw/wp-content/uploads/2024/11/star2.jpg",
      caption: "taiwantravelers.com.tw",
    },
    "d2-breakfast-old": {
      name: "佬法室 Old Brunch 竹北店",
      address: "新竹縣竹北市文義街322號",
      url: "https://www.walkerland.com.tw/article/view/398853",
      image:
        "https://media.walkerland.com.tw/wlk_media/thumbnail/images/upload/article/bf45fc040eb088f630060cd32b0684f647bf2c12-1200x630.webp",
      caption: "walkerland.com.tw",
    },
    "d2-breakfast-thefun": {
      name: "The Fun 樂房早午餐",
      address: "新竹縣竹北市勝利十一路230號",
      url: "https://h294799.pixnet.net/blog/posts/9557986486",
      image: "https://pimg.1px.tw/h294799/1623681292-1233050892-g.jpg",
      caption: "h294799.pixnet.net",
    },
    "d2-breakfast-t2": {
      name: "T2 Cafe 竹北店",
      address: "新竹縣竹北市光明六路101號",
      url: "https://www.woowa.tw/restaurant/4811",
      image:
        "https://img.woowa.tw/fur-life-container/store/4811/454911f2-8285-40e2-9f23-f09201cd9fb3-store_4811_photo_1.jpg",
      caption: "woowa.tw",
    },
    "d2-breakfast-sheep": {
      name: "咖啡羊行 新埔店",
      address: "新竹縣新埔鎮中正路115號",
      url: "https://www.coffeenco2018.com/",
      image:
        "https://cdn.prod.website-files.com/65d5de701d7bd464ebfcc512/664c5627f9072c5d193a96e3_S__5169964.jpg",
      caption: "咖啡羊行官網 · 品牌餐點",
    },
    "d2-breakfast-teppan": {
      name: "踢鐵板 韓式早午餐",
      address: "新竹縣竹北市華興街350號",
      url: "https://3yboy.tw/titieban/",
      image: "https://i0.wp.com/3yboy.tw/wp-content/uploads/2026/01/FFFF-8.jpg",
      caption: "食記地點為博愛街 175 號，地址待確認",
    },
    "d2-breakfast-caca": {
      name: "CaCa 越南料理 東門店",
      address: "新竹市東區東門街77號1樓",
      url: "https://twsala40.com/caca/",
      image:
        "https://twsala40.com/wp-content/uploads/2026/01/20260105163734_0_f1184d.jpg",
      caption: "twsala40.com",
    },
    "d2-breakfast-miku": {
      name: "米庫早午食堂",
      address: "新竹市東區民主路48巷18號",
      url: "https://warm.com.tw/brunch-in-hsinchu-miku-brunch-restaurant/",
      image:
        "https://warm.com.tw/wp-content/uploads/2024/02/1708339808-32827524-g_n.jpg",
      caption: "warm.com.tw",
    },
    "d2-breakfast-eatwithgo": {
      name: "早點出發 EAT WITH GO",
      address: "新竹市北區大同路93號",
      url: "https://ifoodie.tw/post/64725a7e33ebbf3df0f262cd",
      image:
        "https://lh3.googleusercontent.com/1gxmaIWnPRsgUrKUZCpxP4HxatouGyiR9s5JZKrKdR-v4U-LKap0Kdb6yCwcwHTket1YSWg8TKc0CFOZjBiLedC7Pl6NiVYMW_StZ5yc5THr=s600",
      caption: "ifoodie.tw",
    },
    "d2-breakfast-oli": {
      name: "奧利早午餐 光明店",
      address: "新竹縣竹北市光明三路82號",
      url: "https://hhzbppgo.tw/ollie/",
      image: "https://hhzbppgo.tw/wp-content/uploads/2022/11/cats.jpg",
      caption: "hhzbppgo.tw",
    },
    "d2-breakfast-roof": {
      name: "小屋頂早午餐",
      address: "新竹市北區湳雅街158號",
      url: "https://timmyblog.cc/2018-01-03-1080/",
      image:
        "https://timmyblog.cc/wp-content/uploads/2018/01/20250124-m00tm.jpg",
      caption: "食記地點為湳雅街 207 號，地址待確認",
    },
    "d2-breakfast-double": {
      name: "DOUBLE EATS 双食建中店",
      address: "新竹市東區建中路3號",
      url: "https://hishao.tw/doubleeats/",
      image:
        "https://hishao.tw/wp-content/uploads/20200416151054_5-768x512.jpg",
      caption: "hishao.tw",
    },
  })
);
export function breakfastPreview(p: Place | undefined) {
  if (!p || p.photo_url) return;
  const item = previews.get(p.id);
  if (item && item.name === p.name && item.address === p.address) return item;
}
export function picture(p: Place | undefined) {
  return p?.photo_url || breakfastPreview(p)?.image || "";
}
