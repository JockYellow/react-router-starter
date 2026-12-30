import { ChevronRight, Check, Navigation, X, MapPin, Map } from "lucide-react";
import { useState } from "react";
import { topicGroups, placeRegion, placeTopic } from "./place-topics";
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

const scenarios = [
  { label: "散步看風景", topics: ["自然・散步"] },
  { label: "歷史與建築", topics: ["古蹟・歷史建築", "藝文・文化場館"] },
  { label: "逛街逛市場", topics: ["老街・市場・商圈", "公共藝術・地景", "特色地標"] },
  { label: "找地方吃飯", topics: ["客家料理・米食", "異國料理", "市場小吃・麵食", "特色餐廳・合菜"] },
  { label: "喝茶吃甜點", topics: ["茶飲・甜點・伴手禮"] },
  { label: "吃早餐", topics: ["台式早點", "早午餐・西式早餐", "早餐・早午餐"] },
];

/** Browse the complete regional catalogue without changing the itinerary. */
export function RegionExplorer({region, places, plannedIds = [], open, close}: {
  region: string; places: Place[]; plannedIds?: string[]; open: (p: Place) => void; close: () => void;
}) {
  const [scenario, setScenario] = useState("");
  const [query, setQuery] = useState("");
  const regional = places.filter(p => p.status !== "排除" && placeRegion(p) === region && placeGroup(p) !== "essentials");
  const availableScenarios = scenarios.filter(s => regional.some(p => s.topics.includes(placeTopic(p))));
  const selected = availableScenarios.find(s => s.label === scenario);
  const visible = regional.filter(p => (!selected || selected.topics.includes(placeTopic(p))) &&
    (!query.trim() || (p.name + p.category + p.description).toLowerCase().includes(query.trim().toLowerCase())));
  const featured = visible.filter(p => placeGroup(p) === "sightseeing")
    .sort((a,b) => Number(plannedIds.includes(b.id)) - Number(plannedIds.includes(a.id)) ||
      ({S:0,A:1,B:2}[a.rank as "S"|"A"|"B"] ?? 3) - ({S:0,A:1,B:2}[b.rank as "S"|"A"|"B"] ?? 3) || Number(!!picture(b)) - Number(!!picture(a))).slice(0, 3);
  return <section className="tv2-area-places tv2-discovery" id="tea-area-places" aria-label={region + "地區探索"}>
    <div className="tv2-section-title"><h2>{region}探索</h2><button type="button" onClick={close}>收起</button></div>
    <div className="tv2-discovery-label">依情境探索</div>
    <div className="tv2-discovery-chips" role="group" aria-label="探索情境">
      <button type="button" aria-pressed={!selected} onClick={() => setScenario("")}>所有地點</button>
      {availableScenarios.map(s => <button type="button" key={s.label} aria-pressed={scenario === s.label}
        onClick={() => setScenario(s.label)}>{s.label}</button>)}
    </div>
    {featured.length > 0 && <section className="tv2-featured-places">
      <h4>{region}景點精選</h4>
      <div>{featured.map(p => {
        const img = photoSrc(picture(p));
        return <button type="button" key={p.id} onClick={() => open(p)}>
          {img && <img src={img} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e => {e.currentTarget.hidden = true;}}/>}
          <strong>{p.name}</strong><small>{plannedIds.includes(p.id) ? "已排入行程" : p.rank === "S" || p.rank === "A" ? "推薦景點 · " + placeTopic(p) : placeTopic(p)}{p.duration ? " · " + p.duration : ""}</small>
        </button>;
      })}</div>
    </section>}
    <h4>地點清單 · {visible.length} 個</h4>
    <input className="tv2-place-search" type="search" placeholder="搜尋此地區地點" aria-label="搜尋此地區地點"
      value={query} onChange={e => setQuery(e.target.value)}/>
    {topicGroups(visible).map(topic => <details className="tv2-topic" key={topic.label} open={query.trim() ? true : undefined}>
      <summary>{topic.label}<small>{topic.members.length} 個</small></summary>
      {topic.members.map(p => <div className="tv2-city-row" key={p.id}>
        <button type="button" onClick={() => open(p)}>{p.name} <ChevronRight size={16}/></button>
        <a href={placeMapUrl(p)} target="_blank" rel="noreferrer" aria-label={p.name + " Google 地圖"}><MapPin size={17}/></a>
      </div>)}
    </details>)}
    {!visible.length && <p>目前沒有符合的地點。</p>}
  </section>;
}

export function ExploreGroups({
  groups, choose, window: w,
}: {
  groups: ReturnType<typeof explorationGroups>;
  choose: (id: string, scope?: string[]) => void;
  window: ReturnType<typeof explorationWindow>;
}) {
  const [filter, setFilter] = useState<PlaceGroup>("sightseeing");
  const [region, setRegion] = useState("");
  const [scenario, setScenario] = useState("");
  const all = groups.flatMap(g => g.members.map(m => ({place: m.place, group: g})));
  const regions = [...new Set(all.map(m => placeRegion(m.place)))];
  const regionPlaces = all.filter(m => !region || placeRegion(m.place) === region);
  const availableScenarios = scenarios.filter(s => regionPlaces.some(m => s.topics.includes(placeTopic(m.place))));
  const selectedScenario = availableScenarios.find(s => s.label === scenario);
  const scoped = regionPlaces.filter(m => !selectedScenario || selectedScenario.topics.includes(placeTopic(m.place)));
  const counts = { sightseeing: 0, dining: 0, essentials: 0 };
  for (const item of scoped) counts[item.group.section]++;
  const active = counts[filter] > 0 ? filter : placeGroupOrder.find(group => counts[group] > 0) ?? "sightseeing";
  const members = groups.filter(g => g.section === active && scoped.some(m => m.group.id === g.id));
  const featured = region ? scoped.filter(m => m.group.section === "sightseeing").slice(0, 3) : [];
  function openGroup(id: string) {
    const scope = scoped.filter(m => m.group.id === id).map(m => m.place.id);
    choose(id, region || selectedScenario ? scope : undefined);
  }
  return <section className="tv2-meals tv2-discovery">
    <div className="tv2-when"><strong>想去哪裡走走？</strong></div>
    <p className="tv2-discovery-intro">先選地區或想做的事，也可以瀏覽所有候選。</p>
    <div className="tv2-discovery-label">依地區探索</div>
    <div className="tv2-discovery-chips" role="group" aria-label="探索地區">
      {["", ...regions].map(r => <button type="button" key={r} aria-pressed={region === r}
        onClick={() => {setRegion(r); setScenario("");}}>
        {r || "全部地區"} <small>{r ? all.filter(m => placeRegion(m.place) === r).length : all.length}</small>
      </button>)}
    </div>
    <div className="tv2-discovery-label">依情境探索</div>
    <div className="tv2-discovery-chips" role="group" aria-label="探索情境">
      <button type="button" aria-pressed={!selectedScenario} onClick={() => setScenario("")}>所有類型</button>
      {availableScenarios.map(s => <button type="button" key={s.label} aria-pressed={scenario === s.label}
        onClick={() => setScenario(s.label)}>{s.label}</button>)}
    </div>
    {featured.length > 0 && <section className="tv2-featured-places" aria-label={region + "景點精選"}>
      <h4>{region}景點精選</h4>
      <div>{featured.map(({place: p, group: g}) => {
        const img = photoSrc(picture(p));
        return <button type="button" key={p.id} onClick={() => choose(g.id, [p.id])}>
          {img && <img src={img} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e => {e.currentTarget.hidden = true;}}/>}
          <strong>{p.name}</strong><small>{placeTopic(p)}</small>
        </button>;
      })}</div>
    </section>}
    <details><summary>探索時段與估算方式</summary><small>
      {windowLabel(w)} · {w.available === null ? "時間待確認" : `約 ${w.available} 分可用`}。
      每站含 10 分鐘移動預留{w.reserve ? "，另預留 " + w.reserve + " 分鐘候車" : ""}。連假營業及實際交通待確認。
    </small></details>
    <PlaceTypeTabs counts={counts} active={active} choose={setFilter}/>
    <div className="tv2-place-section">
      <h4>{placeGroupLabels[active]}</h4>
      <div className="tv2-mealgroups tv2-explore-groups">
        {members.map(g => {
          const items = g.members.filter(m => scoped.some(x => x.place.id === m.place.id));
          const img = photoSrc(picture(items.find(m => picture(m.place))?.place));
          const fits = items.filter(m => m.rank === 0).length;
          return <button type="button" key={g.id} onClick={() => openGroup(g.id)}>
            {img && <img src={img} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e => {e.currentTarget.hidden = true;}}/>}
            <strong>{g.id}<ChevronRight size={16}/></strong>
            <small>{w.available === null ? items.length + " 個" : fits ? `${fits} 個適合現在去` : "看看其他安排"}</small>
          </button>;
        })}
      </div>
    </div>
    {!scoped.length && <p>目前沒有符合的候選地點。</p>}
  </section>;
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
