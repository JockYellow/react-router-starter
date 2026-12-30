-- Refresh the shared departure checklist to match the confirmed 2027-01-01 to 01-03 itinerary.
-- Match the original titles so rerunning this update preserves later checklist changes.
UPDATE trip_guide_checklist SET title='高鐵與台鐵票券', notes='核對 D1 12:55 板橋出發、D3 19:53 她的台鐵及 21:08 新竹高鐵回板橋；確認乘車資訊與電子票券。', done=0, position=1, updated_at=CURRENT_TIMESTAMP WHERE id='check-01' AND title='租車方案';
UPDATE trip_guide_checklist SET title='姜阿新洋樓預約', notes='D2 1/2 14:15 已預約導覽，建議 14:00 抵達。', done=1, position=11, updated_at=CURRENT_TIMESTAMP WHERE id='check-02' AND title='D2 手作預約';
UPDATE trip_guide_checklist SET title='新竹合一堂主日聚會', notes='D3 09:00 開始，預計 10:30 結束後回飯店退房。', done=1, position=12, updated_at=CURRENT_TIMESTAMP WHERE id='check-03' AND title='D3 主日';
UPDATE trip_guide_checklist SET title='冪 La Miette 午餐訂位', notes='D3 1/3 12:15 已確認兩位成人訂位（新竹經國店）。', done=1, position=13, updated_at=CURRENT_TIMESTAMP WHERE id='check-04' AND title='D3 午餐';
UPDATE trip_guide_checklist SET title='飯店入住與寄放行李', notes='悅豪大飯店新竹館：D1 入住前寄放，D3 12:00 前退房、寄放行李與傍晚領取。確認寄放方式及領取時間。', position=2, updated_at=CURRENT_TIMESTAMP WHERE id='check-05' AND title='飯店行李寄放';
UPDATE trip_guide_checklist SET title='D1 元旦晚餐與夜市', notes='確認東門市場及可選的後站夜市於 1/1 實際營業情況。', position=3, updated_at=CURRENT_TIMESTAMP WHERE id='check-06' AND title='後站夜市';
UPDATE trip_guide_checklist SET title='元旦景點與商店營業', notes='確認 D1 買衣服的商店、自由探索景點與 D3 午後候選的假日營業資訊。', position=4, updated_at=CURRENT_TIMESTAMP WHERE id='check-07' AND title='D1 展覽與景點';
UPDATE trip_guide_checklist SET title='D2 早餐與早午餐備選', notes='依起床時間及交通班次，先選出早餐與早午餐各一個優先選項。', done=0, position=5, updated_at=CURRENT_TIMESTAMP WHERE id='check-08' AND title='季節景觀';
UPDATE trip_guide_checklist SET title='天氣與雨備', notes='出發前查看三天天氣；準備保暖、防風及雨具，視雨勢改走室內候選。', position=6, updated_at=CURRENT_TIMESTAMP WHERE id='check-09' AND title='三天天氣';
UPDATE trip_guide_checklist SET title='台鐵與公車接駁', notes='核對 D1 六家線、D2 新竹往返竹東及竹東往返北埔接駁、D3 六家線；預留等車與姜阿新洋樓報到時間。', position=7, updated_at=CURRENT_TIMESTAMP WHERE id='check-10' AND title='接駁班次';
UPDATE trip_guide_checklist SET title='回程銜接與行李', notes='D3 傍晚先領行李，再送她搭 19:53 台鐵，之後前往高鐵新竹站。', done=0, position=8, updated_at=CURRENT_TIMESTAMP WHERE id='check-11' AND title='換電站';
UPDATE trip_guide_checklist SET title='隨身與過夜用品', notes='身分證件、交通卡、手機與充電線、行動電源、換洗衣物、盥洗與個人常備用品、好走的鞋。', done=0, position=9, updated_at=CURRENT_TIMESTAMP WHERE id='check-12' AND title='安全裝備';
UPDATE trip_guide_checklist SET title='預約與行程資料備份', notes='將車票、飯店、洋樓及餐廳預約資訊存到手機，確認旅行手冊專屬連結可開啟。', done=0, position=10, updated_at=CURRENT_TIMESTAMP WHERE id='check-13' AND title='費率與優惠';
