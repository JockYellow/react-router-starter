import { ChevronRight, Clock3 } from "lucide-react";
import { picture } from "./breakfast-previews";
import { photoSrc } from "./photos";
import { clockLabel, clockMinutes } from "./TimeImpact";
import { mealNames, type Meal, type mealGroups } from "./meal-window";

type Props = {
  groups: ReturnType<typeof mealGroups>;
  now: number | null;
  at: number | null;
  onTime: (t: number | null) => void;
  choose: (group: Meal) => void;
};
export default function MealPicker({ groups, now, at, onTime, choose }: Props) {
  const quick =
    now === null
      ? [480, 600, 720]
      : [now, now + 15, now + 30].filter((t) => t < 1440);
  return (
    <section className="tv2-meals" aria-label="按到店時間挑選">
      <div className="tv2-when">
        <label htmlFor="meal-arrival">
          <Clock3 size={16} />
          預計到店
        </label>
        <input
          id="meal-arrival"
          type="time"
          value={at === null ? "" : clockLabel(at)}
          onChange={(e) => onTime(clockMinutes(e.target.value) ?? null)}
        />
      </div>
      <div className="tv2-presets">
        {quick.map((t) => (
          <button key={t} aria-pressed={at === t} onClick={() => onTime(t)}>
            {now === null
              ? clockLabel(t)
              : t === now
              ? "現在"
              : "+" + (t - now) + " 分"}
          </button>
        ))}
        <button aria-pressed={at === null} onClick={() => onTime(null)}>
          不限
        </button>
      </div>
      <div className="tv2-mealgroups">
        {groups.map((g) => {
          const top = g.members[0].place;
          const img = photoSrc(picture(top));
          return (
            <button key={g.id} onClick={() => choose(g.id)}>
              {img && (
                <img
                  key={img}
                  src={img}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={(e) => (e.currentTarget.hidden = true)}
                />
              )}
              <strong>
                {mealNames[g.id]}
                <ChevronRight size={16} />
              </strong>
              <small>
                {at === null
                  ? g.members.length + " 間"
                  : g.fits.length
                  ? g.fits.length + " / " + g.members.length + " 間合適"
                  : "0 間合適 · 看全部"}
              </small>
            </button>
          );
        })}
      </div>
      <small>
        {at === null
          ? "點選一組直接滑看，或先選到店時間。"
          : groups.some((g) => g.fits.length)
          ? "先看打烊前能吃完的店。"
          : "依表定時間，沒有能留足時間的店。"}
        依週六時段估算，連假營業與排隊時間待確認。
      </small>
    </section>
  );
}
