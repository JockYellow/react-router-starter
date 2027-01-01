import test from "node:test";
import assert from "node:assert/strict";
import { placeGroup } from "../../app/features/trip-guide/place-group";
import { activityGroup, activityFit } from "../../app/features/trip-guide/exploration";
import type { Place } from "../../app/features/trip-guide/types";

test("explicit categories distinguish markets, food stalls, tea and activities", () => {
  const cases = [
    ["東寧市場", "市場", "sightseeing"],
    ["東寧市場米粉", "餐廳", "dining"],
    ["北埔擂茶", "茶館", "dining"],
    ["手作茶坊", "", "dining"],
    ["東門公共藝術", "公共藝術", "sightseeing"],
    ["巨城購物中心", "購物", "sightseeing"],
    ["竹東車站", "車站", "essentials"],
    ["北埔民宿", "住宿", "essentials"],
  ] as const;
  for (const [name, category, expected] of cases)
    assert.equal(placeGroup({ name, category }), expected, name);
});

test("exploration categories never mix dining and sightseeing", () => {
  const market = { name: "東寧市場", category: "市場", tags: '["市場小吃"]' } as Place;
  const food = { name: "東寧市場米粉", category: "餐廳", tags: '["市場小吃"]' } as Place;
  assert.equal(activityGroup(market, "v4-d2-zhudong"), "市場巡覽");
  assert.equal(activityGroup(food, "v4-d2-zhudong"), "市場小吃");
});

test("distant sightseeing is segregated and travel time is not assumed", () => {
  const distant = { name: "北埔冷泉", area: "外坪村，需交通", category: "自然景觀", duration: "20–40 分鐘" } as Place;
  assert.equal(activityGroup(distant, "v4-d2-beipu"), "較遠景點");
  assert.equal(activityFit(distant, 120).rank, 2);
});

import { placeTopic, topicGroups } from "../../app/features/trip-guide/place-topics";

test("the six city tea stops share one topic while preserving the brunch meal type", () => {
  const places = ["want-100tastes","want-yamada","want-river-cat","want-xidafa","v4-jiumu","d2-breakfast-basement"]
    .map(id => ({id, name:id, category:"餐廳", meal_types:id==="d2-breakfast-basement"?'["brunch"]':'[]'} as Place));
  assert.deepEqual(topicGroups(places),[{label:"下午茶",members:places}]);
  assert(places.every(p => activityGroup(p,"v4-d3-afternoon")==="下午茶"));
  assert.equal(places[5].meal_types,'["brunch"]');
  assert.notEqual(placeTopic({...places[0],id:"other",description:"餐後甜點"}),"下午茶");
});
