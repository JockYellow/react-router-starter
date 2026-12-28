import type { Slot } from "./types";
import { clockLabel } from "./TimeImpact";

type Props = {
  slot: Slot;
  now: number | null;
  target: string;
  onTarget: (t: string) => void;
  busy?: boolean;
};

const outbound = [
  { leave: "10:50", arrive: "11:04" },
  { leave: "11:20", arrive: "約11:45", alternate: true },
  { leave: "11:50", arrive: "12:04" },
  { leave: "12:50", arrive: "13:04" },
  { leave: "13:50", arrive: "14:04" },
];
const inbound = [
  { leave: "13:45", arrive: "14:02" },
  { leave: "14:45", arrive: "15:02" },
  { leave: "15:45", arrive: "16:02" },
  { leave: "17:15", arrive: "17:32" },
];
const minutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const walk = 10;
const margin = 5;
const timetable =
  "https://www.taiwantrip.com.tw/Frontend/Route/Schedule?routeId=R0003";

export function getTransitTarget(slotId: string, target: string): string {
  const returning = slotId === "v4-d2-to-zhudong";
  const buses = returning ? inbound : outbound;
  return (
    buses.find((b) => b.leave === target)?.leave ??
    (returning ? "14:45" : "10:50")
  );
}

export default function TransitOptions({
  slot,
  now,
  target,
  onTarget,
  busy = false,
}: Props) {
  if (slot.id === "v4-d2-outbound" || slot.id === "v4-d2-return") {
    return (
      <section className="tv2-transit" aria-label="台鐵轉乘">
        <p>新竹 ↔ 竹東可先查台鐵內灣線，班次與轉乘時間待當日確認。</p>
        <a
          href="https://www.railway.gov.tw/tra-tip-web/tip/tip001/tip112/gobytime"
          target="_blank"
          rel="noreferrer"
        >
          查台鐵班次 ↗
        </a>
      </section>
    );
  }
  const returning = slot.id === "v4-d2-to-zhudong";
  const buses = returning ? inbound : outbound;
  const selected = getTransitTarget(slot.id, target);
  const next =
    now === null
      ? null
      : buses.find((b) => minutes(b.leave) >= now + walk + margin);
  const remaining = now === null ? null : minutes(selected) - now;
  return (
    <section className="tv2-transit" aria-label={slot.title + "交通選擇"}>
      <strong>{returning ? "北埔老街 → 竹東火車站" : "竹東 → 北埔老街"}</strong>
      {now !== null && (
        <p className="tv2-transit-next">
          {next
            ? "從 " +
              clockLabel(now) +
              " 起，假設步行 10 分鐘、候車預留 5 分鐘，下一班約 " +
              next.leave +
              "。"
            : "依目前時間與 15 分鐘預留，所列班次已無合適選項。"}
        </p>
      )}
      <div className="tv2-transit-options">
        <strong>選擇上車時間</strong>
        {buses.map((b) => (
          <button
            key={b.leave}
            disabled={busy}
            aria-pressed={selected === b.leave}
            onClick={() => onTarget(b.leave)}
          >
            {b.leave} → {b.arrive}
            {"alternate" in b && b.alternate ? " · 5627" : " · 5700"}
            {now !== null && minutes(b.leave) < now + walk + margin
              ? " · 可能來不及"
              : ""}
          </button>
        ))}
      </div>
      {remaining !== null && (
        <small>
          {remaining < walk + margin
            ? "所選班次距現在不足 15 分鐘預留。"
            : "距所選班次約 " + remaining + " 分鐘，已含步行與候車預留。"}
        </small>
      )}
      <small>
        站點時間為表定估計，假日北埔易塞車。步行時間為假設，請依位置調整並查看動態。
      </small>
      <small>
        5627 11:20 週末班次由竹東站發車，預估車程 25
        分鐘，請確認上車點與連假公告。
      </small>
      <a
        href="https://www.taiwanbus.tw/eBUSPage/json/TimeTableAPIByWeek.aspx?RouteId=5627"
        target="_blank"
        rel="noreferrer"
      >
        5627 班表 ↗
      </a>
      <a href={timetable} target="_blank" rel="noreferrer">
        官方班表與公車動態 ↗
      </a>
    </section>
  );
}
