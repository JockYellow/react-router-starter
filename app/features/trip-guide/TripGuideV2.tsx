import { placeTopic, placeRegion, openingLines } from "./place-topics";
import { placeGroup } from "./place-group";
import TransitOptions, { TransitOverview } from "./TransitOptions";
import { adjustTransitSlots } from "./transit-plan";
import JourneyClock from "./JourneyClock";
import { CityVisitChecklist, ExploreGroups, RegionExplorer, SlotMapLink, VisitList } from "./ExplorePicker";
import { placeMapUrl, slotMapUrl } from "./map-links";
import {
  explorationWindow,
  explorationGroups,
} from "./exploration";
import {
  isExploration,
  isMine,
  lakeIds,
  transitIds,
} from "./plan-v4";
import MealPicker from "./MealPicker";
import { mealGroups, mealNames, mealWindow, type Meal } from "./meal-window";
import { breakfastPreview, picture } from "./breakfast-previews";
import { photoSrc, retryOriginal } from "./photos";
import {
  ChevronRight,
  ChevronLeft,
  Settings2,
  Heart,
  Navigation,
  Check,
  List,
  Layers,
  Images,
} from "lucide-react";
import { Landscape, BreakfastArt } from "./JournalArt";
import { useEffect, useRef, useState } from "react";
import {
  isLockedSlot,
  navigation,
  safeUrl,
  type GuideData,
  type Place,
  type Slot,
} from "./types";
import { distanceMetres, distanceLabel, useNearby } from "./nearby";
import { assessPlace, discoveryContext, rankPlaces, nearLabel } from "./recommendations";
import "../../styles/trip-guide-v2.css";
import TimeImpact, { clockLabel, stayRange } from "./TimeImpact";

type Props = {
  data: GuideData;
  busy: boolean;
  submit: (payload: Record<string, string>) => void;
  onManage: () => void;
};
const dates = ["2027-01-01", "2027-01-02", "2027-01-03"];
const names = ["1/1 五", "1/2 六", "1/3 日"];
const dayStories = [
  { title: "初見新竹", note: "城裡散步、逛街與東門市場" },
  { title: "竹東・北埔慢遊", note: "市場小吃、老街與古蹟巡禮" },
  { title: "週日漫遊", note: "主日聚會、一起午餐與午後探索" },
];
function currentDay(): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const date = ["year", "month", "day"]
    .map((k) => parts.find((p) => p.type === k)?.value)
    .join("-");
  return dates.indexOf(date) + 1;
}
function initialDay(): number {
  const day = currentDay();
  if (day) return day;
  try {
    const n = Number(localStorage.getItem("trip-v2-day"));
    if (n >= 1 && n <= 3) return n;
  } catch {}
  return 1;
}
function nowMinutes(): number {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Taipei",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(new Date())
    .split(":")
    .map(Number);
  return p[0] * 60 + p[1];
}
function minute(s: string): number {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
}
function fitLabel(rank: number, live: boolean): string {
  return [live ? "適合現在去" : "適合這段行程", "適合短暫停留", "時間待確認", "適合留到下次探索", "適合留到下次探索"][rank] || "時間待確認";
}
// Keep flexible stops in their surrounding part of the day, in itinerary order.
function dayParts(slots: Slot[]): { label: string; slots: Slot[] }[] {
  const parts = ["上午", "中午", "下午", "晚上"].map((label) => ({
    label,
    slots: [] as Slot[],
  }));
  let part = 0;
  for (const slot of slots) {
    if (/^\d{2}:\d{2}$/.test(slot.start_time || "")) {
      const n = minute(slot.start_time);
      const inferred = n < 11 * 60 ? 0 : n < 14 * 60 ? 1 : n < 18 * 60 ? 2 : 3;
      part = Math.max(part, inferred);
    } else if (slot.period) {
      const inferred = /晚上|晚間|夜/.test(slot.period) ? 3 : /下午/.test(slot.period) ? 2 : /中午/.test(slot.period) ? 1 : 0;
      part = Math.max(part, inferred);
    }
    parts[part].slots.push(slot);
  }
  return parts.filter((part) => part.slots.length);
}
function preferred(
  slots: Slot[],
  day: number,
  reference?: number | null
): string {
  const active = slots
    .filter((s) => s.day === day && !s.skipped && !s.completed_at)
    .sort(
      (a, b) =>
        (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
        a.start_time.localeCompare(b.start_time)
    );
  if (reference == null && currentDay() !== day) return "";
  const n = reference ?? nowMinutes();
  return (
    (
      active.find(
        (s) =>
          isLockedSlot(s) &&
          minute(s.start_time) >= n &&
          minute(s.start_time) - n <= 30
      ) ??
      (n <
      (minute(
        active.find((s) => s.id === "v4-d2-outbound")?.start_time ?? ""
      ) || 13 * 60)
        ? active.find(
            (s) =>
              s.id === "d2-breakfast-flex-v3" &&
              !s.start_time &&
              !s.selected_place_id &&
              !isLockedSlot(s)
          )
        : undefined) ??
      active.find((s) => minute(s.start_time) <= n && minute(s.end_time) > n) ??
      active.find((s) => !s.start_time || minute(s.start_time) >= n)
    )?.id ?? ""
  );
}
function searchPhotos(p: Place) {
  return (
    "https://www.google.com/search?tbm=isch&q=" +
    encodeURIComponent((p.area || "新竹") + " " + p.name)
  );
}
function PreviewLink({ place }: { place: Place }) {
  const preview = breakfastPreview(place);
  const source =
    safeUrl(place.source_url) ||
    safeUrl(place.photo_credit?.match(/https:\/\/[^\s]+/)?.[0] ?? "");
  return preview ? (
    <a
      className="tv2-preview-link"
      href={preview.url}
      target="_blank"
      rel="noreferrer"
    >
      圖文來源 · {preview.caption} ↗
    </a>
  ) : place.photo_credit && source ? (
    <a
      className="tv2-preview-link"
      href={source}
      target="_blank"
      rel="noreferrer"
    >
      照片來源 · {place.photo_credit.replace(/https:\/\/\S+/g, "").trim()} ↗
    </a>
  ) : null;
}
function Photo({
  place,
  open,
  variant,
}: {
  place: Place;
  open: () => void;
  variant: number;
}) {
  const [failed, setFailed] = useState(false);
  const url = photoSrc(picture(place));
  if (url && !failed)
    return (
      <>
        <button
          type="button"
          className="tv2-photo"
          onClick={open}
          aria-label={place.name + " 照片"}
        >
          <img
            src={url}
            alt={place.name}
            onError={(e) =>
              retryOriginal(e.currentTarget, picture(place), () =>
                setFailed(true)
              )
            }
            referrerPolicy="no-referrer"
          />
        </button>
        <PreviewLink place={place} />
      </>
    );
  if (breakfastPreview(place) || safeUrl(place.source_url))
    return (
      <div className="tv2-preview-failed">
        <a
          href={breakfastPreview(place)?.url ?? safeUrl(place.source_url)}
          target="_blank"
          rel="noreferrer"
        >
          {url ? "照片暫時無法載入" : "照片待補"}，開啟來源圖文 ↗
        </a>
        <button type="button" onClick={() => setFailed(false)}>
          重試
        </button>
      </div>
    );
  return (
    <div className="tv2-art">
      {/早餐|早午餐/.test(place.description + place.category + place.name) ? (
        <BreakfastArt variant={variant} />
      ) : (
        <Landscape day={place.day} />
      )}
      <small>示意插畫</small>
    </div>
  );
}
export default function TripGuideV2({ data, busy, submit, onManage }: Props) {
  const [day, setDay] = useState(1);
  const [expanded, setExpanded] = useState("");
  const [indices, setIndices] = useState<Record<string, number>>({});
  const [ready, setReady] = useState(false);
  const expandedByDay = useRef<Record<number, string>>({});
  const manualByDay = useRef<Record<number, boolean>>({});
  const scrollByDay = useRef<Record<number, number>>({});
  const [exploreDeck, setExploreDeck] = useState<string | null>(null);
  const [exploreScope, setExploreScope] = useState<string[] | null>(null);
  const [exploreFull, setExploreFull] = useState(false);
  const [arrival, setArrival] = useState<number | null | undefined>(undefined);
  const [deck, setDeck] = useState<{
    id: Meal;
    at: number | null;
    full: boolean;
  } | null>(null);
  const [list, setList] = useState(false);
  const [favorites, setFavorites] = useState(false);
  const [facets, setFacets] = useState<Record<string, { topic: string; region: string }>>({});
  const [detail, setDetail] = useState<Place | null>(null);
  const [area, setArea] = useState<string | null>(null);
  const [photoOnly, setPhotoOnly] = useState(false);
  const [more, setMore] = useState(false);
  const [tick, setTick] = useState(0);
  const [simulation, setSimulation] = useState<number | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [changing, setChanging] = useState("");
  const nearby = useNearby(true);
  const headerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const header = headerRef.current;
    if (!header || !window.ResizeObserver) return;
    const update = () =>
      header.parentElement?.style.setProperty(
        "--tv2-header-height",
        header.getBoundingClientRect().height + "px"
      );
    const observer = new ResizeObserver(update);
    observer.observe(header);
    update();
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const t = window.setInterval(() => setTick((v) => v + 1), 60000);
    const refresh = () => setTick((v) => v + 1);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(t);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => {
    const d = initialDay();
    setDay(d);
    setExpanded(
      preferred(
        adjustedSlots.filter((s) => isMine(s, data.role)),
        d
      )
    );
    try {
      setIndices(JSON.parse(sessionStorage.getItem("trip-v2-indices") || "{}"));
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem("trip-v2-day", String(day));
      sessionStorage.setItem("trip-v2-indices", JSON.stringify(indices));
    } catch {}
  }, [day, indices, ready]);
  const skipBeipu = data.meta.trip_v4_skip_beipu === "1";
  const lakeDone = data.slots.find(
    (s) => lakeIds.includes(s.id) && s.completed_at && !s.skipped
  );
  const adjustedSlots = adjustTransitSlots(data.slots, data.meta).filter(
    (s) =>
      !(skipBeipu && s.id === "v4-d2-beipu") &&
      !(lakeDone && lakeIds.includes(s.id) && s.id !== lakeDone.id)
  );
  const slots = adjustedSlots
    .filter((s) => s.day === day)
    .sort(
      (a, b) =>
        (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
        (a.start_time || "99:99").localeCompare(b.start_time || "99:99") ||
        a.id.localeCompare(b.id)
    );
  const slot = slots.find((s) => s.id === expanded);
  const reservedPlaces = new Set(
    slots.filter((s) => isLockedSlot(s) && s.booking_status && s.selected_place_id)
      .map((s) => s.selected_place_id)
  );
  const all = slot
    ? data.options
        .filter((o) => o.slot_id === slot.id)
        .sort((a, b) => a.position - b.position)
        .map((o) => data.places.find((p) => p.id === o.place_id))
        .filter((p): p is Place => !!p && p.status !== "排除" && (!isExploration(slot.id) || !reservedPlaces.has(p.id)))
    : [];
  const favorite = (id: string) =>
    !!data.reactions.find((r) => r.role === data.role && r.place_id === id)
      ?.favorite;
  const liveNow = ready && currentDay() === day ? nowMinutes() : null;
  const now = liveNow ?? simulation;
  const breakfast = expanded === "d2-breakfast-flex-v3" && all.length > 0;
  const at = arrival === undefined ? now : arrival;
  const groups = breakfast ? mealGroups(all, deck ? deck.at : at) : [];
  const group = groups.find((g) => g.id === deck?.id);
  const choosing = breakfast && !group;
  const full = !!deck?.full || !group?.fits.length;
  const exploration = !!slot && isExploration(slot.id);
  const cityChecklist = !!slot && ["v4-d1-city", "v4-d3-guest", "v4-d3-afternoon"].includes(slot.id);
  const visits = (data.visits ?? []).filter((v) => v.slot_id === slot?.id);
  const availablePlaces = all.filter(
    (p) => !visits.some((v) => v.place_id === p.id)
  );
  const exploreWindow =
    slot && exploration
      ? explorationWindow(slot, data.meta, now, visits, data.places)
      : null;
  const recommendationContext = discoveryContext(data, adjustedSlots, day, now, nearby.fix, undefined, slot);
  const activityGroups = exploration
    ? explorationGroups(
        availablePlaces,
        slot!.id,
        exploreWindow?.available ?? null
      )
    : [];
  const activity = activityGroups.find((g) => g.id === exploreDeck);
  const scopedMembers = activity?.members.filter(m => !exploreScope || exploreScope.includes(m.place.id)) ?? [];
  const rankedActivity = rankPlaces(scopedMembers.map(m=>m.place), recommendationContext);
  const scopedFits = scopedMembers.filter(m => rankedActivity.some(r=>r.place.id===m.place.id && r.rank===0));
  const activityPool = activity
    ? (exploreFull || !scopedFits.length
        ? scopedMembers
        : scopedFits
      ).map((m) => m.place).sort((a,b) => rankedActivity.findIndex(r=>r.place.id===a.id)-rankedActivity.findIndex(r=>r.place.id===b.id))
    : availablePlaces;
  const chooseActivity = exploration && !activity;
  const pool = exploration
    ? activityPool
    : group
    ? (full ? group.members : group.fits).map((m) => m.place)
    : all;
  const facetKey = [expanded, activity?.id ?? "", group?.id ?? ""].join("/");
  const topics = [...new Set(pool.map(placeTopic))];
  const regions = [...new Set(pool.map(placeRegion))];
  const savedFacet = facets[facetKey];
  const facet = { topic: topics.includes(savedFacet?.topic ?? "") ? savedFacet!.topic : "", region: regions.includes(savedFacet?.region ?? "") ? savedFacet!.region : "" };
  const filtered = pool.filter(p => (!facet.topic || placeTopic(p) === facet.topic) && (!facet.region || placeRegion(p) === facet.region));
  const places = favorites ? filtered.filter((p) => favorite(p.id)) : filtered;
  const cursor = [facetKey, deck?.at ?? "any", exploreFull, full, favorites, facet.topic, facet.region].join("/");
  const index = Math.min(indices[cursor] ?? 0, Math.max(0, places.length - 1));
  const place = places[index];
  const estimate = place && group && deck ? mealWindow(place, deck.at) : null;
  const activityEstimate =
    place && exploration
      ? assessPlace(place, recommendationContext)
      : null;
  function move(delta: number) {
    setIndices((old) => ({
      ...old,
      [cursor]: Math.max(0, Math.min(places.length - 1, index + delta)),
    }));
  }
  function openDeck(next: typeof deck) {
    manualByDay.current[day] = true;
    setDeck(next);
    setList(false);
    setFavorites(false);
    setMore(false);
    requestAnimationFrame(() =>
      document.querySelector(".tv2-picker")?.scrollIntoView({ block: "start" })
    );
  }
  function changeDay(d: number) {
    setExploreDeck(null);
    setExploreScope(null);
    setExploreFull(false);
    if (day === d) return;
    setSimulation(null);
    setDeck(null);
    setMore(false);
    setChanging("");
    expandedByDay.current[day] = expanded;
    scrollByDay.current[day] = window.scrollY;
    setDay(d);
    setExpanded(
      expandedByDay.current[d] ??
        preferred(
          adjustedSlots.filter((s) => isMine(s, data.role)),
          d
        )
    );
    setList(false);
    setFavorites(false);
    requestAnimationFrame(() =>
      window.scrollTo(0, scrollByDay.current[d] ?? 0)
    );
  }
  function showDetail(p: Place, photo = false) {
    setPhotoOnly(photo);
    setDetail(p);
  }
  useEffect(() => {
    if (
      choosing ||
      chooseActivity ||
      !expanded ||
      detail ||
      list ||
      !document.querySelector(".tv2-card")
    )
      return;
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        setIndices((old) => ({
          ...old,
          [cursor]: Math.max(
            0,
            Math.min(
              places.length - 1,
              index + (e.key === "ArrowRight" ? 1 : -1)
            )
          ),
        }));
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    cursor,
    index,
    choosing,
    chooseActivity,
    detail,
    list,
    places.length,
    changing,
    slot?.selected_place_id,
  ]);

  const current = slots.find(
    (s) =>
      now !== null &&
      isMine(s, data.role) &&
      !s.completed_at &&
      !s.skipped &&
      minute(s.start_time) <= now &&
      minute(s.end_time) > now
  );
  function toggle(s: Slot, force = false) {
    setExploreDeck(null);
    setExploreScope(null);
    setExploreFull(false);
    setDeck(null);
    manualByDay.current[day] = true;
    setExpanded(!force && expanded === s.id ? "" : s.id);
    setChanging("");
    setMore(false);
    setList(false);
    setFavorites(false);
    if (force)
      requestAnimationFrame(() =>
        document
          .getElementById("slot-" + s.id)
          ?.scrollIntoView({ block: "start", behavior: "smooth" })
      );
  }
  useEffect(() => {
    if (
      choosing ||
      chooseActivity ||
      !slot ||
      list ||
      (!exploration && slot.selected_place_id && changing !== slot.id)
    )
      return;
    for (const i of [index - 1, index + 1]) {
      const url = photoSrc(picture(places[i]));
      if (url) {
        const img = new Image();
        img.referrerPolicy = "no-referrer";
        img.src = url;
      }
    }
  }, [
    index,
    cursor,
    choosing,
    chooseActivity,
    list,
    changing,
    favorites,
    places.length,
  ]);
  useEffect(() => {
    if (expanded && data.slots.find((s) => s.id === expanded)?.completed_at) {
      manualByDay.current[day] = false;
      setExpanded(
        preferred(
          adjustedSlots.filter((s) => isMine(s, data.role)),
          day,
          now
        )
      );
    }
  }, [data.slots, expanded, day]);
  useEffect(() => {
    if (ready && !manualByDay.current[day])
      setExpanded(
        preferred(
          adjustedSlots.filter((s) => isMine(s, data.role)),
          day
        )
      );
  }, [tick, day, ready]);

  function simulate(t: number | null) {
    setSimulation(t);
    manualByDay.current[day] = false;
    setExpanded(
      preferred(
        adjustedSlots.filter((s) => isMine(s, data.role)),
        day,
        t
      )
    );
    setDeck(null);
    setExploreDeck(null);
    setExploreScope(null);
  }
  return (
    <main className={"tv2" + (now !== null ? " tv2-clock-active" : "")}>
      <header className="tv2-header" ref={headerRef}>
        <div className="tv2-top">
          <div>
            <small>HSINCHU　／　2027</small>
            <h1>茶間有你</h1>
          </div>
          <button onClick={onManage} aria-label="設定">
            <Settings2 size={21} />
          </button>
        </div>
        <nav className="tv2-days" aria-label="旅行日期">
          {names.map((n, i) => (
            <button
              key={n}
              aria-pressed={day === i + 1}
              onClick={() => changeDay(i + 1)}
            >
              <small>DAY 0{i + 1}</small>
              {n}
            </button>
          ))}
        </nav>
        {now !== null && (
          <JourneyClock
            slots={slots}
            role={data.role}
            meta={data.meta}
            visits={data.visits ?? []}
            places={data.places}
            now={now}
            preview={liveNow === null}
            reset={() => simulate(null)}
            open={(s) => toggle(s, true)}
          />
        )}
      </header>
      <section className="tv2-house-entry" aria-label="北埔姜阿新洋樓與地區探索">
        <h2 className="tv2-wood-plaque">新竹冬日漫遊</h2>
        <figure className="tv2-house-hero">
          <img src="/trip-photos/jiang.jpg" alt="北埔姜阿新洋樓" />
          <figcaption className="tv2-hero-caption">
            <span>姜阿新洋樓</span>
            <a href="/trip-photos/credits.txt" target="_blank" rel="noreferrer">來源 ↗</a>
          </figcaption>
        </figure>
        <nav className="tv2-area-corridor" aria-label="依地區探索">
          {["北埔", "竹東", "新竹市區"].map(region => {
            const active = area === region;
            return <button key={region} aria-expanded={active} aria-controls="tea-area-places"
              onClick={() => setArea(active ? null : region)}>
              <span>{region}</span><ChevronRight size={15} aria-hidden="true"/>
            </button>;
          })}
        </nav>
      </section>
      {area && <RegionExplorer key={area} region={area} places={data.places} context={discoveryContext(data, adjustedSlots, day, now, nearby.fix, area)} locate={nearby.refresh}
        open={p => showDetail(p)} close={() => setArea(null)}/>}
      <div className="tv2-day-intro">
        <h2>{dayStories[day - 1].title}</h2>
        <p>{dayStories[day - 1].note}</p>
      </div>
      {liveNow === null && (
        <details className="tv2-simulation-disclosure">
          <summary>行前時間試算 <span>預覽旅途中的提醒</span></summary>
          <div className="tv2-preview-time">
          <label>
            模擬時間{" "}
            <input
              type="time"
              value={simulation === null ? "" : clockLabel(simulation)}
              onChange={(e) =>
                simulate(e.target.value ? minute(e.target.value) : null)
              }
            />
          </label>
          {simulation === null && (
            <button
              onClick={() =>
                simulate(
                  day === 1 ? 14 * 60 + 30 : day === 2 ? 9 * 60 : 10 * 60 + 30
                )
              }
            >
              試算 {day === 1 ? "14:30" : day === 2 ? "09:00" : "10:30"}
            </button>
          )}
          </div>
        </details>
      )}
      {day === 2 && (
        <details className="tv2-transit-disclosure">
          <summary>交通接駁 <span>查看與調整班次</span></summary>
          <TransitOverview
          slots={slots}
          meta={data.meta}
          open={(s) => toggle(s, true)}
          />
        </details>
      )}
      <div className="tv2-heading">
        <h2>這一天的行程</h2>
        {now !== null && <small>{slots.filter((s) => s.completed_at).length} / {slots.length} 完成</small>}
      </div>
      {day === 2 && skipBeipu && (
        <div className="tv2-route-banner">
          北埔自由探索已暫略{" "}
          <button
            disabled={busy}
            onClick={() =>
              submit({ op: "beipuChoice", id: "v4-d2-zhudong", value: "0" })
            }
          >
            恢復北埔
          </button>
        </div>
      )}
      {day === 2 && lakeDone?.day === 1 && <small>青草湖已於 D1 完成。</small>}
      {day === 1 && lakeDone?.day === 2 && <small>青草湖已於 D2 完成。</small>}
      <section aria-label="每日行程" className="tv2-timeline">
        {dayParts(slots).map((part) => (
          <section className="tv2-day-part" key={part.label} aria-label={part.label}>
            <div className="tv2-part-heading"><h3>{part.label}</h3></div>
            {part.slots.map((s) => {
          const selected = data.places.find(
            (p) => p.id === s.selected_place_id
          );
          const count = data.options.filter(
            (o) =>
              o.slot_id === s.id &&
              (!isExploration(s.id) || !reservedPlaces.has(o.place_id)) &&
              data.places.some(
                (p) => p.id === o.place_id && p.status !== "排除"
              )
          ).length;
          const locked = isLockedSlot(s);
          const open = expanded === s.id && !s.skipped && !s.completed_at;
          const mine = isMine(s, data.role);
          const multi = isExploration(s.id);
          const city = ["v4-d1-city", "v4-d3-guest", "v4-d3-afternoon"].includes(s.id);
          const slotPlaces = data.options.filter(o => o.slot_id === s.id)
            .map(o => data.places.find(p => p.id === o.place_id))
            .filter((p): p is Place => !!p && p.status !== "排除");
          const mapPlaces = slotPlaces.length ? slotPlaces : selected ? [selected] : [];
          const transit = transitIds.includes(s.id);
          const picking =
            open &&
            mine &&
            !locked &&
            !transit &&
            (multi || !selected || changing === s.id);
          const slotVisits = (data.visits ?? []).filter(
            (v) => v.slot_id === s.id
          );
          const mode = multi
            ? "探索"
            : transit
            ? "交通"
            : locked
            ? "固定"
            : s.time_mode === "preferred"
            ? "預計"
            : "彈性";
          const state = s.completed_at
            ? "已完成"
            : s.skipped
            ? "已略過"
            : locked
            ? "固定"
            : s.time_mode === "preferred"
            ? "預計"
            : "彈性";
          return (
            <article
              key={s.id}
              id={"slot-" + s.id}
              className={
                "tv2-slot" +
                (locked ? " locked" : "") +
                (open ? " open" : "") +
                (current === s ? " current" : "")
              }
            >
              <button
                className="tv2-slot-head"
                aria-expanded={open}
                disabled={!!s.skipped || !!s.completed_at}
                onClick={() => toggle(s)}
              >
                <span className="tv2-stop">
                  <small>
                    {current === s ? "現在 · " : ""}
                    {s.skipped || s.completed_at ? state : mode}
                    {s.participant && s.participant !== "both"
                      ? " · " +
                        (s.participant === "owner" ? "管理旅人" : "同行旅人")
                      : ""}
                    {s.booking_status ? " · " + s.booking_status : ""}
                  </small>
                  <strong>
                    {s.id === "d2-01" &&
                    s.title === "早餐、取車" &&
                    slots.some((x) => x.id === "d2-breakfast-flex-v3")
                      ? "取車"
                      : s.title}
                  </strong>
                  {locked && s.start_time && !transit && (
                    <span className="tv2-fixed-time">{s.start_time} · 固定時間</span>
                  )}
                  {multi && slotVisits.length ? (
                    <span>
                      {slotVisits.filter((v) => v.completed_at).length}/
                      {slotVisits.length} 站完成 · 可繼續挑選
                    </span>
                  ) : selected && selected.name !== s.title ? (
                    <span>{selected.name}</span>
                  ) : !locked && !transit && !!count ? (
                    <span>挑選地點 · {count} 個選項</span>
                  ) : null}
                </span>
                {!open &&
                  selected &&
                  !transit &&
                  safeUrl(picture(selected)) && (
                    <img
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      alt=""
                      key={picture(selected)}
                      src={photoSrc(picture(selected))}
                      onError={(e) => {
                        const img = e.currentTarget;
                        retryOriginal(img, picture(selected), () => {
                          img.hidden = true;
                        });
                      }}
                    />
                  )}
                <ChevronRight size={18} />
              </button>
              {s.completed_at && multi && slotVisits.length > 0 && (
                <small className="tv2-done-visits">
                  {slotVisits.filter((v) => v.completed_at).length} /{" "}
                  {slotVisits.length} 站已完成
                </small>
              )}
              {s.completed_at && mine && (
                <button
                  disabled={busy}
                  onClick={() =>
                    submit({ op: "complete", id: s.id, value: "0" })
                  }
                >
                  取消完成
                </button>
              )}
              {open && !transit && (multi || count > 1 || (!locked && count > 0)) && <SlotMapLink url={slotMapUrl(data.meta, s.id, mapPlaces)} />}
              {open && !picking && (
                <div className="tv2-selected">
                  {city && !mine && <CityVisitChecklist slotId={s.id} places={slotPlaces} visits={slotVisits} busy={busy} readOnly submit={submit} open={(p) => showDetail(p)} />}
                  {s.start_time && !locked && !transit && (
                    <details className="tv2-time-detail">
                      <summary>時段參考</summary>
                      <small>{s.start_time}{s.end_time ? " – " + s.end_time : ""}</small>
                    </details>
                  )}
                  {transit && (
                    <TransitOptions
                      slot={s}
                      now={now}
                      meta={data.meta}
                      onTarget={(t) =>
                        submit({ op: "busChoice", id: s.id, value: t })
                      }
                      busy={busy || !mine}
                    />
                  )}
                  {selected && (
                    <>
                      {safeUrl(picture(selected)) && (
                        <Photo
                          key={picture(selected)}
                          place={selected}
                          variant={day}
                          open={() => showDetail(selected, true)}
                        />
                      )}
                      <div className="tv2-actions">
                        <a href={placeMapUrl(selected)} target="_blank" rel="noreferrer">Google 地圖 ↗</a>
                        <a
                          href={navigation(selected, day === 1)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Navigation size={15} />
                          導航
                        </a>
                        <button onClick={() => showDetail(selected)}>
                          詳情
                        </button>
                        {!locked && mine && !transit && (
                          <button
                            onClick={() => {
                              setDeck(null);
                              setChanging(s.id);
                            }}
                          >
                            改選地點
                          </button>
                        )}
                      </div>
                    </>
                  )}
                  {s.notes && !transit && <p>{s.notes}</p>}
                  {mine && (
                    <div className="tv2-tools">
                      <button
                        disabled={busy}
                        onClick={() =>
                          submit({ op: "complete", id: s.id, value: "1" })
                        }
                      >
                        <Check size={16} />
                        {transit ? "抵達，完成交通" : "已完成"}
                      </button>
                      {!locked && (
                        <>
                          <button
                            disabled={busy}
                            onClick={() =>
                              submit({ op: "select", id: s.id, choice: "skip" })
                            }
                          >
                            略過時段
                          </button>
                          <button
                            disabled={busy}
                            onClick={() =>
                              submit({ op: "clearSelection", id: s.id })
                            }
                          >
                            取消選定
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
              {picking && (
                <div className="tv2-picker">
                  {cityChecklist && <CityVisitChecklist slotId={s.id} places={all} visits={slotVisits} busy={busy} context={recommendationContext} submit={submit} open={(p) => showDetail(p)} />}
                  {multi && !cityChecklist && (
                    <VisitList
                      visits={slotVisits}
                      places={data.places}
                      busy={busy}
                      submit={submit}
                      open={(p) => showDetail(p)}
                    />
                  )}
                  {multi && s.notes && <small>{s.notes}</small>}
                  {s.id === "v4-d2-zhudong" && (
                    <div className="tv2-transit">
                      <strong>
                        {skipBeipu ? "北埔自由探索已暫略" : "北埔自由探索"}
                      </strong>
                      <button
                        disabled={busy}
                        onClick={() =>
                          submit({
                            op: "beipuChoice",
                            id: s.id,
                            value: skipBeipu ? "0" : "1",
                          })
                        }
                      >
                        {skipBeipu ? "恢復自由探索" : "暫略自由探索"}
                      </button>
                      {(
                        <button
                          onClick={() => {
                            const next = slots.find(
                              (x) => x.id === "v4-d2-to-beipu"
                            );
                            if (next) toggle(next, true);
                          }}
                        >
                          查看前往北埔班次
                        </button>
                      )}
                    </div>
                  )}
                  {s.id === "v4-d2-beipu" && (
                    <button
                      onClick={() => {
                        const next = slots.find(
                          (x) => x.id === "v4-d2-to-zhudong"
                        );
                        if (next) toggle(next, true);
                      }}
                    >
                      查看回程接駁 ›
                    </button>
                  )}
                  {cityChecklist ? null : chooseActivity && exploreWindow ? (
                    <ExploreGroups
                      groups={activityGroups}
                      window={exploreWindow}
                      context={recommendationContext} open={p=>showDetail(p)} locate={nearby.refresh}
                      choose={(id, scope) => {
                        manualByDay.current[day] = true;
                        setExploreScope(scope ?? null);
                        setExploreDeck(id);
                        setExploreFull(!!scope);
                        setList(false);
                        setFavorites(false);
                        requestAnimationFrame(() =>
                          document
                            .querySelector(".tv2-picker")
                            ?.scrollIntoView({ block: "start" })
                        );
                      }}
                    />
                  ) : choosing ? (
                    <>
                      <small>
                        可先用餐再前往竹東，若較晚出發可改搭較晚客運或留在竹東。
                      </small>
                      <MealPicker
                        groups={groups}
                        now={now}
                        at={at}
                        onTime={(t) => {
                          manualByDay.current[day] = true;
                          setArrival(t === now && t !== null ? undefined : t);
                        }}
                        choose={(id) => openDeck({ id, at, full: false })}
                      />
                      {selected && (
                        <button onClick={() => setChanging("")}>
                          返回已選地點
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      {activity && (
                        <div className="tv2-deck">
                          <button
                            onClick={() => {
                              setExploreDeck(null);
                              setExploreScope(null);
                              setList(false);
                              setFavorites(false);
                            }}
                          >
                            <ChevronLeft size={16} />
                            返回分類
                          </button>
                          <strong>{activity.id}</strong>
                          {scopedFits.length > 0 &&
                            scopedFits.length < scopedMembers.length && (
                              <button onClick={() => setExploreFull((v) => !v)}>
                                {exploreFull
                                  ? "只看合適"
                                  : "看全部 " + scopedMembers.length}
                              </button>
                            )}
                        </div>
                      )}
                      {activity && !scopedFits.length && (
                        <small>以下保留所有選項，請確認時間與營業狀況。</small>
                      )}
                      {group && deck && (
                        <div className="tv2-deck">
                          <button onClick={() => openDeck(null)}>
                            <ChevronLeft size={16} />
                            換組／時間
                          </button>
                          <strong>
                            {mealNames[group.id]}
                            {deck.at !== null
                              ? " · " + clockLabel(deck.at) + " 到店"
                              : ""}
                          </strong>
                          {group.fits.length > 0 &&
                            group.fits.length < group.members.length && (
                              <button
                                onClick={() =>
                                  openDeck({ ...deck, full: !full })
                                }
                              >
                                {full
                                  ? "只看合適"
                                  : "看全部 " + group.members.length}
                              </button>
                            )}
                        </div>
                      )}
                      {group &&
                        deck &&
                        deck.at !== null &&
                        !group.fits.length && (
                          <small>
                            這組沒有確定能留足時間的店，以下列出整組供參考。
                          </small>
                        )}

                      <div className="tv2-tools">
                        <button onClick={() => setList(!list)}>
                          {list ? <Layers size={16} /> : <List size={16} />}
                          {list ? "卡片瀏覽" : "精簡列表"}
                        </button>
                        <button
                          aria-pressed={favorites}
                          onClick={() => {
                            setFavorites(!favorites);
                            if (!group)
                              setIndices((v) => ({ ...v, [cursor]: 0 }));
                          }}
                        >
                          <Heart size={15} />
                          已收藏
                        </button>
                        {selected && (
                          <button onClick={() => setChanging("")}>返回</button>
                        )}
                      </div>
                      {pool.length > 3 && (topics.length > 1 || regions.length > 1) && <div className="tv2-facets">
                        {topics.length > 1 && <label>類型 <select value={facet.topic} onChange={e=>setFacets(old=>({...old,[facetKey]:{...facet,topic:e.target.value}}))}>
                          <option value="">全部類型</option>{topics.map(t=><option key={t} value={t}>{t}</option>)}
                        </select></label>}
                        {regions.length > 1 && <label>區域 <select value={facet.region} onChange={e=>setFacets(old=>({...old,[facetKey]:{...facet,region:e.target.value}}))}>
                          <option value="">全部區域</option>{regions.map(t=><option key={t} value={t}>{t}</option>)}
                        </select></label>}
                        <small>{places.length} 個選項</small>
                      </div>}
                      {list ? (
                        <div className="tv2-list">
                          {places.map((p, i) => (
                            <div className="tv2-candidate-row" key={p.id}>
                            <button
                              onClick={() => {
                                setIndices((v) => ({ ...v, [cursor]: i }));
                                setList(false);
                              }}
                            >
                              {p.name}{" "}
                              {group && deck && (
                                <small>{mealWindow(p, deck.at).hours}</small>
                              )}{" "}
                              ›
                            </button>
                            <a href={placeMapUrl(p)} target="_blank" rel="noreferrer" aria-label={p.name+" Google 地圖"}>地圖 ↗</a>
                            </div>
                          ))}
                        </div>
                      ) : place ? (
                        <>
                          <div
                            className="tv2-card"
                            key={place.id}
                            onTouchStart={(e) => {
                              const t = e.touches[0];
                              touch.current = { x: t.clientX, y: t.clientY };
                            }}
                            onTouchCancel={() => (touch.current = null)}
                            onTouchEnd={(e) => {
                              if (touch.current) {
                                const t = e.changedTouches[0],
                                  dx = t.clientX - touch.current.x;
                                if (
                                  Math.abs(dx) > 50 &&
                                  Math.abs(dx) >
                                    Math.abs(t.clientY - touch.current.y) * 1.3
                                )
                                  move(dx < 0 ? 1 : -1);
                              }
                              touch.current = null;
                            }}
                          >
                            <Photo
                              key={picture(place)}
                              place={place}
                              variant={index}
                              open={() => showDetail(place, true)}
                            />
                            <button
                              className="tv2-heart"
                              aria-label="收藏"
                              disabled={busy}
                              aria-pressed={favorite(place.id)}
                              onClick={() =>
                                submit({
                                  op: "reaction",
                                  id: place.id,
                                  field: "favorite",
                                  value: favorite(place.id) ? "0" : "1",
                                })
                              }
                            >
                              <Heart
                                size={20}
                                fill={
                                  favorite(place.id) ? "currentColor" : "none"
                                }
                              />
                            </button>
                            <div className="tv2-card-body">
                              <small>
                                {[place.area, place.category, place.price]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </small>
                              <h3>{place.name}</h3>
                              {activityEstimate && (
                                <div
                                  className={
                                    "tv2-hours" +
                                    (activityEstimate.rank ? " caution" : "")
                                  }
                                >
                                  <strong>{activityEstimate.status}</strong>
                                  <details>
                                    <summary>時間參考</summary>
                                    <span>{activityEstimate.hours.text}</span>
                                    <span>{place.duration || "停留時間待確認"} · {nearLabel(activityEstimate)}</span>
                                  </details>
                                </div>
                              )}
                              {estimate && (
                                <div
                                  className={
                                    "tv2-hours" +
                                    (estimate.rank ? " caution" : "")
                                  }
                                >
                                  <strong>{estimate.rank === 3 ? "稍晚再去" : fitLabel(estimate.rank, deck?.at != null)}</strong>
                                  <details><summary>營業時間參考</summary>
                                    {estimate.hours && <span>週六參考 {estimate.hours}</span>}
                                    {estimate.label && <span>{estimate.label}</span>}
                                  </details>
                                </div>
                              )}
                              <p>
                                {place.description.replace(
                                  /^早午?餐備選：\s*/,
                                  ""
                                )}
                              </p>
                              {place.duration && !stayRange(place) && (
                                <small>停留 {place.duration}</small>
                              )}
                              {distanceMetres(nearby.fix, place) !== null && (
                                <small>
                                  　直線距離{" "}
                                  {distanceLabel(
                                    distanceMetres(nearby.fix, place)!
                                  )}
                                </small>
                              )}
                              {!exploration &&
                                (!estimate || deck?.at === null) && (
                                  <TimeImpact
                                    place={place}
                                    slot={s}
                                    slots={slots.filter((x) =>
                                      isMine(x, data.role)
                                    )}
                                    now={now}
                                  />
                                )}
                              <div className="tv2-actions">
                                <a href={placeMapUrl(place)} target="_blank" rel="noreferrer">Google 地圖 ↗</a>
                                <button onClick={() => showDetail(place)}>
                                  查看詳情
                                </button>
                                <a
                                  href={searchPhotos(place)}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <Images size={16} />
                                  搜照片
                                </a>
                                <a
                                  href={navigation(place, day === 1 || multi)}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <Navigation size={15} />
                                  導航
                                </a>
                              </div>
                            </div>
                          </div>
                          <div className="tv2-counter">
                            <button
                              disabled={index === 0}
                              onClick={() => move(-1)}
                              aria-label="上一張"
                            >
                              <ChevronLeft />
                            </button>
                            <button
                              className="tv2-primary"
                              disabled={busy}
                              onClick={() => {
                                submit(
                                  multi
                                    ? {
                                        op: "visitAdd",
                                        id: s.id,
                                        place: place.id,
                                      }
                                    : {
                                        op: "select",
                                        id: s.id,
                                        choice: place.id,
                                      }
                                );
                                if (multi) { setExploreDeck(null); setExploreScope(null); }
                                setChanging("");
                                setDeck(null);
                              }}
                            >
                              {multi ? "加入探索" : "就去這間"}
                            </button>
                            <button
                              disabled={index >= places.length - 1}
                              onClick={() => move(1)}
                              aria-label="下一張"
                            >
                              <ChevronRight />
                            </button>
                          </div>
                          <small className="tv2-count" aria-live="polite">
                            左右滑動　{index + 1} / {places.length}
                          </small>
                        </>
                      ) : (
                        <p>
                          {favorites
                            ? "這組還沒有收藏，點「已收藏」可回到整組。"
                            : "此時段尚無符合條件的候選。"}
                        </p>
                      )}
                    </>
                  )}
                  <div className="tv2-tools">
                    <button
                      disabled={busy}
                      onClick={() =>
                        submit({ op: "select", id: s.id, choice: "skip" })
                      }
                    >
                      略過時段
                    </button>
                    <button
                      disabled={busy}
                      onClick={() =>
                        submit({ op: "complete", id: s.id, value: "1" })
                      }
                    >
                      {multi ? "結束探索" : "已完成"}
                    </button>
                    {selected && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          submit({ op: "clearSelection", id: s.id })
                        }
                      >
                        取消選定
                      </button>
                    )}
                    {!multi && (
                      <button onClick={() => setMore(!more)}>更多備選</button>
                    )}
                  </div>
                  {more && (
                    <div className="tv2-list">
                      <p>從其他地點加入此時段</p>
                      {data.places
                        .filter(
                          (p) =>
                            p.status !== "排除" &&
                            !/WeMo|換電|機車|Gogoro/i.test(
                              p.name + " " + p.category
                            ) &&
                            !all.some((x) => x.id === p.id) &&
                            (p.day === day || p.day === 0)
                        )
                        .map((p) => (
                          <div className="tv2-candidate-row" key={p.id}>
                          <button
                            disabled={busy}
                            onClick={() => {
                              submit({
                                op: "addOption",
                                id: s.id,
                                place: p.id,
                                select: "1",
                              });
                              setMore(false);
                            }}
                          >
                            {p.name} · 加入並選定
                          </button>
                          <a href={placeMapUrl(p)} target="_blank" rel="noreferrer" aria-label={p.name+" Google 地圖"}>地圖 ↗</a>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}
              {!!s.skipped && mine && !isLockedSlot(s) && (
                <button
                  disabled={busy}
                  onClick={() =>
                    submit({ op: "select", id: s.id, choice: "restore" })
                  }
                >
                  恢復時段
                </button>
              )}
            </article>
          );
            })}
          </section>
        ))}
      </section>
      {detail && (
        <div className="tv2-overlay" onClick={() => setDetail(null)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label={detail.name}
            className="tv2-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <button className="tv2-close" onClick={() => setDetail(null)}>
              關閉
            </button>
            {photoOnly && safeUrl(picture(detail)) ? (
              <img
                className="tv2-large-photo"
                src={photoSrc(picture(detail))}
                alt={detail.name}
                referrerPolicy="no-referrer"
                onError={(e) =>
                  retryOriginal(e.currentTarget, picture(detail), () =>
                    setPhotoOnly(false)
                  )
                }
              />
            ) : (
              <>
                <h2>{detail.name}</h2>
                {(safeUrl(picture(detail)) || safeUrl(detail.source_url)) && (
                  <Photo
                    key={picture(detail)}
                    place={detail}
                    variant={day}
                    open={() => showDetail(detail, true)}
                  />
                )}
                <a href={searchPhotos(detail)} target="_blank" rel="noreferrer">
                  搜尋實景照片
                </a>
                <section className="tv2-detail-info"><small>{placeRegion(detail)} · {placeTopic(detail)}</small><h3>背景與特色</h3><p>{detail.description}</p></section>
                <section className="tv2-detail-info"><h3>實用資訊</h3><p>{detail.address}</p><p>{[detail.price, detail.duration].filter(Boolean).join(" · ")}</p>
                  {openingLines(detail).length > 0 && <details><summary>常態開放／營業時間（連假依公告）</summary>{openingLines(detail).map(h=><small key={h}>{h}</small>)}</details>}
                  {detail.notes && <p>{detail.notes}</p>}
                </section>
                <a href={placeMapUrl(detail)} target="_blank" rel="noreferrer">Google 地圖 ↗</a>
                <a
                  href={navigation(detail, day === 1)}
                  target="_blank"
                  rel="noreferrer"
                >
                  快速導航
                </a>
                {safeUrl(detail.booking_url) && (
                  <a
                    href={safeUrl(detail.booking_url)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    預約
                  </a>
                )}
                {safeUrl(detail.source_url) && (
                  <a
                    href={safeUrl(detail.source_url)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    資料來源
                  </a>
                )}
              </>
            )}
            {photoOnly && <PreviewLink place={detail} />}
            {detail.photo_credit && <small>{detail.photo_credit}</small>}
            {photoSrc(picture(detail)).startsWith("/trip-photos/") && (
              <a
                href="/trip-photos/credits.txt"
                target="_blank"
                rel="noreferrer"
              >
                照片來源與授權
              </a>
            )}
          </section>
        </div>
      )}
      {nearby.state !== "ready" && (
        <button className="tv2-location" onClick={nearby.refresh}>
          {nearby.message || "取得目前位置"}
        </button>
      )}
    </main>
  );
}
