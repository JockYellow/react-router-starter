import { Clock3, ChevronRight } from "lucide-react";
import { clockLabel } from "./TimeImpact";
import {
  shortDuration,
  journeyTiming,
  journeyTargetText,
} from "./journey-clock";
import type { Slot, Role, Place, Visit } from "./types";
import { isExploration } from "./plan-v4";
import { explorationWindow } from "./exploration";

export default function JourneyClock({
  slots,
  meta,
  visits,
  places,
  role,
  now,
  preview,
  reset,
  open,
}: {
  slots: Slot[];
  meta: Record<string, string>;
  visits: Visit[];
  places: Place[];
  role: Role;
  now: number;
  preview: boolean;
  reset: () => void;
  open: (s: Slot) => void;
}) {
  const { current, upcoming, target, missed, fixedNext } = journeyTiming(
    slots,
    role,
    now
  );
  const deadline = target && journeyTargetText(target, now);
  const exploration =
    current && isExploration(current.slot.id)
      ? explorationWindow(
          current.slot,
          meta,
          now,
          visits.filter((v) => v.slot_id === current.slot.id),
          places
        )
      : null;
  return (
    <section
      className="tv2-journey-clock"
      aria-label="行程時間控制"
      data-mode={preview ? "preview" : "live"}
    >
      <div className="tv2-clock-head">
        <span>
          <Clock3 size={15} /> {preview ? "行前模擬" : "現在"}{" "}
          <b>{clockLabel(now)}</b>
        </span>
        {preview ? (
          <button onClick={reset}>結束模擬</button>
        ) : (
          <small>每分鐘更新</small>
        )}
      </div>
      {target && deadline ? (
        <button
          className={"tv2-clock-target" + (deadline.late ? " urgent" : "")}
          onClick={() => open(target.slot)}
        >
          <span>
            <b>
              {target.slot.start_time} {target.slot.title}
            </b>
            <small>
              {deadline.reserve
                ? deadline.late
                  ? "已到建議出發時間，請準備前往"
                  : "建議 " +
                    deadline.leave +
                    (target.slot.id === "v4-d2-return"
                      ? " 前到站（預留 "
                      : " 前出發（預留 ") +
                    deadline.reserve +
                    " 分）"
                : "距預定開始時間"}
            </small>
          </span>
          <strong>
            {deadline.remaining === 0
              ? "現在"
              : shortDuration(deadline.remaining)}
          </strong>
          <ChevronRight size={16} />
        </button>
      ) : (
        <div className="tv2-clock-target">
          <span>
            {upcoming
              ? "下一個預計行程 " +
                upcoming.slot.start_time +
                " " +
                upcoming.slot.title
              : "今日剩餘行程可自由安排"}
          </span>
        </div>
      )}
      {current && current.end !== undefined && (
        <button
          className="tv2-clock-current"
          onClick={() => open(current.slot)}
        >
          <span>目前時段 · {current.slot.title}</span>
          <b>
            {exploration?.available != null
              ? "可安排 " + shortDuration(exploration.available)
              : "剩 " + shortDuration(current.end - now)}
          </b>
        </button>
      )}
      {fixedNext && (
        <button
          className="tv2-clock-current"
          onClick={() => open(fixedNext.slot)}
        >
          <span>
            固定行程 · {fixedNext.slot.start_time} {fixedNext.slot.title}
          </span>
          <b>還有 {shortDuration(fixedNext.start - now)}</b>
        </button>
      )}
      {missed && (
        <button className="tv2-clock-missed" onClick={() => open(missed.slot)}>
          原定 {missed.slot.start_time} 班次已過，若尚未搭乘請改班次 ›
        </button>
      )}
    </section>
  );
}
