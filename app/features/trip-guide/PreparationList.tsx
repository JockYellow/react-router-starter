import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { Pencil, Trash2 } from "lucide-react";
import type { GuideData } from "./types";

type Item = GuideData["checklist"][number];
const categories = [["transport","交通"],["packing","行李與用品"],["booking","預約與票券"],["planning","行程與其他準備"],["other","其他"]] as const;
const timings = [["before","出發前"],["day1","第一天"],["day2","第二天"],["day3","第三天"]] as const;
type Draft = { id: string; title: string; notes: string; category: string; timing: string; original?: Item };

export default function PreparationList({items, busy, toggle}: {
  items: Item[]; busy: boolean; toggle: (fields: Record<string,string>) => void;
}) {
  const writer = useFetcher<{ok?: boolean; error?: string}>();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [groupBy, setGroupBy] = useState<"category" | "timing">("category");
  const locked = busy || writer.state !== "idle";
  useEffect(() => {
    if (writer.state === "idle" && writer.data?.ok) setDraft(null);
  }, [writer.state, writer.data]);
  const send = (fields: Record<string,string>) => writer.submit(fields,{method:"post",action:"/trip-guide"});
  const editForm = draft && <form className="prep-editor" onSubmit={event => {
    event.preventDefault();
    if (!draft.title.trim() || locked) return;
    send({op: draft.original ? "prepEdit" : "prepAdd", id:draft.id, title:draft.title, notes:draft.notes,
      category:draft.category, timing:draft.timing, previousCategory:draft.original?.category ?? "other", previousTiming:draft.original?.timing ?? "before",
      previousTitle:draft.original?.title ?? "", previousNotes:draft.original?.notes ?? ""});
  }}>
    <label>項目名稱<input autoFocus required maxLength={120} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
    <label>分類<select value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}>{categories.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    <label>時間<select value={draft.timing} onChange={e=>setDraft({...draft,timing:e.target.value})}>{timings.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    <label>備註（選填）<textarea rows={2} maxLength={1000} value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})}/></label>
    <div><button disabled={locked || !draft.title.trim()}>儲存</button><button type="button" disabled={locked} onClick={()=>setDraft(null)}>取消</button></div>
  </form>;
  return <>
    {writer.data?.error && <p className="wish-error" role="alert">{writer.data.error}</p>}
    <button disabled={locked || !!draft} onClick={()=>setDraft({id:"prep-"+crypto.randomUUID(),title:"",notes:"",category:"other",timing:"before"})}>＋ 新增準備事項</button>
    {draft && !draft.original && editForm}
    <div className="prep-group-tabs" aria-label="清單分組方式">
      <button aria-pressed={groupBy==="category"} onClick={()=>setGroupBy("category")}>依分類</button>
      <button aria-pressed={groupBy==="timing"} onClick={()=>setGroupBy("timing")}>依時間</button>
    </div>
    {(groupBy==="category" ? categories : timings).map(([key,label])=>{
      const grouped=items.filter(item=>(groupBy==="category" ? item.category ?? "other" : item.timing ?? "before")===key);
      if (!grouped.length) return null;
      return <section key={key} className="wish-list">
        <h3>{label} <small>{grouped.filter(item=>!!item.done).length} / {grouped.length}</small></h3>
        {[...grouped].sort((a,b)=>Number(!!a.done)-Number(!!b.done)).map(item=>draft?.original?.id===item.id ? <div key={item.id}>{editForm}</div> :
          <article key={item.id} className={"wish-row"+(item.done?" wish-row-done":"")}>
            <button className="wish-check" role="checkbox" aria-label={item.title} aria-checked={!!item.done} disabled={locked}
              onClick={()=>toggle({op:"check",id:item.id,value:item.done?"0":"1"})}>
              {item.done?<span className="wish-stamp" aria-hidden="true">完成</span>:<span className="wish-box" aria-hidden="true"/>}
            </button>
            <div className="wish-text"><strong>{item.title}</strong><small>{(groupBy==="category" ? timings.find(([id])=>id===(item.timing??"before")) : categories.find(([id])=>id===(item.category??"other")))?.[1]}</small>{item.notes && <small>{item.notes}</small>}</div>
            <button className="wish-icon" disabled={locked || !!draft} aria-label={"修改 "+item.title} onClick={()=>setDraft({id:item.id,title:item.title,notes:item.notes,category:item.category??"other",timing:item.timing??"before",original:item})}><Pencil size={16}/></button>
            <button className="wish-icon" disabled={locked || !!draft} aria-label={"刪除 "+item.title} onClick={()=>{
              if(window.confirm("刪除「"+item.title+"」？"))send({op:"prepDelete",id:item.id,previousTitle:item.title,previousNotes:item.notes});
            }}><Trash2 size={16}/></button>
          </article>)}
      </section>;
    })}

  </>;
}
