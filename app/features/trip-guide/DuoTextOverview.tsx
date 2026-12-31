import { moonGroup as groupOf } from "./duo-pools";
import { useState } from "react";
import type { DuoCard, DuoState } from "./duo-types";

const labels = {photo:"拾光",talk:"心語",flirt:"悸動",intimacy:"月夜"};
const kindLabels = {photo:"拍照",video:"影片",talk:"聊天",disclosure:"揭露問題",activity:"互動",intimacy:"月夜"};
const stageLabels: Record<string,string> = {L1:"L1 怦然心動",L2:"L2 曖昧升溫",L3:"L3 進階", "L3-A":"L3-A 情慾邊界", "L3-B":"L3-B 深夜探索",other:"未分類"};
function stageOf(card:DuoCard) {return card.subtitle?.match(/^L[123](?:-[AB])?/)?.[0] ?? "other";}
function moonGroup(card:DuoCard) {return ({pose:"姿勢",hand:"手部",oral:"口部"})[groupOf(card.order)];}
// Themes reflect the original conversation prompts. A card can belong to more than one theme.
const talkTopics: Record<string,number[]> = {
 "童年與成長":[1,2,3,4,21],
 "自我與價值觀":[2,4,5,7,16,17,21,27,28],
 "生活與情緒":[3,5,6,8,10,16,23,24,28,29],
 "感情與相處":[9,14,15,16,17,22,23,26,27,29],
 "相識與共同回憶":[11,12,13,14,15,20,22,24,25],
 "未來與願望":[15,17,18,19,20,28,30],
};
function topicsOf(card:DuoCard) {
 if(card.deck!=="talk")return [];
 const number=Number(card.id.match(/^talk-(\d+)$/)?.[1]);
 const topics=Object.keys(talkTopics).filter(topic=>talkTopics[topic].includes(number));
 return topics.length?topics:["其他主題"];
}
function FilterButtons({label,items,value,onChange,disabled}: {label:string;items:{id:string;label:string;count:number}[];value:string;onChange:(id:string)=>void;disabled:boolean}) {
 return <div className="dm-filter-row"><strong>{label}</strong><div className="dm-tabs" role="group" aria-label={label}>{items.map(item=><button type="button" key={item.id} aria-pressed={value===item.id} disabled={disabled} onClick={()=>onChange(item.id)}>{item.label} <small>{item.count}</small></button>)}</div></div>;
}

export default function DuoTextOverview({cards, removed, onUpdate, pending}: {cards:DuoCard[]; removed:Set<string>; onUpdate:(state:DuoState)=>void; pending:boolean}) {
 const [query,setQuery]=useState("");
 const [deck,setDeck]=useState("all");
 const [kind,setKind]=useState("all");
 const [stage,setStage]=useState("all");
 const [moon,setMoon]=useState("all");
 const [topic,setTopic]=useState("all");
 const [status,setStatus]=useState("all");
 const [compact,setCompact]=useState(false);
 const [editing,setEditing]=useState<DuoCard|null>(null);
 const [draft,setDraft]=useState<DuoCard|null>(null);
 const [saving,setSaving]=useState(false);
 const [message,setMessage]=useState("");
 const deckCards=cards.filter(c=>deck==="all"||c.deck===deck);
 const kindCards=deckCards.filter(c=>kind==="all"||c.kind===kind);
 const categories=Object.entries(kindLabels).filter(([id])=>deckCards.some(c=>c.kind===id));
 const stages=Object.entries(stageLabels).filter(([id])=>kindCards.some(c=>c.deck==="flirt"&&stageOf(c)===id));
 const selected=kindCards.filter(c=>(stage==="all"||c.deck==="flirt"&&stageOf(c)===stage) && (moon==="all"||c.deck==="intimacy"&&moonGroup(c)===moon) && (topic==="all"||topicsOf(c).includes(topic)));
 const keywords=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 const visible=selected.filter(c=>(status==="all"||(status==="removed")===removed.has(c.id)) &&
   keywords.every(q=>[c.id,c.title,c.text,c.subtitle,c.quote,labels[c.deck],kindLabels[c.kind],...topicsOf(c),...(c.depths??[])].join(" ").toLocaleLowerCase().includes(q)));
 const groupItem=(id:string,label:string,count:number)=>({id,label,count});
 const resetSubfilters=()=>{setKind("all");setStage("all");setMoon("all");setTopic("all");};
 const filterLocked=!!editing||saving;
 const deckItems=[groupItem("all","全部",cards.length),...Object.entries(labels).filter(([id])=>cards.some(c=>c.deck===id)).map(([id,label])=>groupItem(id,label,cards.filter(c=>c.deck===id).length))];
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
  <div className="dm-filter-panel">
   <FilterButtons label="牌組" items={deckItems} value={deck} disabled={filterLocked} onChange={id=>{setDeck(id);resetSubfilters();}}/>
   {categories.length>1&&<FilterButtons label="卡片種類" items={[groupItem("all","全部",deckCards.length),...categories.map(([id,label])=>groupItem(id,label,deckCards.filter(c=>c.kind===id).length))]} value={kind} disabled={filterLocked} onChange={id=>{setKind(id);setStage("all");setMoon("all");setTopic("all");}}/>}
   {(deck==="flirt"||kind==="activity"||kind==="disclosure")&&stages.length>0&&<FilterButtons label="悸動階段" items={[groupItem("all","全部階段",kindCards.length),...stages.map(([id,label])=>groupItem(id,label,kindCards.filter(c=>stageOf(c)===id).length))]} value={stage} disabled={filterLocked} onChange={setStage}/>}
   {(deck==="intimacy"||kind==="intimacy")&&<FilterButtons label="月夜分類" items={[groupItem("all","全部",kindCards.length),...["姿勢","手部","口部"].map(id=>groupItem(id,id,kindCards.filter(c=>moonGroup(c)===id).length))]} value={moon} disabled={filterLocked} onChange={setMoon}/>}
   {(deck==="talk"||kind==="talk")&&<FilterButtons label="聊天主題" items={[groupItem("all","全部主題",kindCards.length),...[...Object.keys(talkTopics),"其他主題"].map(label=>groupItem(label,label,kindCards.filter(c=>topicsOf(c).includes(label)).length)).filter(item=>item.count>0)]} value={topic} disabled={filterLocked} onChange={setTopic}/>}
   <FilterButtons label="卡片狀態" items={[groupItem("all","全部",selected.length),groupItem("available","可用",selected.filter(c=>!removed.has(c.id)).length),groupItem("removed","已除去",selected.filter(c=>removed.has(c.id)).length)]} value={status} disabled={filterLocked} onChange={setStatus}/>
   <input type="search" aria-label="搜尋卡片文字" placeholder="搜尋名稱、問題或編號" value={query} disabled={filterLocked} onChange={e=>setQuery(e.target.value)}/>
   <div className="dm-filter-tools"><button type="button" disabled={filterLocked} onClick={()=>{setDeck("all");resetSubfilters();setStatus("all");setQuery("");}}>清除篩選</button><button type="button" aria-pressed={compact} disabled={filterLocked} onClick={()=>setCompact(!compact)}>{compact?"展開文字":"只看名稱"}</button></div>
  </div>
  <p role="status">{message || `顯示 ${visible.length} / ${cards.length} 張卡片`}</p>
  {!visible.length&&<p>找不到符合的卡片，請調整篩選或搜尋文字。</p>}
  {Object.entries(labels).map(([deck,label])=>{const group=visible.filter(c=>c.deck===deck);if(!group.length)return null;return <section key={deck}><h3>{label} · {group.length} 張</h3>{group.map(card=><article key={card.id} className="dm-text-card">
   <div className="dm-text-heading"><strong>{card.title}</strong><small>{kindLabels[card.kind]}{card.deck==="flirt"?` · ${stageOf(card)}`:card.deck==="intimacy"?` · ${moonGroup(card)}`:card.deck==="talk"?` · ${topicsOf(card).join("、")}`:""}</small>{removed.has(card.id)&&<small>已除去</small>}<button disabled={saving||pending||!!editing} onClick={()=>{setEditing(card);setDraft({...card,depths:card.depths?.slice()});setMessage("");}}>修改文字</button></div>
   {editing?.id===card.id&&draft ? <form onSubmit={e=>{e.preventDefault();void save();}}>
    <label>卡片名稱<input required maxLength={200} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
    {card.subtitle&&card.deck!=="flirt"&&<label>副標題<input maxLength={200} value={draft.subtitle??""} onChange={e=>setDraft({...draft,subtitle:e.target.value})}/></label>}
    {card.deck==="flirt"&&card.subtitle&&<small>{card.subtitle}</small>}
    <label>主要文字<textarea rows={3} maxLength={1500} required={!card.depths?.length} value={draft.text} onChange={e=>setDraft({...draft,text:e.target.value})}/></label>
    {draft.depths?.map((q,i)=><label key={i}>{["初聞","細品","回甘"][i]??`第 ${i+1} 層`}<textarea required rows={3} maxLength={1500} value={q} onChange={e=>setDraft({...draft,depths:draft.depths!.map((v,j)=>i===j?e.target.value:v)})}/></label>)}
    {card.quote!==undefined&&<label>短句<textarea rows={2} maxLength={500} value={draft.quote??""} onChange={e=>setDraft({...draft,quote:e.target.value})}/></label>}
    <div className="dm-text-actions"><button disabled={saving||pending} type="submit">{saving?"儲存中…":"儲存文字"}</button><button disabled={saving} type="button" onClick={()=>{setEditing(null);setDraft(null);}}>取消</button></div>
    {message&&<p role="alert">{message}</p>}
   </form> : compact ? null : <>{card.subtitle&&<small>{card.subtitle}</small>}{card.quote&&<p>{card.quote}</p>}{card.text&&<p>{card.text}</p>}{card.depths?.map((q,i)=><p key={i}><small>{["初聞","細品","回甘"][i]??`第 ${i+1} 層`}</small><br/>{q}</p>)}</>}
  </article>)}</section>})}
 </div>;
}
