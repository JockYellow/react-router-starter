import { ArrowRight, CalendarDays, Heart, Luggage, TrainFront } from "lucide-react";
import type { GuideData } from "./types";
import "./JourneyInvitation.css";

type Props = {
  data: GuideData;
  onWishes: () => void;
  onPreparation: () => void;
  wishesVisible: boolean;
  preparationVisible: boolean;
};

const days = [
  { date: "1/1 · 五", title: "初見新竹", description: "城裡散步、逛街與東門市場" },
  { date: "1/2 · 六", title: "竹東・北埔慢遊", description: "市場小吃、老街與古蹟巡禮" },
  { date: "1/3 · 日", title: "週日漫遊", description: "主日聚會、一起午餐與午後探索" },
];

export default function JourneyInvitation({ data, onWishes, onPreparation, wishesVisible, preparationVisible }: Props) {
  const transit = data.guestTransit ?? [];
  const wishDone = data.duo.todos.filter(item => item.done).length;
  const prepDone = data.checklist.filter(item => item.done).length;

  return <section className="journey-invitation" aria-label="同行旅人行前篇">
    <header className="ji-cover">
      <img className="ji-cover-photo" src="/trip-photos/jiang.jpg" alt="北埔姜阿新洋樓"/>
      <div className="ji-eyebrow">旅途手帖 · 行前篇</div>
      <h1>有些地方，想和妳一起去</h1>
      <p>有些事情，想和妳一起完成。還有一些，想留到那天再告訴妳。</p>
      <div className="ji-date"><CalendarDays size={17} aria-hidden="true"/> 2027.01.01 — 01.03 · 新竹</div>
    </header>
    <section className="ji-section">
      <h2><CalendarDays size={20} aria-hidden="true"/> 三日行程</h2>
      <div className="ji-days">{days.map((day, index) =>
        <article className="ji-day" key={day.date}>
          <span className="ji-day-number">DAY 0{index + 1}</span>
          <span className="ji-day-date">{day.date}</span>
          <strong>{day.title}</strong><span>{day.description}</span>
        </article>
      )}</div>
    </section>
    {!!transit.length && <section className="ji-section">
      <h2><TrainFront size={20} aria-hidden="true"/> 重要交通</h2>
      <p className="ji-muted">以下為目前選定或建議班次，出發前請再次確認。</p>
      <div className="ji-transit">{transit.map((trip, index) => <div key={index}>
        <span><small>DAY 0{trip.day} · {trip.title} · {trip.selected ? "已選班次" : "建議班次，尚未確認"}</small><strong>{trip.departure} → {trip.estimated ? "約 " : ""}{trip.arrival}</strong></span>
        <span className="ji-muted">{trip.legs.map(leg => `${leg.line} ${leg.from} → ${leg.to}`).join(" ／ ")}</span>
      </div>)}</div>
    </section>}
    {(wishesVisible || preparationVisible) && <section className="ji-section">
      <h2>出發前，一起準備</h2>
      <div className="ji-actions">
        {wishesVisible && <button type="button" onClick={onWishes}><Heart size={21} aria-hidden="true"/><span><strong>旅行心願</strong><small>已完成 {wishDone} / {data.duo.todos.length}</small></span><ArrowRight size={17} aria-hidden="true"/></button>}
        {preparationVisible && <button type="button" onClick={onPreparation}><Luggage size={21} aria-hidden="true"/><span><strong>行前準備</strong><small>已完成 {prepDone} / {data.checklist.length}</small></span><ArrowRight size={17} aria-hidden="true"/></button>}
      </div>
    </section>}
  </section>;
}
