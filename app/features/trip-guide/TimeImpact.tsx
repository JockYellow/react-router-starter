import { useState } from "react";
import { analyzeCandidateSchedule, describeCandidateImpact } from "../itinerary/candidate-schedule";
import type { CandidateScheduleInput } from "../itinerary/candidate-schedule";
import { isLockedSlot, type Place, type Slot } from "./types";

const minutes=(s:string)=>/^\d\d:\d\d$/.test(s)?Number(s.slice(0,2))*60+Number(s.slice(3)):undefined;
const time=(n:number)=>`${String(Math.floor(n/60)).padStart(2,"0")}:${String(n%60).padStart(2,"0")}`;
const range=(n:number|undefined|null)=>n == null || !Number.isFinite(n) || n<0 ? undefined : {min:n,max:n};
const parse=(s:string)=>s.trim()!=="" && Number.isFinite(Number(s)) && Number(s)>=0?Number(s):undefined;
export default function TimeImpact({place,slot,slots,now}:{place:Place;slot:Slot;slots:Slot[];now:number|null}) {
 const [outbound,setOutbound]=useState(""); const [returnTrip,setReturn]=useState("");
 const [wait,setWait]=useState(""); const [required,setRequired]=useState("");
 const [preparation,setPreparation]=useState(""); const [buffer,setBuffer]=useState("");
 const [planned,setPlanned]=useState("");
 const departure=now??minutes(planned)??minutes(slot.start_time);
 const next=slots.filter(s=>s.id!==slot.id && !s.skipped && !s.completed_at && isLockedSlot(s) && minutes(s.start_time)!==undefined && (departure===undefined || minutes(s.start_time)!>=departure)).sort((a,b)=>minutes(a.start_time)!-minutes(b.start_time)!)[0];
 const stay=place.duration_min!=null&&place.duration_max!=null?{min:place.duration_min,max:place.duration_max}:undefined;
 const input:CandidateScheduleInput={departure,nextFixed:next?minutes(next.start_time):undefined,outbound:range(parse(outbound)),stay,wait:range(parse(wait)??place.waiting_minutes),returnTrip:range(parse(returnTrip)??next?.travel_minutes),requiredActivity:range(parse(required)),preparation:range(parse(preparation)),buffer:range(parse(buffer)??next?.buffer_minutes)};
 const result=analyzeCandidateSchedule(input);
 return <section className="tv2-impact" aria-label="行程影響"><strong>如果{now!==null?"現在":"預計時間"}前往</strong>
 {result.arrival&&<p>預計抵達 {time(result.arrival.min)}{result.arrival.min!==result.arrival.max?`–${time(result.arrival.max)}`:""}</p>}
 {result.end&&<p>預計結束 {time(result.end.min)}{result.end.min!==result.end.max?`–${time(result.end.max)}`:""}</p>}
 {stay&&<p>預估停留 {stay.min}–{stay.max} 分鐘</p>}
 <p>{next?describeCandidateImpact(input,next.title):"尚無後續固定時間，請依當天安排決定。"}</p>
 <small>預估僅供參考；營業時間及連假狀況請向店家確認。</small>
 <details><summary>補充時間，查看估算</summary><div className="tv2-estimates">
 {now===null&&<label>預計出發時間<input type="time" value={planned} onChange={e=>setPlanned(e.target.value)}/></label>}
 {([["前往交通",outbound,setOutbound],["到下一固定行程交通",returnTrip,setReturn],["等候",wait,setWait],["中間必要活動合計",required,setRequired],["準備",preparation,setPreparation],["額外緩衝",buffer,setBuffer]] as const).map(([label,value,set])=><label key={label}>{label}（分鐘）<input type="number" min="0" max="1440" inputMode="numeric" placeholder="未知" value={value} onChange={e=>set(e.target.value)}/></label>)}
 </div><small>不適用時填 0；空白代表未知。交通與緩衝不應重複填寫。</small></details>
 </section>;
}
