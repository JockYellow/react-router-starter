import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { ArrowLeft, Camera, Check, ChevronRight, Compass, Heart, ListChecks, MessageCircle, Moon, Pencil, RotateCcw, Trash2, X } from "lucide-react";
import DuoPhotoArt from "./DuoPhotoArt";
import { DuoMoonArt } from "./DuoMoonArt";
import type { DuoDeck, DuoState, DuoTodo } from "./duo-types";
import "../../styles/duo-compass.css";

type Props = { duo?: DuoState; busy: boolean; submit: (payload: Record<string, string>) => void };
const decks = [
  { id: "photo", label: "拾光", icon: Camera, color: "#cbdce1" },
  { id: "talk", label: "心語", icon: MessageCircle, color: "#c5d3ba" },
  { id: "flirt", label: "悸動", icon: Heart, color: "#e2b7a4" },
  { id: "intimacy", label: "月夜", icon: Moon, color: "#dfbec4" },
] as const;
const kinds = { photo: "照片", video: "影片", talk: "對話", disclosure: "心情分享", activity: "一起做", intimacy: "親密探索" };
const endpoint = "/api/trip-guide/duo";

function CompassRose({ select, busy }: { select: (deck: DuoDeck) => void; busy: boolean }) {
  const [angle, setAngle] = useState(0);
  const dragging = useRef(false);
  function position(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) * 320 / box.width - 160;
    const y = (e.clientY - box.top) * 320 / box.height - 160;
    return { distance: Math.hypot(x, y), angle: (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360 };
  }
  return <svg className="duo-rose" viewBox="0 0 320 320" aria-label="選擇卡組的指南針"
    onPointerDown={e => {
      if (busy) return;
      dragging.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      const p = position(e);
      if (p.distance > 15) setAngle(p.angle);
    }}
    onPointerMove={e => { if (dragging.current) { const p = position(e); if (p.distance > 15) setAngle(p.angle); } }}
    onPointerUp={e => {
      if (!dragging.current) return;
      dragging.current = false;
      const p = position(e);
      if (p.distance > 15 && p.distance <= 160) select(decks[Math.round(p.angle / 90) % 4].id);
    }}
    onPointerCancel={() => { dragging.current = false; }}>
    <circle cx="160" cy="160" r="157" fill="#b99b68" stroke="#685334" strokeWidth="2"/>
    <circle cx="160" cy="160" r="151" fill="#f5e9cd" stroke="#826b47" strokeWidth="2"/>
    {Array.from({ length: 72 }, (_, i) => <line key={i} x1="160" y1="12" x2="160" y2={i % 3 === 0 ? 21 : 16}
      transform={"rotate(" + i * 5 + " 160 160)"} stroke="#826b47" strokeWidth={i % 3 === 0 ? 1.6 : .8}/>)}
    {decks.map((d, i) => <g key={d.id} role="button" tabIndex={busy ? -1 : 0} aria-label={d.label} aria-disabled={busy}
      onKeyDown={e => { if (!busy && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); select(d.id); } }}
      onClick={e => { if (!busy && e.detail === 0) select(d.id); }}>
      <path d="M160 160 L66 66 A133 133 0 0 1 254 66 Z" transform={"rotate(" + i * 90 + " 160 160)"} fill={d.color} stroke="#8c7555" strokeWidth="1.4"/>
      <g transform={"translate(" + [160, 251, 160, 69][i] + " " + [57, 160, 263, 160][i] + ")"} pointerEvents="none">
        <d.icon x="-13" y="-22" width="26" height="26" color="#594632" strokeWidth={1.6}/>
        <text y="20" textAnchor="middle" fontSize="17" fontWeight="700" fill="#473b2d">{d.label}</text>
      </g>
    </g>)}
    <circle cx="160" cy="160" r="28" fill="#edddbc" stroke="#8c7555" strokeWidth="2" pointerEvents="none"/>
    <g transform={"rotate(" + angle + " 160 160)"} pointerEvents="none">
      <path d="M160 119 L171 160 L160 201 L149 160Z" fill="#e5d5b3" stroke="#65513c" strokeWidth="1.5"/>
      <path d="M160 119 L171 160 L160 166 L149 160Z" fill="#a75f43"/>
      <circle cx="160" cy="160" r="4" fill="#665239"/>
    </g>
  </svg>;
}

function TodoRow({ todo, busy, send }: { todo: DuoTodo; busy: boolean; send: (v: Record<string,string>) => Promise<boolean> }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(todo.text);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (text.trim() && await send({ op: "duoTodoRename", id: todo.id, text: text.trim() })) setEditing(false);
  }
  return <li className="duo-todo-row">{editing ? <form className="duo-inline-form" onSubmit={save}>
    <input aria-label="修改待辦" value={text} maxLength={500} onChange={e => setText(e.target.value)} required autoFocus/>
    <button disabled={busy}>儲存</button><button type="button" onClick={() => setEditing(false)}>取消</button>
  </form> : <>
    <label><input type="checkbox" checked={!!todo.done} disabled={busy} onChange={e => void send({ op: "duoTodoToggle", id: todo.id, done: e.target.checked ? "1" : "0" })}/>
      <span className={todo.done ? "duo-done" : ""}>{todo.text}</span></label>
    <button aria-label={"修改 " + todo.text} disabled={busy} onClick={() => { setText(todo.text); setEditing(true); }}><Pencil size={17}/></button>
    <button aria-label={"刪除 " + todo.text} disabled={busy} onClick={() => void send({ op: "duoTodoDelete", id: todo.id })}><Trash2 size={17}/></button>
  </>}</li>;
}

export default function DuoCompass({ duo: initial }: Props) {
  const [duo, setDuo] = useState(initial);
  const [panel, setPanel] = useState<"compass" | "card" | "todos" | "removed" | null>(null);
  const [deck, setDeck] = useState<DuoDeck>("photo");
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [newTodo, setNewTodo] = useState("");
  const [undo, setUndo] = useState<{ deck: DuoDeck; id: string; title: string } | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef(false);
  const generation = useRef(0);
  const current = duo?.current[deck] ?? null;
  const depths = current?.depths ?? [];
  useEffect(() => {
    const el = dialog.current;
    if (!panel || !el) return;
    if (!el.open) el.showModal();
    return () => { if (el.open) el.close(); };
  }, [!!panel]);
  useEffect(() => setStep(0), [deck, current?.id]);
  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), 9000);
    return () => window.clearTimeout(timer);
  }, [undo]);
  useEffect(() => {
    if (!panel) return;
    async function refresh() {
      if (document.visibilityState !== "visible" || pending.current) return;
      const version = generation.current;
      try {
        const response = await fetch(endpoint, { cache: "no-store" });
        const result = await response.json() as { duo?: DuoState };
        if (response.ok && result.duo && !pending.current && version === generation.current) setDuo(result.duo);
      } catch { /* Keep the current card available until the connection returns. */ }
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [!!panel]);
  async function send(values: Record<string, string>) {
    if (pending.current) return false;
    pending.current = true;
    generation.current++;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      Object.entries(values).forEach(([key, value]) => form.set(key, value));
      const response = await fetch(endpoint, { method: "POST", body: form });
      const result = await response.json() as { duo?: DuoState; error?: string };
      if (result.duo) setDuo(result.duo);
      if (!response.ok || result.error) { setError(result.error || "同步失敗，請再試一次。"); return false; }
      return true;
    } catch { setError("連線失敗，請再試一次。"); return false; }
    finally { pending.current = false; setBusy(false); }
  }
  function selectDeck(next: DuoDeck) {
    if (!duo || busy) return;
    setDeck(next); setStep(0); setError(""); setPanel("card");
    if (!duo.current[next] && !duo.finished[next]) void send({ op: "duoDraw", deck: next, revision: String(duo.revisions[next]) });
  }
  function cardAction(op: "duoComplete" | "duoDefer" | "duoRemove") {
    if (!duo || !current) return;
    const snapshot = { deck, id: current.id, title: current.title };
    void send({ op, deck, id: current.id, revision: String(duo.revisions[deck]) }).then(ok => {
      if (ok && op === "duoRemove") setUndo(snapshot);
    });
  }
  function restore(target: DuoDeck, id: string) {
    if (duo) void send({ op: "duoRestore", deck: target, id, revision: String(duo.revisions[target]) }).then(ok => {
      if (ok && undo?.id === id) setUndo(null);
    });
  }
  function stage(level: number) {
    if (duo) void send({ op: "duoSetStage", deck: "flirt", stage: String(level), revision: String(duo.revisions.flirt) });
  }
  async function addTodo(e: FormEvent) {
    e.preventDefault();
    if (newTodo.trim() && await send({ op: "duoTodoAdd", id: crypto.randomUUID(), text: newTodo.trim() })) setNewTodo("");
  }
  const done = duo?.todos.filter(t => t.done).length ?? 0;
  const selected = decks.find(d => d.id === deck)!;
  return <>
    <section className="duo-entry" aria-label="雙人旅途">
      <div><h2>旅途指南針</h2></div>
      <div className="duo-entry-actions">
        <button onClick={() => setPanel("compass")}><Compass size={19}/> 抽卡</button>
        <button onClick={() => setPanel("todos")}><ListChecks size={19}/> 待辦 {done}/{duo?.todos.length ?? 0}</button>
      </div>
    </section>
    {panel && <dialog className={"duo-dialog " + (panel === "card" ? "duo-card-dialog" : "")} ref={dialog}
      onCancel={() => setPanel(null)} aria-labelledby="duo-title">
      <header className="duo-dialog-head">
        {(panel === "card" || panel === "removed") && <button aria-label="返回指南針" onClick={() => { setPanel("compass"); setError(""); }}><ArrowLeft size={20}/></button>}
        <h2 id="duo-title">{panel === "compass" ? "旅途指南針" : panel === "todos" ? "共同待辦" : panel === "removed" ? "已除去 · " + selected.label : selected.label}</h2>
        {panel === "card" && <button aria-label="查看已除去卡片" onClick={() => setPanel("removed")}><ListChecks size={20}/></button>}
        <button onClick={() => { setPanel(null); setError(""); }} aria-label="關閉"><X size={22}/></button>
      </header>
      {!duo?.available ? <p role="status">雙人卡片尚未啟用。</p> : panel === "compass" ? <>
        <CompassRose select={selectDeck} busy={busy}/>
        <p className="duo-hint">點選方向，或拖動指針選卡</p>
      </> : panel === "removed" ? <>
        <ul className="duo-todos">{duo.removed[deck].map(c => <li className="duo-todo-row" key={c.id}>
          <span className="duo-removed-title">{c.title}</span>
          <button disabled={busy} onClick={() => restore(deck, c.id)}><RotateCcw size={16}/> 還原</button>
        </li>)}</ul>
        {!duo.removed[deck].length && <p>沒有已除去的卡片。</p>}
        <button onClick={() => setPanel("card")}>返回卡片</button>
      </> : panel === "todos" ? <>
        <form className="duo-inline-form" onSubmit={addTodo}>
          <input aria-label="新增待辦內容" placeholder="想一起做的事" value={newTodo} onChange={e => setNewTodo(e.target.value)} maxLength={500} required/>
          <button className="duo-primary" disabled={busy || !newTodo.trim()}>新增</button>
        </form>
        <p className="duo-hint">{done} / {duo.todos.length} 已完成</p>
        <ul className="duo-todos">{duo.todos.map(todo => <TodoRow key={todo.id} todo={todo} busy={busy} send={send}/>)}</ul>
        {!duo.todos.length && <p>還沒有待辦。</p>}
      </> : <>
        {deck === "flirt" && <div className="duo-stages">
          <nav className="duo-stage-tabs" aria-label="悸動階段">
            {[1, 2, 3].map(n => <button key={n} disabled={busy} aria-pressed={duo.stage === n} onClick={() => { if (duo.stage !== n) stage(n); }}>{["暖身", "升溫", "進階"][n-1]} · {[8, 7, 5][n-1]} 張</button>)}
          </nav>
          {duo.stage < 3 && <button disabled={busy} onClick={() => stage(duo.stage + 1)}>下一階段 <ChevronRight size={16}/></button>}
        </div>}
        {current ? <div key={current.id} className={"duo-card duo-card-" + deck}
          onPointerDown={e => {
            if (e.pointerType === "touch" && !(e.target as Element).closest("button,a,input")) swipe.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={e => {
            const start = swipe.current;
            swipe.current = null;
            if (start && Math.abs(e.clientX - start.x) > 65 && Math.abs(e.clientY - start.y) < 45 && !busy) cardAction("duoDefer");
          }}
          onPointerCancel={() => { swipe.current = null; }}>
          <div className="duo-card-top"><span>{kinds[current.kind]}</span><span>{duo.progress[deck]} / {duo.totals[deck]}</span></div>
          <div className="duo-card-art">
            {deck === "photo" ? <DuoPhotoArt id={current.id} video={current.kind === "video"}/> :
              deck === "intimacy" ? <DuoMoonArt card={current}/> : <selected.icon size={38} aria-hidden="true"/>}
          </div>
          <h3>{current.title}</h3>
          {deck === "intimacy" ? <>
            {current.quote && <blockquote>{current.quote}</blockquote>}
            <div className="duo-moon-description">{current.subtitle && <strong>{current.subtitle}</strong>}<p>{current.text}</p></div>
          </> : <>
            {current.subtitle && deck !== "flirt" && <small>{current.subtitle}</small>}
            {!depths.length && <p>{current.text}</p>}
          </>}
          {depths.length > 0 && <div className="duo-depth">
            <div className="duo-steps">{depths.map((_, i) => <span key={i} className={i <= step ? "duo-step-on" : ""}>{i+1}</span>)}</div>
            {depths.slice(0, step + 1).map((question, i) => <p key={i}><small>第 {i + 1} 階段</small>{question}</p>)}
            {step < depths.length-1 && <button onClick={() => setStep(step+1)}>下一階段 <ChevronRight size={16}/></button>}
            {step > 0 && <button onClick={() => setStep(step-1)}><RotateCcw size={15}/> 上一階段</button>}
          </div>}
        </div> : <div className="duo-empty">
          <p>{duo.finished[deck] ? "這組卡片已完成。" : busy ? "翻牌中…" : "準備好就翻牌。"}</p>
          {!duo.finished[deck] && <button className="duo-primary" disabled={busy} onClick={() => void send({ op: "duoDraw", deck, revision: String(duo.revisions[deck]) })}>翻開卡片</button>}
        </div>}
        <footer className="duo-card-footer">
          <button disabled={busy || !current} onClick={() => cardAction("duoRemove")}><Trash2 size={17}/> 除去</button>
          <button disabled={busy || !current} onClick={() => cardAction("duoDefer")}><RotateCcw size={17}/> 換一張</button>
          <button className="duo-primary" disabled={busy || !current} onClick={() => cardAction("duoComplete")}><Check size={17}/> 完成</button>
        </footer>
      </>}
      {error && <p role="alert" className="duo-error">{error}</p>}
      {undo && <div className="duo-undo" role="status"><span>已除去「{undo.title}」</span>
        <button disabled={busy} onClick={() => restore(undo.deck, undo.id)}>復原</button>
        <button aria-label="關閉復原提示" onClick={() => setUndo(null)}><X size={16}/></button></div>}
    </dialog>}
  </>;
}
