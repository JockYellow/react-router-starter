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
                  ? `${g.members.length} 間可探索`
                  : g.fits.length
                  ? `${g.fits.length} 間適合這時去`
                  : "看看其他安排"}
              </small>
            </button>
          );
        })}
      </div>
      <small>
        {at === null
          ? "選一組看看，或先選預計到店時間。"
          : groups.some((g) => g.fits.length)
          ? "已優先顯示適合這時去的店。"
          : "這個時段可以看看其他安排。"}
        依週六營業時間估算，連假營業與排隊時間待確認。
      </small>
    </section>
  );
}
