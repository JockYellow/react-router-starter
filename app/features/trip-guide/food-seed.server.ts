// Public restaurant reference information only; private trip details remain in D1.
// Curated "would genuinely want to go" places: well-known restaurants, drink
// shops and desserts. Deliberately capped at 22 so the candidate pool stays
// browsable; same-type rivals (extra ban-tiao shops, second run-bing, ...)
// were left out on purpose.
const marker = "seed_want_to_go_food_v1";

type Hours = Partial<Record<"0" | "5" | "6", [string, string][]>>;
type Candidate = {
  slug: string; name: string; category: string; area: string; address: string;
  lat: number | null; lng: number | null; rank: "S" | "A";
  priceMin: number; priceMax: number; durationMin: number; durationMax: number;
  waiting: number; tag: string; meal?: "breakfast";
  description: string; notes: string; hours: Hours; source: string;
};

const candidates: Candidate[] = [
  // 新竹市區 (D1 Fri / D3 Sun)
  { slug: "dongmen-mifen", name: "東門米粉攤", category: "小吃", area: "新竹市區・東門市場", address: "新竹市東區大同路86號東門市場1116攤", lat: 24.805106, lng: 120.968779, rank: "S", priceMin: 85, priceMax: 200, durationMin: 30, durationMax: 45, waiting: 20, tag: "市場小吃", description: "連續獲米其林必比登推介，海鮮芋頭米粉湯冬天特別適合，兩人分一大碗剛好。", notes: "先點餐結帳領號碼牌，尖峰可能等約30分鐘。", hours: { "5": [["11:00", "14:00"], ["16:30", "20:00"]], "0": [["11:00", "14:00"], ["16:30", "20:00"]] }, source: "https://mega66.tw/hsinchu-dongmen-mifentan/" },
  { slug: "miaokou-duck", name: "廟口鴨香飯", category: "小吃", area: "新竹市區・城隍廟", address: "新竹市北區中山路142號", lat: 24.804078, lng: 120.964538, rank: "S", priceMin: 60, priceMax: 130, durationMin: 25, durationMax: 40, waiting: 10, tag: "市場小吃", description: "城隍廟鴨香飯代表店，煙燻鴨肉、鴨油飯、炒鴨血與下水湯。", notes: "用餐尖峰排隊，翻桌快。與許二姊二選一即可。", hours: { "5": [["11:00", "14:40"], ["15:30", "20:30"]], "0": [["11:00", "14:30"], ["15:30", "20:30"]] }, source: "https://twobunnytravel.tw/citygod/" },
  { slug: "xu-erjie", name: "許二姊（鴨肉許）", category: "小吃", area: "新竹市區・北門街", address: "新竹市北區北門街35號", lat: 24.805693, lng: 120.965882, rank: "S", priceMin: 100, priceMax: 250, durationMin: 30, durationMax: 50, waiting: 10, tag: "市場小吃", description: "數十年老店，炒鴨血、炒鴨肉麵、煙燻鴨肉切盤，開到凌晨，宵夜首選。", notes: "正餐時段常滿座，避開尖峰較好。與廟口鴨香飯二選一即可。", hours: { "5": [["10:00", "23:59"]], "0": [["10:00", "23:59"]] }, source: "https://supertaste.tvbs.com.tw/food/354526" },
  { slug: "100tastes", name: "一百種味道總店", category: "甜點", area: "新竹市區・城隍廟西側", address: "新竹市北區勝利路183號", lat: 24.80140, lng: 120.96442, rank: "S", priceMin: 160, priceMax: 220, durationMin: 10, durationMax: 20, waiting: 5, tag: "咖啡甜點", description: "新竹水果塔代表名店，綠葡萄蜂蜜優格塔、草莓塔、檸檬塔。", notes: "總店僅外帶，切片不預訂，熱門口味可能售完。官網載連假正常營業。", hours: { "5": [["12:00", "18:30"]], "0": [["12:00", "18:30"]] }, source: "https://www.100tastes.com.tw/" },
  { slug: "river-cat", name: "河堤上的貓", category: "飲料", area: "新竹市區・新竹公園", address: "新竹市東區公園路274號1樓", lat: 24.803100, lng: 120.979518, rank: "S", priceMin: 50, priceMax: 100, durationMin: 10, durationMax: 15, waiting: 10, tag: "咖啡甜點", description: "20年以上在地傳奇手搖，招牌小方塊、綠奶茶，獨特搭配長期排隊。", notes: "在公園／動物園側，去公園段才順路，不必從城隍廟專程折返。", hours: { "5": [["11:00", "20:00"]], "0": [["11:00", "20:00"]] }, source: "https://hsinchueric.pixnet.net/blog/posts/947120638223523664" },
  { slug: "xianglaichu", name: "享來初", category: "小吃", area: "新竹市區・東門市場", address: "新竹市東區大同路86號東門市場1060攤", lat: 24.804780, lng: 120.969026, rank: "A", priceMin: 89, priceMax: 200, durationMin: 30, durationMax: 45, waiting: 15, tag: "市場小吃", description: "東門市場討論度最高的名店之一，鹹酥雞麵線、鮮蚵麵線，居酒屋風冷氣內用。", notes: "排隊名店，建議開店前或避開尖峰。東門市場主餐與米粉攤二選一。", hours: { "5": [["10:00", "14:00"], ["17:00", "21:30"]], "0": [["10:00", "15:30"], ["17:00", "21:30"]] }, source: "https://qpjj.tw/xianglaichu/" },
  { slug: "xidafa", name: "西大發城隍包", category: "糕餅", area: "新竹市區・城隍廟", address: "新竹市北區長安街3號", lat: 24.804759, lng: 120.965508, rank: "A", priceMin: 30, priceMax: 65, durationMin: 5, durationMax: 10, waiting: 10, tag: "市場小吃", description: "城隍廟前排隊包子名店，老麵城隍包、爆漿珍珠奶茶包、黃金流沙包。", notes: "假日長隊但結帳動線快，熱門口味可能售完。", hours: { "5": [["08:30", "20:50"]], "0": [["08:30", "21:20"]] }, source: "https://www.shidafa.com.tw/hot_news" },
  { slug: "yamada", name: "Yamada 山田麻糬製造所", category: "甜點", area: "新竹市區・文昌街", address: "新竹市東區文昌街85號", lat: 24.802149, lng: 120.966693, rank: "A", priceMin: 35, priceMax: 96, durationMin: 10, durationMax: 15, waiting: 15, tag: "咖啡甜點", description: "日式手作大福名店，池上米現包，芋頭、生巧克力、蜂蜜生乳酪大福。", notes: "現點現做約等10–30分鐘，座位極少，外帶為主。", hours: { "5": [["12:00", "20:00"]], "0": [["12:00", "20:00"]] }, source: "https://vivianguide.tw/hsinchu-must-buy-souvenirs/" },
  // 竹東 (D2 Sat)
  { slug: "zhuangji", name: "莊記牛肉麵館", category: "麵食", area: "竹東・中央市場南側", address: "新竹縣竹東鎮仁愛路248號", lat: 24.73554, lng: 121.09078, rank: "S", priceMin: 110, priceMax: 200, durationMin: 30, durationMax: 45, waiting: 15, tag: "市場小吃", description: "竹東知名度最高的排隊名店，紅燒牛肉麵配整櫃滷味，很多人說滷味才是本體。", notes: "10:00開門，轉往北埔前吃剛好；先卡位再點餐。與邱記二選一。", hours: { "6": [["10:00", "20:00"]] }, source: "https://supertaste.tvbs.com.tw/review/358373" },
  { slug: "yuquan", name: "玉泉早餐店", category: "早餐", area: "竹東・東寧路", address: "新竹縣竹東鎮東寧路三段50號", lat: 24.73796, lng: 121.08761, rank: "S", priceMin: 25, priceMax: 60, durationMin: 15, durationMax: 25, waiting: 10, tag: "市場小吃", meal: "breakfast", description: "竹東特有粄條蛋餅的代表老字號，粄條取代蛋餅皮，離開竹東很難找到。", notes: "早晨排隊但供餐快；兩人分一份加煎餃，不佔胃。", hours: { "6": [["05:00", "11:00"]] }, source: "https://travel.hsinchu.gov.tw/Food/Content/ajRxla2OvXAg" },
  { slug: "liangji", name: "梁記百年老店", category: "客家料理", area: "竹東・中央市場", address: "新竹縣竹東鎮仁愛路328號對面（戲曲公園迴廊32號）", lat: null, lng: null, rank: "S", priceMin: 55, priceMax: 70, durationMin: 25, durationMax: 40, waiting: 10, tag: "客家午餐", description: "經營逾一甲子，在地首推的客家湯粄條，冬天喝熱湯最對。", notes: "粄條名店只推這一家，避免連吃同類型。", hours: { "6": [["07:00", "14:00"]] }, source: "https://travel.hsinchu.gov.tw/Food/Content/KEGqPZDelOZd" },
  { slug: "ye-mama", name: "葉媽媽魷魚羹糯米飯", category: "小吃", area: "竹東・大同路", address: "新竹縣竹東鎮大同路103號", lat: null, lng: null, rank: "S", priceMin: 55, priceMax: 150, durationMin: 25, durationMax: 40, waiting: 5, tag: "市場小吃", description: "超過60年的市場傳奇，糯米飯加魷魚羹「一套」是在地人暗號。", notes: "座位多、上桌快，有時提早售完。", hours: { "6": [["06:30", "20:30"]] }, source: "https://yeh0410.com/yehmom/" },
  { slug: "qiuji", name: "竹東邱記排骨酥麵", category: "麵食", area: "竹東・車站旁", address: "新竹縣竹東鎮北興路二段8號", lat: 24.73808408, lng: 121.09417131, rank: "A", priceMin: 70, priceMax: 125, durationMin: 30, durationMax: 45, waiting: 15, tag: "市場小吃", description: "在地老字號排骨酥手工麵，車站旁步行1分鐘，轉乘前吃最順。", notes: "11:00開門，假日中午可能排半小時，一開門去最省時。與莊記二選一。", hours: { "6": [["11:00", "21:00"]] }, source: "https://kafu.tw/zhudong-qiuji/" },
  { slug: "wenjia", name: "溫家炸雞", category: "小吃", area: "竹東・中央市場", address: "新竹縣竹東鎮仁愛路273之12臨", lat: 24.73652, lng: 121.09067, rank: "A", priceMin: 20, priceMax: 90, durationMin: 5, durationMax: 10, waiting: 10, tag: "市場小吃", description: "市場熱賣20多年的台式炸雞，溫體雞現炸，出爐秒殺。", notes: "早點去，晚了品項賣光；買雞腿雞翅邊走邊吃。", hours: { "6": [["07:00", "12:30"]] }, source: "https://supertaste.tvbs.com.tw/food/332147" },
  { slug: "xinfu", name: "新福飲食店", category: "客家料理", area: "竹東・商華市場", address: "新竹縣竹東鎮商華街41巷10號", lat: 24.73758229, lng: 121.08824566, rank: "A", priceMin: 200, priceMax: 300, durationMin: 45, durationMax: 60, waiting: 5, tag: "客家午餐", description: "70年客家菜老店，客家小炒、梅干獅子頭、白斬土雞，在地人招待朋友的指定餐廳。", notes: "想坐下來好好吃一餐時選這家；價格標示不明，點餐先問價。", hours: { "6": [["11:00", "14:00"], ["17:10", "19:00"]] }, source: "https://hakkanews.tw/2023/07/21/74990/" },
  // 北埔 (D2 Sat)
  { slug: "bebu", name: "Bebu 春嬌粄條", category: "客家料理", area: "北埔・公園街", address: "新竹縣北埔鄉公園街16巷1號", lat: 24.698612, lng: 121.058286, rank: "S", priceMin: 250, priceMax: 500, durationMin: 45, durationMax: 60, waiting: 10, tag: "客家午餐", description: "2025米其林必比登推介，燥粄條、粄條手捲、牛汶水，北埔最有專程來吃一餐感的店。", notes: "假日熱門建議電話訂位，份量偏大，兩人點菜克制。北埔正餐只推一家。", hours: { "6": [["11:00", "17:00"]] }, source: "https://www.mirrormedia.mg/story/20250819food001" },
  { slug: "oldstreet-bantiao", name: "老街粄條", category: "客家料理", area: "北埔・廟前街", address: "新竹縣北埔鄉廟前街31號", lat: 24.69953, lng: 121.05779, rank: "A", priceMin: 80, priceMax: 250, durationMin: 30, durationMax: 45, waiting: 10, tag: "客家午餐", description: "土角厝老屋裡吃手工炒粄條，老街生意最好的餐廳之一。", notes: "假日11:00前已排隊，避開12:00–13:00。與春嬌二選一，這家古樸便宜。", hours: { "6": [["09:00", "18:00"]] }, source: "https://travel.hsinchu.gov.tw/Food/Content/AM5dlbaoLznJ" },
  { slug: "dengfu", name: "北埔登富茶坊", category: "客家料理", area: "北埔・北埔街", address: "新竹縣北埔鄉北埔街34號", lat: 24.699812, lng: 121.056893, rank: "A", priceMin: 300, priceMax: 500, durationMin: 45, durationMax: 60, waiting: 10, tag: "客家午餐", description: "老街上環境最舒適的精緻客家菜，阿婆酸菜鴨、客家炸豬腳，適合坐下來聊天久坐。", notes: "假日尖峰無訂位可能等約30分鐘，可先訂位。北埔正餐只推一家。", hours: { "6": [["11:00", "19:00"]] }, source: "https://travel.ettoday.net/article/3134272.htm" },
  { slug: "aman", name: "阿滿水晶餃", category: "小吃", area: "北埔・中正路", address: "新竹縣北埔鄉中正路29號", lat: 24.700691, lng: 121.056636, rank: "A", priceMin: 60, priceMax: 150, durationMin: 15, durationMax: 25, waiting: 5, tag: "市場小吃", description: "純手工水晶餃遠近馳名，只開假日，正好對上週六行程。", notes: "座位少、翻桌快，售完為止；小點分食或輕午餐。", hours: { "6": [["11:00", "17:30"]] }, source: "https://supertaste.tvbs.com.tw/infocard/32660" },
  { slug: "fengjie", name: "鳳姐滷味", category: "小吃", area: "北埔・北埔街", address: "新竹縣北埔鄉北埔街23號", lat: 24.699754, lng: 121.057298, rank: "A", priceMin: 75, priceMax: 150, durationMin: 10, durationMax: 15, waiting: 10, tag: "市場小吃", description: "老街人氣排隊滷味，獨家滷汁加蒜末，冬天吃溫熱滷味剛好。", notes: "流程是夾取、記顏色、叫號付款；可要求蒜多多。", hours: { "6": [["10:00", "17:00"]] }, source: "https://travel.udn.com/travel/story/7206/9366730" },
  { slug: "baoji", name: "寶記茶舖", category: "茶館", area: "北埔・廟前街", address: "新竹縣北埔鄉廟前街12號", lat: 24.699216, lng: 121.057616, rank: "A", priceMin: 0, priceMax: 600, durationMin: 20, durationMax: 40, waiting: 0, tag: "茶館甜點", description: "1927年創立的北埔最老茶行，老闆提供多款東方美人茶試喝，在膨風茶發源地喝膨風茶。", notes: "試喝體驗為主，喝喜歡再買；茶葉依等級計價。", hours: { "6": [["10:00", "21:00"]] }, source: "https://smiletaiwan.cw.com.tw/article/2159" },
  { slug: "jiangtaigong", name: "姜太公柿餅", category: "糕餅", area: "北埔・廟前街", address: "新竹縣北埔鄉廟前街24號", lat: 24.699672, lng: 121.057627, rank: "A", priceMin: 100, priceMax: 300, durationMin: 10, durationMax: 15, waiting: 0, tag: "茶館甜點", description: "老街柿餅代表店，百年古法石柿手工日曬，1月正是產季。", notes: "現場試吃加伴手禮，切小塊配熱茶是北埔吃法。", hours: { "6": [["09:00", "18:00"]] }, source: "https://gofunit.com/%e5%8c%97%e5%9f%94%e8%80%81%e8%a1%97%e7%be%8e%e9%a3%9f/" },
];

/** Apply once, after authentication. Existing records, choices and progress are preserved. */
export async function seedWantToGoFood(db: D1Database): Promise<void> {
  if (await db.prepare("SELECT 1 FROM trip_guide_meta WHERE key=?").bind(marker).first()) {
    await integrateWantToGoFood(db);
    return;
  }
  const statements = candidates.map((c) => {
    const opening = JSON.stringify({
      ...Object.fromEntries(Object.entries(c.hours).map(([day, windows]) => [
        day, windows.map(([opens, closes]) => ({ opens, closes })),
      ])),
      verified: false,
    });
    return db.prepare(
      "INSERT OR IGNORE INTO trip_guide_places(id,day,name,category,area,description,duration,price,status,notes,address,lat,lng,price_min,price_max,duration_min,duration_max,waiting_minutes,opening_hours,meal_types,tags,source_url,rank) " +
      "SELECT ?,0,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? " +
      "WHERE NOT EXISTS (SELECT 1 FROM trip_guide_places WHERE name=?) AND NOT EXISTS (SELECT 1 FROM trip_guide_meta WHERE key=?)",
    ).bind(
      "want-" + c.slug, c.name, c.category, c.area, c.description,
      c.durationMin + "–" + c.durationMax + " 分鐘",
      "約 NT$" + c.priceMin + "–" + c.priceMax + "/人",
      "待確認",
      c.notes + " 營業時間為常規時間推論，連假是否照常出發前確認。",
      c.address, c.lat, c.lng, c.priceMin, c.priceMax, c.durationMin, c.durationMax,
      c.waiting, opening, JSON.stringify(c.meal ? [c.meal] : []), JSON.stringify([c.tag]),
      c.source, c.rank, c.name, marker,
    );
  });
  const names = candidates.map((c) => c.name);
  const placeholders = names.map(() => "?").join(",");
  // Marker commits with the inserts; it is only set once every name exists
  // exactly once, so a pre-existing duplicate leaves the seed retryable.
  await db.batch([...statements,
    db.prepare("INSERT OR IGNORE INTO trip_guide_meta(key,value) SELECT ?, '1' WHERE (SELECT COUNT(*) FROM trip_guide_places WHERE name IN (" + placeholders + "))=? AND (SELECT COUNT(DISTINCT name) FROM trip_guide_places WHERE name IN (" + placeholders + "))=?")
      .bind(marker, ...names, names.length, ...names, names.length)]);
  await integrateWantToGoFood(db);
}

// Exploration checklists list a slot's options, not every place in the pool,
// so seeded places must be linked into their regional exploration slots to
// appear in the list directly instead of only via search.
const regionSlots: Record<string, string[]> = {
  "新竹市區": ["v4-d1-city", "v4-d3-afternoon"],
  "竹東": ["v4-d2-zhudong"],
  "北埔": ["v4-d2-beipu"],
};

async function integrateWantToGoFood(db: D1Database): Promise<void> {
  const attached = "seed_want_to_go_food_options_v2";
  if (await db.prepare("SELECT 1 FROM trip_guide_meta WHERE key=?").bind(attached).first()) return;
  const places = (await db.prepare("SELECT id,name,status FROM trip_guide_places").all<{ id: string; name: string; status: string }>()).results ?? [];
  const matches = candidates.map((c) => places.filter((p) => p.name === c.name));
  // Do not finalize while a name is missing or duplicated; retry next load.
  if (matches.some((rows) => rows.length !== 1)) return;
  const statements: D1PreparedStatement[] = [];
  candidates.forEach((c, i) => {
    const place = matches[i][0];
    if (place.status === "排除") return;
    const region = Object.keys(regionSlots).find((r) => c.area.startsWith(r));
    for (const slot of region ? regionSlots[region] : []) {
      statements.push(db.prepare(
        "INSERT OR IGNORE INTO trip_guide_options(slot_id,place_id,position) " +
        "SELECT ?,?,(SELECT COALESCE(MAX(position),-1)+1 FROM trip_guide_options WHERE slot_id=?) " +
        "WHERE EXISTS (SELECT 1 FROM trip_guide_slots WHERE id=?) " +
        "AND NOT EXISTS (SELECT 1 FROM trip_guide_meta WHERE key=?)",
      ).bind(slot, place.id, slot, slot, attached));
    }
  });
  await db.batch([...statements,
    db.prepare("INSERT OR IGNORE INTO trip_guide_meta(key,value) VALUES (?, '1')").bind(attached)]);
}
