import { assessCandidateTiming, type CandidateTiming, type DurationRange } from "./candidate-timing";

export type CandidateScheduleInput = CandidateTiming & {
  opening?: number;
  sessions?: number[];
};

// Optional opening and sessions are known constraints when supplied.
// Sessions are fixed start times. An empty session list has no available session.
export function analyzeCandidateSchedule(input: CandidateScheduleInput) {
  if (input.opening !== undefined && !Number.isFinite(input.opening)) throw new RangeError("Invalid opening");
  if (input.sessions?.some(t => !Number.isFinite(t))) throw new RangeError("Invalid session");
  const base = assessCandidateTiming(input);
  if (!base.arrival) return { ...base, start: null, end: null, latestLeave: null };
  const startAt = (arrival: number) => {
    const earliest = Math.max(arrival, input.opening ?? arrival);
    return input.sessions === undefined ? earliest : [...input.sessions].sort((a, b) => a - b).find(t => t >= earliest) ?? null;
  };
  const first = startAt(base.arrival.min);
  const last = startAt(base.arrival.max);
  const start = first === null || last === null ? null : { min: first, max: last };
  const latestLeave = input.nextFixed !== undefined && input.returnTrip && input.requiredActivity && input.preparation && input.buffer
    ? { min: input.nextFixed - input.returnTrip.max - input.requiredActivity.max - input.preparation.max - input.buffer.max,
        max: input.nextFixed - input.returnTrip.min - input.requiredActivity.min - input.preparation.min - input.buffer.min }
    : null;

  const end: DurationRange | null = start && input.wait && input.stay
    ? { min: start.min + input.wait.min + input.stay.min, max: start.max + input.wait.max + input.stay.max } : null;
  if (!end || !latestLeave || base.missing.length)
    return { ...base, fit: "資料不足" as const, start, end, finish: end, latestLeave, slack: null };
  const slack = { min: latestLeave.min - end.max, max: latestLeave.max - end.min };
  const fit = slack.max < 0 ? "明確衝突" as const : slack.min < 0 ? "可能衝突" as const
    : slack.min < 10 ? "偏緊" as const : slack.min < 30 ? "合適" as const : "充裕" as const;
  return { ...base, fit, start, end, latestLeave, slack, finish: end };
}


export function describeCandidateImpact(input: CandidateScheduleInput, nextName?: string) {
  const result = analyzeCandidateSchedule(input);
  const target = nextName || "下一個固定行程";
  const minutes = (n: number) => Math.ceil(n) + " 分鐘";
  if (result.fit === "資料不足") return "缺少交通或時間資料，目前無法確認是否來得及。";
  if (!result.slack) return "目前無法確認是否來得及。";
  if (result.fit === "明確衝突") return "即使採最短情境，仍可能比" + target + "所需時間晚 " + minutes(-result.slack.max) + "。";
  if (result.fit === "可能衝突") return "較長停留情境可能影響" + target + "，最多超出 " + minutes(-result.slack.min) + "。";
  if (result.fit === "偏緊") return "時間偏緊，建議縮短停留並留意" + target + "。";
  return "完成後至少還有 " + minutes(result.slack.min) + " 可自由安排。";
}
