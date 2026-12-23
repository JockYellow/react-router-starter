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
  if (await db.prepare("SELECT 1 FROM trip_guide_meta WHERE key=?").bind(marker).first()) return;
  const statements = candidates.map(([slug,name,area,address,hours,price,food,extra,rank,source,meal]) =>
    db.prepare("INSERT OR IGNORE INTO trip_guide_places(id,day,name,category,area,description,price,status,notes,address,source_url,rank) SELECT ?,2,?,'餐廳',?,?,?,'待確認',?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM trip_guide_places WHERE name=?) AND NOT EXISTS (SELECT 1 FROM trip_guide_meta WHERE key=?)")
      .bind("d2-breakfast-"+slug,name,area,meal+"： "+food,"約 NT$"+price+"/人",
        "一般週六營業 "+hours+"；連假營業與實際價格待確認。"+(extra?" "+extra+"。":""),
        address,source,rank,name,marker)
  );
  // D1 batches are transactional; the marker and inserts commit together.
  await db.batch([...statements,db.prepare("INSERT OR IGNORE INTO trip_guide_meta(key,value) VALUES (?, '1')").bind(marker)]);
}
