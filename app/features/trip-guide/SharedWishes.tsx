import { useEffect, useRef, useState, type FormEvent } from "react";
import { Heart, Pencil, Plus, Trash2 } from "lucide-react";
import type { DuoState, DuoTodo } from "./duo-types";
import type { GuideData } from "./types";
import "./SharedWishes.css";

type Props = { data: GuideData; busy: boolean; submit: (payload: Record<string, string>) => void };

export default function SharedWishes({ data, busy, submit }: Props) {
  const [tab, setTab] = useState<"wishes" | "prepare">("wishes");
  const [todos, setTodos] = useState(data.duo.todos);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const revision = useRef(0);

  useEffect(() => {
    let active = true;
    async function refresh() {
      if (pending.current || document.visibilityState !== "visible") return;
      const before = revision.current;
      try {
        const response = await fetch("/api/trip-guide/duo", { cache: "no-store" });
        const result = await response.json() as { duo?: DuoState };
        if (active && response.ok && result.duo && !pending.current && revision.current === before) setTodos(result.duo.todos);
      } catch { /* Keep the existing list until the connection returns. */ }
    }
    void refresh();
    const timer = window.setInterval(refresh, 5000);
    window.addEventListener("focus", refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);

  async function change(payload: Record<string, string>, optimistic?: (items: DuoTodo[]) => DuoTodo[]) {
    if (pending.current) return false;
    pending.current = true;
    revision.current++;
    setSaving(true); setError("");
    const original = todos;
    if (optimistic) setTodos(optimistic);
    try {
      const body = new FormData();
      Object.entries(payload).forEach(([key, value]) => body.set(key, value));
      const response = await fetch("/api/trip-guide/duo", { method: "POST", body });
      const result = await response.json() as { duo?: DuoState; error?: string };
      if (!response.ok || !result.duo) throw new Error(result.error || "儲存失敗，請再試一次。");
      setTodos(result.duo.todos);
      return true;
    } catch (e) {
      setTodos(original);
      setError(e instanceof Error ? e.message : "連線失敗，請再試一次。");
      return false;
    } finally { pending.current = false; setSaving(false); }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || saving) return;
    if (await change({ op: "duoTodoAdd", id: crypto.randomUUID(), text })) setDraft("");
  }

  const done = todos.filter(item => item.done).length;
  const prepared = data.checklist.filter(item => item.done).length;

  function row(todo: DuoTodo) {
    const author = todo.author ? (todo.author === data.role ? "我提出的" : "對方提出的") : "共同心願";
    return <article className={"wish-row" + (todo.done ? " wish-row-done" : "")} key={todo.id}>
      <button className="wish-check" role="checkbox" aria-checked={!!todo.done} aria-label={`${todo.done ? "取消完成" : "標記完成"}：${todo.text}`} disabled={saving}
        onClick={() => void change({ op: "duoTodoToggle", id: todo.id, done: todo.done ? "0" : "1" }, items => items.map(item => item.id === todo.id ? { ...item, done: item.done ? 0 : 1 } : item))}>
        {todo.done ? <span className="wish-stamp" aria-hidden="true">完成</span> : <span className="wish-box" aria-hidden="true"/>}
      </button>
      {editing === todo.id ? <form className="wish-edit" onSubmit={async event => { event.preventDefault(); if (editText.trim() && await change({ op: "duoTodoRename", id: todo.id, text: editText.trim() })) setEditing(null); }}>
        <input aria-label="修改心願" value={editText} onChange={e => setEditText(e.target.value)} maxLength={500} autoFocus/>
        <button type="submit" disabled={saving || !editText.trim()}>儲存</button><button type="button" onClick={() => setEditing(null)}>取消</button>
      </form> : <>
        <div className="wish-text"><strong>{todo.text}</strong><small>{author}</small></div>
        <button className="wish-icon" aria-label={"修改 " + todo.text} disabled={saving} onClick={() => { setEditing(todo.id); setEditText(todo.text); }}><Pencil size={16}/></button>
        <button className="wish-icon" aria-label={"刪除 " + todo.text} disabled={saving} onClick={() => { if (window.confirm("刪除這個共同心願？")) void change({ op: "duoTodoDelete", id: todo.id }); }}><Trash2 size={16}/></button>
      </>}
    </article>;
  }

  return <div className="wish-page">
    <section className="wish-cover"><Heart size={25} strokeWidth={1.5}/><h2>我們還想一起做的事</h2><p>一件一件，把想做的事變成共同的回憶。</p></section>
    <div className="wish-tabs" aria-label="清單分類">
      <button aria-pressed={tab === "wishes"} onClick={() => setTab("wishes")}>旅行心願 <span>{done}/{todos.length}</span></button>
      <button aria-pressed={tab === "prepare"} onClick={() => setTab("prepare")}>行前準備 <span>{prepared}/{data.checklist.length}</span></button>
    </div>
    {error && <p role="alert" className="wish-error">{error}</p>}
    <section className="wish-progress" aria-label="完成進度">
      <span>一起完成</span><strong>{tab === "wishes" ? `${done} / ${todos.length}` : `${prepared} / ${data.checklist.length}`}</strong>
      <progress aria-label="完成進度" value={tab === "wishes" ? done : prepared} max={Math.max(1, tab === "wishes" ? todos.length : data.checklist.length)}/>
    </section>
    {tab === "wishes" ? <>
      <form className="wish-add" onSubmit={add}>
        <input placeholder="想一起做什麼？" aria-label="新增心願" maxLength={500} value={draft} onChange={e => setDraft(e.target.value)}/>
        <button type="submit" disabled={saving || !draft.trim()}><Plus size={19}/> 新增</button>
      </form>
      <section className="wish-list"><h3>還想一起做</h3>{todos.filter(item => !item.done).map(row)}{!todos.some(item => !item.done) && <p className="wish-empty">還沒有待完成的旅行心願。</p>}</section>
      {done > 0 && <section className="wish-list"><h3>已經一起完成</h3>{todos.filter(item => item.done).map(row)}</section>}
    </> : <section className="wish-list"><h3>出發前</h3>{data.checklist.map(item => <article className={"wish-row" + (item.done ? " wish-row-done" : "")} key={item.id}>
      <button className="wish-check" role="checkbox" aria-label={`${item.done ? "取消完成" : "標記完成"}：${item.title}`} aria-checked={!!item.done} disabled={busy} onClick={() => submit({ op: "check", id: item.id, value: item.done ? "0" : "1" })}>{item.done ? <span className="wish-stamp" aria-hidden="true">完成</span> : <span className="wish-box" aria-hidden="true"/>}</button>
      <div className="wish-text"><strong>{item.title}</strong>{item.notes && <small>{item.notes}</small>}</div>
    </article>)}{!data.checklist.length && <p className="wish-empty">目前沒有行前準備項目。</p>}</section>}
  </div>;
}
