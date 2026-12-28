import { ChevronRight, Check, Navigation, X } from "lucide-react";
import { picture } from "./breakfast-previews";
import { photoSrc } from "./photos";
import {
  windowLabel,
  type explorationWindow,
  type explorationGroups,
} from "./exploration";
import { navigation, type Place, type Visit } from "./types";

export function ExploreGroups({
  groups,
  choose,
  window: w,
}: {
  groups: ReturnType<typeof explorationGroups>;
  choose: (id: string) => void;
  window: ReturnType<typeof explorationWindow>;
}) {
  return (
    <section className="tv2-meals">
      <div className="tv2-when">
        <strong>想去哪裡走走？</strong>
      </div>
      <details>
        <summary>探索時段與估算方式</summary>
        <small>
          {windowLabel(w)} · {w.available === null ? "時間待確認" : `約 ${w.available} 分可用`}。
          每站含 10 分鐘移動預留
          {w.reserve ? "，另預留 " + w.reserve + " 分鐘候車" : ""}
          。連假營業及實際交通待確認。
        </small>
      </details>
      <div className="tv2-mealgroups tv2-explore-groups">
        {groups.map((g) => {
          const img = photoSrc(
            picture(g.members.find((m) => picture(m.place))?.place)
          );
          return (
            <button key={g.id} onClick={() => choose(g.id)}>
              {img && (
                <img
                  src={img}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={(e) => (e.currentTarget.hidden = true)}
                />
              )}
              <strong>
                {g.id}
                <ChevronRight size={16} />
              </strong>
              <small>
                {w.available === null
                  ? g.members.length + " 個"
                  : g.fits.length ? `${g.fits.length} 個適合現在去` : "看看其他安排"}
              </small>
            </button>
          );
        })}
      </div>
      {!groups.length && <p>已加入全部備選，可以完成目前的活動或結束探索。</p>}
    </section>
  );
}
export function VisitList({
  visits,
  places,
  busy,
  submit,
  open,
}: {
  visits: Visit[];
  places: Place[];
  busy: boolean;
  submit: (v: Record<string, string>) => void;
  open: (p: Place) => void;
}) {
  if (!visits.length) return null;
  return (
    <div className="tv2-visits">
      <strong>已加入的探索</strong>
      {visits.map((v) => {
        const p = places.find((p) => p.id === v.place_id);
        if (!p) return null;
        return (
          <div className="tv2-visit" key={v.place_id}>
            <button className="tv2-visit-name" onClick={() => open(p)}>
              {v.completed_at ? "✓ " : ""}
              {p.name}
            </button>
            {!v.completed_at && (
              <a
                aria-label={p.name + " 導航"}
                href={navigation(p, true)}
                target="_blank"
                rel="noreferrer"
              >
                <Navigation size={15} />
              </a>
            )}
            <button
              disabled={busy}
              aria-label={
                v.completed_at ? "取消完成 " + p.name : "完成 " + p.name
              }
              onClick={() =>
                submit({
                  op: "visitComplete",
                  id: v.slot_id,
                  place: v.place_id,
                  value: v.completed_at ? "0" : "1",
                })
              }
            >
              {v.completed_at ? "復原" : <Check size={18} />}
            </button>
            {!v.completed_at && (
              <button
                disabled={busy}
                aria-label={"移除 " + p.name}
                onClick={() =>
                  submit({
                    op: "visitRemove",
                    id: v.slot_id,
                    place: v.place_id,
                  })
                }
              >
                <X size={15} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
