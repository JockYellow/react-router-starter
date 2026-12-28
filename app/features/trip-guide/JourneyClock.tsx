import { Clock3, ChevronDown, ChevronRight, Leaf } from "lucide-react";
import { useState } from "react";
import { clockLabel } from "./TimeImpact";
import {
  boardingSlot,
  shortDuration,
  journeyTiming,
  journeyTargetText,
} from "./journey-clock";
import { isLockedSlot, type Slot, type Role, type Place, type Visit } from "./types";
import { isExploration } from "./plan-v4";
import { explorationWindow } from "./exploration";
import "../../styles/trip-guide-journey.css";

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
  const [showDetails, setShowDetails] = useState(false);
  const { current, upcoming, target, missed, fixedNext } = journeyTiming(
    slots,
    role,
    now
  );
  const deadline = target && journeyTargetText(target, now);
  const important = target && (boardingSlot(target.slot) || isLockedSlot(target.slot) || !!target.slot.is_required);
  const approaching = important && deadline && deadline.leaveIn <= 30;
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
  const limited = exploration?.available != null && exploration.available <= 20;
  const label = approaching
    ? deadline.leaveIn <= 0 ? "可以準備出發了" : "下一站快到了"
    : limited ? "這段適合輕鬆短停" : "按自己的步調走";
  const context = current?.slot ?? upcoming?.slot;
  const next = target?.slot.id !== current?.slot.id ? target?.slot : upcoming?.slot;
  const showMissedHere = missed && (missed.end ?? missed.start + 15) >= now ? missed : undefined;
  const jump = (slot: Slot) => {
    setShowDetails(false);
    open(slot);
  };
  return (
    <section
      className={"tv2-journey-clock tv2-journey-relaxed" + (approaching ? " approaching" : "")}
      aria-label="旅程狀態"
      data-mode={preview ? "preview" : "live"}
    >
      <div className="tv2-journey-status">
        <div className="tv2-journey-message">
          <span className="tv2-journey-eyebrow">
            {approaching ? <Clock3 size={14} /> : <Leaf size={14} />}
            {preview ? `行前模擬 · ${clockLabel(now)}` : current ? "正在旅途中" : "旅程狀態"}
          </span>
          <b>{context?.title ?? "今天的旅程"}</b>
          <small>{label}</small>
        </div>
        <div className="tv2-journey-controls">
          <button
            type="button"
            className="tv2-journey-toggle"
            aria-expanded={showDetails}
            onClick={() => setShowDetails((value) => !value)}
          >
            時間詳情 <ChevronDown size={16} />
          </button>
          {preview && !showDetails && <button className="tv2-journey-reset" onClick={reset}>結束模擬</button>}
        </div>
      </div>
      {approaching && target && deadline ? (
        <button className="tv2-journey-reminder" onClick={() => jump(target.slot)}>
          <span>
            <b>{target.slot.title}</b>
            <small>
              {deadline.reserve ? `建議 ${deadline.leave} 前${boardingSlot(target.slot) ? "到站或準備搭乘" : "出發"} · ` : ""}
              {target.slot.start_time} {boardingSlot(target.slot) ? "發車" : "開始"}
            </small>
          </span>
          <span className="tv2-journey-countdown">
            {deadline.remaining === 0 ? "現在" : `還有 ${shortDuration(deadline.remaining)}`} <ChevronRight size={14} />
          </span>
        </button>
      ) : next ? (
        <button className="tv2-journey-next" onClick={() => jump(next)}>
          下一站 · {next.title} <ChevronRight size={14} />
        </button>
      ) : null}
      {showMissedHere && !showDetails && (
        <button className="tv2-journey-next" onClick={() => jump(showMissedHere.slot)}>
          若尚未搭乘，可查看接續班次 <ChevronRight size={14} />
        </button>
      )}
      {showDetails && (
        <div className="tv2-journey-details">
          <div className="tv2-clock-head">
            <span><Clock3 size={15} /> {preview ? "行前模擬" : "現在"} <b>{clockLabel(now)}</b></span>
            {preview ? <button onClick={reset}>結束模擬</button> : <small>每分鐘更新</small>}
          </div>
          {target && deadline && (
            <button className="tv2-clock-target" onClick={() => jump(target.slot)}>
              <span>
                <b>{target.slot.start_time} {target.slot.title}</b>
                <small>{deadline.reserve ? `建議 ${deadline.leave} 前準備（預留 ${deadline.reserve} 分）` : "距預計開始"}</small>
              </span>
              <b>{shortDuration(deadline.remaining)}</b>
              <ChevronRight size={14} />
            </button>
          )}
          {current && current.end !== undefined && (
            <button className="tv2-clock-current" onClick={() => jump(current.slot)}>
              <span>目前 · {current.slot.title}</span>
              <b>{exploration?.available != null ? "可安排 " + shortDuration(exploration.available) : "剩 " + shortDuration(current.end - now)}</b>
            </button>
          )}
          {fixedNext && (
            <button className="tv2-clock-current" onClick={() => jump(fixedNext.slot)}>
              <span>固定行程 · {fixedNext.slot.start_time} {fixedNext.slot.title}</span>
              <b>還有 {shortDuration(fixedNext.start - now)}</b>
            </button>
          )}
          {missed && (
            <button className="tv2-clock-missed" onClick={() => jump(missed.slot)}>
              原訂 {missed.slot.start_time} 班次已過，若尚未搭乘請查看接續班次 ›
            </button>
          )}
        </div>
      )}
    </section>
  );
}
