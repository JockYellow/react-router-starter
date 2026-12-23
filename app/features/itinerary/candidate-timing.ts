export type DurationRange = { min: number; max: number };
export type CandidateFit = "充裕" | "合適" | "偏緊" | "可能衝突" | "明確衝突" | "資料不足";
export type CandidateTiming = {
  departure?: number;
  nextFixed?: number;
  outbound?: DurationRange;
  stay?: DurationRange;
  wait?: DurationRange;
  returnTrip?: DurationRange;
  requiredActivity?: DurationRange;
  preparation?: DurationRange;
  buffer?: DurationRange;
};

// Explicit zero ranges mean a component does not apply. Omitted values are unknown.
export function assessCandidateTiming(input: CandidateTiming) {
  const keys = ["outbound", "stay", "wait", "returnTrip", "requiredActivity", "preparation", "buffer"] as const;
  for (const key of keys) {
    const r = input[key];
    if (r && (!Number.isFinite(r.min) || !Number.isFinite(r.max) || r.min < 0 || r.max < r.min))
      throw new RangeError("Invalid duration range: " + key);
  }
  for (const time of [input.departure, input.nextFixed])
    if (time !== undefined && !Number.isFinite(time)) throw new RangeError("Invalid time");
  const missing: string[] = keys.filter(key => input[key] === undefined);
  if (input.departure === undefined) missing.push("departure");
  if (input.nextFixed === undefined) missing.push("nextFixed");
  const arrival = input.departure !== undefined && input.outbound
    ? { min: input.departure + input.outbound.min, max: input.departure + input.outbound.max } : null;
  if (missing.length) return { fit: "資料不足" as CandidateFit, missing, arrival, stay: input.stay ?? null, finish: null, slack: null };
  const total = keys.reduce((sum, key) => ({
    min: sum.min + input[key]!.min, max: sum.max + input[key]!.max
  }), { min: 0, max: 0 });
  const finish = { min: arrival!.min + input.wait!.min + input.stay!.min, max: arrival!.max + input.wait!.max + input.stay!.max };
  const slack = { min: input.nextFixed! - input.departure! - total.max, max: input.nextFixed! - input.departure! - total.min };
  // Classification thresholds are display heuristics, in minutes of worst-case slack.
  const fit: CandidateFit = slack.max < 0 ? "明確衝突" : slack.min < 0 ? "可能衝突"
    : slack.min < 10 ? "偏緊" : slack.min < 30 ? "合適" : "充裕";
  return { fit, missing, arrival, stay: input.stay ?? null, finish, slack };
}
