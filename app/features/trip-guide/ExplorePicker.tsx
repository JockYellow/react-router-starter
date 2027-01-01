import { ChevronRight, Check, Navigation, X, MapPin, Map } from "lucide-react";
import { useState } from "react";
import { rankPlaces, scenarioMatches, discoveryScenarios, suggestedWalk, nearLabel, type DiscoveryContext, type Recommendation } from "./recommendations";
import { clockLabel } from "./TimeImpact";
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
export function CityVisitChecklist({ slotId, places, visits, busy, readOnly=false, context, submit, open }: {
  slotId: string; places: Place[]; visits: Visit[]; busy: boolean;
  readOnly?: boolean;
  context?: DiscoveryContext;
  submit: (v: Record<string,string>) => void; open: (p: Place) => void;
}) {
  const [filter, setFilter] = useState<PlaceGroup>("sightseeing");
  const [query, setQuery] = useState("");
  const [scenario, setScenario] = useState("");
  const scoped = context ? places.filter(p=>matchesScenario(p,scenario,context)) : places;
  const counts = { sightseeing: 0, dining: 0, essentials: 0 };
  for (const place of scoped) counts[placeGroup(place)]++;
  const active = counts[filter] > 0 ? filter : placeGroupOrder.find(group => counts[group] > 0) ?? "sightseeing";
  return <section className="tv2-city-checklist" aria-label="城市探索清單">
    <strong>城市探索清單</strong>
    <small>去過後勾選。點地圖圖示可在 Google Maps 查看地點。</small>
    {context && <>
      <div className="tv2-discovery-chips" role="group" aria-label="探索情境"><button type="button" aria-pressed={!scenario} onClick={()=>setScenario("")}>所有類型</button>{scenarioLabels.map(label=><button type="button" key={label} aria-pressed={scenario===label} onClick={()=>setScenario(label)}>{label}</button>)}</div>
      <RecommendationPanel context={context} ranked={rankPlaces(scoped.filter(p => placeGroup(p) !== "essentials" && !visits.some(v => v.place_id === p.id && v.completed_at)), context)} open={open}/>
    </>}
    <PlaceTypeTabs counts={counts} active={active} choose={setFilter}/>
    <input className="tv2-place-search" type="search" placeholder="找景點、餐廳或關鍵字" aria-label="搜尋候選地點" value={query} onChange={e=>setQuery(e.target.value)}/>
    {placeGroupOrder.filter(group => active === group).map(group => {
      const members = scoped.filter(p => placeGroup(p) === group && (!query.trim() || (p.name + p.category + p.description + placeTopic(p)).toLowerCase().includes(query.trim().toLowerCase())));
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
    {!scoped.length && <small>目前沒有符合的候選地點。</small>}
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
  { label: "下午茶", topics: ["下午茶", "茶飲・甜點・伴手禮"] },
  { label: "吃早餐", topics: ["台式早點", "早午餐・西式早餐", "早餐・早午餐"] },
];

function RecommendationPanel({context, ranked, open, locate}: {
  context: DiscoveryContext; ranked: Recommendation[]; open: (p: Place) => void; locate?: () => void;
}) {
  const {next, available, active, slot} = context;
  const picks = ranked.filter(r => !r.reserved && !r.seen && !r.queued).slice(0,3);
  const first = picks[0];
  const route = suggestedWalk(ranked,context);
  const worth = ranked.filter(r=>r.recommended && !r.seen && !picks.includes(r)).sort((a,b)=>b.score-a.score).slice(0,3);
  const queued = ranked.filter(r=>r.queued);
  return <section className="tv2-recommendations" aria-label="景點精選與下一站建議">
    <div className="tv2-recommend-head"><h3>{active ? "現在怎麼走" : "這一區，值得先去"}</h3>
      <small>D{context.day}{slot ? " · " + slot.title : " · 自由安排"}</small></div>
    <div className="tv2-recommend-context"><strong>{available === null ? "可用空檔待確認" : `預估還可安排 ${available} 分鐘`}</strong>
      {locate && active && <button type="button" onClick={locate}>{context.origin ? "更新定位" : "用我的位置排序"}</button>}
      {next && <div className="tv2-recommend-anchor"><small>下一個重要行程</small><strong>{next.start_time} · {next.title}</strong>{context.nextPlace && <button type="button" onClick={()=>open(context.nextPlace!)}>查看地點 <ChevronRight size={15}/></button>}</div>}
      {context.past && <small>此時段已過，請先依目前行程安排。</small>}
      {!active && slot && context.start !== null && <small>以 {clockLabel(context.start)} 的行程空檔試算。</small>}
    </div>
    {queued.length>0 && <div className="tv2-recommend-anchor"><strong>已加入本段探索</strong>{queued.map(r=><button key={r.place.id} type="button" onClick={()=>open(r.place)}>{r.place.name} <ChevronRight size={15}/></button>)}</div>}
    {first && <div className="tv2-recommend-rows">{picks.map((r,i) => {
      const img=photoSrc(picture(r.place));
      return <button className="tv2-recommend-row" key={r.place.id} type="button" onClick={()=>open(r.place)}>
        {img && <img src={img} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.hidden=true;}}/>}
        <span className="tv2-recommend-copy"><small className="tv2-recommend-tag">{i===0 && r.rank<=1 ? (active ? "下一站建議" : "優先推薦") : i===0 ? "先確認再出發" : "其他值得看看"}{r.special ? " · 特別推薦" : ""}{r.liked===2 ? " · 兩人都喜歡" : r.liked===1 ? " · 有人想去" : ""}{r.planned ? " · 已排行程" : ""}</small>
          <strong>{r.place.name}</strong><span>{r.reason || placeTopic(r.place)}</span>
          <small>{r.status} · {r.place.duration || "停留待確認"}</small>
          <small>{nearLabel(r)} · {r.hours.text}</small></span><ChevronRight size={17}/>
      </button>;
    })}</div>}
    {!first && <p>目前沒有其他可推薦的地點，仍可瀏覽下方完整清單。</p>}
    {worth.length>0 && <div className="tv2-recommend-worth"><strong>精選景點，也值得留時間</strong>{worth.map(r=><button key={r.place.id} type="button" onClick={()=>open(r.place)}><span><strong>{r.special ? "特別推薦 · " : ""}{r.place.name}</strong><small>{r.reason}</small><small>{r.status}{r.reserved ? ` · ${r.reserved.start_time}` : ""}</small></span><ChevronRight size={16}/></button>)}</div>}
    {route.length>1 && <div className="tv2-recommend-route"><strong>建議順路走法</strong><div>{route.map((p,i)=><span key={p.id}>{i>0 && " → "}{p.name}</span>)}</div>
      <small>依已知地點位置、同區動線與停留時間粗估，出發前確認實際路線與營業狀況。</small>
      <a href={"https://www.google.com/maps/dir/"+route.map(p=>encodeURIComponent(p.lat!==null && p.lng!==null ? `${p.lat},${p.lng}` : `${p.name} ${p.address || p.area}`)).join("/")} target="_blank" rel="noreferrer">查看順路地圖 <MapPin size={15}/></a></div>}
    <small className="tv2-recommend-note">依預估停留、交通預留及兩人收藏／投票排序；連假營業與實際步行時間需現場確認。</small>
  </section>;
}

function matchesScenario(p: Place, label: string, context: DiscoveryContext) {
  if (label === "下午茶" && placeRegion(p) === "新竹市區") return placeTopic(p) === "下午茶";
  if (label === "吃早餐" && p.id === "d2-breakfast-basement") return true;
  const topic = scenarios.find(s=>s.label===label);
  return !label || (topic ? topic.topics.includes(placeTopic(p)) : scenarioMatches(p,label,context));
}
const scenarioLabels = [...discoveryScenarios, ...scenarios.map(s=>s.label)];

/** Browse the complete regional catalogue without changing the itinerary. */
export function RegionExplorer({region, places, context, open, close, locate}: {
  region: string; places: Place[]; context: DiscoveryContext; open: (p: Place) => void; close: () => void; locate: () => void;
}) {
  const [scenario, setScenario] = useState("");
  const [query, setQuery] = useState("");
  const regional = places.filter(p => p.status !== "排除" && placeRegion(p) === region && placeGroup(p) !== "essentials");
  const visible = regional.filter(p => matchesScenario(p,scenario,context) &&
    (!query.trim() || (p.name + p.category + p.description + placeTopic(p)).toLowerCase().includes(query.trim().toLowerCase())));
  const ranked=rankPlaces(visible,context);
  const highlights = scenario || query.trim() || context.active ? ranked : ranked.filter(r=>placeGroup(r.place)==="sightseeing");
  return <section className="tv2-area-places tv2-discovery" id="tea-area-places" aria-label={region + "地區探索"}>
    <div className="tv2-section-title"><h2>{region}探索</h2><button type="button" onClick={close}>收起</button></div>
    <div className="tv2-discovery-label">依情境探索</div>
    <div className="tv2-discovery-chips" role="group" aria-label="探索情境">
      <button type="button" aria-pressed={!scenario} onClick={() => setScenario("")}>所有地點</button>
      {scenarioLabels.map(label=><button type="button" key={label} aria-pressed={scenario===label} onClick={()=>setScenario(label)}>{label}</button>)}
    </div>
    <RecommendationPanel context={context} ranked={highlights} open={open} locate={locate}/>
    <h4>地點清單 · {visible.length} 個</h4>
    <input className="tv2-place-search" type="search" placeholder="搜尋此地區地點" aria-label="搜尋此地區地點"
      value={query} onChange={e => setQuery(e.target.value)}/>
    {topicGroups(ranked.map(r=>r.place)).map(topic => <details className="tv2-topic" key={topic.label} open={query.trim() || scenario === "下午茶" ? true : undefined}>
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
  groups, choose, window: w, context, open, locate,
}: {
  groups: ReturnType<typeof explorationGroups>;
  choose: (id: string, scope?: string[]) => void;
  window: ReturnType<typeof explorationWindow>;
  context: DiscoveryContext; open: (p: Place) => void; locate: () => void;
}) {
  const [filter, setFilter] = useState<PlaceGroup>("sightseeing");
  const [region, setRegion] = useState("");
  const [scenario, setScenario] = useState("");
  const all = groups.flatMap(g => g.members.map(m => ({place: m.place, group: g})));
  const regions = [...new Set(all.map(m => placeRegion(m.place)))];
  const regionPlaces = all.filter(m => !region || placeRegion(m.place) === region);
  const scoped = regionPlaces.filter(m => matchesScenario(m.place,scenario,context));
  const counts = { sightseeing: 0, dining: 0, essentials: 0 };
  for (const item of scoped) counts[item.group.section]++;
  const active = counts[filter] > 0 ? filter : placeGroupOrder.find(group => counts[group] > 0) ?? "sightseeing";
  const members = groups.filter(g => g.section === active && scoped.some(m => m.group.id === g.id));
  const featured = rankPlaces(scoped.filter(m=>m.group.section!=="essentials").map(m=>m.place),context);
  function openGroup(id: string) {
    const scope = scoped.filter(m => m.group.id === id).map(m => m.place.id);
    choose(id, region || scenario ? scope : undefined);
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
      <button type="button" aria-pressed={!scenario} onClick={() => setScenario("")}>所有類型</button>
      {scenarioLabels.map(label=><button type="button" key={label} aria-pressed={scenario===label} onClick={()=>setScenario(label)}>{label}</button>)}
    </div>
    <RecommendationPanel context={context} ranked={featured} open={p => {
      const found=scoped.find(m=>m.place.id===p.id);
      if(found) choose(found.group.id,[p.id]); else open(p);
    }} locate={locate}/>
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
          const fits = rankPlaces(items.map(m=>m.place),context).filter(m=>m.rank===0).length;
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
