import { useState } from "react";
import type { DuoCard, DuoState } from "./duo-types";

const labels = {photo:"拾光",talk:"心語",flirt:"悸動",intimacy:"月夜"};
export default function DuoTextOverview({cards, removed, onUpdate, pending}: {cards:DuoCard[]; removed:Set<string>; onUpdate:(state:DuoState)=>void; pending:boolean}) {
 const [query,setQuery]=useState("");
 const [editing,setEditing]=useState<DuoCard|null>(null);
 const [draft,setDraft]=useState<DuoCard|null>(null);
 const [saving,setSaving]=useState(false);
 const [message,setMessage]=useState("");
 const visible=cards.filter(c=>[c.title,c.text,c.subtitle,c.quote,...(c.depths??[])].join(" ").includes(query.trim()));
 async function save() {
  if(!draft || !editing || saving || pending)return;
  setSaving(true);setMessage("");
  try {
   const body=new FormData();body.set("op","duoEditText");body.set("deck",editing.deck);body.set("id",editing.id);
   body.set("original",JSON.stringify(editing));body.set("draft",JSON.stringify(draft));
   const response=await fetch("/api/trip-guide/duo",{method:"POST",body});
   const result=await response.json() as {duo?:DuoState;error?:string};
   if(!response.ok)throw new Error(result.error??"儲存失敗");
   if(result.duo)onUpdate(result.duo);
   setEditing(null);setDraft(null);setMessage("已儲存文字修改");
  }catch(e){setMessage(e instanceof Error?e.message:"連線失敗");}finally{setSaving(false);}
 }
 return <div className="dm-text-overview">
  <input type="search" aria-label="搜尋卡片文字" placeholder="搜尋名稱、問題或文字" value={query} onChange={e=>setQuery(e.target.value)}/>
  <p role="status">{message || `顯示 ${visible.length} 張卡片`}</p>
  {Object.entries(labels).map(([deck,label])=>{const group=visible.filter(c=>c.deck===deck);if(!group.length)return null;return <section key={deck}><h3>{label} · {group.length} 張</h3>{group.map(card=><article key={card.id} className="dm-text-card">
   <div className="dm-text-heading"><strong>{card.title}</strong>{removed.has(card.id)&&<small>已除去</small>}<button disabled={saving||pending||!!editing} onClick={()=>{setEditing(card);setDraft({...card,depths:card.depths?.slice()});setMessage("");}}>修改文字</button></div>
   {editing?.id===card.id&&draft ? <form onSubmit={e=>{e.preventDefault();void save();}}>
    <label>卡片名稱<input required maxLength={200} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
    {card.subtitle&&card.deck!=="flirt"&&<label>副標題<input maxLength={200} value={draft.subtitle??""} onChange={e=>setDraft({...draft,subtitle:e.target.value})}/></label>}
    {card.deck==="flirt"&&card.subtitle&&<small>{card.subtitle}</small>}
    <label>主要文字<textarea rows={3} maxLength={1500} required={!card.depths?.length} value={draft.text} onChange={e=>setDraft({...draft,text:e.target.value})}/></label>
    {draft.depths?.map((q,i)=><label key={i}>{["初聞","細品","回甘"][i]??`第 ${i+1} 層`}<textarea required rows={3} maxLength={1500} value={q} onChange={e=>setDraft({...draft,depths:draft.depths!.map((v,j)=>i===j?e.target.value:v)})}/></label>)}
    {card.quote!==undefined&&<label>短句<textarea rows={2} maxLength={500} value={draft.quote??""} onChange={e=>setDraft({...draft,quote:e.target.value})}/></label>}
    <div className="dm-text-actions"><button disabled={saving||pending} type="submit">{saving?"儲存中…":"儲存文字"}</button><button disabled={saving} type="button" onClick={()=>{setEditing(null);setDraft(null);}}>取消</button></div>
    {message&&<p role="alert">{message}</p>}
   </form> : <>{card.subtitle&&<small>{card.subtitle}</small>}{card.quote&&<p>{card.quote}</p>}{card.text&&<p>{card.text}</p>}{card.depths?.map((q,i)=><p key={i}><small>{["初聞","細品","回甘"][i]??`第 ${i+1} 層`}</small><br/>{q}</p>)}</>}
  </article>)}</section>})}
 </div>;
}
