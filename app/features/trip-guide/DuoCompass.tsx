import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { useRevalidator } from "react-router";
import DuoPhotoArt from "./DuoPhotoArt";
import { Camera, Check, ChevronRight, Compass, Heart, ListChecks, MessageCircle, Moon, Pencil, RotateCcw, SkipForward, Trash2, X } from "lucide-react";
import type { DuoDeck, DuoState, DuoTodo } from "./duo-types";
import "../../styles/duo-compass.css";

type Props = {
  duo?: DuoState;
  busy: boolean;
  submit: (payload: Record<string, string>) => void;
};
const decks = [
  { id: "photo", label: "拾光", description: "照片與影片", icon: Camera, direction: "北" },
  { id: "talk", label: "心語", description: "三階段對話", icon: MessageCircle, direction: "東" },
  { id: "flirt", label: "悸動", description: "調情與活動", icon: Heart, direction: "南" },
  { id: "intimacy", label: "月夜", description: "親密探索", icon: Moon, direction: "西" },
] as const;
const kindLabels = { photo: "照片", video: "影片", talk: "對話", disclosure: "心情分享", activity: "一起做", intimacy: "親密探索" };
const directions: DuoDeck[] = ["photo", "talk", "flirt", "intimacy"];

function TodoRow({ todo, busy, submit }: { todo: DuoTodo; busy: boolean; submit: Props["submit"] }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(todo.text);
  function save(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    submit({ op: "duoTodoRename", id: todo.id, text: text.trim() });
    setEditing(false);
  }
  return <li className="duo-todo-row">
    {editing ? <form onSubmit={save} className="duo-inline-form">
      <input aria-label="修改待辦" value={text} maxLength={500} onChange={e => setText(e.target.value)} required autoFocus />
      <button disabled={busy || !text.trim()} type="submit">儲存</button>
      <button type="button" onClick={() => setEditing(false)}>取消</button>
    </form> : <>
      <label><input type="checkbox" checked={!!todo.done} disabled={busy} onChange={e => submit({ op: "duoTodoToggle", id: todo.id, done: e.target.checked ? "1" : "0" })} />
        <span className={todo.done ? "duo-done" : ""}>{todo.text}</span></label>
      <button aria-label={"修改 " + todo.text} disabled={busy} onClick={() => { setText(todo.text); setEditing(true); }}><Pencil size={17} /></button>
      <button aria-label={"刪除 " + todo.text} disabled={busy} onClick={() => submit({ op: "duoTodoDelete", id: todo.id })}><Trash2 size={17} /></button>
    </>}
  </li>;
}

/** A shared-phone card picker. Only the active reveal step is local to the phone. */
export default function DuoCompass({ duo, busy, submit }: Props) {
  const [panel, setPanel] = useState<"cards" | "todos" | null>(null);
  const [deck, setDeck] = useState<DuoDeck>("photo");
  const [step, setStep] = useState(0);
  const [rotation, setRotation] = useState(0);
  const needle = useRef<HTMLButtonElement>(null);
  const dragging = useRef(false);
  const [newTodo, setNewTodo] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const revalidator = useRevalidator();
  const refresh = useRef(revalidator);
  const busyRef = useRef(busy);
  refresh.current = revalidator;
  busyRef.current = busy;
  const card = duo?.current[deck] ?? null;
  const selected = decks.find(d => d.id === deck)!;
  const depths = card?.depths?.length ? card.depths : [];
  const finished = !!duo && !card && duo.finished[deck];
  const DeckIcon = selected.icon;
  const completed = duo?.todos.filter(t => t.done).length ?? 0;
  useEffect(() => {
    const el = dialog.current;
    if (!panel || !el) return;
    el.showModal();
    return () => { if (el.open) el.close(); };
  }, [panel]);
  useEffect(() => setStep(0), [deck, card?.id]);
  useEffect(() => {
    if (!panel) return;
    const update = () => {
      if (document.visibilityState === "visible" && !busyRef.current && refresh.current.state === "idle") {
        refresh.current.revalidate();
      }
    };
    const timer = window.setInterval(update, 5000);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [panel]);
  function chooseDirection(next: DuoDeck) {
    const target = directions.indexOf(next) * 90;
    setRotation(old => old + ((target - old % 360 + 540) % 360 - 180));
    setDeck(next);
    setStep(0);
  }
  function turn(e: PointerEvent<HTMLButtonElement>, snap: boolean) {
    const rect = needle.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    if (Math.hypot(dx, dy) < 9) return;
    const angle = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
    if (snap) {
      chooseDirection(directions[Math.round(angle / 90) % 4]);
    } else {
      setRotation(old => old + ((angle - old % 360 + 540) % 360 - 180));
    }
  }
  function addTodo(e: FormEvent) {
    e.preventDefault();
    if (!newTodo.trim()) return;
    submit({ op: "duoTodoAdd", id: crypto.randomUUID(), text: newTodo.trim() });
    setNewTodo("");
  }
  function finish(op: "duoComplete" | "duoSkip" | "duoDefer") {
    submit({ op, deck, id: card?.id ?? "" });
    setStep(0);
  }
  return <>
    <section className="duo-entry" aria-label="雙人旅途">
      <div><small>TOGETHER · 雙人旅途</small><h2>旅途指南針</h2></div>
      <div className="duo-entry-actions">
        <button onClick={() => setPanel("cards")}><Compass size={19} /> 抽卡</button>
        <button onClick={() => setPanel("todos")}><ListChecks size={19} /> 待辦 {completed}/{duo?.todos.length ?? 0}</button>
      </div>
    </section>
    {panel && <dialog className="duo-dialog" ref={dialog} onCancel={() => setPanel(null)} onClose={() => setPanel(null)} aria-labelledby="duo-title">
      <div className="duo-dialog-head">
        <div><small>TOGETHER · 雙人旅途</small><h2 id="duo-title">{panel === "cards" ? "旅途指南針" : "共同待辦"}</h2></div>
        <button onClick={() => setPanel(null)} aria-label="關閉"><X size={22} /></button>
      </div>
      {!duo?.available ? <p role="status">雙人卡片尚未啟用，請稍後再試。</p> : panel === "cards" ? <>
        <p className="duo-intro">拖動指針或點選方向，一起抽一張卡。卡片和待辦會與同行旅人同步。</p>
        <div className="duo-compass" aria-label="選擇卡組">
          {decks.map(d => <button key={d.id} className={"duo-direction duo-" + d.id} aria-pressed={deck === d.id} onClick={() => chooseDirection(d.id)}>
            <d.icon size={22} /><strong>{d.label}</strong><small>{d.description}</small>
          </button>)}
          <button className="duo-needle" ref={needle} aria-label="指南針指針，拖動選擇方向，或使用方向鍵" 
            onClick={e => { if (e.detail === 0) chooseDirection(directions[(directions.indexOf(deck) + 1) % 4]); }}
            onPointerDown={e => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={e => { if (dragging.current) turn(e, false); }}
            onPointerUp={e => { if (dragging.current) turn(e, true); dragging.current = false; }}
            onPointerCancel={() => { dragging.current = false; chooseDirection(deck); }}
            onKeyDown={e => {
              if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(e.key)) {
                e.preventDefault();
                const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
                chooseDirection(directions[(directions.indexOf(deck) + delta + 4) % 4]);
              }
            }}>
            <svg viewBox="0 0 42 60" aria-hidden="true" style={{ transform: `rotate(${rotation}deg)` }}>
              <path d="M21 2 L32 31 L21 58 L10 31Z" fill="#d8dfc8" stroke="#52705a" strokeWidth="1.5" />
              <path d="M21 2 L32 31 L21 35Z" fill="#a85739" /><path d="M21 2 L10 31 L21 35Z" fill="#c47750" />
              <circle cx="21" cy="31" r="3" fill="#47634d" />
            </svg>
          </button>
        </div>
        <div key={card?.id ?? deck} className={"duo-card duo-card-" + deck + (card ? " duo-card-reveal" : "")}>
          <div className="duo-card-top"><span>{selected.label} · {card ? kindLabels[card.kind] : "卡組"}</span>
            <span>{duo.progress[deck]} / {duo.totals[deck]} 張</span></div>
          {deck === "flirt" && <div className="duo-flirt-stages">
            <div className="duo-steps" aria-label="悸動階段">
              {[1, 2, 3].map(level => <span key={level} aria-current={duo.stage === level ? "step" : undefined}
                className={duo.stage >= level ? "duo-step-on" : ""}>L{level}</span>)}
            </div>
            <small>第 {duo.stage} 階段 · {[8, 7, 5][duo.stage - 1]} 張卡</small>
          </div>}
          <div className="duo-card-art">
            {deck === "photo" && card ? <DuoPhotoArt id={card.id} video={card.kind === "video"} /> :
              <><span aria-hidden="true"></span><DeckIcon size={38} strokeWidth={1.4} aria-hidden="true" /><span aria-hidden="true"></span></>}
          </div>
          {card ? <>
            <h3>{card.title}</h3>
            {card.subtitle && <small>{card.subtitle}</small>}
            <p>{card.text}</p>
            {card.quote && <blockquote>{card.quote}</blockquote>}
            {deck === "intimacy" && <small>先確認彼此都願意，任何時候都可以略過。</small>}
            {depths.length > 0 && <div className="duo-depth">
              <div className="duo-steps" aria-label="對話階段">
                {depths.map((_, i) => <span key={i} aria-current={step === i ? "step" : undefined} className={i <= step ? "duo-step-on" : ""}>{i + 1}</span>)}
              </div>
              <small>第 {step + 1} 階段 · {["先聊聊", "換個角度", "深入聊聊"][step] ?? "繼續聊"}</small>
              <p>{depths[step]}</p>
              {step < depths.length - 1 && <button onClick={() => setStep(step + 1)}>下一階段 <ChevronRight size={16} /></button>}
              {step > 0 && <button onClick={() => setStep(step - 1)}><RotateCcw size={15} /> 回上一階段</button>}
            </div>}
            <div className="duo-card-actions">
              <button className="duo-primary" disabled={busy} onClick={() => finish("duoComplete")}><Check size={17} /> 完成</button>
              <button disabled={busy} onClick={() => finish("duoDefer")}><RotateCcw size={16} /> 留到稍後</button>
              <button disabled={busy} onClick={() => finish("duoSkip")}><SkipForward size={16} /> 略過</button>
            </div>
          </> : finished ? <>
            <h3>這組卡片已完成</h3>
            <p>可以換個方向，繼續一起探索。</p>
          </> : <>
            <h3>抽一張「{selected.label}」</h3>
            <p>{selected.description}，準備好就一起翻牌。</p>
            <button className="duo-primary" disabled={busy || !duo.totals[deck]} onClick={() => submit({ op: "duoDraw", deck })}>翻開卡片 <ChevronRight size={17} /></button>
          </>}
          {deck === "flirt" && !card && duo.stage < 3 && <div className="duo-stage-next">
            <button disabled={busy} onClick={() => submit({ op: "duoNextStage", deck, stage: String(duo.stage) })}>下一階段 <ChevronRight size={16} /></button>
          </div>}
        </div>
      </> : <>
        <p className="duo-intro">把想一起完成的事記在這裡，兩人都可以更新。</p>
        <form className="duo-inline-form" onSubmit={addTodo}>
          <input aria-label="新增待辦內容" placeholder="想一起做的事" value={newTodo} onChange={e => setNewTodo(e.target.value)} maxLength={500} required />
          <button className="duo-primary" disabled={busy || !newTodo.trim()} type="submit">新增</button>
        </form>
        <p className="duo-intro">{completed} / {duo.todos.length} 已完成</p>
        <ul className="duo-todos">{duo.todos.map(todo => <TodoRow key={todo.id} todo={todo} busy={busy} submit={submit} />)}</ul>
        {!duo.todos.length && <p>還沒有待辦，先新增一件事吧。</p>}
      </>}
      {busy && <p role="status" className="duo-intro">同步中…</p>}
    </dialog>}
  </>;
}
