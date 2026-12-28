import { useState } from "react";
import type { Slot } from "./types";
import { clockLabel } from "./TimeImpact";
import {
  availableTransit,
  schedules,
  suggestedTransit,
  timeMinutes,
  transitPlan,
  transitBoardingReserve,
  type TransitOption,
} from "./transit-plan";
import fallback from "./transit-fallbacks.json";

function JourneyLegs({ option }: { option: TransitOption }) {
  const transfer =
    option.legs.length > 1
      ? timeMinutes(option.legs[1].departure) -
        timeMinutes(option.legs[0].arrival)
      : null;
  return (
    <div className="tv2-leg-list">
      {option.legs.map((leg, i) => (
        <div key={leg.line}>
          {i === 1 && transfer !== null && (
            <small className={transfer < 10 ? "tv2-transit-warning" : ""}>
              竹中轉車 · {transfer} 分鐘{transfer < 10 ? "，銜接偏緊" : ""}
            </small>
          )}
          <b>
            {leg.line}　{leg.departure} → {option.estimated ? "約 " : ""}
            {leg.arrival}
          </b>
          <small>
            {leg.from} → {leg.to}
          </small>
        </div>
      ))}
    </div>
  );
}
export function TransitOverview({
  slots,
  meta,
  open,
}: {
  slots: Slot[];
  meta: Record<string, string>;
  open: (s: Slot) => void;
}) {
  const plan = transitPlan(meta),
    rows = slots.filter((s) => s.day === 2 && s.id in schedules);
  return (
    <section className="tv2-transit-overview" aria-label="D2四段交通計畫">
      <strong>今天的交通接駁</strong>
      <small>點任一段可換班次，下一段會重新銜接。</small>
      {rows.map((s) => {
        const trip = plan[s.id];
        return (
          <button
            key={s.id}
            disabled={!!s.completed_at || !!s.skipped}
            onClick={() => open(s)}
          >
            <span>
              <b>
                {trip
                  ? trip.departure +
                    " → " +
                    (trip.estimated ? "約 " : "") +
                    trip.arrival
                  : "尚無可接班次"}
              </b>
              <small>{s.title}</small>
            </span>
            <span>
              {trip?.legs.map((l) => l.line).join(" → ") ?? "調整前段"}
              {s.completed_at ? " ✓" : " ›"}
            </span>
          </button>
        );
      })}
    </section>
  );
}
export default function TransitOptions({
  slot,
  now,
  meta,
  onTarget,
  busy = false,
}: {
  slot: Slot;
  now: number | null;
  meta: Record<string, string>;
  onTarget: (t: string) => void;
  busy?: boolean;
}) {
  const [all, setAll] = useState(false);
  const reserve = transitBoardingReserve(slot.id);
  const selected = transitPlan(meta)[slot.id],
    choices = availableTransit(slot.id, meta),
    suggested = suggestedTransit(slot.id, meta, now);
  const late =
    now !== null && selected && timeMinutes(selected.departure) < now + reserve;
  const relevant =
    now === null
      ? choices.filter((x) => !selected || x.departure >= selected.departure)
      : choices.filter(
          (x) =>
            x.id === selected?.id || timeMinutes(x.departure) >= now + reserve
        );
  const visible = all ? choices : relevant.slice(0, 4);
  const tight =
    selected &&
    ((slot.id === "d1-02" &&
      timeMinutes(selected.departure) - timeMinutes("13:21") < 15) ||
      (slot.id === "v4-d3-return" &&
        timeMinutes(selected.departure) - timeMinutes("19:53") < 10));
  const transferFromBus =
    slot.id === "v4-d2-return"
      ? transitPlan(meta)["v4-d2-to-zhudong"]
      : undefined;
  const transferGap =
    transferFromBus && selected
      ? timeMinutes(selected.departure) - timeMinutes(transferFromBus.arrival)
      : null;
  const earlierConnection = slot.id === "v4-d2-return" && selected && suggested &&
    timeMinutes(suggested.departure) < timeMinutes(selected.departure) && !late;
  const viaHsr =
    slot.id === "v4-d2-to-zhudong"
      ? fallback.viaHsr.find((x) => x.bus === selected?.departure)
      : null;
  return (
    <section className="tv2-transit" aria-label="交通班次選擇">
      <div className="tv2-transit-title">
        <strong>已排定的班次</strong>
        <small>{slot.day === 1 ? "1/1" : slot.day === 2 ? "1/2" : "1/3"}</small>
      </div>
      {selected ? (
        <JourneyLegs option={selected} />
      ) : (
        <p>前段抵達時間已無可銜接班次。請調整前段或改走備用路線。</p>
      )}
      {transferGap !== null && transferGap < 20 && (
        <p className="tv2-transit-warning">
          公車表定約 {transferFromBus?.arrival} 抵達竹東，至所選台鐵只有{" "}
          {transferGap} 分鐘。若公車延誤，改搭後續班次。
        </p>
      )}
      {tight && (
        <p className="tv2-transit-warning">
          此班與前段銜接時間偏短，建議改搭下一班。
        </p>
      )}
      {late && (
        <p className="tv2-transit-warning">
          依 {clockLabel(now!)} 現在時間，距發車不足 {reserve} 分鐘。
          {suggested
            ? "若尚未出發，可改搭下列班次。"
            : "所列班次已無可預留時間的班次。"}
        </p>
      )}
      {now !== null &&
        (late || !selected) &&
        suggested &&
        suggested.id !== selected?.id && (
          <button
            className="tv2-transit-recommend"
            disabled={busy}
            onClick={() => onTarget(suggested.id)}
          >
            改搭 {suggested.departure} → {suggested.estimated ? "約 " : ""}
            {suggested.arrival}（{suggested.legs.map((x) => x.line).join("、")}
            ）
          </button>
        )}
      {earlierConnection && suggested && (
        <button className="tv2-transit-recommend" disabled={busy} onClick={() => onTarget(suggested.id)}>
          較早可接班次 {suggested.departure} → {suggested.arrival}
        </button>
      )}
      <div className="tv2-transit-options">
        {visible.map((x) => (
          <button
            key={x.id}
            disabled={busy}
            aria-pressed={selected?.id === x.id}
            onClick={() => onTarget(x.id)}
          >
            <b>
              {x.departure} → {x.estimated ? "約 " : ""}
              {x.arrival}
            </b>
            <small>{x.legs.map((l) => l.line).join(" → ")}</small>
            {now !== null && timeMinutes(x.departure) < now + reserve && (
              <small>可能來不及</small>
            )}
          </button>
        ))}
      </div>
      {choices.length > visible.length && (
        <button onClick={() => setAll(true)}>
          顯示所有可接班次（{choices.length} 班）
        </button>
      )}
      {all && <button onClick={() => setAll(false)}>收起班次</button>}
      {slot.id === "v4-d2-outbound" && (
        <details>
          <summary>備用公車 5608</summary>
          <p>新竹站 → 竹東高中／東寧市場，非竹東火車站。實際下車時間依路況。</p>
          <p>
            {fallback.fromHsinchu
              .filter((x) => now === null || timeMinutes(x) >= now + 15)
              .slice(0, 10)
              .join("、")}
          </p>
          <a
            href="https://www.taiwanbus.tw/eBUSPage/json/TimeTableAPIByWeek.aspx?RouteId=5608&SearchDate=2027%2F01%2F02"
            target="_blank"
            rel="noreferrer"
          >
            5608 官方班次 ↗
          </a>
        </details>
      )}
      {viaHsr && viaHsr.train && (
        <details>
          <summary>備用回市區路線 · 不經竹東轉車</summary>
          <p>
            同班 5700 北埔老街 {viaHsr.bus} → 高鐵新竹站約 {viaHsr.hsr}
            ，步行通廊轉六家站。
          </p>
          <p>
            台鐵 {viaHsr.train.train} 次　{viaHsr.train.departure} →{" "}
            {viaHsr.train.arrival} 新竹。
          </p>
          <small>
            這是備用路線，主行程仍沿竹東返回；請依公車實際到站時間選擇。
          </small>
        </details>
      )}
      <small>
        列車為旅遊日期官方班次。公車到站時間為估算，5627 另以約 25
        分鐘估計；連假異動與延誤請留意。
      </small>
      <a
        href={selected?.source ?? schedules[slot.id]?.[0]?.source}
        target="_blank"
        rel="noreferrer"
      >
        班表來源 ↗
      </a>
    </section>
  );
}
