import { ChevronRight, Check, Navigation, X, MapPin, Map } from "lucide-react";
import { useState } from "react";
import { topicGroups } from "./place-topics";
import { placeMapUrl } from "./map-links";
import { picture } from "./breakfast-previews";
import { photoSrc } from "./photos";
import {
  windowLabel,
  type explorationWindow,
  type explorationGroups,
} from "./exploration";
import { navigation, type Place, type Visit } from "./types";
import { placeGroup, placeGroupLabels, placeGroupOrder, type PlaceGroup } from "./place-group";

function PlaceTypeTabs({ counts, active, choose }: {
  counts: Record<PlaceGroup, number>; active: PlaceGroup; choose: (group: PlaceGroup) => void;
}) {
  return <div className="tv2-place-tabs" role="group" aria-label="候選類型">
    {placeGroupOrder.filter(group => counts[group] > 0).map(group => <button
      type="button" key={group} aria-pressed={active === group} onClick={() => choose(group)}>
      {placeGroupLabels[group]} <small>{counts[group]}</small>
    </button>)}
  </div>;
}

/** A simple checklist for city walks, backed by the same visit records as the picker. */
export function CityVisitChecklist({ slotId, places, visits, busy, readOnly=false, submit, open }: {
  slotId: string; places: Place[]; visits: Visit[]; busy: boolean;
  readOnly?: boolean;
  submit: (v: Record<string,string>) => void; open: (p: Place) => void;
}) {
  const [filter, setFilter] = useState<PlaceGroup>("sightseeing");
  const [query, setQuery] = useState("");
  const counts = { sightseeing: 0, dining: 0, essentials: 0 };
  for (const place of places) counts[placeGroup(place)]++;
  const active = counts[filter] > 0 ? filter : placeGroupOrder.find(group => counts[group] > 0) ?? "sightseeing";
  return <section className="tv2-city-checklist" aria-label="城市探索清單">
    <strong>城市探索清單</strong>
    <small>去過後勾選。點地圖圖示可在 Google Maps 查看地點。</small>
    <PlaceTypeTabs counts={counts} active={active} choose={setFilter}/>
    <input className="tv2-place-search" type="search" placeholder="找景點、餐廳或關鍵字" aria-label="搜尋候選地點" value={query} onChange={e=>setQuery(e.target.value)}/>
    {placeGroupOrder.filter(group => active === group).map(group => {
      const members = places.filter(p => placeGroup(p) === group && (!query.trim() || (p.name + p.category + p.description).toLowerCase().includes(query.trim().toLowerCase())));
      if (!members.length) return null;
      return <div key={group} className="tv2-place-section">
      {topicGroups(members).map(topic => <details className="tv2-topic" key={topic.label} open={query.trim() ? true : undefined}>
      <summary>{topic.label}<small>{topic.members.length} 個</small></summary>
      {topic.members.map(p => {
      const checked = !!visits.find(v => v.slot_id === slotId && v.place_id === p.id)?.completed_at;
      return <div className="tv2-city-row" key={p.id}>
        <label><input type="checkbox" checked={checked} disabled={busy || readOnly} onChange={() =>
          submit({ op: "visitCheck", id: slotId, place: p.id, value: checked ? "0" : "1" })
        }/><span>{p.name}</span></label>
        <button type="button" onClick={() => open(p)}>詳情</button>
        <a href={placeMapUrl(p)} target="_blank" rel="noreferrer" aria-label={p.name+" Google 地圖"}><MapPin size={17}/></a>
      </div>;
      })}
      </details>)}
      </div>;
    })}
    {!places.length && <small>目前沒有候選地點。</small>}
  </section>;
}

export function SlotMapLink({ url }: { url: string }) {
  if (!url) return null;
  return <a className="tv2-slot-map" href={url} target="_blank" rel="noreferrer"><Map size={17}/> 開啟此時段 Google 我的地圖</a>;
}

export function ExploreGroups({
  groups,
  choose,
  window: w,
}: {
  groups: ReturnType<typeof explorationGroups>;
  choose: (id: string) => void;
  window: ReturnType<typeof explorationWindow>;
}) {
  const [filter, setFilter] = useState<PlaceGroup>("sightseeing");
  const counts = { sightseeing: 0, dining: 0, essentials: 0 };
  for (const group of groups) counts[group.section] += group.members.length;
  const active = counts[filter] > 0 ? filter : placeGroupOrder.find(group => counts[group] > 0) ?? "sightseeing";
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
      <PlaceTypeTabs counts={counts} active={active} choose={setFilter}/>
      {placeGroupOrder.filter(section => active === section).map(section => {
        const members = groups.filter(g => g.section === section);
        if (!members.length) return null;
        return <div key={section} className="tv2-place-section">
        <h4>{placeGroupLabels[section]}</h4>
        <div className="tv2-mealgroups tv2-explore-groups">
        {members.map((g) => {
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
        </div>;
      })}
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
