import type { Role, Slot, Option } from "./types";
import { validRange, chronological } from "./itinerary";
const read=(f:FormData,k:string,max=1000):string=>String(f.get(k)??"").trim().slice(0,max);
const bad=(error:string,status=400)=>({error,status});
const good=()=>({status:200});
export const planOperations=["saveSlot","deleteSlot","unlockSlot","moveSlot","addOption","removeOption","clearSelection","importPlan"] as const;
const kinds=["fixed","main","flex"];
function parseSlot(value:unknown):Slot|null{
 if(!value||typeof value!=="object")return null;
 const v=value as Record<string,unknown>;
 if(typeof v.id!=="string"||!/^[a-zA-Z0-9_-]{1,100}$/.test(v.id)||typeof v.day!=="number"||![1,2,3].includes(v.day)||typeof v.start_time!=="string"||typeof v.end_time!=="string"||!validRange(v.start_time,v.end_time)||typeof v.title!=="string"||!v.title.trim()||v.title.length>120||typeof v.kind!=="string"||!kinds.includes(v.kind)||typeof v.notes!=="string"||v.notes.length>2000||!(v.selected_place_id===null||typeof v.selected_place_id==="string")||!(v.skipped===0||v.skipped===1))return null;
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
  for(let i=0;i<ss.length;i+=10){const rows=ss.slice(i,i+10);statements.push(db.prepare("INSERT OR IGNORE INTO trip_guide_slots(id,day,start_time,end_time,title,kind,notes,selected_place_id,skipped) VALUES "+rows.map(()=>"(?,?,?,?,?,?,?,?,?)").join(",")).bind(...rows.flatMap(s=>[s.id,s.day,s.start_time,s.end_time,s.title,s.kind,s.notes,s.selected_place_id,s.skipped])));}
  for(let i=0;i<oo.length;i+=30){const rows=oo.slice(i,i+30);statements.push(db.prepare("INSERT OR IGNORE INTO trip_guide_options(slot_id,place_id,position) VALUES "+rows.map(()=>"(?,?,?)").join(",")).bind(...rows.flatMap(o=>[o.slot_id,o.place_id,o.position])));}
  await db.batch(statements);return good();
 }
 const slot=id?await getSlot(db,id):null;
 if(id&&!slot)return bad("這個時段已不存在，請重新整理。",404);
 if(op==="unlockSlot"){
  if(role!=="owner"||slot?.kind!=="fixed")return bad("只有管理者可解除固定時段。",403);
  await db.prepare("UPDATE trip_guide_slots SET kind='main',updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind='fixed'").bind(id).run();return good();
 }
 if(slot?.kind==="fixed")return bad("固定行程已鎖定，需由管理者先解除鎖定。",403);
 if(op==="saveSlot"){
  const day=Number(read(f,"day",1)),start=read(f,"start_time",5),end=read(f,"end_time",5),title=read(f,"title",120),kind=read(f,"kind",10),notes=read(f,"notes",2000),place=read(f,"place",100)||null;
  if(![1,2,3].includes(day)||!validRange(start,end)||!title||!kinds.includes(kind))return bad("請填寫日期、行程名稱及有效的開始／結束時間。");
  if(kind==="fixed"&&role!=="owner")return bad("只有管理者可鎖定固定行程。",403);
  if(place&&!(await activePlace(db,place)))return bad("找不到選定景點。",404);
  const newId=id||"slot-"+crypto.randomUUID();
  const stmt=slot?db.prepare("UPDATE trip_guide_slots SET day=?,start_time=?,end_time=?,title=?,kind=?,notes=?,selected_place_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind!='fixed'").bind(day,start,end,title,kind,notes,place,newId):db.prepare("INSERT INTO trip_guide_slots(day,start_time,end_time,title,kind,notes,selected_place_id,id) VALUES (?,?,?,?,?,?,?,?)").bind(day,start,end,title,kind,notes,place,newId);
  const statements=[stmt];if(place)statements.push(db.prepare("INSERT OR IGNORE INTO trip_guide_options(slot_id,place_id,position) SELECT id,?,999 FROM trip_guide_slots WHERE id=? AND selected_place_id=?").bind(place,newId,place));
  await db.batch(statements);return good();
 }
 if(!slot)return bad("請選擇要編輯的時段。");
 if(op==="deleteSlot"){
  await db.batch([db.prepare("DELETE FROM trip_guide_options WHERE slot_id=? AND EXISTS(SELECT 1 FROM trip_guide_slots WHERE id=? AND kind!='fixed')").bind(id,id),db.prepare("DELETE FROM trip_guide_slots WHERE id=? AND kind!='fixed'").bind(id)]);return good();
 }
 if(op==="moveSlot"){
  const direction=read(f,"direction",8);if(direction!=="up"&&direction!=="down")return bad("排序方向無效。");
  const all=(await db.prepare("SELECT * FROM trip_guide_slots WHERE day=? ORDER BY start_time,id").bind(slot.day).all<Slot>()).results?.sort(chronological)??[];
  const i=all.findIndex(s=>s.id===id),other=all[i+(direction==="up"?-1:1)];
  if(!other||other.kind==="fixed")return bad("不能交換固定時段或超出當日範圍。");
  // Exchange the two time windows, leaving place choices and options attached to their activities.
  await db.prepare("UPDATE trip_guide_slots SET start_time=CASE id WHEN ? THEN ? ELSE ? END,end_time=CASE id WHEN ? THEN ? ELSE ? END,updated_at=CURRENT_TIMESTAMP WHERE id IN (?,?) AND 2=(SELECT COUNT(*) FROM trip_guide_slots WHERE id IN (?,?) AND kind!='fixed')").bind(id,other.start_time,slot.start_time,id,other.end_time,slot.end_time,id,other.id,id,other.id).run();return good();
 }
 if(op==="clearSelection"){
  await db.prepare("UPDATE trip_guide_slots SET selected_place_id=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind!='fixed'").bind(id).run();return good();
 }
 const place=read(f,"place",100);
 if(op==="addOption"){
  if(!await activePlace(db,place))return bad("找不到景點。",404);
  const statements=[db.prepare("INSERT OR IGNORE INTO trip_guide_options(slot_id,place_id,position) SELECT id,?,999 FROM trip_guide_slots WHERE id=? AND kind!='fixed'").bind(place,id)];
  if(read(f,"select",1)==="1")statements.push(db.prepare("UPDATE trip_guide_slots SET selected_place_id=?,skipped=0,updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind!='fixed'").bind(place,id));
  await db.batch(statements);return good();
 }
 if(op==="removeOption"){
  await db.batch([db.prepare("UPDATE trip_guide_slots SET selected_place_id=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND selected_place_id=? AND kind!='fixed'").bind(id,place),db.prepare("DELETE FROM trip_guide_options WHERE slot_id=? AND place_id=? AND EXISTS(SELECT 1 FROM trip_guide_slots WHERE id=? AND kind!='fixed')").bind(id,place,id)]);return good();
 }
 return bad("不支援此行程操作。");
}
