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
  Clock3,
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
function preferred(slots: Slot[], day: number): string {
  const active = slots
    .filter((s) => s.day === day && !s.skipped && !s.completed_at)
    .sort(
      (a, b) =>
        (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
        a.start_time.localeCompare(b.start_time)
    );
  if (currentDay() !== day)
    return (
      active.find(
        (s) => !s.start_time && !s.selected_place_id && !isLockedSlot(s)
      )?.id ?? ""
    );
  const n = nowMinutes();
  return (
    (
      active.find(
        (s) =>
          isLockedSlot(s) &&
          minute(s.start_time) >= n &&
          minute(s.start_time) - n <= 30
      ) ??
      (n < 13 * 60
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
function duration(m: number) {
  return [
    m >= 60 ? Math.floor(m / 60) + " 小時" : "",
    m % 60 || !m ? (m % 60) + " 分" : " ",
  ]
    .join(" ")
    .trim();
}
function searchPhotos(p: Place) {
  return (
    "https://www.google.com/search?tbm=isch&q=" +
    encodeURIComponent((p.area || "新竹") + " " + p.name)
  );
}
function PreviewLink({ place }: { place: Place }) {
  const preview = breakfastPreview(place);
  return preview ? (
    <a
      className="tv2-preview-link"
      href={preview.url}
      target="_blank"
      rel="noreferrer"
    >
      圖文來源 · {preview.caption} ↗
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
  if (breakfastPreview(place))
    return (
      <div className="tv2-preview-failed">
        <a href={breakfastPreview(place)!.url} target="_blank" rel="noreferrer">
          照片暫時無法載入，開啟店家圖文 ↗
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
  const [arrival, setArrival] = useState<number | null | undefined>(undefined);
  const [deck, setDeck] = useState<{
    id: Meal;
    at: number | null;
    full: boolean;
  } | null>(null);
  const [list, setList] = useState(false);
  const [favorites, setFavorites] = useState(false);
  const [detail, setDetail] = useState<Place | null>(null);
  const [photoOnly, setPhotoOnly] = useState(false);
  const [more, setMore] = useState(false);
  const [tick, setTick] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [changing, setChanging] = useState("");
  const nearby = useNearby(true);
  useEffect(() => {
    const t = window.setInterval(() => setTick((v) => v + 1), 60000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    const d = initialDay();
    setDay(d);
    setExpanded(preferred(data.slots, d));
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
  const slots = data.slots
    .filter((s) => s.day === day)
    .sort(
      (a, b) =>
        (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
        (a.start_time || "99:99").localeCompare(b.start_time || "99:99") ||
        a.id.localeCompare(b.id)
    );
  const slot = slots.find((s) => s.id === expanded);
  const all = slot
    ? data.options
        .filter((o) => o.slot_id === slot.id)
        .sort((a, b) => a.position - b.position)
        .map((o) => data.places.find((p) => p.id === o.place_id))
        .filter((p): p is Place => !!p && p.status !== "排除")
    : [];
  const favorite = (id: string) =>
    !!data.reactions.find((r) => r.role === data.role && r.place_id === id)
      ?.favorite;
  const now = ready && currentDay() === day ? nowMinutes() : null;
  const breakfast = expanded === "d2-breakfast-flex-v3" && all.length > 0;
  const at = arrival === undefined ? now : arrival;
  const groups = breakfast ? mealGroups(all, deck ? deck.at : at) : [];
  const group = groups.find((g) => g.id === deck?.id);
  const choosing = breakfast && !group;
  const full = !!deck?.full || !group?.fits.length;
  const pool = group
    ? (full ? group.members : group.fits).map((m) => m.place)
    : all;
  const places = favorites ? pool.filter((p) => favorite(p.id)) : pool;
  const cursor =
    group && deck
      ? [expanded, group.id, deck.at ?? "any", full, favorites].join("/")
      : expanded;
  const index = Math.min(indices[cursor] ?? 0, Math.max(0, places.length - 1));
  const place = places[index];
  const estimate = place && group && deck ? mealWindow(place, deck.at) : null;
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
    if (day === d) return;
    setDeck(null);
    setMore(false);
    setChanging("");
    expandedByDay.current[day] = expanded;
    scrollByDay.current[day] = window.scrollY;
    setDay(d);
    setExpanded(expandedByDay.current[d] ?? preferred(data.slots, d));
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
    detail,
    list,
    places.length,
    changing,
    slot?.selected_place_id,
  ]);

  const fixed = slots
    .filter(
      (s) => isLockedSlot(s) && s.start_time && !s.skipped && !s.completed_at
    )
    .sort((a, b) => minute(a.start_time) - minute(b.start_time));
  const next = fixed.find((s) => now === null || minute(s.start_time) >= now);
  const current = slots.find(
    (s) =>
      now !== null &&
      !s.completed_at &&
      !s.skipped &&
      minute(s.start_time) <= now &&
      minute(s.end_time) > now
  );
  const focus =
    next ??
    current ??
    slots.find(
      (s) =>
        !s.completed_at &&
        !s.skipped &&
        (now === null || !s.start_time || minute(s.start_time) >= now)
    );
  const focusPlace = data.places.find((p) => p.id === focus?.selected_place_id);
  const until = next && now !== null ? minute(next.start_time) - now : null;
  const leave =
    next &&
    next.travel_minutes != null &&
    next.buffer_minutes != null &&
    !slots.some(
      (x) =>
        x !== next &&
        x.is_required &&
        !x.skipped &&
        !x.completed_at &&
        (!x.start_time ||
          ((now === null || minute(x.end_time) > now) &&
            minute(x.start_time) < minute(next.start_time)))
    )
      ? minute(next.start_time) - next.travel_minutes - next.buffer_minutes
      : null;
  function toggle(s: Slot, force = false) {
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
      !slot ||
      list ||
      (slot.selected_place_id && changing !== slot.id)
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
  }, [index, cursor, choosing, list, changing, favorites, places.length]);
  useEffect(() => {
    if (expanded && data.slots.find((s) => s.id === expanded)?.completed_at) {
      manualByDay.current[day] = false;
      setExpanded(preferred(data.slots, day));
    }
  }, [data.slots, expanded, day]);
  useEffect(() => {
    if (ready && !manualByDay.current[day])
      setExpanded(preferred(data.slots, day));
  }, [tick, day, ready]);

  return (
    <main className="tv2">
      <header className="tv2-header">
        <div className="tv2-top">
          <div>
            <small>HSINCHU　／　2027</small>
            <h1>新竹冬日小旅行</h1>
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
      </header>
      <button
        className="tv2-summary"
        disabled={!focus}
        onClick={() => focus && toggle(focus, true)}
      >
        <Landscape day={day} />
        <span>
          {now !== null ? "現在 " + clockLabel(now) + "　·　" : ""}
          {next
            ? now === null
              ? "固定行程"
              : "下一個固定行程"
            : current
            ? "進行中"
            : focus
            ? "自由安排"
            : "今天行程結束"}
        </span>
        <strong>
          {next?.start_time ??
            (current
              ? current.end_time + " 前"
              : focus?.start_time || "慢慢出發")}
          {until !== null && (
            <em>{until === 0 ? "現在開始" : "還有 " + duration(until)}</em>
          )}
        </strong>
        <b>
          {focus?.booking_status && focusPlace ? focusPlace.name : focus?.title}
        </b>
        {leave !== null && (
          <span>最晚 {clockLabel(leave)} 出發 · 已扣交通與緩衝</span>
        )}
      </button>
      <div className="tv2-heading">
        <h2>這一天的行程</h2>
        <small>
          {slots.filter((s) => s.completed_at).length} / {slots.length} 完成
        </small>
      </div>
      <section aria-label="每日行程" className="tv2-timeline">
        {slots.map((s) => {
          const selected = data.places.find(
            (p) => p.id === s.selected_place_id
          );
          const count = data.options.filter(
            (o) =>
              o.slot_id === s.id &&
              data.places.some(
                (p) => p.id === o.place_id && p.status !== "排除"
              )
          ).length;
          const locked = isLockedSlot(s);
          const open = expanded === s.id && !s.skipped && !s.completed_at;
          const picking = open && !locked && (!selected || changing === s.id);
          const state = s.completed_at
            ? "已完成"
            : s.skipped
            ? "已略過"
            : locked
            ? "固定"
            : s.time_mode === "preferred"
            ? "預計"
            : "彈性";
          const span = minute(s.end_time) - minute(s.start_time);
          const gap =
            locked && s.end_time ? fixed[fixed.indexOf(s) + 1] : undefined;
          const gapM = gap ? minute(gap.start_time) - minute(s.end_time) : 0;
          const free =
            gap &&
            slots.find(
              (x) =>
                !isLockedSlot(x) &&
                !x.skipped &&
                !x.completed_at &&
                minute(x.start_time) >= minute(s.end_time) &&
                minute(x.start_time) < minute(gap.start_time)
            );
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
                <span className="tv2-hour">
                  {s.start_time || s.period || "隨時"}
                  <small>{s.end_time ? "至 " + s.end_time : "不定時"}</small>
                </span>
                <span className="tv2-stop">
                  <small>
                    {current === s ? "現在 · " : ""}
                    {state}
                    {span > 0 ? " · " + duration(span) : ""}
                    {s.booking_status ? " · " + s.booking_status : ""}
                  </small>
                  <strong>
                    {s.id === "d2-01" &&
                    s.title === "早餐、取車" &&
                    slots.some((x) => x.id === "d2-breakfast-flex-v3")
                      ? "取車"
                      : s.title}
                  </strong>
                  {selected ? (
                    <span>{selected.name}</span>
                  ) : !locked && !!count ? (
                    <span>挑選地點 · {count} 個選項</span>
                  ) : null}
                </span>
                {!open && selected && safeUrl(picture(selected)) && (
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
              {s.completed_at && (
                <button
                  disabled={busy}
                  onClick={() =>
                    submit({ op: "complete", id: s.id, value: "0" })
                  }
                >
                  取消完成
                </button>
              )}
              {open && !picking && (
                <div className="tv2-selected">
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
                        {!locked && (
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
                  {locked && s.notes && <p>{s.notes}</p>}
                  <div className="tv2-tools">
                    <button
                      disabled={busy}
                      onClick={() =>
                        submit({ op: "complete", id: s.id, value: "1" })
                      }
                    >
                      <Check size={16} />
                      已完成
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
                </div>
              )}
              {picking && (
                <div className="tv2-picker">
                  {choosing ? (
                    <>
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
                      {list ? (
                        <div className="tv2-list">
                          {places.map((p, i) => (
                            <button
                              key={p.id}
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
                              {estimate && (
                                <div
                                  className={
                                    "tv2-hours" +
                                    (estimate.rank ? " caution" : "")
                                  }
                                >
                                  {estimate.hours && (
                                    <span>週六參考 {estimate.hours}</span>
                                  )}
                                  {estimate.label && (
                                    <strong>{estimate.label}</strong>
                                  )}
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
                              {(!estimate || deck?.at === null) && (
                                <TimeImpact
                                  place={place}
                                  slot={s}
                                  slots={slots}
                                  now={now}
                                />
                              )}
                              <div className="tv2-actions">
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
                                  href={navigation(place, day === 1)}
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
                                submit({
                                  op: "select",
                                  id: s.id,
                                  choice: place.id,
                                });
                                setChanging("");
                                setDeck(null);
                              }}
                            >
                              就去這間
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
                      已完成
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
                    <button onClick={() => setMore(!more)}>更多備選</button>
                  </div>
                  {more && (
                    <div className="tv2-list">
                      <p>從其他地點加入此時段</p>
                      {data.places
                        .filter(
                          (p) =>
                            p.status !== "排除" &&
                            !all.some((x) => x.id === p.id) &&
                            (p.day === day || p.day === 0)
                        )
                        .map((p) => (
                          <button
                            key={p.id}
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
                        ))}
                    </div>
                  )}
                </div>
              )}
              {!!s.skipped && !isLockedSlot(s) && (
                <button
                  disabled={busy}
                  onClick={() =>
                    submit({ op: "select", id: s.id, choice: "restore" })
                  }
                >
                  恢復時段
                </button>
              )}
              {gapM > 0 && free && !s.completed_at && !s.skipped && (
                <button className="tv2-gap" onClick={() => toggle(free, true)}>
                  <Clock3 size={15} />
                  {s.end_time}–{gap!.start_time} 共 {duration(gapM)}，含交通
                </button>
              )}
            </article>
          );
        })}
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
                {safeUrl(picture(detail)) && (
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
                <p>{detail.description}</p>
                <p>{detail.address}</p>
                <p>{detail.notes}</p>
                <p>
                  {[detail.price, detail.duration].filter(Boolean).join(" · ")}
                </p>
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
