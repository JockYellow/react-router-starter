import type { Slot } from "./types";
export function minutes(value:string):number|null {
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return null;
 const [h,m]=value.split(":").map(Number);return h*60+m;
}
export function validRange(start:string,end:string):boolean {
 const a=minutes(start),b=minutes(end);return a!==null&&b!==null&&a<b;
}
export function overlaps(a:Pick<Slot,"day"|"start_time"|"end_time"|"skipped">,b:Pick<Slot,"day"|"start_time"|"end_time"|"skipped">):boolean{
 return !a.skipped&&!b.skipped&&a.day===b.day&&a.start_time<b.end_time&&b.start_time<a.end_time;
}
export function nextRange(slots:Slot[],day:number):[string,string]{
 const last=slots.filter(s=>s.day===day&&!s.skipped).map(s=>minutes(s.end_time)??0).reduce((a,b)=>Math.max(a,b),8*60);
 const start=Math.min(last,23*60),end=Math.min(start+60,1439);
 const fmt=(n:number)=>String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
 return [fmt(start),fmt(end)];
}
export function chronological(a:Slot,b:Slot):number{return a.day-b.day||((a.sort_order||b.sort_order)?(a.sort_order??0)-(b.sort_order??0):0)||a.start_time.localeCompare(b.start_time)||a.id.localeCompare(b.id);}
