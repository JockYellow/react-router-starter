import {updateV4,v4Operations} from "./plan-v4.server";
import {isMine} from "./plan-v4";
import {reservationTransitMeta} from "./transit-plan";
import { redirect, type ActionFunctionArgs, type LoaderFunctionArgs } from "react-router";
import { requireBlogDb } from "../../lib/d1.server";
import { seedBreakfastCandidates } from "./breakfast-seed.server";
import { seedWantToGoFood } from "./food-seed.server";
import { breakfastPreview } from "./breakfast-previews.server";
import { handlePlanOperation, planOperations } from "./itinerary.server";
import { duoOperations, loadDuo, updateDuo } from "./duo.server";
import { basicSlots, guestMeta, guestOperationAllowed, guestSettings, guestTransit } from "./guest-policy";
import { loadGuestSettings, saveGuestSettings } from "./guest-policy.server";
import { safeUrl, type GuideData, type Role, type Place, type Slot, type Option, type Reaction, type Check, type Visit } from "./types";
type Context=LoaderFunctionArgs["context"];
const secureHeaders={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer"};
const cookieName="trip_guide_access";
function keys(context:Context):{owner:string;guest:string}{
 const ctx=context as {cloudflare?:{env?:Record<string,unknown>};env?:Record<string,unknown>};
 const env=ctx.cloudflare?.env??ctx.env??{};
 const owner=typeof env.TRIP_GUIDE_ADMIN_KEY==="string"?env.TRIP_GUIDE_ADMIN_KEY:"";
 const guest=typeof env.TRIP_GUIDE_KEY==="string"?env.TRIP_GUIDE_KEY:"";
 return {owner,guest};
}
function configured(k:{owner:string;guest:string}):boolean{return k.owner.length>=24&&k.guest.length>=24&&k.owner!==k.guest;}
async function hash(value:string):Promise<string>{
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("trip-guide/v1/"+value));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function roleFromCookie(request:Request,context:Context):Promise<Role|null>{
 const k=keys(context); if(!configured(k))return null;
 const cookie=request.headers.get("cookie")?.split(";").map(x=>x.trim()).find(x=>x.startsWith(cookieName+"="))?.slice(cookieName.length+1);
 if(!cookie)return null;
 if(cookie===await hash(k.owner))return "owner";
 if(cookie===await hash(k.guest))return "guest";
 return null;
}
const reply=(body:unknown,status=200):Response=>Response.json(body,{status,headers:secureHeaders});
async function all<T>(db:D1Database,sql:string):Promise<T[]> {return (await db.prepare(sql).all<T>()).results??[];}
/** Load a private guide. Bearer links are exchanged for an HttpOnly cookie and stripped from the URL. */
export async function loadGuide({request,context}:LoaderFunctionArgs):Promise<Response>{
 const k=keys(context);
 if(!configured(k))return reply({error:"旅行手冊尚未設定通行連結。"},503);
 const url=new URL(request.url), key=url.searchParams.get("key");
 if(key!==null){
  if(key!==k.owner&&key!==k.guest)return reply({error:"通行連結無效。"},403);
  const secure=url.protocol==="https:"?"; Secure":"";
  // React Router submits actions and reloads data through /trip-guide.data.
  return redirect(url.pathname,{headers:{...secureHeaders,"Set-Cookie":cookieName+"="+await hash(key)+"; Path=/; HttpOnly; SameSite=Strict; Max-Age=1209600"+secure}});
 }
 const authenticatedRole=await roleFromCookie(request,context);
 if(!authenticatedRole)return reply({error:"請由旅行手冊的專屬連結進入。"},403);
 const preview=authenticatedRole==="owner" && url.searchParams.get("preview")==="guest";
 const role=preview?"guest":authenticatedRole;
 const db=requireBlogDb(context);
 if(!preview){await seedBreakfastCandidates(db);await seedWantToGoFood(db);}
 const [meta,places,slots,options,reactions,checklist]=await Promise.all([
  all<{key:string;value:string}>(db,"SELECT key,value FROM trip_guide_meta"),
  all<Place>(db,"SELECT * FROM trip_guide_places ORDER BY day,area,name"),
  all<Slot>(db,"SELECT * FROM trip_guide_slots ORDER BY day,start_time,id"),
  all<Option>(db,"SELECT * FROM trip_guide_options ORDER BY position"),
  all<Reaction>(db,"SELECT * FROM trip_guide_reactions"),
  all<Check>(db,"SELECT * FROM trip_guide_checklist ORDER BY position,id")
 ]);
 const hasVisits=await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='trip_guide_visits'").first();
 const visits=hasVisits?await all<Visit>(db,"SELECT * FROM trip_guide_visits ORDER BY position,place_id"):[];
 const rawMeta=Object.fromEntries(meta.map(x=>[x.key,x.value]));
 const settings=guestSettings(rawMeta);
 const duo=await loadDuo(db, role, settings);
 const computedMeta=reservationTransitMeta(rawMeta,slots);
 const basic=role==="guest"&&settings.chapter==="before";
 const data:GuideData={role,guestSettings:settings,...(role==="guest"?{guestTransit:guestTransit(slots,computedMeta)}:{}),...(preview?{preview:true}:{}),
  visits:basic?[]:visits,meta:role==="guest"?guestMeta(computedMeta,settings.chapter):computedMeta,
  places:basic?[]:places.map(p=>{const preview=breakfastPreview(p);return preview?{...p,preview}:p;}),slots:basic?basicSlots(slots):slots,options:basic?[]:options,
  reactions:basic?[]:reactions,checklist:role==="guest"&&!settings.preparationVisible?[]:checklist,duo};
 return reply(data);
}
const read=(f:FormData,k:string,max=1000):string=>String(f.get(k)??"").trim().slice(0,max);
function coord(value:string,min:number,max:number):number|null{
 if(!value)return null; const n=Number(value); if(!Number.isFinite(n)||n<min||n>max)throw new Error("座標超出範圍");return n;
}
/** Validate all writes and restrict original data management to the owner. */
export async function updateGuide({request,context}:ActionFunctionArgs):Promise<Response>{
 if(new URL(request.url).searchParams.get("preview")==="guest")return reply({error:"預覽模式無法操作。"},403);
 if(request.method!=="POST" || (request.headers.get("origin")!==new URL(request.url).origin && request.headers.get("sec-fetch-site")!=="same-origin"))return reply({error:"來源驗證失敗。"},403);
 const role=await roleFromCookie(request,context);
 if(!role)return reply({error:"請重新開啟專屬連結。"},403);
 if(Number(request.headers.get("content-length")||0)>24000)return reply({error:"內容過長。"},413);
 let f:FormData;try{f=await request.formData();}catch{return reply({error:"資料格式不正確。"},400);}
 const op=read(f,"op",30),id=read(f,"id",100),db=requireBlogDb(context);
 const settings=await loadGuestSettings(db);
 if(role==="guest"&&!guestOperationAllowed(settings,op))return reply({error:"目前尚未開放此功能。"},403);
 if(op==="saveGuestSettings"){
  if(role!=="owner")return reply({error:"僅管理旅人可設定章節。"},403);
  const chapter=read(f,"chapter",20),wishes=read(f,"wishesVisible",1),preparation=read(f,"preparationVisible",1);
  const flirt=read(f,"flirtVisible",2),intimacy=read(f,"intimacyVisible",2);
  if((chapter!=="before"&&chapter!=="journey"&&chapter!=="full")||!["0","1"].includes(wishes)||!["0","1"].includes(preparation)||
   (f.has("flirtVisible")&&!["0","1"].includes(flirt))||(f.has("intimacyVisible")&&!["0","1"].includes(intimacy)))return reply({error:"設定格式無效。"},400);
  await saveGuestSettings(db,{chapter,wishesVisible:wishes==="1",preparationVisible:preparation==="1",
   flirtVisible:f.has("flirtVisible")?flirt==="1":settings.flirtVisible,
   intimacyVisible:f.has("intimacyVisible")?intimacy==="1":settings.intimacyVisible});
  return reply({ok:true});
 }
 if((duoOperations as readonly string[]).includes(op)){
  if(op==="duoReset"&&role!=="owner")return reply({error:"僅管理旅人可重置卡片進度。"},403);
  const result=await updateDuo(db,op,f,role,settings);
  return result.error?reply({error:result.error},result.status):reply({ok:true});
 }
 if((v4Operations as readonly string[]).includes(op)){const result=await updateV4(db,role,f);return result.error?reply({error:result.error},result.status):reply({ok:true});}
 if(["complete","select","clearSelection"].includes(op)){const slot=await db.prepare("SELECT * FROM trip_guide_slots WHERE id=?").bind(id).first<Slot>();if(slot&&!isMine(slot,role))return reply({error:"此時段由對方操作。"},403);}
 if((planOperations as readonly string[]).includes(op)){
  const result=await handlePlanOperation(db,role,f);
  return result.error?reply({error:result.error},result.status):reply({ok:true});
 }
 if(op==="reaction"){
  const field=read(f,"field",20),value=read(f,"value",2);
  if(!["favorite","vote"].includes(field)||!["0","1"].includes(value))return reply({error:"選項無效。"},400);
  if(!await db.prepare("SELECT id FROM trip_guide_places WHERE id=? AND status!='排除'").bind(id).first())return reply({error:"找不到景點。"},404);
  const sql=field==="favorite"?"INSERT INTO trip_guide_reactions(role,place_id,favorite) VALUES (?,?,?) ON CONFLICT(role,place_id) DO UPDATE SET favorite=excluded.favorite":"INSERT INTO trip_guide_reactions(role,place_id,vote) VALUES (?,?,?) ON CONFLICT(role,place_id) DO UPDATE SET vote=excluded.vote";
  await db.prepare(sql).bind(role,id,Number(value)).run();
 }else if(op==="prepAdd" || op==="prepEdit" || op==="prepDelete"){
  const title=String(f.get("title")??"").trim();
  const notes=String(f.get("notes")??"").trim();
  if(op!=="prepDelete" && (!title || title.length>120 || notes.length>1000))return reply({error:"請填寫項目名稱（最多 120 字），備註最多 1000 字。"},400);
  const category=read(f,"category",20)||"other", timing=read(f,"timing",20)||"before";
  if(op!=="prepDelete" && (!["transport","packing","booking","planning","other"].includes(category) || !["before","day1","day2","day3"].includes(timing)))return reply({error:"分類或時間無效。"},400);
  if(op==="prepAdd"){
   if(!/^prep-[0-9a-f-]{36}$/i.test(id))return reply({error:"項目編號無效。"},400);
   await db.prepare("INSERT INTO trip_guide_checklist(id,title,notes,category,timing,position) SELECT ?,?,?,?,?,COALESCE(MAX(position),0)+1 FROM trip_guide_checklist WHERE 1 ON CONFLICT(id) DO NOTHING").bind(id,title,notes,category,timing).run();
  }else{
   const previousTitle=String(f.get("previousTitle")??"");
   const previousNotes=String(f.get("previousNotes")??"");
   const result=op==="prepEdit"
    ? await db.prepare("UPDATE trip_guide_checklist SET title=?,notes=?,category=?,timing=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND title=? AND notes=? AND category=? AND timing=?").bind(title,notes,category,timing,id,previousTitle,previousNotes,read(f,"previousCategory",20)||"other",read(f,"previousTiming",20)||"before").run()
    : await db.prepare("DELETE FROM trip_guide_checklist WHERE id=? AND title=? AND notes=?").bind(id,previousTitle,previousNotes).run();
   if(!result.meta.changes)return reply({error:"項目已由另一人修改或刪除，請重新開啟項目。"},409);
  }
 }else if(op==="check"){
  const value=read(f,"value",2);
  if(!["0","1"].includes(value))return reply({error:"無效的清單狀態。"},400);
  const result=await db.prepare("UPDATE trip_guide_checklist SET done=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(Number(value),id).run();
  if(!result.meta.changes)return reply({error:"找不到清單項目。"},404);
 }else if(op==="select"){
  const choice=read(f,"choice",100);
  const slot=await db.prepare("SELECT kind,time_mode FROM trip_guide_slots WHERE id=?").bind(id).first<{kind:string;time_mode:string|null}>();
  if(!slot||slot.kind==="fixed"||slot.time_mode==="fixed")return reply({error:"此時段不可更換。"},400);
  if(choice==="skip"){
   await db.prepare("UPDATE trip_guide_slots SET skipped=1,completed_at=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind!='fixed' AND (time_mode IS NULL OR time_mode!='fixed')").bind(id).run();
  }else if(choice==="restore"){
   await db.prepare("UPDATE trip_guide_slots SET skipped=0,updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind!='fixed' AND (time_mode IS NULL OR time_mode!='fixed')").bind(id).run();
  }else{
   const valid=await db.prepare("SELECT 1 FROM trip_guide_options o JOIN trip_guide_places p ON p.id=o.place_id WHERE o.slot_id=? AND o.place_id=? AND p.status!='排除'").bind(id,choice).first();
   if(!valid)return reply({error:"不屬於此時段的候選景點。"},400);
   await db.prepare("UPDATE trip_guide_slots SET selected_place_id=?,skipped=0,updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind!='fixed' AND (time_mode IS NULL OR time_mode!='fixed')").bind(choice,id).run();
  }
 }else if(op==="saveMap"){
  if(role!=="owner")return reply({error:"僅管理者可設定地圖。"},403);
  const url=safeUrl(read(f,"url",1500));
  let valid=false;
  try{const u=new URL(url);valid=(["www.google.com","maps.google.com","mymaps.google.com"].includes(u.hostname)&&(/^\/maps\/d\//.test(u.pathname)||u.hostname==="mymaps.google.com"))||u.hostname==="maps.app.goo.gl";}catch{}
  if(!valid)return reply({error:"請使用 Google My Maps 或 Google Maps 分享連結。"},400);
  await db.prepare("INSERT INTO trip_guide_meta(key,value) VALUES ('google_map_url',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(url).run();
 }else if(op==="savePlace"){
  if(role!=="owner")return reply({error:"僅管理者可編輯景點原始資料。"},403);
  const name=read(f,"name",120),day=Number(read(f,"day",1)),category=read(f,"category",40);
  if(!name||!category||!Number.isInteger(day)||day<0||day>3)return reply({error:"名稱、日別及類型為必填。"},400);
  let lat:number|null,lng:number|null;
  try{lat=coord(read(f,"lat",25),23,26);lng=coord(read(f,"lng",25),119,123);}catch{return reply({error:"請填寫正確的台灣經緯度。"},400);}
  if((lat===null)!==(lng===null))return reply({error:"經緯度需同時填寫或留空。"},400);
  const urls=["source_url","booking_url","photo_url"].map(k=>read(f,k,1500));
  if(urls.some(x=>x&&!safeUrl(x)))return reply({error:"網址僅支援 HTTPS。"},400);
  if(urls[2]&&!read(f,"photo_credit",500))return reply({error:"請補上照片來源或授權資訊。"},400);
  const placeId=id||"custom-"+crypto.randomUUID();
  if(id&&!await db.prepare("SELECT id FROM trip_guide_places WHERE id=?").bind(id).first())return reply({error:"景點已不存在。"},404);
  const attach=read(f,"attach",100);
  if(attach&&!await db.prepare("SELECT id FROM trip_guide_slots WHERE id=? AND day=? AND kind!='fixed' AND (time_mode IS NULL OR time_mode!='fixed')").bind(attach,day).first())return reply({error:"只能加入同一天的彈性時段。"},400);
  const stmt=db.prepare("INSERT INTO trip_guide_places(id,day,name,category,area,description,duration,price,status,notes,address,lat,lng,source_url,booking_url,photo_url,photo_credit,rank) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET day=excluded.day,name=excluded.name,category=excluded.category,area=excluded.area,description=excluded.description,duration=excluded.duration,price=excluded.price,status=excluded.status,notes=excluded.notes,address=excluded.address,lat=excluded.lat,lng=excluded.lng,source_url=excluded.source_url,booking_url=excluded.booking_url,photo_url=excluded.photo_url,photo_credit=excluded.photo_credit,rank=excluded.rank,updated_at=CURRENT_TIMESTAMP").bind(placeId,day,name,category,read(f,"area",80),read(f,"description",2000),read(f,"duration",80),read(f,"price",80),read(f,"status",80)||"待確認",read(f,"notes",2000),read(f,"address",250),lat,lng,...urls,read(f,"photo_credit",500),read(f,"rank",10));
  const statements=[stmt];
  if(attach)statements.push(db.prepare("INSERT OR IGNORE INTO trip_guide_options(slot_id,place_id,position) VALUES (?,?,999)").bind(attach,placeId));
  const numeric=["price_min","price_max","duration_min","duration_max","waiting_minutes","reservation_required"];
  const nums=numeric.map(k=>read(f,k,20)===""?null:Number(read(f,k,20)));
  if(nums.some(n=>n!==null&&(!Number.isFinite(n)||n<0))||(nums[5]!==null&&![0,1].includes(nums[5])))return reply({error:"景點數值無效。"},400);
  if((nums[0]!==null&&nums[1]!==null&&nums[0]>nums[1])||(nums[2]!==null&&nums[3]!==null&&nums[2]>nums[3]))return reply({error:"範圍設定無效。"},400);
  const jsonFields=["opening_hours","meal_types","tags","weather_tags"];
  for(const k of jsonFields)if(f.has(k)&&read(f,k,4000)){try{const value=JSON.parse(read(f,k,4000));if(!value||typeof value!=="object")throw new Error();}catch{return reply({error:"結構化資料格式無效。"},400);}}
  // Preserve metadata when older clients omit the new fields.
  for(const k of [...numeric,...jsonFields,"last_order","indoor_type","verified_at"]){
   if(f.has(k)){const value=numeric.includes(k)?nums[numeric.indexOf(k)]:read(f,k,4000);
    statements.push(db.prepare("UPDATE trip_guide_places SET "+k+"=? WHERE id=?").bind(value,placeId));}
  }
  await db.batch(statements);
 }else{return reply({error:"不支援此操作。"},400);}
 return reply({ok:true});
}
