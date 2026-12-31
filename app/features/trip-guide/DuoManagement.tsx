import { useEffect, useState } from "react";
import { Camera, MessageCircle, Sparkles, Moon, Video, Heart } from "lucide-react";
import DuoPhotoArt from "./DuoPhotoArt";
import { DuoMoonArt } from "./DuoMoonArt";
import type { DuoCard, DuoDeck, DuoState } from "./duo-types";
import "./DuoManagement.css";
import DuoTextOverview from "./DuoTextOverview";

const decks: { id: DuoDeck; label: string; icon: typeof Camera }[] = [
  { id: "photo", label: "拾光", icon: Camera },
  { id: "talk", label: "心語", icon: MessageCircle },
  { id: "flirt", label: "悸動", icon: Sparkles },
  { id: "intimacy", label: "月夜", icon: Moon },
];

function CardIcon({ card }: { card: DuoCard }) {
  const Icon = card.kind === "video" ? Video : card.kind === "photo" ? Camera :
    card.kind === "talk" ? MessageCircle : card.kind === "intimacy" ? Moon :
    card.kind === "activity" ? Heart : Sparkles;
  return <Icon size={19} aria-hidden="true" />;
}

export default function DuoManagement({ owner }: { owner: boolean }) {
  const [duo, setDuo] = useState<DuoState | null>(null);
  const [deck, setDeck] = useState<DuoDeck>("photo");
  const [filter, setFilter] = useState<"all" | "removed">("all");
  const [selected, setSelected] = useState<DuoCard | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [view, setView] = useState<"gallery"|"text"|"allText">("text");

  useEffect(() => {
    if (!owner) return;
    let active = true;
    fetch("/api/trip-guide/duo", { cache: "no-store" }).then(async response => {
      const data = await response.json() as { duo?: DuoState; error?: string };
      if (!response.ok) throw new Error(data.error || "讀取失敗");
      if (active && data.duo) setDuo(data.duo);
    }).catch(() => { if (active) setError("無法載入卡片，請重新整理。"); });
    return () => { active = false; };
  }, [owner]);

  async function reset(restoreId?: string) {
    if (!duo || pending || !owner) return;
    setPending(true); setError("");
    try {
      const body = new FormData();
      body.set("op", restoreId ? "duoRestore" : "duoReset");
      if (restoreId) body.set("id", restoreId);
      body.set("deck", deck); body.set("revision", String(duo.revisions[deck]));
      const response = await fetch("/api/trip-guide/duo", { method: "POST", body });
      const data = await response.json() as { duo?: DuoState; error?: string };
      if (data.duo) setDuo(data.duo);
      if (!response.ok) throw new Error(data.error || "重置失敗");
      setConfirm(false);
      if (restoreId) setSelected(null);
    } catch (e) { setError(e instanceof Error ? e.message : "連線失敗，請再試一次。"); }
    finally { setPending(false); }
  }

  if (!owner) return null;
  const removed = new Set(duo?.removed[deck].map(card => card.id) ?? []);
  const cards = (duo?.allCards[deck] ?? []).filter(card => filter === "all" || removed.has(card.id));
  return <section className="duo-management">
    <h2>卡片管理</h2>
    <div className="dm-tabs" aria-label="檢視方式">{([["text","文字總覽"],["allText","全部牌組文字"],["gallery","卡面總覽"]] as const).map(([id,label])=><button key={id} aria-pressed={view===id} onClick={()=>{setView(id);setSelected(null);}}>{label}</button>)}</div>
    {view==="allText" && duo ? <DuoTextOverview key="all" cards={decks.flatMap(d=>duo.allCards[d.id])} removed={new Set(decks.flatMap(d=>duo.removed[d.id].map(c=>c.id)))} onUpdate={setDuo} pending={pending}/> : <>
    <div className="dm-tabs" aria-label="卡牌類別">{decks.map(({ id, label, icon: Icon }) =>
      <button key={id} aria-pressed={deck === id} onClick={() => { setDeck(id); setSelected(null); setConfirm(false); }}>
        <Icon size={16} aria-hidden="true" /> {label}
      </button>)}</div>
    {error && <p role="alert">{error}</p>}
    {!duo ? <p>{error ? "載入失敗" : "載入中…"}</p> : <>
      <p>完成 {duo.progress[deck]} / {duo.totals[deck]}　已除去 {removed.size}</p>
      <div className="dm-tabs" aria-label="篩選卡片">
        <button aria-pressed={filter === "all"} onClick={() => setFilter("all")}>全部</button>
        <button aria-pressed={filter === "removed"} onClick={() => setFilter("removed")}>已除去</button>
      </div>
      {confirm ? <div className="dm-confirm"><p>確定重置這組共享進度？已除去的卡片會保留。</p>
        <button disabled={pending} onClick={() => void reset()}>確認重置</button>{" "}
        <button disabled={pending} onClick={() => setConfirm(false)}>取消</button></div> :
        <button className="dm-reset" onClick={() => setConfirm(true)}>重置此組進度</button>}
      {view==="text" ? <DuoTextOverview key={deck+filter} cards={cards} removed={removed} onUpdate={setDuo} pending={pending}/> : <>
      {selected && <div className="dm-detail" role="region" aria-label="卡片詳情">
        <button onClick={() => setSelected(null)}>收合詳情</button>
        {selected.deck === "photo" && <DuoPhotoArt id={selected.id} video={selected.kind === "video"} />}
        {selected.deck === "intimacy" && <DuoMoonArt card={selected} />}
        <h3>{selected.title}</h3>{selected.subtitle && <small>{selected.subtitle}</small>}
        {selected.quote && <p>{selected.quote}</p>}
        <p>{selected.text}</p>
        {removed.has(selected.id) && <button disabled={pending} onClick={() => void reset(selected.id)}>恢復此卡</button>}
        {selected.depths?.map((q, i) => <p key={i}>{i + 1}. {q}</p>)}
      </div>}
      <div className="dm-grid">{cards.map(card => <button key={card.id} className="dm-card"
        aria-expanded={selected?.id === card.id} onClick={() => setSelected(selected?.id === card.id ? null : card)}>
        <div className="dm-thumbnail">{card.deck === "photo" ? <DuoPhotoArt id={card.id} video={card.kind === "video"}/> : card.deck === "intimacy" ? <DuoMoonArt card={card}/> : <CardIcon card={card}/>}</div>
        <span>{card.title}</span>{removed.has(card.id) && <small>已除去</small>}
      </button>)}</div>
      {!cards.length && <p>目前沒有符合的卡片。</p>}
      </>}
    </>}
    </>}
  </section>;
}
