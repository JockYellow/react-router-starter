import { useEffect, useRef, useState } from "react";
import { isLockedSlot, navigation, safeUrl, type GuideData, type Place, type Slot } from "./types";
import { distanceMetres, distanceLabel, useNearby } from "./nearby";
import "../../styles/trip-guide-v2.css";
import TimeImpact from "./TimeImpact";

type Props = {
 data: GuideData;
 busy: boolean;
 submit: (payload: Record<string,string>) => void;
 onManage: () => void;
};
const dates = ["2027-01-01","2027-01-02","2027-01-03"];
const names = ["1/1 五","1/2 六","1/3 日"];
function currentDay(): number {
 const parts = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Taipei",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const date = ["year","month","day"].map(k=>parts.find(p=>p.type===k)?.value).join("-");
 return dates.indexOf(date)+1;
}
function initialDay(): number {
 const day=currentDay();
 if(day)return day;
 try { const n=Number(localStorage.getItem("trip-v2-day")); if(n>=1&&n<=3)return n; } catch {}
 return 1;
}
function nowMinutes(): number {
 const p=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Taipei",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date()).split(":").map(Number);
 return p[0]*60+p[1];
}
function minute(s:string):number {const [h,m]=s.split(":").map(Number);return h*60+m;}
function preferred(slots:Slot[],day:number):string {
 const active=slots.filter(s=>s.day===day&&!s.skipped&&!s.completed_at);
 const n=currentDay()===day?nowMinutes():0;
 return (active.find(s=>isLockedSlot(s)&&minute(s.start_time)>=n&&minute(s.start_time)-n<=30)
  ??active.find(s=>minute(s.start_time)<=n&&minute(s.end_time)>n)
  ??active.find(s=>!isLockedSlot(s)&&(!s.start_time||minute(s.start_time)>=n)))?.id??"";
}
function Photo({place,open}:{place:Place;open:()=>void}) {
 const [failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[place.photo_url]);
 const url=safeUrl(place.photo_url);
 return url&&!failed?<button type="button" className="tv2-photo" onClick={open} aria-label={place.name+" 照片"}><img src={url} alt={place.name} onError={()=>setFailed(true)} loading="lazy" referrerPolicy="no-referrer"/></button>:<div className="tv2-photo tv2-placeholder">暫無照片</div>;
}
export default function TripGuideV2({data,busy,submit,onManage}:Props) {
 const [day,setDay]=useState(1);
 const [expanded,setExpanded]=useState("");
 const [indices,setIndices]=useState<Record<string,number>>({});
 const [ready,setReady]=useState(false);
 const expandedByDay=useRef<Record<number,string>>({});
 const manualByDay=useRef<Record<number,boolean>>({});
 const scrollByDay=useRef<Record<number,number>>({});
 const [list,setList]=useState(false);
 const [favorites,setFavorites]=useState(false);
 const [detail,setDetail]=useState<Place|null>(null);
 const [photoOnly,setPhotoOnly]=useState(false);
 const [more,setMore]=useState(false);
 const [tick,setTick]=useState(0);
 const touch=useRef<number|null>(null);
 const nearby=useNearby(true);
 useEffect(()=>{const t=window.setInterval(()=>setTick(v=>v+1),60000);return()=>window.clearInterval(t);},[]);
 useEffect(()=>{const d=initialDay();setDay(d);setExpanded(preferred(data.slots,d));try{setIndices(JSON.parse(sessionStorage.getItem("trip-v2-indices")||"{}"));}catch{}setReady(true);},[]);
 useEffect(()=>{if(!ready)return;try{localStorage.setItem("trip-v2-day",String(day));sessionStorage.setItem("trip-v2-indices",JSON.stringify(indices));}catch{}},[day,indices,ready]);
 const slots=data.slots.filter(s=>s.day===day).sort((a,b)=>(a.sort_order??0)-(b.sort_order??0)||(a.start_time||"99:99").localeCompare(b.start_time||"99:99")||a.id.localeCompare(b.id));
 const slot=slots.find(s=>s.id===expanded);
 const all=slot?data.options.filter(o=>o.slot_id===slot.id).sort((a,b)=>a.position-b.position).map(o=>data.places.find(p=>p.id===o.place_id)).filter((p):p is Place=>!!p&&p.status!=="排除"):[];
 const favorite=(id:string)=>!!data.reactions.find(r=>r.role===data.role&&r.place_id===id)?.favorite;
 const places=favorites?all.filter(p=>favorite(p.id)):all;
 const index=Math.min(indices[expanded]??0,Math.max(0,places.length-1));
 const place=places[index];
 function move(delta:number){setIndices(old=>({...old,[expanded]:Math.max(0,Math.min(places.length-1,index+delta))}));}
 function changeDay(d:number){expandedByDay.current[day]=expanded;scrollByDay.current[day]=window.scrollY;setDay(d);setExpanded(expandedByDay.current[d]??preferred(data.slots,d));setList(false);setFavorites(false);requestAnimationFrame(()=>window.scrollTo(0,scrollByDay.current[d]??0));}
 function showDetail(p:Place,photo=false){setPhotoOnly(photo);setDetail(p);}
 useEffect(()=>{
  if(!expanded||detail||list)return;
  const handler=(e:KeyboardEvent)=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();setIndices(old=>({...old,[expanded]:Math.max(0,Math.min(places.length-1,(old[expanded]??0)+(e.key==="ArrowRight"?1:-1)))}));}};
  window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler);
 },[expanded,detail,list,places.length]);
 const now=currentDay()===day?nowMinutes():null;
 const fixed=slots.filter(s=>isLockedSlot(s)&&s.start_time&&!s.skipped&&!s.completed_at).sort((a,b)=>minute(a.start_time)-minute(b.start_time));
 const gaps=fixed.slice(0,-1).map((previous,i)=>{const next=fixed[i+1];const middle=slots.filter(s=>s.is_required&&!s.skipped&&!s.completed_at&&!isLockedSlot(s)&&(!s.start_time||(minute(s.start_time)>=minute(previous.end_time)&&minute(s.start_time)<minute(next.start_time))));const complete=previous.end_time&&next.travel_minutes!=null&&next.buffer_minutes!=null&&middle.every(s=>s.start_time&&s.estimated_minutes!=null);return {previous,next,available:complete?minute(next.start_time)-minute(previous.end_time)-next.travel_minutes!-next.buffer_minutes!-middle.reduce((n,s)=>n+s.estimated_minutes!,0):null};});
 useEffect(()=>{if(expanded && data.slots.find(s=>s.id===expanded)?.completed_at){manualByDay.current[day]=false;setExpanded(preferred(data.slots,day));}},[data.slots,expanded,day]);
 useEffect(()=>{if(ready&&!manualByDay.current[day])setExpanded(preferred(data.slots,day));},[tick,day,ready]);
 void tick;
 return <main className="tv2">
  <header className="tv2-header"><div className="tv2-top"><h1>新竹冬日小旅行</h1><button onClick={onManage}>設定</button></div>
  <nav className="tv2-days" aria-label="旅行日期">{names.map((n,i)=><button key={n} aria-pressed={day===i+1} onClick={()=>changeDay(i+1)}>{n}<small>D{i+1}</small></button>)}</nav></header>
  <section className="tv2-summary">
   {now!==null&&<small>現在 {String(Math.floor(now/60)).padStart(2,"0")}:{String(now%60).padStart(2,"0")}</small>}
   {(()=>{const next=slots.filter(s=>isLockedSlot(s)&&!s.skipped&&!s.completed_at&&!!s.start_time&&(now===null||minute(s.start_time)>=now)).sort((a,b)=>minute(a.start_time)-minute(b.start_time))[0];return next?<><h2>{next.start_time}　{next.title}</h2><p>{now===null?"今日固定安排":"距離固定行程還有 "+(minute(next.start_time)-now)+" 分鐘"}</p>{now!==null&&(()=>{const required=slots.filter(s=>s.id!==next.id&&!s.skipped&&!s.completed_at&&s.is_required&&(!s.start_time||(minute(s.start_time)>=now&&minute(s.start_time)<minute(next.start_time))));const known=required.every(s=>s.estimated_minutes!=null)&&next.travel_minutes!=null&&next.buffer_minutes!=null;const available=known?minute(next.start_time)-now-next.travel_minutes!-next.buffer_minutes!-required.reduce((sum,s)=>sum+s.estimated_minutes!,0):null;return <p>{available===null?"交通或必要活動時間待確認":available<0?"已設定預留時間超出目前空檔":"扣除已設定交通、緩衝及必要活動後約可運用 "+available+" 分鐘"}</p>;})()}</>:<><h2>今天可以自由安排</h2><p>依照當下時間挑選下一站</p></>;})()}
  </section>
  {now!==null&&slots.some(s=>isLockedSlot(s)&&!s.completed_at&&s.start_time&&minute(s.start_time)>now)&&<section className="tv2-free"><strong>自由空檔</strong><p>可利用時間依交通及必要活動估算。</p><button onClick={()=>{const next=slots.find(s=>!isLockedSlot(s)&&!s.skipped&&!s.completed_at);if(next){manualByDay.current[day]=true;setExpanded(next.id);document.getElementById("slot-"+next.id)?.scrollIntoView({behavior:"smooth",block:"start"});}}}>看看可以做什麼</button></section>}
  {now===null&&gaps.map(g=><section key={g.next.id} className="tv2-free"><strong>{g.previous.title} 後的自由空檔</strong><p>{g.available===null?"結束時間、交通或必要活動待確認":g.available<0?"已設定的必要活動超出空檔":"扣除已設定預留後約可運用 "+g.available+" 分鐘"}</p><button onClick={()=>{const next=slots.find(s=>!isLockedSlot(s)&&!s.skipped&&!s.completed_at);if(next){manualByDay.current[day]=true;setExpanded(next.id);document.getElementById("slot-"+next.id)?.scrollIntoView({behavior:"smooth",block:"start"});}}}>看看可以做什麼</button></section>)}
  <section aria-label="每日行程" className="tv2-timeline">
  {slots.map(s=>{
   const selected=data.places.find(p=>p.id===s.selected_place_id);
   const count=data.options.filter(o=>o.slot_id===s.id).length;
   const open=expanded===s.id&&!s.skipped&&!s.completed_at&&!isLockedSlot(s);
   return <article key={s.id} id={"slot-"+s.id} className="tv2-slot">
    <button className="tv2-slot-head" aria-expanded={open} onClick={()=>{if(isLockedSlot(s)){if(selected)showDetail(selected);return;}manualByDay.current[day]=true;setExpanded(open?"":s.id);setList(false);setFavorites(false);}}>
     <span><small>{s.completed_at?"已完成":isLockedSlot(s)?s.start_time:s.skipped?"已略過":selected?"已選定":s.time_mode==="preferred"?"希望時間":"彈性時段"}</small><strong>{s.title}</strong></span><span>{selected?.name??(isLockedSlot(s)?"固定":count+" 間")} {!isLockedSlot(s)&&"›"}</span>
    </button>
    {s.completed_at&&<button disabled={busy} onClick={()=>submit({op:"complete",id:s.id,value:"0"})}>取消完成</button>}
    {isLockedSlot(s)&&!s.completed_at&&<div className="tv2-actions">{selected&&<><a href={navigation(selected,day===1)} target="_blank" rel="noreferrer">快速導航</a><button onClick={()=>showDetail(selected)}>詳情</button></>}<button disabled={busy} onClick={()=>submit({op:"complete",id:s.id,value:"1"})}>已完成</button></div>}
    {open&&<div className="tv2-picker">
     {s.skipped?null:<>
     {selected&&<div className="tv2-selected">已選定 {selected.name} <a href={navigation(selected,day===1)} target="_blank" rel="noreferrer">導航</a></div>}
     <div className="tv2-tools"><button onClick={()=>{setList(!list);}}>{list?"卡片瀏覽":"精簡列表"}</button><button aria-pressed={favorites} onClick={()=>setFavorites(!favorites)}>已收藏</button></div>
     {list?<div className="tv2-list">{places.map((p,i)=><button key={p.id} onClick={()=>{setIndices(v=>({...v,[expanded]:i}));setList(false);}}>{p.name} ›</button>)}</div>:place?<>
      <div className="tv2-card" onTouchStart={e=>{touch.current=e.touches[0].clientX;}} onTouchEnd={e=>{if(touch.current!==null){const dx=e.changedTouches[0].clientX-touch.current;if(Math.abs(dx)>55)move(dx<0?1:-1);}touch.current=null;}}>
       <Photo place={place} open={()=>showDetail(place,true)}/>
       <div className="tv2-card-body"><small>{place.area} · {place.category}</small><h3>{place.name}</h3>
       <p>{[place.price,place.duration].filter(Boolean).join(" · ")}</p>
       <p>{place.description}</p>
       <TimeImpact place={place} slot={s} slots={slots} now={now}/>
       {distanceMetres(nearby.fix,place)!==null&&<small>直線距離 {distanceLabel(distanceMetres(nearby.fix,place)!)}</small>}
       <div className="tv2-actions"><button onClick={()=>showDetail(place)}>查看詳情</button><a href={navigation(place,day===1)} target="_blank" rel="noreferrer">快速導航</a>
       <button disabled={busy} aria-pressed={favorite(place.id)} onClick={()=>submit({op:"reaction",id:place.id,field:"favorite",value:favorite(place.id)?"0":"1"})}>{favorite(place.id)?"已收藏":"收藏"}</button></div></div>
      </div>
      <div className="tv2-counter"><button disabled={index===0} onClick={()=>move(-1)} aria-label="上一張">‹</button><span>{index+1} / {places.length}</span><button disabled={index>=places.length-1} onClick={()=>move(1)} aria-label="下一張">›</button></div>
      <button className="tv2-primary" disabled={busy} onClick={()=>submit({op:"select",id:s.id,choice:place.id})}>就去這間</button>
     </>:<p>此時段尚無符合條件的候選。</p>}
     <div className="tv2-tools"><button disabled={busy} onClick={()=>submit({op:"select",id:s.id,choice:"skip"})}>略過時段</button><button disabled={busy} onClick={()=>submit({op:"complete",id:s.id,value:"1"})}>已完成</button>{selected&&<button disabled={busy} onClick={()=>submit({op:"clearSelection",id:s.id})}>取消選定</button>}<button onClick={()=>setMore(!more)}>更多備選</button></div>
     {more&&<div className="tv2-list"><p>從其他地點加入此時段</p>{data.places.filter(p=>p.status!=="排除"&&!all.some(x=>x.id===p.id)&&(p.day===day||p.day===0)).map(p=><button key={p.id} disabled={busy} onClick={()=>{submit({op:"addOption",id:s.id,place:p.id,select:"1"});setMore(false);}}>{p.name} · 加入並選定</button>)}</div>}
     </>}
    </div>}
    {!!s.skipped&&!isLockedSlot(s)&&<button disabled={busy} onClick={()=>submit({op:"select",id:s.id,choice:"restore"})}>恢復時段</button>}
   </article>;
  })}
  </section>
  {detail&&<div className="tv2-overlay" onClick={()=>setDetail(null)}><section role="dialog" aria-modal="true" aria-label={detail.name} className="tv2-dialog" onClick={e=>e.stopPropagation()}>
   <button className="tv2-close" onClick={()=>setDetail(null)}>關閉</button>
   {photoOnly&&safeUrl(detail.photo_url)?<img className="tv2-large-photo" src={safeUrl(detail.photo_url)} alt={detail.name}/>:<>
    <h2>{detail.name}</h2><p>{detail.description}</p><p>{detail.address}</p><p>{detail.notes}</p><p>{detail.price} · {detail.duration}</p>
    <a href={navigation(detail,day===1)} target="_blank" rel="noreferrer">快速導航</a>
    {safeUrl(detail.booking_url)&&<a href={safeUrl(detail.booking_url)} target="_blank" rel="noreferrer">預約</a>}
    {safeUrl(detail.source_url)&&<a href={safeUrl(detail.source_url)} target="_blank" rel="noreferrer">資料來源</a>}
   </>}
   {detail.photo_credit&&<small>{detail.photo_credit}</small>}
  </section></div>}
  {nearby.state!=="ready"&&<button className="tv2-location" onClick={nearby.refresh}>取得目前位置</button>}
 </main>;
}
