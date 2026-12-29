import { useEffect, useState } from "react";
import DuoPhotoArt from "./DuoPhotoArt";
import { DuoMoonArt } from "./DuoMoonArt";
import type { DuoDeck, DuoState } from "./duo-types";

const decks: { id: DuoDeck; label: string }[] = [
  { id: "photo", label: "拾光" }, { id: "talk", label: "心語" },
  { id: "flirt", label: "悸動" }, { id: "intimacy", label: "月夜" },
];

export default function DuoManagement({ owner }: { owner: boolean }) {
  const [duo, setDuo] = useState<DuoState | null>(null);
  const [deck, setDeck] = useState<DuoDeck>("photo");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    let active = true;
    fetch("/api/trip-guide/duo", { cache: "no-store" }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "讀取失敗");
      if (active) setDuo(data.duo);
    }).catch(() => { if (active) setError("無法載入卡片，請重新整理。"); });
    return () => { active = false; };
  }, []);
  async function reset() {
    if (!duo || pending) return;
    setPending(true); setError("");
    try {
      const body = new FormData();
      body.set("op", "duoReset"); body.set("deck", deck); body.set("revision", String(duo.revisions[deck]));
      const response = await fetch("/api/trip-guide/duo", { method: "POST", body });
      const data = await response.json();
      if (data.duo) setDuo(data.duo);
      if (!response.ok) throw new Error(data.error || "重置失敗");
      setConfirm(false);
    } catch (e) { setError(e instanceof Error ? e.message : "連線失敗，請再試一次。"); }
    finally { setPending(false); }
  }
  return <section className="tg-card" style={{ margin: "16px 0" }}>
    <h2>卡片總覽</h2>
    <div className="tg-filters">{decks.map(item => <button key={item.id} aria-pressed={deck === item.id} onClick={() => { setDeck(item.id); setConfirm(false); }}>{item.label}</button>)}</div>
    {error && <p role="alert">{error}</p>}
    {!duo ? <p>載入中…</p> : <>
      <p>完成 {duo.progress[deck]} / {duo.totals[deck]}　已除去 {duo.removed[deck].length}</p>
      {owner && (confirm ? <div><p>確定重置這組卡片的共享進度？已除去的卡片會保留。</p>
        <button disabled={pending} onClick={() => void reset()}>確認重置</button> <button disabled={pending} onClick={() => setConfirm(false)}>取消</button></div> :
        <button disabled={pending} onClick={() => setConfirm(true)}>重置{decks.find(d => d.id === deck)?.label}進度</button>)}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginTop: 16 }}>
        {duo.allCards[deck].map(card => <article key={card.id} style={{ border: "1px solid #deded1", borderRadius: 14, padding: 12, background: "#fffdf6" }}>
          {deck === "photo" && <DuoPhotoArt id={card.id} video={card.kind === "video"}/>}
          {deck === "intimacy" && <DuoMoonArt card={card}/>}
          <h3>{card.title}</h3>{card.subtitle && <small>{card.subtitle}</small>}
          {card.quote && <p>{card.quote}</p>}
          {card.text && <p style={{ whiteSpace: "pre-line" }}>{card.text}</p>}
          {card.depths?.map((question, index) => <p key={index}>{index + 1}. {question}</p>)}
          {duo.removed[deck].some(item => item.id === card.id) && <small>已除去</small>}
        </article>)}
      </div>
    </>}
  </section>;
}
