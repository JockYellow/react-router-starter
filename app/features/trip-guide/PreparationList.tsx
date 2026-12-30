import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { Pencil, Trash2 } from "lucide-react";
import type { GuideData } from "./types";

type Item = GuideData["checklist"][number];
type Draft = { id: string; title: string; notes: string; original?: Item };

export default function PreparationList({items, busy, toggle}: {
  items: Item[]; busy: boolean; toggle: (fields: Record<string,string>) => void;
}) {
  const writer = useFetcher<{ok?: boolean; error?: string}>();
  const [draft, setDraft] = useState<Draft | null>(null);
  const locked = busy || writer.state !== "idle";
  useEffect(() => {
    if (writer.state === "idle" && writer.data?.ok) setDraft(null);
  }, [writer.state, writer.data]);
  const send = (fields: Record<string,string>) => writer.submit(fields,{method:"post",action:"/trip-guide"});
  const editForm = draft && <form className="prep-editor" onSubmit={event => {
    event.preventDefault();
    if (!draft.title.trim() || locked) return;
    send({op: draft.original ? "prepEdit" : "prepAdd", id:draft.id, title:draft.title, notes:draft.notes,
      previousTitle:draft.original?.title ?? "", previousNotes:draft.original?.notes ?? ""});
  }}>
    <label>項目名稱<input autoFocus required maxLength={120} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
    <label>備註（選填）<textarea rows={2} maxLength={1000} value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})}/></label>
    <div><button disabled={locked || !draft.title.trim()}>儲存</button><button type="button" disabled={locked} onClick={()=>setDraft(null)}>取消</button></div>
  </form>;
  return <>
    {writer.data?.error && <p className="wish-error" role="alert">{writer.data.error}</p>}
    <button disabled={locked || !!draft} onClick={()=>setDraft({id:"prep-"+crypto.randomUUID(),title:"",notes:""})}>＋ 新增準備事項</button>
    {draft && !draft.original && editForm}
    {[false,true].map(done=><section key={String(done)} className="wish-list">
      <h3>{done ? "已準備好" : "出發前"}</h3>
      {items.filter(item=>!!item.done===done).map(item=>draft?.original?.id===item.id ? <div key={item.id}>{editForm}</div> :
        <article key={item.id} className={"wish-row"+(done?" wish-row-done":"")}>
          <button className="wish-check" role="checkbox" aria-label={item.title} aria-checked={done} disabled={locked}
            onClick={()=>toggle({op:"check",id:item.id,value:done?"0":"1"})}>
            {done?<span className="wish-stamp" aria-hidden="true">完成</span>:<span className="wish-box" aria-hidden="true"/>}
          </button>
          <div className="wish-text"><strong>{item.title}</strong>{item.notes && <small>{item.notes}</small>}</div>
          <button className="wish-icon" disabled={locked || !!draft} aria-label={"修改 "+item.title} onClick={()=>setDraft({id:item.id,title:item.title,notes:item.notes,original:item})}><Pencil size={16}/></button>
          <button className="wish-icon" disabled={locked || !!draft} aria-label={"刪除 "+item.title} onClick={()=>{
            if(window.confirm("刪除「"+item.title+"」？"))send({op:"prepDelete",id:item.id,previousTitle:item.title,previousNotes:item.notes});
          }}><Trash2 size={16}/></button>
        </article>)}
    </section>)}
  </>;
}
