import {picture,breakfastPreview} from "../features/trip-guide/breakfast-previews";
import {photoSrc,retryOriginal} from "../features/trip-guide/photos";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFetcher, useLoaderData, useRevalidator, type ActionFunctionArgs, type LoaderFunctionArgs } from "react-router";
import { Compass, LocateFixed, Map, CalendarDays, Heart, ListChecks, Navigation, ArrowUpRight, Search, Plus, Settings2, Layers } from "lucide-react";
import { loadGuide, updateGuide } from "../features/trip-guide/server";
import { navigation, safeUrl, type GuideData, type Place, type Slot } from "../features/trip-guide/types";
import { useNearby, distanceMetres, distanceLabel } from "../features/trip-guide/nearby";
import Itinerary from "../features/trip-guide/ItineraryView";
import TripGuideV2 from "../features/trip-guide/TripGuideV2";
import DuoManagement from "../features/trip-guide/DuoManagement";
import DuoCompass from "../features/trip-guide/DuoCompass";
import SharedWishes from "../features/trip-guide/SharedWishes";
import ShareSettings from "../features/trip-guide/ShareSettings";
import JourneyInvitation from "../features/trip-guide/JourneyInvitation";
import "../styles/trip-guide.css";
import "../styles/trip-guide-v3.css";
import "../styles/trip-guide-tea.css";
export function loader(args:LoaderFunctionArgs):Promise<Response>{return loadGuide(args);}
export function action(args:ActionFunctionArgs):Promise<Response>{return updateGuide(args);}
export function headers():HeadersInit{return {"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer"};}
export function meta(){return [{title:"茶間有你｜新竹冬日漫遊"},{name:"robots",content:"noindex,nofollow"}];}
type Tab="map"|"plan"|"saved"|"cards"|"share";
type HomeTab="journey"|"compass"|"wishes";
const titles=["","舊城初見","山城漫遊","悠閒收尾"];
const tabLabels:Record<Tab,string>={map:"景點探索",plan:"行程管理",saved:"收藏景點",cards:"卡片管理",share:"分享設定"};
const TabIcons={map:Compass,plan:CalendarDays,saved:Heart,cards:Layers,share:Settings2};
const homeTabs = [
 { id: "journey", label: "漫遊" },
 { id: "compass", label: "品茗" },
 { id: "wishes", label: "心願" },
] as const;
function TeaNavIcon({ tab }: { tab: HomeTab }) {
 return <svg width="28" height="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  {tab === "journey" ? <>
   <path d="M5 28V14a11 11 0 0 1 22 0v14M9 28V14a7 7 0 0 1 14 0v14M3 28h26M16 7v21M9 17h14M9 22h14M5 14h22"/>
  </> : tab === "compass" ? <>
   <ellipse cx="16" cy="17" rx="12.5" ry="10.5"/><circle cx="16" cy="14" r="8"/><circle cx="16" cy="14" r="5"/><path d="M16 12c-3 0-3 4 0 4s3-4 0-4M6 24c3 3 17 3 20 0"/>
  </> : <>
   <path d="M7 4h13l5 5v19H7zM20 4v6h5M11 14h10M11 18h7M11 22h5"/><rect x="19" y="21" width="8" height="7" rx="1" fill="var(--tea-paper,#EAE5DA)"/><path d="m21 24 1.5 1.5 2.5-3"/>
  </>}
 </svg>;
}
const categories=["全部","景點","餐廳","交通"];
function categoryMatch(p:Place,category:string):boolean{
 if(category==="全部")return true;
 if(category==="景點")return !["餐廳","交通","換電","住宿"].includes(p.category);
 return p.category===category;
}
function photoFilePage(url:string):string{
 try{const u=new URL(url);if(u.hostname==="upload.wikimedia.org"||u.hostname==="thumb.wikimedia.org"){
 const file=decodeURIComponent(u.pathname.split("/").pop()||"").replace(/^\d+px-/,"");
 return "https://commons.wikimedia.org/wiki/File:"+encodeURIComponent(file);
 }}catch{}
 return safeUrl(url);
}
function PlaceCard({p,data,submit,busy,day,edit,distance,add}:{p:Place;data:GuideData;submit:(v:Record<string,string>)=>void;busy:boolean;day:number;edit:()=>void;distance:number|null;add:()=>void}){
 const own=data.reactions.find(x=>x.role===data.role&&x.place_id===p.id),other=data.reactions.find(x=>x.role!==data.role&&x.place_id===p.id);
 const [imageFailed,setImageFailed]=useState(false);
 useEffect(()=>setImageFailed(false),[p.photo_url]);
 const photo=safeUrl(picture(p)),preview=breakfastPreview(p);
 return <article className="tg-card" id={"place-"+p.id}>
  {photo&&!imageFailed?<div className="tg-photo"><img src={photoSrc(photo)} alt={p.name} loading="lazy" onError={e=>retryOriginal(e.currentTarget,photo,()=>setImageFailed(true))} referrerPolicy="no-referrer"/><small><a href={preview?.url??photoFilePage(photo)} target="_blank" rel="noreferrer">{preview?.caption??p.photo_credit}</a>{p.photo_credit.includes("CC BY-SA 4.0")&&<> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">授權</a></>}</small></div>:null}
  <div className="tg-card-content"><div className="tg-eyebrow">{p.area||"新竹"} · {p.category} {p.rank&&" / "+p.rank}</div>
  <h3>{p.name}</h3>{(p.lat===null||p.lng===null)&&<p className="tg-caption">尚無精確座標</p>}{distance!==null&&<p className="tg-distance"><LocateFixed size={14}/> 約 {distanceLabel(distance)}（直線）</p>}<p>{p.description||"詳細介紹待補。"}</p>
  <div className="tg-chips">{p.duration&&<span>{p.duration}</span>}{p.price&&<span>{p.price}</span>}<span>{p.status}</span></div>
  {p.notes&&<p className="tg-note">{p.notes}</p>}
  {p.address&&<p className="tg-caption">{p.address}</p>}
  {other?.favorite||other?.vote?<p className="tg-caption">對方{other.favorite?"已收藏":""}{other.favorite&&other.vote?"、":""}{other.vote?"想去":""}</p>:null}
  <div className="tg-actions">
   <a className="tg-primary" href={navigation(p,p.day===1||(p.day===0&&day===1))} target="_blank" rel="noreferrer"><Navigation size={16}/>導航</a>
   <button disabled={busy} onClick={add}><Plus size={15}/>加入行程</button>
   <button disabled={busy} aria-pressed={!!own?.favorite} onClick={()=>submit({op:"reaction",id:p.id,field:"favorite",value:own?.favorite?"0":"1"})}>{own?.favorite?"已收藏":"收藏"}</button>
   <button disabled={busy} aria-pressed={!!own?.vote} onClick={()=>submit({op:"reaction",id:p.id,field:"vote",value:own?.vote?"0":"1"})}>{own?.vote?"想去 ✓":"投票想去"}</button>
   {safeUrl(p.booking_url)&&<a href={safeUrl(p.booking_url)} target="_blank" rel="noreferrer">預約 <ArrowUpRight size={14}/></a>}
   {safeUrl(p.source_url)&&<a href={safeUrl(p.source_url)} target="_blank" rel="noreferrer">來源 <ArrowUpRight size={14}/></a>}
   {data.role==="owner"&&<button onClick={edit}>編輯</button>}
  </div></div>
 </article>;
}
function Editor({p,day,slots,submit,close,busy}:{p:Place|null;day:number;slots:Slot[];submit:(v:Record<string,string>)=>void;close:()=>void;busy:boolean}){
 const fields:[string,string,string?][]=[["name","名稱"],["category","類型（如藝文、餐廳、交通）"],["area","區域"],["description","介紹","textarea"],["duration","停留時間"],["price","費用"],["price_min","最低價格"],["price_max","最高價格"],["duration_min","最短停留分鐘"],["duration_max","最長停留分鐘"],["waiting_minutes","等待分鐘"],["opening_hours","營業時間（JSON；未確認請留空）","textarea"],["last_order","最後點餐"],["meal_types","餐期（JSON 陣列）"],["status","狀態"],["notes","注意事項","textarea"],["address","地址"],["lat","緯度"],["lng","經度"],["source_url","來源 HTTPS 網址"],["booking_url","訂位 HTTPS 網址"],["photo_url","照片 HTTPS 網址"],["photo_credit","照片來源／授權"],["rank","推薦度"]];
 return <section className="tg-card tg-editor"><h3>{p?"編輯 "+p.name:"新增景點"}</h3><form onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget);const v:Record<string,string>={op:"savePlace",id:p?.id||""};fd.forEach((value,key)=>v[key]=String(value));submit(v);}}>
 <label>日別<select name="day" defaultValue={p?.day??day}><option value="0">共用</option>{[1,2,3].map(d=><option key={d} value={d}>D{d}</option>)}</select></label>
 {fields.map(([key,label,kind])=><label key={key}>{label}{kind==="textarea"?<textarea name={key} defaultValue={String(p?.[key as keyof Place]??"")} rows={3}/>:<input name={key} required={key==="name"||key==="category"} defaultValue={String(p?.[key as keyof Place]??"")}/>}</label>)}
 <label>加入替代行程（選填）<select name="attach" defaultValue=""><option value="">不加入</option>{slots.filter(s=>s.kind!=="fixed").map(s=><option key={s.id} value={s.id}>D{s.day} {s.start_time} {s.title}</option>)}</select></label>
 <div className="tg-actions"><button className="tg-primary" disabled={busy} type="submit">儲存至 D1</button><button type="button" onClick={close}>關閉</button></div></form></section>;
}
export default function TripGuide(){
 const data=useLoaderData<GuideData|{error:string}>();
 const fetcher=useFetcher<{ok?:boolean;error?:string}>();
 const revalidator=useRevalidator();
 const [manage,setManage]=useState(false);
 const [homeTab,setHomeTab]=useState<HomeTab>("journey");
 const [wishTab,setWishTab]=useState<"wishes"|"prepare">("wishes");
 const journeyScroll=useRef(0);
 const [lastAction,setLastAction]=useState<Record<string,string>|null>(null);
 const [tab,setTab]=useState<Tab>("plan"),[day,setDay]=useState(1),[category,setCategory]=useState("全部"),[query,setQuery]=useState(""),[sort,setSort]=useState<"recommended"|"distance">("recommended");
 const [incoming,setIncoming]=useState<Place|null>(null);
 const [planOverview,setPlanOverview]=useState(true);
 const consume=useCallback(()=>setIncoming(null),[]);
 const [prefsReady,setPrefsReady]=useState(false);
 const [mapInput,setMapInput]=useState<string|null>(null);
 const nearby=useNearby(prefsReady&&sort==="distance"&&(tab==="map"||tab==="saved")&&!("error" in data));
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem("tg-explore-prefs-v1")||"{}");if([1,2,3].includes(saved.day))setDay(saved.day);if(categories.includes(saved.category))setCategory(saved.category);if(typeof saved.query==="string")setQuery(saved.query);if(saved.sort==="distance")setSort("distance");}catch{}setPrefsReady(true);},[]);
 useEffect(()=>{if(prefsReady)try{localStorage.setItem("tg-explore-prefs-v1",JSON.stringify({day,category,query,sort}));}catch{}},[prefsReady,day,category,query,sort]);
 const [editing,setEditing]=useState<Place|null|false>(false);
 const busy=fetcher.state!=="idle";
 useEffect(()=>{const refresh=()=>{if(!busy&&revalidator.state==="idle")revalidator.revalidate();};const timer=window.setInterval(refresh,30000);window.addEventListener("focus",refresh);return()=>{window.clearInterval(timer);window.removeEventListener("focus",refresh);};},[busy,revalidator]);
 useEffect(()=>{if(fetcher.state==="idle"&&fetcher.data?.ok)setEditing(false);},[fetcher.state,fetcher.data]);
 const submit=(v:Record<string,string>)=>{if (!("error" in data) && data.preview) return; setLastAction(v);fetcher.submit(v,{method:"post",encType:v.op==="importPlan"?"multipart/form-data":"application/x-www-form-urlencoded"});};
 if("error" in data)return <main className="tg tg-denied"><h1>旅行手冊</h1><p>{data.error}</p></main>;
 function selectHome(next:HomeTab){
  if(next===homeTab)return;
  if(homeTab==="journey")journeyScroll.current=window.scrollY;
  setHomeTab(next);
  requestAnimationFrame(()=>window.scrollTo({top:next==="journey"?journeyScroll.current:0,behavior:"instant"}));
 }
 function openManagement(){setTab("plan");setManage(true);window.scrollTo({top:0,behavior:"instant"});}
 const restricted=data.role==="guest" && data.guestSettings.chapter==="before";
 const wishVisible=data.role==="owner" || data.guestSettings.wishesVisible;
 const prepVisible=data.role==="owner" || data.guestSettings.preparationVisible;
 const openWish=(tab:"wishes"|"prepare")=>{setWishTab(tab);selectHome("wishes");};
 if(!manage)return <div className="trip-v3-shell">
  {data.preview && <div className="share-preview-bar">同行旅人預覽 · 僅供查看 <a href="/trip-guide">結束預覽</a></div>}
  <div hidden={homeTab!=="journey"}>{restricted?<JourneyInvitation data={data} wishesVisible={wishVisible} preparationVisible={prepVisible} onWishes={()=>openWish("wishes")} onPreparation={()=>openWish("prepare")}/>:<TripGuideV2 data={data} busy={busy} submit={submit} onManage={openManagement}/>}</div>
  {homeTab!=="journey"&&<main className="tv2 trip-v3-page">
   <header className="trip-v3-page-head"><div><small>茶間有你 · 新竹冬日漫遊</small><h1>{homeTab==="compass"?"品茗":"心願"}</h1></div>{!restricted && <button onClick={openManagement} aria-label="設定"><Settings2 size={21}/></button>}</header>
   {homeTab==="compass"?<DuoCompass duo={data.duo} role={data.role} preview={data.preview} guestSectorCount={data.guestSettings.chapter === "full" ? (data.guestSettings.intimacyVisible ? 4 : data.guestSettings.flirtVisible ? 3 : 2) : 2}/>:<SharedWishes key={wishTab} data={data} busy={busy} submit={submit} wishesVisible={wishVisible} preparationVisible={prepVisible} preview={data.preview} initialTab={wishVisible?wishTab:"prepare"}/>}
  </main>}
  <nav className={"trip-v3-nav" + (restricted ? " trip-v3-nav-restricted" : "")} aria-label="旅行導覽">{homeTabs.filter(item=>(item.id!=="compass" || !restricted) && (item.id!=="wishes" || wishVisible || prepVisible)).map(item=><button key={item.id} aria-current={homeTab===item.id?"page":undefined} className={item.id==="compass"?"trip-v3-nav-compass":""} onClick={()=>selectHome(item.id)}><span><TeaNavIcon tab={item.id}/></span><strong>{item.label}</strong></button>)}</nav>
  {fetcher.data?.error&&<div role="alert" className="tv2-error">儲存失敗：{fetcher.data.error} {lastAction&&<button disabled={busy} onClick={()=>submit(lastAction)}>重試</button>}</div>}
 </div>;
 const places=data.places.filter(p=>p.status!=="排除");
 const byId=new MapConstructor(places.map(p=>[p.id,p]));
 const dailySlots=data.slots.filter(s=>s.day===day);
 const related=new Set(data.options.filter(o=>dailySlots.some(s=>s.id===o.slot_id)).map(o=>o.place_id));
 const activePlaces=new Set(dailySlots.filter(s=>!s.skipped).map(s=>s.selected_place_id));
 const recommended=(a:Place,b:Place)=>Number(activePlaces.has(b.id))-Number(activePlaces.has(a.id))||({S:0,A:1,B:2}[a.rank as "S"|"A"|"B"]??3)-({S:0,A:1,B:2}[b.rank as "S"|"A"|"B"]??3)||Number(!!b.photo_url)-Number(!!a.photo_url);
 const compare=(a:Place,b:Place)=>{if(sort==="distance"&&nearby.fix){const da=distanceMetres(nearby.fix,a),db=distanceMetres(nearby.fix,b);if(da===null&&db!==null)return 1;if(db===null&&da!==null)return -1;if(da!==null&&db!==null&&da!==db)return da-db;}return recommended(a,b);};
 const visible=places.filter(p=>!(/WeMo|換電|機車|Gogoro/i.test(p.name+" "+p.category))&&(p.day===day||p.day===0||related.has(p.id))&&categoryMatch(p,category)&&[p.name,p.description,p.area,p.category].join(" ").toLowerCase().includes(query.toLowerCase())).sort(compare);
 const saved=places.filter(p=>data.reactions.some(r=>r.place_id===p.id&&(r.favorite||r.vote))).sort(compare);
 const mapUrl=safeUrl(data.meta.google_map_url||"");
 const located=visible.filter(p=>distanceMetres(nearby.fix,p)!==null).length;
 const display=(p:Place)=><PlaceCard key={p.id} p={p} data={data} submit={submit} busy={busy} day={day} distance={sort==="distance"?distanceMetres(nearby.fix,p):null} add={()=>{setIncoming(p);setTab("plan");window.scrollTo({top:0,behavior:"smooth"});}} edit={()=>{setEditing(p);window.scrollTo({top:0,behavior:"smooth"});}}/>;
 function pickDay(d:number){setDay(d);setCategory("全部");setQuery("");}
 return <main className="tg trip-v3-management"><header className="tg-header"><div className="tg-heading"><button onClick={()=>{setManage(false);window.scrollTo({top:0,behavior:"instant"});}}>← 返回旅行手冊</button><span className="tg-role">{data.role==="owner"?"管理旅人":"同行旅人"}</span></div><h1>{data.role==="owner"?"管理中心":"旅行工具"}</h1><p>{data.meta.title||"冬日小旅行"}</p></header>
 <nav className="trip-v3-manage-tabs" aria-label="管理功能">{(["plan","map","saved",...(data.role==="owner"?["cards","share"]:[])] as Tab[]).map(t=>{const Icon=TabIcons[t];return <button key={t} aria-pressed={tab===t} onClick={()=>{setTab(t);setEditing(false);}}><Icon size={20}/><span>{t==="plan"&&data.role!=="owner"?"每日行程":tabLabels[t]}</span></button>;})}</nav>
 {(tab==="plan"||tab==="map")&&<nav className="tg-days" aria-label="旅行日別">{[1,2,3].map(d=><button key={d} aria-pressed={day===d} onClick={()=>{pickDay(d);setPlanOverview(false);}}><span>DAY 0{d}</span><strong>{titles[d]}</strong></button>)}</nav>}
 <div className="tg-main">{tab!=="cards"&&tab!=="share"&&<div className="tg-section-title"><h2>{tab==="plan"&&data.role!=="owner"?"每日行程":tabLabels[tab]}</h2>{data.role==="owner"&&tab!=="plan"&&<button className="tg-outline" onClick={()=>setEditing(null)}><Plus size={16}/>新增景點</button>}</div>}
 {tab==="cards"&&data.role==="owner"&&<DuoManagement owner/>}
 {tab==="share"&&data.role==="owner"&&<ShareSettings settings={data.guestSettings}/>}
 {fetcher.data?.error&&<p role="alert" className="tg-error">{fetcher.data.error}</p>}
 {editing!==false&&<Editor key={editing?.id||"new"} p={editing} day={day} slots={data.slots} submit={submit} busy={busy} close={()=>setEditing(false)}/>}
 {tab==="map"&&<>
  <div className="tg-search"><Search size={18}/><input placeholder="搜尋景點、餐廳或區域" value={query} onChange={e=>{setQuery(e.target.value);}}/></div>
  <div className="tg-filters">{categories.map(c=><button key={c} aria-pressed={category===c} onClick={()=>{setCategory(c);}}> {c}</button>)}</div>

  <section className="tg-location-panel">
   {mapUrl?<a className="tg-external-map" href={mapUrl} target="_blank" rel="noreferrer"><Map size={21}/><span><strong>開啟 Google 旅行地圖</strong><small>查看標記與導航（定位依 Google 開啟方式）</small></span><ArrowUpRight size={17}/></a>:<p className="tg-caption">共用 Google My Maps 尚未設定。各景點仍可直接開啟 Google Maps 導航。</p>}
   {data.role==="owner"&&<details><summary>設定共用地圖連結</summary><form onSubmit={e=>{e.preventDefault();submit({op:"saveMap",url:mapInput??mapUrl});}}><input type="url" placeholder="https://www.google.com/maps/d/..." aria-label="共用地圖網址" value={mapInput??mapUrl} onChange={e=>setMapInput(e.target.value)} required/><button disabled={busy}>儲存</button></form></details>}
   <div className="tg-sort"><button aria-pressed={sort==="recommended"} onClick={()=>setSort("recommended")}>推薦順序</button><button aria-pressed={sort==="distance"} onClick={()=>{setSort("distance");nearby.refresh();}}><LocateFixed size={15}/> 距離最近</button></div>
   {sort==="distance"&&<><div className="tg-location-status"><span role="status">{nearby.state==="loading"?"正在定位…":nearby.state==="ready"&&nearby.fix?"已定位 · 精度約 "+Math.round(nearby.fix.accuracy)+" 公尺":nearby.message||"允許定位後，依目前位置排序"}</span><button disabled={nearby.state==="loading"} onClick={nearby.refresh}>重新定位</button></div><p className="tg-caption">{nearby.fix?"已計算 "+located+" / "+visible.length+" 筆直線距離；無座標排在後方。":"定位未完成時沿用推薦排序。"} 返回頁面會更新定位，位置只在手機端計算。</p></>}
  </section>
  <div className="tg-section-title"><h3>探索這一天</h3><span>{visible.length} 個候選</span></div>
  <div className="tg-grid">{visible.map(display)}</div>
  {!visible.length&&<p className="tg-note">沒有符合的地點。</p>}
 </>}
 {tab==="plan"&&<Itinerary data={data} day={day} setDay={pickDay} overview={planOverview} setOverview={setPlanOverview} submit={submit} busy={busy} result={fetcher.data} incoming={incoming} consume={consume} explore={()=>setTab("map")}/>}
 {tab==="saved"&&<><p className="tg-caption">你與對方收藏或投票的地點都會顯示。投票及收藏可以隨時取消。</p><div className="tg-grid">{saved.map(display)}</div>{!saved.length&&<p className="tg-note">還沒有收藏。從探索頁選一個喜歡的地方吧。</p>}</>}
 {data.meta.notice&&<p className="tg-footer-note">{data.meta.notice}</p>}
 <p className="tg-footer-note">{busy?"同步中…":"共享行程 · 30 秒更新"}</p></div>
 </main>;
}
// Avoid a local name collision with the map icon.
const MapConstructor=globalThis.Map;
