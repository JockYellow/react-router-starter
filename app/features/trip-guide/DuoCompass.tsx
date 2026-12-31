import { chapters, moonModes } from "./duo-pools";
import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { ArrowLeft, Bookmark, Camera, Check, ChevronRight, Heart, ListChecks, MessageCircle, Moon, RotateCcw, Trash2, X } from "lucide-react";
import DuoMoonDiagram from "./DuoMoonDiagram";
import DuoPhotoArt from "./DuoPhotoArt";
import DuoCardFace, { CardBack } from "./DuoCardFace";
import type { DuoDeck, DuoState } from "./duo-types";
import "../../styles/duo-compass.css";

type Props = { duo?: DuoState; role: "owner" | "guest"; preview?: boolean; guestSectorCount?: number };
const holdMs = 400;
type Pull = "up" | "left" | "right";
type CardSwipe = {
  hold?: { direction: Pull; x: number; y: number; timer: number; ready: boolean };
  pointerId: number;
  x: number;
  y: number;
  scrollTop: number;
  forceCard: boolean;
  axis?: "x" | "y" | "scroll";
};

function pullDirection(axis: CardSwipe["axis"], dx: number, dy: number): Pull | null {
  if (axis === "y" && dy <= -72 && Math.abs(dx) < -dy * .75) return "up";
  if (axis === "x" && Math.abs(dx) >= 72 && Math.abs(dy) < Math.abs(dx) * .75) return dx < 0 ? "left" : "right";
  return null;
}
function stillHolding(hold: CardSwipe["hold"], direction: Pull | null, x: number, y: number) {
  return !!hold && hold.direction === direction && Math.hypot(hold.x-x, hold.y-y) <= 14;
}

const decks = [
  { id: "photo", label: "拾光", roast: "初焙", icon: Camera, color: "#EAE5DA" },
  { id: "talk", label: "心語", roast: "輕焙", icon: MessageCircle, color: "#C39144" },
  { id: "flirt", label: "悸動", roast: "中焙", icon: Heart, color: "#856047" },
  { id: "intimacy", label: "月夜", roast: "深焙", icon: Moon, color: "#873F36" },
] as const;
const modes = [["mixed", "混翻"], ["disclosure", "只聊天"], ["activity", "只互動"]] as const;
const endpoint = "/api/trip-guide/duo";

function polar(angle: number, radius: number) {
  const rad = angle * Math.PI / 180;
  return [180 + Math.sin(rad) * radius, 180 - Math.cos(rad) * radius];
}
function CompassRose({ select, busy, count }: { select: (deck: DuoDeck) => void; busy: boolean; count: number }) {
  const [angle, setAngle] = useState(0);
  const [turning, setTurning] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const dragging = useRef(false);
  const id = useId().replace(/:/g, "");
  const visible = decks.slice(0, count);
  const sector = 360 / count;
  function position(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) * 360 / box.width - 180;
    const y = (e.clientY - box.top) * 360 / box.height - 180;
    return { distance: Math.hypot(x, y), angle: (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360 };
  }
  function turn(a: number) {
    setAngle(old => old + ((a - old % 360 + 540) % 360) - 180);
  }
  function choose(n: number) {
    if (busy || turning) return;
    turn(n * sector);
    setTurning(true);
    timer.current = setTimeout(() => { setTurning(false); select(visible[n].id); }, 330);
  }
  return <div className="duo-tray-wrap">
    <svg className="duo-rose" viewBox="0 0 360 360" aria-label="茶盤，點選茶杯或拖動茶壺指向卡組"
      onPointerDown={e => {
        if (busy || turning) return;
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        const p = position(e);
        if (p.distance > 20) turn(p.angle);
      }}
      onPointerMove={e => { if (dragging.current) { const p = position(e); if (p.distance > 20) turn(p.angle); } }}
      onPointerUp={e => {
        if (!dragging.current) return;
        dragging.current = false;
        const p = position(e);
        if (p.distance > 20 && p.distance <= 180) {
          const n = Math.round(p.angle / sector) % count;
          choose(n);
        }
      }}
      onPointerCancel={() => { dragging.current = false; }}>
      <defs>
        <radialGradient id={id+"wood"} cx=".35" cy=".25" r=".85">
          <stop stopColor="#d4ac81"/><stop offset=".65" stopColor="#9c704e"/><stop offset="1" stopColor="#68452e"/>
        </radialGradient>
        <pattern id={id+"grain"} width="43" height="21" patternUnits="userSpaceOnUse" patternTransform="rotate(-16)">
          <path d="M-6 3 Q9 0 24 4 T49 3 M-8 12 Q12 8 29 13 T49 12 M1 18 Q14 15 31 18" fill="none" stroke="#5d3925" strokeOpacity=".22" strokeWidth="1"/>
        </pattern>
        <radialGradient id={id+"tea"}><stop stopColor="#c79552"/><stop offset="1" stopColor="#8b5530"/></radialGradient>
      </defs>
      <circle cx="180" cy="180" r="177" fill={"url(#"+id+"wood)"} stroke="#65442d" strokeWidth="2"/>
      <circle cx="180" cy="180" r="171" fill={"url(#"+id+"grain)"} stroke="#e3bc8e" strokeWidth="1.5"/>
      <circle cx="180" cy="180" r="158" fill="#ead4af" fillOpacity=".34" stroke="#63452e" strokeWidth="2"/>
      <circle cx="180" cy="180" r="153" fill="none" stroke="#e9cda4" strokeWidth="1"/>
      {visible.map((d, i) => {
        const [x1,y1] = polar(i*sector-sector/2, 150), [x2,y2] = polar(i*sector+sector/2, 150);
        const [x,y] = polar(i*sector, 105);
        return <g key={d.id} role="button" tabIndex={busy ? -1 : 0} aria-label={d.label} aria-disabled={busy}
          onKeyDown={e => { if (!busy && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); choose(i); } }}
          onClick={e => { if (!busy && e.detail === 0) choose(i); }}>
          <path d={`M180 180 L${x1} ${y1} A150 150 0 0 1 ${x2} ${y2} Z`} fill={d.color} fillOpacity=".55" stroke="#765338" strokeOpacity=".55"/>
          <g transform={`translate(${x} ${y-9})`} pointerEvents="none">
            <ellipse cy="4" rx="25" ry="21" fill="#795739" opacity=".35"/>
            <ellipse rx="25" ry="21" fill="#f0e2c8" stroke="#806347" strokeWidth="1.5"/>
            <ellipse rx="19" ry="16" fill="#e5d0ac" stroke="#ad8d65"/>
            <circle cy="-1" r="13" fill={"url(#"+id+"tea)"} stroke="#fff1d4" strokeWidth="2.5"/>
            <path d="M-8 -5 Q-3 -12 5 -8" stroke="#efd5a2" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
            <text y="35" textAnchor="middle" fontSize="17" fontWeight="700" fill="#35281e">{d.label}</text>
            <text y="49" textAnchor="middle" fontSize="10" fill="#493321">{d.roast}</text>
          </g>
        </g>;
      })}
      <g className="duo-pot" style={{ transform: `rotate(${angle}deg)` }} pointerEvents="none">
        <circle cx="180" cy="180" r="40" fill="#563822" opacity=".3" transform="translate(2 4)"/>
        <path d="M165 153 Q163 141 176 130 L180 115 Q183 112 186 117 L188 132 Q201 143 196 155Z" fill="#e2c7a0" stroke="#6f5139" strokeWidth="2"/>
        <path d="M145 166 C122 158 121 191 144 193" fill="none" stroke="#705238" strokeWidth="9"/>
        <path d="M145 166 C122 158 121 191 144 193" fill="none" stroke="#d8b58a" strokeWidth="5"/>
        <circle cx="180" cy="180" r="36" fill="#e8cfaa" stroke="#705238" strokeWidth="2"/>
        <circle cx="180" cy="180" r="25" fill="#d7b78d" stroke="#9b7753" strokeWidth="1.5"/>
        <circle cx="180" cy="180" r="20" fill="#ebd7b5" stroke="#af8d64"/>
        <circle cx="180" cy="180" r="7" fill="#8d6746" stroke="#62442c"/>
        <circle cx="178" cy="178" r="2.5" fill="#d8b78b"/>
      </g>
    </svg>
    <button className="duo-random" disabled={busy || turning} onClick={() => choose(Math.floor(Math.random()*visible.length))}>隨機選一組</button>
  </div>;
}

export default function DuoCompass({ duo: initial, role, preview = false, guestSectorCount = 2 }: Props) {
  const [duo, setDuo] = useState(initial);
  const [panel, setPanel] = useState<"card" | "removed" | "favorites" | null>(null);
  const [sectorCount, setSectorCount] = useState(2);
  const [settings, setSettings] = useState(false);
  const [deck, setDeck] = useState<DuoDeck>("photo");
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [undo, setUndo] = useState<{ deck: DuoDeck; id: string; title: string } | null>(null);
  const swipe = useRef<CardSwipe | null>(null);
  const [back, setBack] = useState(false);
  const [cue, setCue] = useState<{direction: Pull; ready: boolean; token: number} | null>(null);
  function resetPull() {
    window.clearTimeout(swipe.current?.hold?.timer);
    swipe.current = null;
    setOffset({x:0,y:0});
    setCue(null);
  }
  function trackPull(start: CardSwipe, dx: number, dy: number) {
    const direction = pullDirection(start.axis,dx,dy);
    if (stillHolding(start.hold,direction,dx,dy)) return;
    window.clearTimeout(start.hold?.timer);
    start.hold = undefined;
    if (!direction) { setCue(null); return; }
    const timer = window.setTimeout(() => {
      if (swipe.current !== start || start.hold?.timer !== timer) return;
      start.hold.ready = true;
      setCue({direction,ready:true,token:timer});
    },holdMs);
    start.hold = {direction,x:dx,y:dy,timer,ready:false};
    setCue({direction,ready:false,token:timer});
  }
  const suppressCardClick = useRef(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState<import("./duo-types").DuoCard | null>(null);
  const zoomDialog = useRef<HTMLDialogElement>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef(false);
  const generation = useRef(0);
  const current = duo?.current[deck] ?? null;
  const favorites = (duo as (DuoState & { favorites?: Record<DuoDeck, import("./duo-types").DuoCard[]> }) | undefined)?.favorites?.[deck] ?? [];
  const favorite = !!current && favorites.some(c => c.id === current.id);
  const saved = favorites.find(c => c.id === savedId);
  useEffect(() => { setSectorCount(2); setSettings(false); setPanel(null); setDeck("photo"); setUndo(null); }, [role]);
  useEffect(() => {
    const el = dialog.current;
    if (!panel || !el) return;
    if (!el.open) el.showModal();
    return () => { if (el.open) el.close(); };
  }, [!!panel]);
  useEffect(() => {
    setStep(0); setBack(false); resetPull();
    window.addEventListener("blur",resetPull);
    document.addEventListener("visibilitychange",resetPull);
    return () => {
      window.clearTimeout(swipe.current?.hold?.timer);
      window.removeEventListener("blur",resetPull);
      document.removeEventListener("visibilitychange",resetPull);
    };
  }, [deck, current?.id, panel]);
  useEffect(() => {
    const el = zoomDialog.current;
    if (!zoom || !el) return;
    if (!el.open) el.showModal();
    return () => { if (el.open) el.close(); };
  }, [zoom]);
  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), 9000);
    return () => window.clearTimeout(timer);
  }, [undo]);
  useEffect(() => {
    if (preview) return;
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
  }, [preview]);
  async function send(values: Record<string, string>) {
    if (preview || pending.current) return false;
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
  const info = duo?.talkInfo;
  function choosePool(mode: string, unlock = false) {
    if (duo) void send({ op: "duoPool", deck, mode, unlock: unlock ? "1" : "0", revision: String(duo.revisions[deck]) });
  }
  function selectDeck(next: DuoDeck) {
    if (!duo || busy) return;
    setDeck(next); setStep(0); setError(""); setPanel("card");
    if (!duo.current[next] && !duo.finished[next]) void send({ op: "duoDraw", deck: next, revision: String(duo.revisions[next]) });
  }
  function cardAction(op: "duoHold" | "duoComplete" | "duoDefer" | "duoRemove") {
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
  function toggleFavorite(id: string, value: boolean) {
    if (!duo) return;
    void send({ op: "duoFavorite", deck, id, value: value ? "1" : "0", revision: String(duo.revisions[deck]) }).then(ok => {
      if (ok && !value && savedId === id) { setSavedId(null); setStep(0); }
    });
  }
  function stage(level: number) {
    if (duo) void send({ op: "duoSetStage", deck: "flirt", stage: String(level), revision: String(duo.revisions.flirt) });
  }
  const selected = decks.find(d => d.id === deck)!;
  return <section className="duo-page" aria-label="旅途指南針">
    {duo?.available ? <>
      <CompassRose select={selectDeck} busy={busy} count={role === "owner" ? sectorCount : guestSectorCount}/>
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
        {(panel === "removed" || panel === "favorites") && <button aria-label="返回卡片" onClick={() => { setPanel("card"); setError(""); }}><ArrowLeft size={20}/></button>}
        <h2 id="duo-title">{panel === "removed" ? "已除去 · " + selected.label : panel === "favorites" ? "收藏 · " + selected.label : selected.label}</h2>
        {panel === "card" && (deck === "photo" || deck === "talk") && <button aria-label="查看收藏" onClick={() => { setPanel("favorites"); setSavedId(null); setStep(0); setError(""); }}><Bookmark size={20}/></button>}
        {panel === "card" && current && deck === "intimacy" && <button type="button" className="duo-turn" aria-pressed={back} disabled={busy}
              onClick={() => { setBack(!back); dialog.current?.scrollTo({top:0}); }}><RotateCcw size={16}/>{back ? "翻回正面" : "翻看背面示意圖"}</button>}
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
      </> : panel === "favorites" ? <>
        {saved ? <>
          <DuoCardFace key={saved.id} card={saved} step={step} setStep={setStep} onZoom={() => setZoom(saved)} />
          <div className="duo-saved-actions">
            <button onClick={() => { setSavedId(null); setStep(0); }}>返回收藏</button>
            <button disabled={busy} onClick={() => toggleFavorite(saved.id, false)}>移除收藏</button>
          </div>
        </> : <>
          <ul className="duo-todos">{favorites.map(c => <li className="duo-todo-row" key={c.id}>
            <button className="duo-saved-title" onClick={() => { setSavedId(c.id); setStep(0); }}>{c.title} <ChevronRight size={16}/></button>
            <button disabled={busy} onClick={() => toggleFavorite(c.id, false)}>移除</button>
          </li>)}</ul>
          {!favorites.length && <p>這組還沒有收藏的卡片。</p>}
        </>}
      </> : <>
      {duo?.available && panel === "card" && deck === "talk" && info && <div className="duo-pools">
        <select aria-label="心語章節" disabled={busy} value={info.selected}
          onChange={e => choosePool(e.target.value, Number(e.target.value) > info.limit)}>
          <option value="0">{info.daily ? "今天聊什麼" : "混抽前" + ({4:"四",5:"五",6:"六"} as Record<number,string>)[info.limit] + "章"} · 剩 {info.counts.reduce((a,b) => a+b,0)} 張</option>
          {chapters.map((c,i) => <option key={c.name} value={i+1} disabled={i >= info.limit && role !== "owner"}>
            {i+1} · {c.name}（{i >= info.limit ? c.when + (role === "owner" ? "／提早開啟" : "開放") : "剩 " + info.counts[i] + " 張"}）
          </option>)}
        </select>
        {current && <button disabled={busy} onClick={() => cardAction("duoHold")}>留到以後</button>}
        {info.held > 0 && <button disabled={busy} onClick={() => void send({op:"duoReturn",deck,revision:String(duo.revisions.talk)})}>放回 {info.held} 張</button>}
      </div>}
      {duo?.available && panel === "card" && deck === "intimacy" && <nav className="duo-mode-tabs duo-moon-pools" aria-label="月夜分類">
        {Object.entries(moonModes).map(([mode,name]) => <button key={mode} disabled={busy} aria-pressed={mode === duo.moonMode}
          onClick={() => choosePool(mode)}>{name}</button>)}
      </nav>}
        {deck === "flirt" && <div className="duo-stages">
          <nav className="duo-mode-tabs" aria-label="悸動抽選模式">
            {modes.map(([mode, label]) => <button key={mode} disabled={busy} aria-pressed={duo.flirtMode === mode}
              onClick={() => { if (mode !== duo.flirtMode) void send({ op: "duoSetMode", deck, mode, revision: String(duo.revisions.flirt) }); }}>
              {label}
            </button>)}
          </nav>
          {duo.flirtMode !== "disclosure" && <div className="duo-stage-line">
          <nav className="duo-stage-tabs" aria-label="悸動階段">
            {[1, 2, 3].map(n => <button key={n} disabled={busy} aria-pressed={duo.stage === n} onClick={() => { if (duo.stage !== n) stage(n); }}>{["初溫", "升溫", "深焙"][n-1]}</button>)}
          </nav>
          {duo.stage < 3 && <button disabled={busy} onClick={() => stage(duo.stage + 1)}>下一階段 <ChevronRight size={16}/></button>}
          </div>}
        </div>}
        {cue && <div className="duo-pull-cue" role="status" data-ready={cue.ready} key={cue.token}>
          {cue.direction === "up" ? "↑ " : cue.direction === "left" ? "← " : "→ "}
          {cue.ready ? "放開" : "停住片刻，放開"}{cue.direction === "up" ? "完成" : "換一張"} · 拉回取消
          {!cue.ready && <i style={{animationDuration:holdMs+"ms"}}/>}
        </div>}
        {current ? <div className="duo-card-motion" key={current.id}
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) rotate(${offset.x/22}deg)`, transition: offset.x || offset.y ? "none" : undefined }}
          onPointerDown={e => {
            suppressCardClick.current = false;
            if (!e.isPrimary) { resetPull(); return; }
            if (busy || pending.current || e.button !== 0) return;
            const target = e.target as Element;
            // Photo artwork accepts both a tap to enlarge and a drag to change cards.
            if (target.closest("button,a,input") && !target.closest(".duo-polaroid")) return;
            swipe.current = {
              pointerId: e.pointerId, x: e.clientX, y: e.clientY,
              scrollTop: dialog.current?.scrollTop ?? 0,
              forceCard: !!target.closest(".duo-swipe-handle"),
            };
          }}
          onPointerMove={e => {
            const start = swipe.current;
            if (!start || start.pointerId !== e.pointerId) return;
            const dx = e.clientX - start.x, dy = e.clientY - start.y;
            if (!start.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
              const el = dialog.current;
              const canScroll = !start.forceCard && !!el && (
                dy < 0 ? start.scrollTop < el.scrollHeight - el.clientHeight - 2 :
                dy > 0 && start.scrollTop > 2
              );
              start.axis = Math.abs(dx) >= Math.abs(dy) ? "x" : canScroll ? "scroll" : "y";
              suppressCardClick.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
            }
            if (start.axis === "scroll" && dialog.current) dialog.current.scrollTop = start.scrollTop - dy;
            if (start.axis === "x" || start.axis === "y") trackPull(start,dx,dy);
            if (start.axis === "x") setOffset({ x: Math.max(-96,Math.min(96,dx)), y: 0 });
            if (start.axis === "y") setOffset({ x: 0, y: Math.max(-96,Math.min(0, dy)) });
          }}
          onPointerUp={e => {
            const start = swipe.current;
            if (!start || start.pointerId !== e.pointerId) return;
            const dx = e.clientX - start.x, dy = e.clientY - start.y;
            const direction = pullDirection(start.axis, dx, dy);
            const commit = start.hold?.ready && stillHolding(start.hold,direction,dx,dy);
            resetPull();
            if (commit && !busy && !pending.current) cardAction(direction === "up" ? "duoComplete" : "duoDefer");
          }}
          onPointerCancel={resetPull}
          onLostPointerCapture={e => {
            if (e.target === e.currentTarget && swipe.current?.pointerId === e.pointerId) resetPull();
          }}
          onClickCapture={e => {
            if (suppressCardClick.current) {
              suppressCardClick.current = false;
              e.preventDefault();
              e.stopPropagation();
            }
          }}>
          <div className="duo-swipe-handle">↑ 完成　↔ 換牌　拉住等提示再放開</div>
          <div className={"duo-flip" + (back ? " is-diagram" : "")}>
            {deck === "intimacy" && back ? <article className="duo-card duo-card-intimacy duo-diagram" aria-label="月夜背面">
              <div className="duo-card-top"><span>月夜 · 示意圖</span><span>{String(current.order).padStart(2,"0")}</span></div>
              <h3>{current.subtitle || current.title}</h3>
              <DuoMoonDiagram order={current.order}/>
              <p>{current.text}</p>
            </article> : <>
            <div className="duo-flip-back"><CardBack deck={deck} kind={current.kind}/></div>
            <DuoCardFace card={current} step={step} setStep={setStep} stage={duo.stage}
              progress={duo.progress[deck]} total={duo.totals[deck]} onZoom={() => setZoom(current)}/>
            </>}

          </div>
        </div> : <div className="duo-empty">
          <p>{duo.finished[deck] ? (deck === "talk" && info ? (info.held ? "暫留的心語可以隨時放回。" : info.selected ? "這章聊完了，想聊時再選下一章。" : info.limit < 6 ? "目前開放的都聊完了，下一章再繼續。" : "心語都聊完了，收藏裡還能回味。") : deck === "intimacy" ? "這一類沒有可抽的牌，試試其他分類。" : deck !== "flirt" ? "這組卡片已完成。" : duo.flirtMode === "disclosure" ? "這個階段的問題都聊完了，可以切換到只互動。" : "這個階段沒有可抽的卡片，試試其他階段。") : busy ? "翻牌中…" : "準備好就翻牌。"}</p>
          {deck === "talk" && info && info.selected > 0 && info.selected < info.limit && duo.finished.talk &&
            <button className="duo-primary" disabled={busy} onClick={() => choosePool(String(info.selected+1))}>下一章 · {chapters[info.selected].name}</button>}
          {!duo.finished[deck] && <button className="duo-primary" disabled={busy} onClick={() => void send({ op: "duoDraw", deck, revision: String(duo.revisions[deck]) })}>翻開卡片</button>}
        </div>}
        <footer className="duo-card-footer">
          {(deck === "photo" || deck === "talk") && <button disabled={busy || !current} aria-pressed={favorite}
            onClick={() => current && toggleFavorite(current.id, !favorite)}><Bookmark size={17}/> {deck === "photo" ? "等等拍" : "值得再聊"}</button>}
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
    {zoom && <dialog className="duo-zoom" ref={zoomDialog} aria-label="照片插圖放大" onCancel={() => setZoom(null)}>
      <button aria-label="關閉放大" onClick={() => setZoom(null)}><X size={22}/></button>
      <DuoPhotoArt id={zoom.id} video={zoom.kind === "video"}/>
    </dialog>}
  </section>;
}
