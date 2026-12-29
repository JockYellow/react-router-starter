import test from "node:test";
import assert from "node:assert/strict";
import { placeMapUrl, slotMapUrl } from "../../app/features/trip-guide/map-links";
import type { Place } from "../../app/features/trip-guide/types";

const place = { name: "東門", address: "", area: "新竹", lat: 24.8, lng: 120.97 } as Place;
test("slot maps take precedence and shared maps are centered on candidates", () => {
  const meta = { trip_map_city: "https://www.google.com/maps/d/viewer?mid=city", google_map_url: "https://www.google.com/maps/d/viewer?mid=shared" };
  assert.equal(slotMapUrl(meta, "city", [place]), meta.trip_map_city);
  const fallback = new URL(slotMapUrl(meta, "other", [place]));
  assert.equal(fallback.searchParams.get("mid"), "shared");
  assert.equal(fallback.searchParams.get("ll"), "24.800000,120.970000");
  assert.equal(slotMapUrl({}, "city", []), "");
  assert.equal(new URL(placeMapUrl(place)).searchParams.get("query"), "東門 新竹");
});
