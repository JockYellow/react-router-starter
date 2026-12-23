import { useEffect, useRef, useState } from "react";
import { Plus, CalendarDays, ArrowUp, ArrowDown, LockKeyhole, Pencil, Trash2, Navigation } from "lucide-react";
import { navigation, isLockedSlot, type GuideData, type Place, type Slot } from "./types";
import { chronological, nextRange, overlaps } from "./itinerary";
type Payload=Record<string,string>;
type Submit=(v:Payload)=>void;
type Editor={slot:Slot|null;place:Place|null};
type Props={data:GuideData;day:number;setDay:(day:number)=>void;overview:boolean;setOverview:(value:boolean)=>void;submit:Submit;busy:boolean;result?:{ok?:boolean;error?:string};incoming:Place|null;consume:()=>void;explore:()=>void};
const days=["","舊城初見","山城漫遊","悠閒收尾"];
const label=(kind:Slot["kind"])=>kind==="fixed"?"固定":kind==="main"?"主案":"彈性";
function SlotForm({editor,data,day,submit,close,busy}:{editor:Editor;data:GuideData;day:number;submit:Submit;close:()=>void;busy:boolean}){
 const {slot,place}=editor;
 const [date,setDate]=useState(slot?.day??day),[mode,setMode]=useState<"new"|"existing">(place&&!slot?"existing":"new");
 const [start,end]=nextRange(data.slots,date);
 const [startTime,setStart]=useState(slot?.start_time??start),[endTime,setEnd]=useState(slot?.end_time??end);
 const [timeMode,setTimeMode]=useState<"fixed"|"preferred"|"flexible">(slot?.time_mode??(slot?.kind==="fixed"?"fixed":slot?.kind==="main"?"preferred":"flexible"));
 const [target,setTarget]=useState("");
 const [choice,setChoice]=useState(slot?.selected_place_id??place?.id??"");
 const eligible=data.slots.filter(s=>s.day===date&&!isLockedSlot(s)).sort(chronological);
 const existing=!!place&&!slot&&mode==="existing";
 const places=data.places.filter(p=>p.status!=="排除");
 return <section className="tg-card tg-editor tg-plan-editor"><h3>{slot?"修改行程":place?"安排 "+place.name:"新增行程"}</h3>
 <form onSubmit={e=>{e.preventDefault();if(existing){if(!target)return;const form=new FormData(e.currentTarget);submit({op:"addOption",id:target,place:place!.id,select:String(form.get("select")??"0")});}else{const f=new FormData(e.currentTarget);const v:Payload={op:"saveSlot",id:slot?.id??""};f.forEach((x,k)=>v[k]=String(x));submit(v);}}}>
 <label>日期<select name="day" value={date} onChange={e=>{const d=Number(e.target.value);setDate(d);setTarget("");if(!slot){const [s,t]=nextRange(data.slots,d);setStart(s);setEnd(t);}}}>{[1,2,3].map(d=><option key={d} value={d}>D{d} · {days[d]}</option>)}</select></label>
 {place&&!slot&&<label>加入方式<select value={mode} onChange={e=>setMode(e.target.value as "new"|"existing")}><option value="existing">加入既有時段</option><option value="new">建立新時段</option></select></label>}
 {existing?<><label>選擇既有時段<select value={target} onChange={e=>setTarget(e.target.value)} required><option value="">請選擇</option>{eligible.map(s=><option key={s.id} value={s.id}>{s.start_time}–{s.end_time} {s.title}</option>)}</select></label>{!eligible.length&&<p className="tg-note">當日沒有可修改時段，請改為建立新時段。</p>}<label>安排方式<select name="select"><option value="1">設為目前選擇（保留原候選）</option><option value="0">只加入候選，晚點決定</option></select></label></>:<>
 <label>行程名稱<input name="title" required maxLength={120} defaultValue={slot?.title??place?.name??""}/></label>
 <label>時間方式<select name="time_mode" value={timeMode} onChange={e=>setTimeMode(e.target.value as typeof timeMode)}>{data.role==="owner"&&<option value="fixed">固定行程（鎖定）</option>}<option value="preferred">希望時間</option><option value="flexible">彈性時間</option></select></label>
 <label>開始時間<input name="start_time" type="time" required={timeMode!=="flexible"} value={startTime} onChange={e=>setStart(e.target.value)}/></label>
 <label>結束時間（選填）<input name="end_time" type="time" value={endTime} onChange={e=>setEnd(e.target.value)}/></label>
 <label>時段<input name="period" maxLength={40} defaultValue={slot?.period??""} placeholder="早餐、下午等"/></label>
 {(["estimated_minutes","buffer_minutes","travel_minutes","sort_order"] as const).map((key,i)=><label key={key}>{["預估活動分鐘","緩衝分鐘","交通分鐘","排列順序"][i]}<input name={key} type="number" min={0} max={10000} defaultValue={slot?.[key]??""}/></label>)}
 <label>參與者<select name="participant" defaultValue={slot?.participant??"both"}><option value="both">雙方</option><option value="owner">本人</option><option value="guest">同行者</option></select></label>
 <label>必要活動<select name="is_required" defaultValue={slot?.is_required??0}><option value="0">否</option><option value="1">是</option></select></label>
 <label>預約狀態<input name="booking_status" maxLength={40} defaultValue={slot?.booking_status??""}/></label>
 <input type="hidden" name="kind" value={timeMode==="fixed"?"fixed":timeMode==="preferred"?"main":"flex"}/>
 <p className="tg-note">固定行程由管理者鎖定，需先解除鎖定才能修改。希望時間可調整，彈性時間可留空。</p>
 <label>目前景點<select name="place" value={choice} onChange={e=>setChoice(e.target.value)}><option value="">暫不指定／自由活動</option>{places.map(p=><option key={p.id} value={p.id}>{p.name} · {p.area}</option>)}</select></label>
 <label className="tg-plan-wide">備註<textarea name="notes" rows={3} maxLength={2000} defaultValue={slot?.notes??""}/></label>
 {data.slots.some(s=>s.id!==slot?.id&&overlaps(s,{day:date,start_time:startTime,end_time:endTime,skipped:slot?.skipped??0}))&&<p className="tg-note tg-plan-wide">與既有時段重疊，仍可儲存，但請確認兩項活動能否同時進行。</p>}
 </>}
 <div className="tg-actions tg-plan-wide"><button type="submit" className="tg-primary" disabled={busy||(existing&&!target)}>儲存行程</button><button type="button" onClick={close}>取消</button></div></form></section>;
}
function SlotRow({slot,prev,next,data,submit,busy,edit}:{slot:Slot;prev?:Slot;next?:Slot;data:GuideData;submit:Submit;busy:boolean;edit:()=>void}){
 const p=data.places.find(x=>x.id===slot.selected_place_id&&x.status!=="排除");
 const opts=data.options.filter(o=>o.slot_id===slot.id).map(o=>data.places.find(x=>x.id===o.place_id&&x.status!=="排除")).filter((x):x is Place=>!!x);
 const conflict=data.slots.some(s=>s.id!==slot.id&&overlaps(slot,s));
 const [candidate,setCandidate]=useState("");
 const fixed=isLockedSlot(slot);
 return <article className={"tg-slot "+(slot.skipped?"tg-skipped":"")}><div className="tg-slot-time">{slot.start_time}<small>{slot.end_time}</small></div>
 <div className="tg-slot-body"><div className="tg-eyebrow">{fixed&&<LockKeyhole size={11}/>} {label(slot.kind)}{slot.skipped?" · 已略過":""}{conflict?" · 時間重疊":""}</div><h3>{slot.title}</h3>
 {p&&!slot.skipped?<p className="tg-current">{p.name}</p>:!slot.skipped?<p className="tg-caption">景點未指定／自由活動</p>:null}
 {slot.notes&&<p>{slot.notes}</p>}
 {p&&!slot.skipped&&<a href={navigation(p,slot.day===1)} target="_blank" rel="noreferrer"><Navigation size={13}/> 開啟導航</a>}
 {fixed?(data.role==="owner"&&<div className="tg-slot-actions"><button disabled={busy} onClick={()=>{if(window.confirm("解除這個固定時段的鎖定？"))submit({op:"unlockSlot",id:slot.id});}}>解除鎖定</button></div>):<>
 <div className="tg-slot-actions">
 <button disabled={busy} onClick={edit}><Pencil size={14}/> 編輯時間／內容</button>
 <button disabled={busy||!prev||isLockedSlot(prev)} title="移至上一個位置" onClick={()=>submit({op:"moveSlot",id:slot.id,direction:"up"})}><ArrowUp size={14}/> 往前</button>
 <button disabled={busy||!next||isLockedSlot(next)} title="移至下一個位置" onClick={()=>submit({op:"moveSlot",id:slot.id,direction:"down"})}><ArrowDown size={14}/> 往後</button>
 </div>
 {opts.length>0&&<label className="tg-plan-select">目前候選<select disabled={busy} value={p?.id??""} onChange={e=>e.target.value?submit({op:"select",id:slot.id,choice:e.target.value}):submit({op:"clearSelection",id:slot.id})}><option value="">暫不決定</option>{opts.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
 <details className="tg-plan-options"><summary>管理候選景點（{opts.length}）</summary>
 {opts.map(o=><div className="tg-option-row" key={o.id}><span>{o.name}{o.id===slot.selected_place_id?" · 目前選擇":""}</span><button disabled={busy} onClick={()=>submit({op:"removeOption",id:slot.id,place:o.id})}>移除</button></div>)}
 <form className="tg-add-option" onSubmit={e=>{e.preventDefault();if(candidate){submit({op:"addOption",id:slot.id,place:candidate,select:"0"});setCandidate("");}}}><select aria-label="新增候選景點" value={candidate} onChange={e=>setCandidate(e.target.value)} required><option value="">選擇景點加入候選</option>{data.places.filter(x=>x.status!=="排除"&&!opts.some(o=>o.id===x.id)).map(x=><option key={x.id} value={x.id}>{x.name} · {x.area}</option>)}</select><button disabled={busy||!candidate} type="submit">加入</button></form></details>
 <div className="tg-slot-actions"><button disabled={busy} onClick={()=>submit({op:"select",id:slot.id,choice:slot.skipped?"restore":"skip"})}>{slot.skipped?"恢復時段":"暫略時段"}</button><button className="tg-danger" disabled={busy} onClick={()=>{if(window.confirm("確定刪除「"+slot.title+"」？這會移除該時段及其候選關聯。"))submit({op:"deleteSlot",id:slot.id});}}><Trash2 size={14}/> 刪除</button></div></>}
 </div></article>;
}
export default function Itinerary({data,day,setDay,overview,setOverview,submit,busy,result,incoming,consume,explore}:Props){
 const [editor,setEditor]=useState<Editor|null>(null),[importError,setImportError]=useState("");
 const submitted=useRef(false);
 const savedDay=useRef<number|null>(null);
 useEffect(()=>{if(incoming){setEditor({slot:null,place:incoming});setOverview(false);consume();}},[incoming,consume,setOverview]);
 useEffect(()=>{if(submitted.current&&!busy&&result){if(result.ok){setEditor(null);if(savedDay.current!==null)setDay(savedDay.current);}submitted.current=false;savedDay.current=null;}},[busy,result,setDay]);
 const all=data.slots.slice().sort(chronological);
 const chosen=all.filter(s=>s.day===day);
 const lastDay=useRef(day);
 useEffect(()=>{if(lastDay.current!==day){setEditor(null);lastDay.current=day;}},[day]);
 const save:Submit=v=>{submitted.current=true;savedDay.current=v.op==="saveSlot"?Number(v.day):v.op==="addOption"?data.slots.find(s=>s.id===v.id)?.day??null:null;submit(v);};
 const selectDay=(d:number)=>{setDay(d);setOverview(false);setEditor(null);};
 return <section className="tg-plan">
 <div className="tg-plan-toolbar"><div className="tg-sort"><button aria-pressed={overview} onClick={()=>{setOverview(true);setEditor(null);}}>三天總覽</button><button aria-pressed={!overview} onClick={()=>setOverview(false)}>D{day} 詳細行程</button></div><button className="tg-primary" disabled={busy} onClick={()=>{setOverview(false);setEditor({slot:null,place:null});}}><Plus size={16}/> 新增時段</button></div>
 {editor&&<SlotForm key={editor.slot?.id??editor.place?.id??"new"} editor={editor} data={data} day={day} submit={save} busy={busy} close={()=>setEditor(null)}/>}
 {!all.length&&<section className="tg-card tg-empty-plan"><CalendarDays size={28}/><h3>目前還沒有行程表</h3><p>景點探索資料仍在。可以建立時段，或由管理者匯入已整理的原始三日行程。</p>
 {data.role==="owner"&&<label>匯入原始行程（JSON）<input type="file" accept=".json,application/json" disabled={busy} onChange={async e=>{const file=e.target.files?.[0];e.target.value="";if(!file)return;if(file.size>20000){setImportError("檔案過大，請選擇原始行程匯入檔。");return;}try{setImportError("");submit({op:"importPlan",payload:await file.text()});}catch{setImportError("讀取檔案失敗。");}}}/></label>}{importError&&<p role="alert" className="tg-error">{importError}</p>}<button className="tg-outline" onClick={explore}>從景點探索加入行程</button></section>}
 {overview?<div className="tg-plan-overview">{[1,2,3].map(d=>{const items=all.filter(s=>s.day===d);return <section className="tg-card tg-overview-day" key={d}><header><div><div className="tg-eyebrow">DAY 0{d}</div><h3>{days[d]}</h3></div><button className="tg-outline" onClick={()=>selectDay(d)}>編排行程</button></header>
 {items.length?<div className="tg-overview-table">{items.map(s=>{const p=data.places.find(p=>p.id===s.selected_place_id);return <button key={s.id} onClick={()=>selectDay(d)} className={s.skipped?"tg-overview-skipped":""}><span className="tg-overview-time">{s.start_time}<small>{s.end_time}</small></span><span><strong>{s.title}</strong>{p&&<small>{p.name}</small>}</span><span className={"tg-kind tg-kind-"+s.kind}>{label(s.kind)}</span></button>;})}</div>:<p className="tg-caption">尚未安排行程</p>}</section>;})}</div>:<>
 <div className="tg-section-title"><h3>D{day} · {days[day]}</h3><span>{chosen.length} 個時段</span></div>
 <p className="tg-caption">兩人可共同編輯；往前／往後可調整排列順序，固定行程不可移動。</p>
 <div className="tg-timeline">{chosen.map((slot,i)=><SlotRow key={slot.id} slot={slot} prev={chosen[i-1]} next={chosen[i+1]} data={data} submit={submit} busy={busy} edit={()=>setEditor({slot,place:null})}/>)}</div>
 {!chosen.length&&<p className="tg-note">這一天尚未安排行程，可以新增時段或從景點卡片加入。</p>}</>}
 </section>;
}
