import { useState } from "react";
import {
  analyzeCandidateSchedule,
  describeCandidateImpact,
} from "../itinerary/candidate-schedule";
import type { CandidateScheduleInput } from "../itinerary/candidate-schedule";
import { isLockedSlot, type Place, type Slot } from "./types";

export function clockMinutes(s: string): number | undefined {
  if (!/^\d\d:\d\d$/.test(s)) return undefined;
  const h = Number(s.slice(0, 2)),
    m = Number(s.slice(3));
  return h < 24 && m < 60 ? h * 60 + m : undefined;
}
export function clockLabel(n: number): string {
  const value = Math.round(n);
  const day = Math.floor(value / 1440);
  const minute = ((value % 1440) + 1440) % 1440;
  return (
    (day > 0 ? `+ ${day} 日 ` : day < 0 ? `前 ${-day} 日 ` : "") +
    `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(
      minute % 60
    ).padStart(2, "0")}`
  );
}
const rangeLabel = (r: { min: number; max: number }) =>
  clockLabel(r.min) + (r.min === r.max ? "" : "–" + clockLabel(r.max));
const range = (n: number | undefined | null) =>
  n == null || !Number.isFinite(n) || n < 0 ? undefined : { min: n, max: n };
const parse = (s: string) =>
  s.trim() !== "" &&
  Number.isFinite(Number(s)) &&
  Number(s) >= 0 &&
  Number(s) <= 1440
    ? Number(s)
    : undefined;

export function stayRange(
  place: Pick<Place, "duration" | "duration_min" | "duration_max">
) {
  if (place.duration_min != null || place.duration_max != null) {
    const { duration_min: min, duration_max: max } = place;
    return min != null && max != null && min >= 0 && max >= min
      ? { min, max }
      : undefined;
  }
  const match = /^約?\s*(\d+)(?:\s*[–~-]\s*(\d+))?\s*分鐘?$/.exec(
    place.duration.trim()
  );
  if (!match) return;
  const min = Number(match[1]),
    max = Number(match[2] ?? match[1]);
  return max >= min ? { min, max } : undefined;
}
export default function TimeImpact({
  place,
  slot,
  slots,
  now,
}: {
  place: Place;
  slot: Slot;
  slots: Slot[];
  now: number | null;
}) {
  const [outbound, setOutbound] = useState("");
  const [returnTrip, setReturn] = useState("");
  const [wait, setWait] = useState("");
  const [required, setRequired] = useState("");
  const [preparation, setPreparation] = useState("");
  const [buffer, setBuffer] = useState("");
  const [planned, setPlanned] = useState("");
  const departure =
    now ?? clockMinutes(planned) ?? clockMinutes(slot.start_time);
  const next = slots
    .filter(
      (s) =>
        s.id !== slot.id &&
        s.day === slot.day &&
        !s.skipped &&
        !s.completed_at &&
        isLockedSlot(s) &&
        clockMinutes(s.start_time) !== undefined &&
        (departure === undefined || clockMinutes(s.start_time)! >= departure)
    )
    .sort(
      (a, b) => clockMinutes(a.start_time)! - clockMinutes(b.start_time)!
    )[0];
  const stay = stayRange(place);
  const input: CandidateScheduleInput = {
    departure,
    nextFixed: next ? clockMinutes(next.start_time) : undefined,
    outbound: range(parse(outbound) ?? slot.travel_minutes),
    stay,
    wait: range(parse(wait) ?? place.waiting_minutes),
    returnTrip: range(parse(returnTrip) ?? next?.travel_minutes),
    requiredActivity: range(parse(required)),
    preparation: range(parse(preparation)),
    buffer: range(parse(buffer) ?? next?.buffer_minutes),
  };
  const result = analyzeCandidateSchedule(input);
  const critical =
    result.fit === "明確衝突" || result.fit === "可能衝突" || result.fit === "偏緊";
  // A deadline can be known even when the outbound journey is still unknown.
  const latest =
    input.nextFixed !== undefined && input.returnTrip && input.requiredActivity && input.preparation && input.buffer
      ? input.nextFixed - input.returnTrip.max - input.requiredActivity.max - input.preparation.max - input.buffer.max
      : undefined;
  return (
    <section className="tv2-impact" aria-label="行程影響">
      {critical && <p>{describeCandidateImpact(input, next?.title)}</p>}
      {critical && latest !== undefined && <p>建議最晚 {clockLabel(latest)} 離開</p>}
      <details>
        <summary>查看時間估算與調整</summary>
        <div className="tv2-impact-timeline">
        {departure !== undefined && <p>出發 {clockLabel(departure)}</p>}
        {result.arrival && <p>預計抵達 {rangeLabel(result.arrival)}</p>}
        {result.end && <p>預計離開 {rangeLabel(result.end)}</p>}
        {stay && (
          <p>
            停留 {stay.min === stay.max ? stay.min : `${stay.min}–${stay.max}`}{" "}
            分鐘
          </p>
        )}
        {next ? (
          <p>
            下個固定行程 {clockLabel(input.nextFixed!)} · {next.title}
          </p>
        ) : null}
        {latest !== undefined && <p>保守估計最晚離開 {clockLabel(latest)}</p>}
        {result.slack && (
          <p>
            {result.slack.min >= 0
              ? `剩餘 ${result.slack.min}–${result.slack.max} 分鐘`
              : describeCandidateImpact(input, next?.title)}
          </p>
        )}
        {!result.slack && next && <p>補上交通與預留時間，就能估算何時離開。</p>}
        </div>
        <div className="tv2-estimates">
          {now === null && (
            <label>
              預計出發時間
              <input
                type="time"
                value={planned}
                onChange={(e) => setPlanned(e.target.value)}
              />
            </label>
          )}
          {(
            [
              ["前往交通", outbound, setOutbound],
              ["到下一固定點交通", returnTrip, setReturn],
              ["等候", wait, setWait],
              ["中間必要活動", required, setRequired],
              ["準備", preparation, setPreparation],
              ["額外緩衝", buffer, setBuffer],
            ] as const
          )
            .filter((_, i) => next || i === 0 || i === 2)
            .map(([label, value, set]) => (
              <label key={label}>
                {label}（分鐘）
                <input
                  type="number"
                  min="0"
                  max="1440"
                  inputMode="numeric"
                  placeholder="未知"
                  value={value}
                  onChange={(e) => set(e.target.value)}
                />
              </label>
            ))}
        </div>
        <small>不適用填 0，空白使用已知資料或視為未知。</small>
      </details>
    </section>
  );
}
