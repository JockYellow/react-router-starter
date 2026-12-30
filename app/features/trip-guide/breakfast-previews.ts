import type { Place } from "./types";
export type BreakfastPreview = {name:string;address:string;url:string;image:string;caption:string};
export function breakfastPreview(p: Place | undefined): BreakfastPreview | undefined {
  return p?.photo_url ? undefined : p?.preview;
}
export function picture(p: Place | undefined): string {
  return p?.photo_url || breakfastPreview(p)?.image || "";
}
