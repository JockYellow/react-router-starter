import test from "node:test";
import assert from "node:assert/strict";
import { placeTopic, placeRegion, topicGroups, openingLines } from "../../app/features/trip-guide/place-topics";
import type { Place } from "../../app/features/trip-guide/types";
const place = (name:string, category:string, description="", address="新竹市東區") => ({name,category,description,address,area:"",tags:"[]"} as Place);
test("guide topics separate heritage, public art, food and walking",()=>{
 const p=[place("新竹州圖書館","古蹟"),place("玻璃禁閉室","裝置藝術"),place("竹東中央市場","市場"),place("客家菜包","餐廳"),place("早餐店","餐廳","蛋餅豆漿")];
 assert.deepEqual(p.map(placeTopic),["古蹟・歷史建築","公共藝術・地景","老街・市場・商圈","客家料理・米食","台式早點"]);
 assert.equal(topicGroups(p).flatMap(g=>g.members).length,p.length);
 assert.equal(placeRegion(place("店","餐廳","","新竹縣北埔鄉")),"北埔");
});
test("opening times show only parseable supplied intervals",()=>{
 assert.deepEqual(openingLines({...place("館","藝文"),opening_hours:'{"6":[{"opens":"09:00","closes":"17:00"}]}' }),["週六 09:00–17:00"]);
 assert.deepEqual(openingLines({...place("館","藝文"),opening_hours:'unknown'}),[]);
});
