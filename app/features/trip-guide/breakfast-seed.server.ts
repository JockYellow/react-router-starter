// Public restaurant reference information only; private trip details remain in D1.
const marker = "seed_d2_breakfast_candidates_v1";
const candidates = [
  ["xinming","新銘早餐店","新竹市東區","新竹市東區南大路159號","06:00–10:30","60–120","九層塔蛋餅、小籠包、鹹豆漿","售完可能提早打烊","B","https://janetchen0707.pixnet.net/blog/posts/9578164666","早餐備選"],
  ["shuba","薯霸早餐","新竹市東區","新竹市東區世界街88號","06:30–13:30","70–130","薯泥蛋餅、鐵板麵蛋餅","假日可能排隊","A","","早餐備選"],
  ["laochenjia","老陳家中央市場糯米水餃","新竹市北區","新竹市北區西門街2巷2號中央市場92攤","07:00–14:00","60–120","糯米水餃、餛飩、骨肉湯","市場用餐空間較擁擠","B","https://appletrees.tw/blog/post/laochenjia","早餐備選"],
  ["apo","阿婆早餐麵店","新竹市東區","新竹市東區東山街6號","06:00–14:00","70–150","雙黃油條蛋餅、紅油抄手、牛肉湯","","B","https://supertaste.tvbs.com.tw/infocard/4755","早餐備選"],
  ["tree","在樹上早午餐","新竹市東區","新竹市東區東門街89號","08:30–16:00","200–300","西式拼盤、蛋捲、三明治","","A","https://food.timetables.tw/restaurant/ChIJwzMljcE1aDQRpEB3Co-rAWc/","早餐備選"],
  ["basement","Basement Cafe","新竹市北區","新竹市北區公道五路四段513號","10:00–18:00","300–500","南瓜盅濃湯、鮮蝦嫩蛋可頌、韓式選物","偏高價","B","https://nowhot01.com/basement/","早午餐備選"],
  ["jerry","JerryBrunch 奢華早午餐","新竹市東區","新竹市東區中央路261號","10:00–20:30","400–800","松阪豬開心果醬、自製麵包、濃湯","高價；假日可能客滿","B","https://www.beauty321.com/post/60159","早午餐備選"],
  ["old","佬法室 Old Brunch 竹北店","竹北市","新竹縣竹北市文義街322號","09:00–16:30","300–400","手打漢堡、法式吐司拼盤","偏高價","B","https://www.walkerland.com.tw/article/view/398853","早午餐備選"],
  ["thefun","The Fun 樂房早午餐","竹北市","新竹縣竹北市勝利十一路230號","08:00–16:00","150–250","韓式三明治、松露牛排吐司、扭蛋","","B","https://www.ifoodie.tw/restaurant/5b1170fc2261390a378bfd84","早午餐備選"],
  ["t2","T2 Cafe 竹北店","竹北市","新竹縣竹北市光明六路101號","11:00–21:00","350–550","炙燒骰子牛早午餐、義大利麵","偏高價","B","https://web-test.kakapengpeng.com/cafe/ebe3631f-959a-43eb-ae0a-94366f7cba1c","早午餐備選"],
  ["sheep","咖啡羊行 新埔店","新埔鎮","新竹縣新埔鎮中正路115號","07:00–15:00","150–300","手打漢堡、脆皮蛋餅、咖啡；適合往新埔方向","","A","https://www.coffeenco2018.com/menu","早午餐備選"],
  ["teppan","踢鐵板 韓式早午餐","竹北市","新竹縣竹北市華興街350號","06:30–16:00","100–200","年糕拉麵、櫛瓜煎餅、泡菜鍋燒麵","部分平台顯示較早停止供餐","A","https://www.ubereats.com/tw/store/踢踢鐵板-韓式早午餐/qwH5jey8RvOk9RIwA9lg0w","早午餐備選"],
  ["caca","CaCa 越南料理 東門店","新竹市東區","新竹市東區東門街77號1樓","09:30–21:30","130–230","越南法國麵包、河粉、椰奶","","A","https://pure816.pixnet.net/blog/posts/49748920","早午餐備選"],
  ["miku","米庫早午食堂","新竹市東區","新竹市東區民主路48巷18號","09:00–16:00","150–250","日式炒麵、厚切里肌蛋餅","最後點餐約15:00","A","https://ddnews.com.tw/59069/","早午餐備選"],
  ["eatwithgo","早點出發 EAT WITH GO","新竹市北區","新竹市北區大同路93號","08:30–17:00","175–250","日式喫茶、寶可夢主題、貝果","部分早餐套餐僅11點前供應","A","https://supertaste.tvbs.com.tw/pack/363022","早午餐備選"],
  ["oli","奧利早午餐 光明店","竹北市","新竹縣竹北市光明三路82號","07:00–13:30","100–200","地瓜球、滿福堡、拼盤","","B","https://fooday.app/zh-TW/spots/TqPGHVJzUn6dHGTieYYPcE/menu","早午餐備選"],
  ["roof","小屋頂早午餐","新竹市北區","新竹市北區湳雅街158號","07:00–14:30","80–180","創意熱壓吐司、麻糬盒子、蛋餅","價格估算，待查店家菜單","B","","早午餐備選"],
  ["double","DOUBLE EATS 双食建中店","新竹市東區","新竹市東區建中路3號","06:30–13:30","150–280","唐揚炸雞、脆皮蛋餅、法式吐司","出餐評價有落差","B","https://www.ubereats.com/store/%E5%8F%8C%E9%A3%9F-%E5%BB%BA%E4%B8%AD%E5%BA%97/MXWYhVQHQ3WpdslfZ6ZyRA","早午餐備選"]
] as const;

/** Apply once, after authentication. Preserve existing records and all itinerary choices. */
export async function seedBreakfastCandidates(db: D1Database): Promise<void> {
  if (await db.prepare("SELECT 1 FROM trip_guide_meta WHERE key=?").bind(marker).first()) {
    await integrateBreakfastCandidates(db);
    return;
  }
  const statements = candidates.map(([slug,name,area,address,hours,price,food,extra,rank,source,meal]) =>
    db.prepare("INSERT OR IGNORE INTO trip_guide_places(id,day,name,category,area,description,price,status,notes,address,source_url,rank) SELECT ?,2,?,'餐廳',?,?,?,'待確認',?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM trip_guide_places WHERE name=?) AND NOT EXISTS (SELECT 1 FROM trip_guide_meta WHERE key=?)")
      .bind("d2-breakfast-"+slug,name,area,meal+"： "+food,"約 NT$"+price+"/人",
        "一般週六營業 "+hours+"；連假營業與實際價格待確認。"+(extra?" "+extra+"。":""),
        address,source,rank,name,marker)
  );
  // D1 batches are transactional; the marker and inserts commit together.
  const names = candidates.map(([,name]) => name);
  const placeholders = names.map(() => "?").join(",");
  await db.batch([...statements,db.prepare("INSERT OR IGNORE INTO trip_guide_meta(key,value) SELECT ?, '1' WHERE (SELECT COUNT(*) FROM trip_guide_places WHERE name IN ("+placeholders+"))=? AND (SELECT COUNT(DISTINCT name) FROM trip_guide_places WHERE name IN ("+placeholders+"))=?")
    .bind(marker,...names,names.length,...names,names.length)]);
  await integrateBreakfastCandidates(db);
}

/** Version two adds structured estimates and an untimed breakfast slot without changing selections. */
async function integrateBreakfastCandidates(db: D1Database): Promise<void> {
  const attached = "seed_d2_breakfast_integration_v2";
  const repaired = "seed_d2_breakfast_slot_repair_v3";
  if (await db.prepare("SELECT 1 FROM trip_guide_meta WHERE key=?").bind(repaired).first()) return;
  const wasAttached = !!await db.prepare("SELECT 1 FROM trip_guide_meta WHERE key=?").bind(attached).first();
  const slots = (await db.prepare("SELECT s.id,s.kind,s.title,p.category FROM trip_guide_slots s LEFT JOIN trip_guide_places p ON p.id=s.selected_place_id WHERE s.day=2 AND s.title LIKE '%早餐%'").all<{id:string;kind:string;title:string;category:string|null}>()).results ?? [];
  const suitable = slots.filter(s => s.kind !== "fixed" && /^(早餐|早餐[／/、]早午餐|早午餐)$/.test(s.title.trim()) && (!s.category || s.category === "餐廳"));
  const existing = suitable.length === 1 ? suitable[0] : undefined;
  // Preserve v2 choices and removed options when its slot is already suitable.
  if (wasAttached && existing) {
    await db.prepare("INSERT OR IGNORE INTO trip_guide_meta(key,value) VALUES (?, '1')").bind(repaired).run();
    return;
  }
  const slot = existing?.id ?? "d2-breakfast-flex-v3";
  // Match unique existing names as well as seeded IDs. Do not finalize an incomplete mapping.
  const places = (await db.prepare("SELECT id,name,status FROM trip_guide_places").all<{id:string;name:string;status:string}>()).results ?? [];
  const matches = candidates.map(([,name]) => places.filter(p => p.name === name));
  if (matches.some(rows => rows.length !== 1)) return;
  const statements: D1PreparedStatement[] = [];
  if (!existing) {
    if (await db.prepare("SELECT 1 FROM trip_guide_slots WHERE id=?").bind(slot).first()) return;
    statements.push(db.prepare("INSERT OR IGNORE INTO trip_guide_slots(id,day,start_time,end_time,title,kind,time_mode,sort_order) VALUES (?,2,'','','早餐／早午餐','flex','flexible',-1)").bind(slot));
  }
  for (let i=0; i<matches.length; i++) {
    const place = matches[i][0];
    const [slug, , , , hours, price, , extra, , , meal] = candidates[i];
    const [min,max] = price.split("–").map(Number);
    const [opens,closes] = hours.split("–");
    // These are planning estimates from the original seed, with Saturday hours unverified.
    const opening = JSON.stringify({ "6": [{ opens, closes }], verified: false });
    const meals = meal === "早餐備選" ? ["breakfast"] : ["brunch"];
    // Never enrich a user-created or edited record from the original seed assumptions.
    if (place.id === "d2-breakfast-"+slug) statements.push(db.prepare("UPDATE trip_guide_places SET price_min=COALESCE(price_min,?),price_max=COALESCE(price_max,?),duration_min=COALESCE(duration_min,?),duration_max=COALESCE(duration_max,?),opening_hours=CASE WHEN opening_hours='' THEN ? ELSE opening_hours END,meal_types=CASE WHEN meal_types='[]' THEN ? ELSE meal_types END WHERE id=? AND name=? AND price=? AND notes=?")
      .bind(min,max,meal==="早餐備選"?30:45,60,opening,JSON.stringify(meals),place.id,place.name,"約 NT$"+price+"/人","一般週六營業 "+hours+"；連假營業與實際價格待確認。"+(extra?" "+extra+"。":"")));
    if (place.status === "排除") continue;
    statements.push(
    db.prepare("INSERT OR IGNORE INTO trip_guide_options(slot_id,place_id,position) SELECT ?,id,(SELECT COALESCE(MAX(position),-1)+1 FROM trip_guide_options WHERE slot_id=?) FROM trip_guide_places WHERE id=? AND name=? AND status!='排除' AND NOT EXISTS (SELECT 1 FROM trip_guide_meta WHERE key=?)")
      .bind(slot,slot,place.id,place.name,repaired)
    );
  }
  await db.batch([...statements,db.prepare("INSERT OR IGNORE INTO trip_guide_meta(key,value) VALUES (?, '1')").bind(attached),db.prepare("INSERT OR IGNORE INTO trip_guide_meta(key,value) VALUES (?, '1')").bind(repaired)]);
}
