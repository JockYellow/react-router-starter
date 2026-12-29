import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { ArrowLeft, Camera, Check, ChevronRight, Heart, ListChecks, MessageCircle, Moon, RotateCcw, Trash2, X } from "lucide-react";
import DuoPhotoArt from "./DuoPhotoArt";
import { DuoMoonArt } from "./DuoMoonArt";
import type { DuoDeck, DuoState } from "./duo-types";
import "../../styles/duo-compass.css";

type Props = { duo?: DuoState; role: "owner" | "guest" };
const decks = [
  { id: "photo", label: "拾光", icon: Camera, color: "#cbdce1" },
  { id: "talk", label: "心語", icon: MessageCircle, color: "#c5d3ba" },
  { id: "flirt", label: "悸動", icon: Heart, color: "#e2b7a4" },
  { id: "intimacy", label: "月夜", icon: Moon, color: "#dfbec4" },
] as const;
const kinds = { photo: "照片", video: "影片", talk: "對話", disclosure: "心情分享", activity: "一起做", intimacy: "親密探索" };
const modes = [["mixed", "混翻"], ["disclosure", "只聊天"], ["activity", "只互動"]] as const;
const endpoint = "/api/trip-guide/duo";

function polar(angle: number, radius: number) {
  const rad = angle * Math.PI / 180;
  return [160 + Math.sin(rad) * radius, 160 - Math.cos(rad) * radius];
}
function CompassRose({ select, busy, count }: { select: (deck: DuoDeck) => void; busy: boolean; count: number }) {
  const [angle, setAngle] = useState(0);
  const dragging = useRef(false);
  const id = useId().replace(/:/g, "");
  const visible = decks.slice(0, count);
  const sector = 360 / count;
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
      if (p.distance > 15 && p.distance <= 160) select(visible[Math.round(p.angle / sector) % count].id);
    }}
    onPointerCancel={() => { dragging.current = false; }}>
    <defs>
      <linearGradient id={id + "rim"} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f2dfb3"/><stop offset=".45" stopColor="#9b7545"/><stop offset=".72" stopColor="#dfc591"/><stop offset="1" stopColor="#795732"/>
      </linearGradient>
      <radialGradient id={id + "face"}>
        <stop offset="0" stopColor="#fff8e4" stopOpacity=".32"/><stop offset="1" stopColor="#715534" stopOpacity=".12"/>
      </radialGradient>
    </defs>
    <circle cx="160" cy="160" r="157" fill={"url(#" + id + "rim)"} stroke="#685334" strokeWidth="2"/>
    <circle cx="160" cy="160" r="151" fill="#f5e9cd" stroke="#826b47" strokeWidth="2"/>
    {Array.from({ length: 72 }, (_, i) => <line key={i} x1="160" y1="12" x2="160" y2={i % 3 === 0 ? 21 : 16}
      transform={"rotate(" + i * 5 + " 160 160)"} stroke="#826b47" strokeWidth={i % 3 === 0 ? 1.6 : .8}/>)}
    {visible.map((d, i) => {
      const [x1, y1] = polar(i * sector - sector / 2, 133);
      const [x2, y2] = polar(i * sector + sector / 2, 133);
      const [tx, ty] = polar(i * sector, count === 2 ? 88 : 99);
      return <g key={d.id} role="button" tabIndex={busy ? -1 : 0} aria-label={d.label} aria-disabled={busy}
      onKeyDown={e => { if (!busy && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); select(d.id); } }}
      onClick={e => { if (!busy && e.detail === 0) select(d.id); }}>
      <path d={"M160 160 L" + x1 + " " + y1 + " A133 133 0 0 1 " + x2 + " " + y2 + " Z"} fill={d.color} stroke="#8c7555" strokeWidth="1.4"/>
      <g transform={"translate(" + tx + " " + ty + ")"} pointerEvents="none">
        <d.icon x="-13" y="-22" width="26" height="26" color="#594632" strokeWidth={1.6}/>
        <text y="20" textAnchor="middle" fontSize="17" fontWeight="700" fill="#473b2d">{d.label}</text>
      </g>
    </g>})}
    <circle cx="160" cy="160" r="132" fill={"url(#" + id + "face)"} stroke="#9a805a" strokeWidth=".8" pointerEvents="none"/>
    <circle cx="160" cy="160" r="137" fill="none" stroke="#aa9065" strokeWidth="1" pointerEvents="none"/>
    <circle cx="160" cy="160" r="28" fill="#edddbc" stroke="#8c7555" strokeWidth="2" pointerEvents="none"/>
    <g transform={"rotate(" + angle + " 160 160)"} pointerEvents="none">
      <path d="M160 119 L171 160 L160 201 L149 160Z" fill="#e5d5b3" stroke="#65513c" strokeWidth="1.5"/>
      <path d="M160 119 L171 160 L160 166 L149 160Z" fill="#a75f43"/>
      <circle cx="160" cy="160" r="4" fill="#665239"/>
    </g>
  </svg>;
}

export default function DuoCompass({ duo: initial, role }: Props) {
  const [duo, setDuo] = useState(initial);
  const [panel, setPanel] = useState<"card" | "removed" | null>(null);
  const [sectorCount, setSectorCount] = useState(2);
  const [settings, setSettings] = useState(false);
  const [deck, setDeck] = useState<DuoDeck>("photo");
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [undo, setUndo] = useState<{ deck: DuoDeck; id: string; title: string } | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef(false);
  const generation = useRef(0);
  const current = duo?.current[deck] ?? null;
  const depths = current?.depths ?? [];
  useEffect(() => { setSectorCount(2); setSettings(false); setPanel(null); setDeck("photo"); setUndo(null); }, [role]);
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
  }, []);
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
  const selected = decks.find(d => d.id === deck)!;
  return <section className="duo-page" aria-label="旅途指南針">
    {duo?.available ? <>
      <CompassRose select={selectDeck} busy={busy} count={role === "owner" ? sectorCount : 2}/>
      <p className="duo-hint">點選方向，或拖動指針選卡</p>
      {role === "owner" && <div className="duo-surprise">
        <button aria-label="驚喜設定" aria-expanded={settings} onClick={() => setSettings(!settings)}>⋯</button>
        {settings && <div className="duo-surprise-options">
          {[2, 3, 4].map(n => <button key={n} aria-pressed={sectorCount === n} onClick={() => {
            setSectorCount(n); setSettings(false);
            if (n === 2) { setDeck("photo"); setUndo(null); setError(""); }
          }}>
            {n === 2 ? "關閉驚喜" : n === 3 ? "開啟悸動" : "開啟悸動與月夜"}
          </button>)}
        </div>}
      </div>}
    </> : <p role="status">指南針尚未啟用。</p>}
    {error && !panel && <p role="alert" className="duo-error">{error}</p>}
    {panel && <dialog className={"duo-dialog " + (panel === "card" ? "duo-card-dialog" : "")} ref={dialog}
      onCancel={() => setPanel(null)} aria-labelledby="duo-title">
      <header className="duo-dialog-head">
        {panel === "removed" && <button aria-label="返回卡片" onClick={() => { setPanel("card"); setError(""); }}><ArrowLeft size={20}/></button>}
        <h2 id="duo-title">{panel === "removed" ? "已除去 · " + selected.label : selected.label}</h2>
        {panel === "card" && <button aria-label="查看已除去卡片" onClick={() => setPanel("removed")}><ListChecks size={20}/></button>}
        <button onClick={() => { setPanel(null); setError(""); }} aria-label="關閉"><X size={22}/></button>
      </header>
      {!duo?.available ? <p role="status">指南針尚未啟用。</p> : panel === "removed" ? <>
        <ul className="duo-todos">{duo.removed[deck].map(c => <li className="duo-todo-row" key={c.id}>
          <span className="duo-removed-title">{c.title}</span>
          <button disabled={busy} onClick={() => restore(deck, c.id)}><RotateCcw size={16}/> 還原</button>
        </li>)}</ul>
        {!duo.removed[deck].length && <p>沒有已除去的卡片。</p>}
        <button onClick={() => setPanel("card")}>返回卡片</button>
      </> : <>
        {deck === "flirt" && <div className="duo-stages">
          <nav className="duo-mode-tabs" aria-label="悸動抽選模式">
            {modes.map(([mode, label]) => <button key={mode} disabled={busy} aria-pressed={duo.flirtMode === mode}
              onClick={() => { if (mode !== duo.flirtMode) void send({ op: "duoSetMode", deck, mode, revision: String(duo.revisions.flirt) }); }}>
              {label}
            </button>)}
          </nav>
          {duo.flirtMode !== "disclosure" && <div className="duo-stage-line">
          <nav className="duo-stage-tabs" aria-label="悸動階段">
            {[1, 2, 3].map(n => <button key={n} disabled={busy} aria-pressed={duo.stage === n} onClick={() => { if (duo.stage !== n) stage(n); }}>{["暖身", "升溫", "進階"][n-1]}</button>)}
          </nav>
          {duo.stage < 3 && <button disabled={busy} onClick={() => stage(duo.stage + 1)}>下一階段 <ChevronRight size={16}/></button>}
          </div>}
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
          <p>{duo.finished[deck] ? (deck !== "flirt" ? "這組卡片已完成。" : duo.flirtMode === "disclosure" ? "問題都聊完了，可以切換到只互動。" : "這個階段沒有可抽的卡片，試試其他階段。") : busy ? "翻牌中…" : "準備好就翻牌。"}</p>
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
  </section>;
}
