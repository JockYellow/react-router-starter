import type { DuoState } from "./duo-types";
import type { GuestSettings, GuestTransit } from "./guest-policy";
import type { BreakfastPreview } from "./breakfast-previews";
export type Role = "owner" | "guest";
export type Place = {
 id:string; day:number; name:string; category:string; area:string; description:string; duration:string;
 price:string; status:string; notes:string; address:string; lat:number|null; lng:number|null;
 price_min?:number|null; price_max?:number|null; duration_min?:number|null; duration_max?:number|null;
 waiting_minutes?:number|null; opening_hours?:string; last_order?:string; meal_types?:string; tags?:string;
 indoor_type?:string; weather_tags?:string; reservation_required?:number|null; verified_at?:string;
 source_url:string; booking_url:string; photo_url:string; photo_credit:string; rank:string;
 preview?:BreakfastPreview;
};
export type Slot={id:string;day:number;start_time:string;end_time:string;title:string;kind:"fixed"|"main"|"flex";notes:string;selected_place_id:string|null;skipped:number;
 time_mode?:"fixed"|"preferred"|"flexible"|null; period?:string; sort_order?:number;
 estimated_minutes?:number|null; buffer_minutes?:number|null; travel_minutes?:number|null;
 is_required?:number; participant?:string; completed_at?:string|null; booking_status?:string
};
export type Option={slot_id:string;place_id:string;position:number};
export type Reaction={role:Role;place_id:string;favorite:number;vote:number};
export type Check={id:string;title:string;notes:string;done:number;position:number;category?:string;timing?:string};
export type Visit={slot_id:string;place_id:string;position:number;completed_at:string|null};
export type GuideData={role:Role;meta:Record<string,string>;places:Place[];slots:Slot[];options:Option[];reactions:Reaction[];checklist:Check[];visits?:Visit[];duo:DuoState;guestSettings:GuestSettings;guestTransit?:GuestTransit[];preview?:boolean};
export function safeUrl(value:string):string {
 try { const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password?u.href:""; } catch { return ""; }
}
export function navigation(p:Place,walking:boolean):string {
 const dest=p.lat!==null&&p.lng!==null?p.lat+","+p.lng:p.name+" "+(p.address||p.area||"新竹");
 // Walking for nearby destinations; use Google transit directions for travel between regions.
 return walking?"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(dest)+"&travelmode=walking":
 "https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(dest)+"&travelmode=transit";
}

/** Treat either legacy fixed indicator as locked until an owner unlocks it. */
export function isLockedSlot(slot:Pick<Slot,"kind"|"time_mode">):boolean{return slot.kind==="fixed"||slot.time_mode==="fixed";}
