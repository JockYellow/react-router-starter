import test from "node:test";
import assert from "node:assert/strict";
import type { Place } from "../../app/features/trip-guide/types";
import {
  mealWindow,
  mealGroups,
  meals,
} from "../../app/features/trip-guide/meal-window";

const shop = {
  description: "早餐備選：蛋餅",
  meal_types: '["breakfast"]',
  opening_hours: '{"6":[{"opens":"06:00","closes":"10:30"}]}',
  duration_min: 30,
  duration_max: 60,
} as Place;
test("Saturday meal window includes opening and a full stay, excludes closing", () => {
  assert.equal(mealWindow(shop, 359).rank, 3);
  assert.equal(mealWindow(shop, 360).rank, 0);
  assert.equal(mealWindow(shop, 570).rank, 0);
  assert.equal(mealWindow(shop, 571).rank, 1);
  assert.equal(mealWindow(shop, 600).rank, 1);
  assert.equal(mealWindow(shop, 601).rank, 4);
  assert.equal(mealWindow(shop, 630).rank, 4);
  assert.equal(mealWindow({ ...shop, last_order: "09:00" }, 540).rank, 4);
  assert.equal(mealWindow({ ...shop, waiting_minutes: 5 }, 570).rank, 1);
});
test("use original meal groups regardless of name, preserve unknown choices", () => {
  const other = { ...shop, meal_types: '["brunch"]', opening_hours: "invalid" };
  assert.deepEqual(meals(other), ["brunch"]);
  assert.deepEqual(meals({ ...shop, meal_types: "[]" }), ["breakfast"]);
  assert.deepEqual(meals({ ...shop, meal_types: "[]", description: "" }), [
    "other",
  ]);
  assert.equal(mealWindow(other, 540).rank, 2);
  assert.deepEqual(
    mealGroups([shop, other], null).map((g) => g.fits.length),
    [1, 1]
  );
  assert.deepEqual(
    mealGroups([shop, other], 540).map((g) => g.fits.length),
    [1, 0]
  );
  assert.deepEqual(
    mealGroups([shop, other], 710).map((g) => g.members.length),
    [1, 1]
  );
});
test("between two opening windows report next opening instead of treating the shop as open", () => {
  const split = {
    ...shop,
    opening_hours:
      '{"6":[{"opens":"11:30","closes":"14:00"},{"opens":"06:00","closes":"09:30"}]}',
  };
  assert.match(mealWindow(split, 600).label, /11:30/);
  assert.equal(mealWindow(split, 690).rank, 0);
});
