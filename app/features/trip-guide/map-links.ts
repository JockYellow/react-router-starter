import { safeUrl, type Place } from "./types";

/** Prefer the private map for this slot, with the shared map as a fallback. */
export function slotMapUrl(meta: Record<string,string>, slotId: string, places: Place[]): string {
  const own = safeUrl(meta["trip_map_" + slotId] || "");
  if (own) return own;
  const shared = safeUrl(meta.google_map_url || "");
  if (!shared) return "";
  const url = new URL(shared);
  const located = places.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  if (located.length && url.pathname.includes("/maps/d/")) {
    const lats = located.map(p=>p.lat!), lngs = located.map(p=>p.lng!);
    const lat = (Math.min(...lats)+Math.max(...lats))/2;
    const lng = (Math.min(...lngs)+Math.max(...lngs))/2;
    const span = Math.max(Math.max(...lngs)-Math.min(...lngs), (Math.max(...lats)-Math.min(...lats))/Math.cos(lat*Math.PI/180));
    const zoom = span > 0 ? Math.max(9,Math.min(16,Math.floor(Math.log2(360*1.5/(256*span))))) : 15;
    url.searchParams.set("ll",lat.toFixed(6)+","+lng.toFixed(6));
    url.searchParams.set("z",String(zoom));
  }
  return url.href;
}
export function placeMapUrl(p: Place): string {
  const query = p.name ? p.name+" "+(p.address||p.area||"新竹") : p.lat !== null && p.lng !== null ? p.lat+","+p.lng : "";
  return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(query);
}
