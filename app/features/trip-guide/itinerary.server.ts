import { isLockedSlot, type Role, type Slot, type Option } from "./types";
import { validRange, minutes, chronological } from "./itinerary";
import {lakeIds} from "./plan-v4";
const read=(f:FormData,k:string,max=1000):string=>String(f.get(k)??"").trim().slice(0,max);
const bad=(error:string,status=400)=>({error,status});
const good=()=>({status:200});
export const planOperations=["saveSlot","deleteSlot","unlockSlot","moveSlot","addOption","removeOption","clearSelection","complete","importPlan"] as const;
const kinds=["fixed","main","flex"];
const modes:Record<string,string>={fixed:"fixed",main:"preferred",flex:"flexible"};
function validTiming(mode:string,start:string,end:string):boolean{
 return (mode==="flexible"&&!start&&!end)||(minutes(start)!==null&&!end&&mode!=="flexible")||validRange(start,end);
}
function parseSlot(value:unknown):Slot|null{
 if(!value||typeof value!=="object")return null;
 const v=value as Record<string,unknown>;
 if(typeof v.id!=="string"||!/^[a-zA-Z0-9_-]{1,100}$/.test(v.id)||typeof v.day!=="number"||![1,2,3].includes(v.day)||typeof v.start_time!=="string"||typeof v.end_time!=="string"||!validTiming(typeof v.time_mode==="string"?v.time_mode:"fixed",v.start_time,v.end_time)||typeof v.title!=="string"||!v.title.trim()||v.title.length>120||typeof v.kind!=="string"||!kinds.includes(v.kind)||typeof v.notes!=="string"||v.notes.length>2000||!(v.selected_place_id===null||typeof v.selected_place_id==="string")||!(v.skipped===0||v.skipped===1))return null;
 if(v.time_mode!=null&&v.time_mode!==modes[String(v.kind)])return null;
 for(const key of ["estimated_minutes","buffer_minutes","travel_minutes","sort_order"])if(v[key]!=null&&(!Number.isInteger(v[key])||Number(v[key])<0||Number(v[key])>10000))return null;
 if(v.participant!==undefined&&!["both","owner","guest"].includes(String(v.participant)))return null;
 if(v.is_required!==undefined&&![0,1].includes(Number(v.is_required)))return null;
 for(const key of ["period","booking_status","completed_at"])if(v[key]!=null&&(typeof v[key]!=="string"||String(v[key]).length>100))return null;
 return v as Slot;
}
function parseOption(value:unknown):Option|null{
 if(!value||typeof value!=="object")return null;const v=value as Record<string,unknown>;
 if(typeof v.slot_id!=="string"||typeof v.place_id!=="string"||typeof v.position!=="number"||!Number.isInteger(v.position)||v.position<0||v.position>10000)return null;
 return v as Option;
}
async function getSlot(db:D1Database,id:string):Promise<Slot|null>{
 return db.prepare("SELECT * FROM trip_guide_slots WHERE id=?").bind(id).first<Slot>();
}
async function activePlace(db:D1Database,id:string):Promise<boolean>{
 return !!await db.prepare("SELECT id FROM trip_guide_places WHERE id=? AND status!='排除'").bind(id).first();
}
/** All changes are limited to the isolated itinerary tables; fixed slots require owner unlock. */
export async function handlePlanOperation(db:D1Database,role:Role,f:FormData):Promise<{status:number;error?:string}>{
 const op=read(f,"op",30),id=read(f,"id",100);
 if(op==="importPlan"){
  if(role!=="owner")return bad("只有管理者能匯入行程。",403);
  if(await db.prepare("SELECT id FROM trip_guide_slots LIMIT 1").first())return bad("已有行程，為避免覆寫，請直接編輯現有時段。",409);
  let data:unknown;try{data=JSON.parse(read(f,"payload",22000));}catch{return bad("匯入檔格式不正確。");}
  if(!data||typeof data!=="object")return bad("匯入檔格式不正確。");
  const v=data as Record<string,unknown>;
  if(v.version!==1||!Array.isArray(v.slots)||v.slots.length<1||v.slots.length>80||!Array.isArray(v.options)||v.options.length>500)return bad("不支援此行程匯入格式。");
  const slots=v.slots.map(parseSlot),opts=v.options.map(parseOption);
  if(slots.some(s=>s===null)||opts.some(o=>o===null))return bad("行程時段或候選資料不正確。");
  const ss=slots as Slot[],oo=opts as Option[];
  const ids=new Set(ss.map(s=>s.id));
  if(ids.size!==ss.length||oo.some(o=>!ids.has(o.slot_id)))return bad("時段編號重複或候選關聯不正確。");
  const places=new Set(((await db.prepare("SELECT id FROM trip_guide_places").all<{id:string}>()).results??[]).map(p=>p.id));
  if(ss.some(s=>s.selected_place_id&&!places.has(s.selected_place_id))||oo.some(o=>!places.has(o.place_id)))return bad("部分景點尚未存在，請先確認原始景點資料。");
  const statements:D1PreparedStatement[]=[];
  // Small multi-row statements respect D1's per-statement parameter limit.
  for(let i=0;i<ss.length;i+=4){const rows=ss.slice(i,i+4);statements.push(db.prepare("INSERT INTO trip_guide_slots(id,day,start_time,end_time,title,kind,notes,selected_place_id,skipped,time_mode,period,sort_order,estimated_minutes,buffer_minutes,travel_minutes,is_required,participant,completed_at,booking_status) VALUES "+rows.map(()=>"(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").join(",")).bind(...rows.flatMap(s=>[s.id,s.day,s.start_time,s.end_time,s.title,s.kind,s.notes,s.selected_place_id,s.skipped,s.time_mode??(s.kind==="flex"?"flexible":s.kind==="main"?"preferred":"fixed"),s.period??"",s.sort_order??0,s.estimated_minutes??null,s.buffer_minutes??null,s.travel_minutes??null,s.is_required??0,s.participant??"both",s.completed_at??null,s.booking_status??""])));}
  for(let i=0;i<oo.length;i+=30){const rows=oo.slice(i,i+30);statements.push(db.prepare("INSERT OR IGNORE INTO trip_guide_options(slot_id,place_id,position) VALUES "+rows.map(()=>"(?,?,?)").join(",")).bind(...rows.flatMap(o=>[o.slot_id,o.place_id,o.position])));}
  await db.batch(statements);return good();
 }
 const slot=id?await getSlot(db,id):null;
 if(id&&!slot)return bad("這個時段已不存在，請重新整理。",404);
 if(op==="complete"){
  const value=read(f,"value",1);
  if(!slot||!["0","1"].includes(value))return bad("完成狀態無效。");
  if(slot.skipped)return bad("請先恢復略過的時段。");
  if(value==="1"&&lakeIds.includes(id)){const other=lakeIds.find(x=>x!==id)!;const result=await db.prepare("UPDATE trip_guide_slots SET completed_at=COALESCE(completed_at,CURRENT_TIMESTAMP),updated_at=CURRENT_TIMESTAMP WHERE id=? AND skipped=0 AND NOT EXISTS(SELECT 1 FROM trip_guide_slots WHERE id=? AND completed_at IS NOT NULL AND skipped=0)").bind(id,other).run();return result.meta.changes?good():bad("青草湖已在另一日完成。",409);}
  await db.prepare("UPDATE trip_guide_slots SET completed_at=CASE WHEN ?=1 THEN COALESCE(completed_at,CURRENT_TIMESTAMP) ELSE NULL END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND skipped=0").bind(Number(value),id).run();return good();
 }
 if(op==="unlockSlot"){
  if(role!=="owner"||!slot||!isLockedSlot(slot))return bad("只有管理者可解除固定時段。",403);
  await db.prepare("UPDATE trip_guide_slots SET kind='main',time_mode='preferred',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();return good();
 }
 if(slot&&isLockedSlot(slot))return bad("固定行程已鎖定，需由管理者先解除鎖定。",403);
 if(op==="saveSlot"){
  const day=Number(read(f,"day",1)),start=read(f,"start_time",5),end=read(f,"end_time",5),title=read(f,"title",120),kind=read(f,"kind",10),notes=read(f,"notes",2000),place=read(f,"place",100)||null;
  const mode=read(f,"time_mode",10)||(slot?.time_mode??modes[kind]),period=read(f,"period",40);
  if((kind==="fixed"||mode==="fixed")&&role!=="owner")return bad("只有管理者可鎖定固定行程。",403);
  if(!["fixed","preferred","flexible"].includes(mode)||!validTiming(mode,start,end))return bad("時段時間設定無效。");
  if(![1,2,3].includes(day)||!title||!kinds.includes(kind))return bad("請填寫日期、行程名稱及有效的開始／結束時間。");
  if(mode!==modes[kind])return bad("行程類型與時間方式不一致。");
  if(place&&!(await activePlace(db,place)))return bad("找不到選定景點。",404);
  const numberFields=["estimated_minutes","buffer_minutes","travel_minutes","sort_order"] as const;
  const numbers=numberFields.map(k=>f.has(k)&&read(f,k,10)!==""?Number(read(f,k,10)):null);
  if(numbers.some(n=>n!==null&&(!Number.isInteger(n)||n<0||n>10000)))return bad("時間或排序數值無效。");
  const required=read(f,"is_required",1),participant=read(f,"participant",20),booking=read(f,"booking_status",40);
  if((required&&!["0","1"].includes(required))||(participant&&!["both","owner","guest"].includes(participant)))return bad("活動設定無效。");
  const newId=id||"slot-"+crypto.randomUUID();
  const stmt=slot?db.prepare("UPDATE trip_guide_slots SET day=?,start_time=?,end_time=?,title=?,kind=?,notes=?,selected_place_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind!='fixed' AND (time_mode IS NULL OR time_mode!='fixed')").bind(day,start,end,title,kind,notes,place,newId):db.prepare("INSERT INTO trip_guide_slots(day,start_time,end_time,title,kind,notes,selected_place_id,id) VALUES (?,?,?,?,?,?,?,?)").bind(day,start,end,title,kind,notes,place,newId);
  const statements=[stmt,db.prepare("UPDATE trip_guide_slots SET time_mode=?,period=CASE WHEN ? THEN ? ELSE period END WHERE id=?").bind(mode,Number(f.has("period")),period,newId)];if(place)statements.push(db.prepare("INSERT OR IGNORE INTO trip_guide_options(slot_id,place_id,position) SELECT id,?,999 FROM trip_guide_slots WHERE id=? AND selected_place_id=?").bind(place,newId,place));
  statements.push(db.prepare("UPDATE trip_guide_slots SET estimated_minutes=CASE WHEN ? THEN ? ELSE estimated_minutes END,buffer_minutes=CASE WHEN ? THEN ? ELSE buffer_minutes END,travel_minutes=CASE WHEN ? THEN ? ELSE travel_minutes END,sort_order=COALESCE(?,sort_order),is_required=COALESCE(?,is_required),participant=COALESCE(?,participant),booking_status=COALESCE(?,booking_status) WHERE id=?").bind(Number(f.has(numberFields[0])),numbers[0],Number(f.has(numberFields[1])),numbers[1],Number(f.has(numberFields[2])),numbers[2],numbers[3],required===""?null:Number(required),participant||null,f.has("booking_status")?booking:null,newId));
  if(!slot&&numbers[3]===null)statements.push(db.prepare("UPDATE trip_guide_slots SET sort_order=COALESCE((SELECT MAX(sort_order)+1 FROM trip_guide_slots WHERE day=? AND id!=?),0) WHERE id=? AND EXISTS(SELECT 1 FROM trip_guide_slots WHERE day=? AND sort_order>0 AND id!=?)").bind(day,newId,newId,day,newId));
  await db.batch(statements);return good();
 }
 if(!slot)return bad("請選擇要編輯的時段。");
 if(op==="deleteSlot"){
  await db.batch([db.prepare("DELETE FROM trip_guide_options WHERE slot_id=? AND EXISTS(SELECT 1 FROM trip_guide_slots WHERE id=? AND kind!='fixed' AND (time_mode IS NULL OR time_mode!='fixed'))").bind(id,id),db.prepare("DELETE FROM trip_guide_slots WHERE id=? AND kind!='fixed' AND (time_mode IS NULL OR time_mode!='fixed')").bind(id)]);return good();
 }
 if(op==="moveSlot"){
  const direction=read(f,"direction",8);if(direction!=="up"&&direction!=="down")return bad("排序方向無效。");
  const all=(await db.prepare("SELECT * FROM trip_guide_slots WHERE day=?").bind(slot.day).all<Slot>()).results?.sort(chronological)??[];
  const i=all.findIndex(s=>s.id===id),j=i+(direction==="up"?-1:1),other=all[j];
  if(!other||isLockedSlot(other))return bad("不能交換固定時段或超出當日範圍。");
  [all[i],all[j]]=[all[j],all[i]];
  // Persist order independently of time windows, including untimed activities.
  await db.batch(all.map((s,index)=>db.prepare("UPDATE trip_guide_slots SET sort_order=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND day=?").bind(index+1,s.id,slot.day)));return good();
 }
 if(op==="clearSelection"){
  await db.prepare("UPDATE trip_guide_slots SET selected_place_id=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind!='fixed' AND (time_mode IS NULL OR time_mode!='fixed')").bind(id).run();return good();
 }
 const place=read(f,"place",100);
 if(op==="addOption"){
  if(!await activePlace(db,place))return bad("找不到景點。",404);
  const statements=[db.prepare("INSERT OR IGNORE INTO trip_guide_options(slot_id,place_id,position) SELECT id,?,999 FROM trip_guide_slots WHERE id=? AND kind!='fixed' AND (time_mode IS NULL OR time_mode!='fixed')").bind(place,id)];
  if(read(f,"select",1)==="1")statements.push(db.prepare("UPDATE trip_guide_slots SET selected_place_id=?,skipped=0,updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind!='fixed' AND (time_mode IS NULL OR time_mode!='fixed')").bind(place,id));
  await db.batch(statements);return good();
 }
 if(op==="removeOption"){
  await db.batch([db.prepare("UPDATE trip_guide_slots SET selected_place_id=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND selected_place_id=? AND kind!='fixed' AND (time_mode IS NULL OR time_mode!='fixed')").bind(id,place),db.prepare("DELETE FROM trip_guide_options WHERE slot_id=? AND place_id=? AND EXISTS(SELECT 1 FROM trip_guide_slots WHERE id=? AND kind!='fixed' AND (time_mode IS NULL OR time_mode!='fixed'))").bind(id,place,id)]);return good();
 }
 return bad("不支援此行程操作。");
}
