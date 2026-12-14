import { data, Link, useLoaderData, type LoaderFunctionArgs } from "react-router";
import { requireBlogDb } from "../lib/d1.server";
import { readSnapshot } from "../features/tracking/storage.server";
import { categories, isCategory, orderItems, registrationState, runningFields, type PublicItem } from "../features/tracking/tracking";

const formatTaipei = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei", dateStyle:"short", timeStyle:"short" });
const displayTime = (s: string) => s.length === 10 ? s : formatTaipei.format(new Date(s));
const stateLabels = { window: "報名期間 · 名額以官網為準", upcoming: "尚未開放", closed: "已過報名期限", check: "請查官方報名狀態" } as const;

export async function loader({context, params, request}: LoaderFunctionArgs) {
  const selected = params.category ?? "running";
  if (!isCategory(selected)) throw new Response("找不到此分類", {status:404});
  const now = Date.now();
  const requested = new URL(request.url).searchParams.get("status");
  const filter = requested === "active" ? "active" : "all";
  try {
    const snapshot = await readSnapshot(requireBlogDb(context), selected);
    const items = orderItems(snapshot?.items ?? [], now);
    const filtered = filter === "active" ? items.filter(item => registrationState(item, now) === "window") : items;
    return data({selected, now, filter, updatedAt:snapshot?.updatedAt ?? null, items:filtered, total:items.length, unavailable:false},
      {headers: {"Cache-Control":"no-store"}});
  } catch {
    return data({selected, now, filter, updatedAt:null, items:[] as PublicItem[], total:0, unavailable:true},
      {status:503, headers: {"Cache-Control":"no-store"}});
  }
}

function RunningCard({item, now}: {item: PublicItem; now: number}) {
  const status = registrationState(item, now);
  const details = (["aid","finishFood","entryKit","finisherGift","offer","scale"] as const).filter(k => item.fields[k]);
  return <article id={"tracking-item-" + item.id} className="min-w-0 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm sm:p-6">
    <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
      <span className={"rounded-full px-3 py-1 font-medium " + (status === "window" ? "bg-emerald-100 text-emerald-900" : "bg-stone-100 text-stone-700")}>{stateLabels[status]}</span>
      {item.eventDate && <time className="font-semibold tabular-nums text-stone-700" dateTime={item.eventDate}>{item.eventDate}</time>}
    </div>
    <h3 className="text-xl leading-tight font-extrabold text-stone-900">{item.title}</h3>
    {item.location && <p className="mt-1 text-sm text-stone-600">{item.location}</p>}
    {item.summary && <p className="mt-4 leading-relaxed text-stone-800">{item.summary}</p>}
    <dl className="mt-4 grid gap-2 rounded-xl bg-stone-50 p-3 text-sm">
      {(["registrationOpens","registrationCloses","distances"] as const).map(key => <div key={key} className="grid grid-cols-[6em_minmax(0,1fr)] gap-2">
        <dt className="font-semibold text-stone-700">{runningFields[key]}</dt>
        <dd className="break-words text-stone-800">{item.fields[key] ? key === "distances" ? item.fields[key] : displayTime(item.fields[key]) : "待查"}</dd>
      </div>)}
    </dl>
    {details.length > 0 && <details className="mt-4 text-sm text-stone-800">
      <summary className="cursor-pointer rounded-sm py-2 font-semibold text-emerald-900">補給、贈品與規模</summary>
      <dl className="grid gap-3 pt-2">
        {details.map(key => <div key={key}><dt className="font-bold">{runningFields[key]}</dt><dd className="leading-relaxed text-stone-700">{item.fields[key]}</dd></div>)}
      </dl>
    </details>}
    <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block rounded-lg bg-emerald-900 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800">看官方簡章 ↗<span className="sr-only">（另開分頁）</span></a>
  </article>;
}
const cards = { running: RunningCard };

export default function Tracking() {
  const {selected, now, filter, updatedAt, items, total, unavailable} = useLoaderData<typeof loader>();
  const Card = cards[selected];
  const base = "/tracking/" + selected;
  return <div className="mx-auto max-w-6xl space-y-7 px-4 pt-5 sm:px-7">
    <title>定期追蹤中心 | 個人網站</title>
    <header className="overflow-hidden rounded-3xl bg-emerald-950 px-6 py-8 text-emerald-50 sm:px-10 sm:py-11">
      <p className="text-xs font-bold tracking-widest text-emerald-200">JOCK’S TRACKER · 公開清單</p>
      <h1 className="mt-3 text-3xl font-black sm:text-5xl">定期追蹤中心</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-emerald-100">把值得留意的更新集中在一頁。看看接下來有什麼、哪天要行動，再到原始來源確認。</p>
      {updatedAt && <p className="mt-4 text-sm text-emerald-200">資料更新：<time dateTime={updatedAt}>{displayTime(updatedAt)}</time>（台北時間）</p>}
    </header>
    <nav aria-label="追蹤分類" className="flex flex-wrap gap-2">
      {Object.entries(categories).map(([key, category]) => <Link key={key} to={"/tracking/" + key} aria-current={key === selected ? "page" : undefined}
        className={"rounded-full border px-4 py-2 text-sm font-bold " + (key === selected ? "border-emerald-900 bg-emerald-900 text-white" : "border-stone-300 text-stone-800")}>{category.label}</Link>)}
    </nav>
    <section aria-labelledby="tracking-category">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div><h2 id="tracking-category" className="text-2xl font-black">{categories[selected].label}</h2>
          <p className="mt-1 text-sm text-stone-700">{categories[selected].description}</p></div>
        {selected === "running" && <nav aria-label="報名狀態篩選" className="flex gap-2 text-sm">
          <Link to={base} aria-current={filter === "all" ? "page" : undefined} className={"rounded-lg px-3 py-2 " + (filter === "all" ? "bg-emerald-100 font-bold text-emerald-950" : "bg-stone-100 text-stone-700")}>全部</Link>
          <Link to={base + "?status=active"} aria-current={filter === "active" ? "page" : undefined} className={"rounded-lg px-3 py-2 " + (filter === "active" ? "bg-emerald-100 font-bold text-emerald-950" : "bg-stone-100 text-stone-700")}>報名期間</Link>
        </nav>}
      </div>
      {unavailable ? <p className="rounded-xl bg-stone-100 p-5">暫時讀不到資料，請稍後再試。</p>
      : !total ? <p className="rounded-xl bg-stone-100 p-5">這個分類還沒有公開資料。</p>
      : !items.length ? <p className="rounded-xl bg-stone-100 p-5">沒有符合此篩選的項目。<Link className="ml-2 underline" to={base}>看全部</Link></p>
      : <><p className="mb-3 text-sm text-stone-600">顯示 {items.length} / {total} 筆 · 報名時間以台北時間表示，可能提前額滿。</p>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">{items.map(item => <Card key={item.id} item={item} now={now} />)}</div></>}
    </section>
  </div>;
}
