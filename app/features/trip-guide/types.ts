export type Role = "owner" | "guest";
export type Place = {
 id:string; day:number; name:string; category:string; area:string; description:string; duration:string;
 price:string; status:string; notes:string; address:string; lat:number|null; lng:number|null;
 source_url:string; booking_url:string; photo_url:string; photo_credit:string; rank:string;
};
export type Slot={id:string;day:number;start_time:string;end_time:string;title:string;kind:"fixed"|"main"|"flex";notes:string;selected_place_id:string|null;skipped:number};
export type Option={slot_id:string;place_id:string;position:number};
export type Reaction={role:Role;place_id:string;favorite:number;vote:number};
export type Check={id:string;title:string;notes:string;done:number;position:number};
export type GuideData={role:Role;meta:Record<string,string>;places:Place[];slots:Slot[];options:Option[];reactions:Reaction[];checklist:Check[]};
export function safeUrl(value:string):string {
 try { const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password?u.href:""; } catch { return ""; }
}
export function navigation(p:Place,walking:boolean):string {
 const dest=p.lat!==null&&p.lng!==null?p.lat+","+p.lng:p.name+" "+(p.address||p.area||"新竹");
 // Avoid suggesting car-only routes to scooter riders. Use place search for scooter navigation.
 return walking?"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(dest)+"&travelmode=walking":
 "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(p.name+" "+(p.address||p.area||"新竹"));
}
