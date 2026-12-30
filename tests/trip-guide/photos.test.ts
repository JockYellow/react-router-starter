import { test } from "node:test";
import assert from "node:assert/strict";
import {
  breakfastPreview,
  picture,
} from "../../app/features/trip-guide/breakfast-previews";
import { breakfastPreview as serverBreakfastPreview } from "../../app/features/trip-guide/breakfast-previews.server";
import { photoSrc } from "../../app/features/trip-guide/photos";
import type { Place } from "../../app/features/trip-guide/types";

test("breakfast previews match the original store and respect custom photos", () => {
  const store = {
    id: "d2-breakfast-xinming",
    name: "新銘早餐店",
    address: "新竹市東區南大路159號",
    photo_url: "",
  } as Place;
  store.preview = serverBreakfastPreview(store);
  assert.match(picture(store), /^https:\/\//);
  assert.match(breakfastPreview(store)!.url, /^https:\/\//);
  assert.equal(picture({ ...store, address: "其他分店", preview: serverBreakfastPreview({ ...store, address: "其他分店" }) }), "");
  assert.equal(picture({ ...store, name: "新店名", preview: serverBreakfastPreview({ ...store, name: "新店名" }) }), "");
  const custom = "https://example.org/custom.jpg";
  assert.equal(picture({ ...store, photo_url: custom }), custom);
});
test("only known Commons thumbnails resolve to local images", () => {
  const path =
    "/wikipedia/commons/thumb/2/24/Entrance_of_Hsinchu_Zoo.jpg/960px-Entrance_of_Hsinchu_Zoo.jpg";
  assert.equal(
    photoSrc("https://thumb.wikimedia.org" + path),
    "/trip-photos/zoo.jpg"
  );
  assert.equal(
    photoSrc("https://example.org" + path),
    "https://example.org" + path
  );
  assert.equal(photoSrc("javascript:alert(1)"), "");
});
