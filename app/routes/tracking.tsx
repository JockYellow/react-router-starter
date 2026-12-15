import { data, Form, Link, useLoaderData, type LoaderFunctionArgs } from "react-router";
import { requireBlogDb } from "../lib/d1.server";
import { readSnapshot } from "../features/tracking/storage.server";
import { categories, isCategory, raceSearch, getRaceSearch, sortOptions, runningFields, type PublicItem, type RaceGroup, type RaceSearch, type registrationState } from "../features/tracking/tracking";

const formatTaipei = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei", dateStyle:"short", timeStyle:"short" });
const displayTime = (s: string) => s.length === 10 ? s : formatTaipei.format(new Date(s));
const stateLabels = { window: "報名期間 · 名額以官網為準", upcoming: "尚未開放", closed: "已過報名期限", check: "請查官方報名狀態" } as const;

export async function loader({context, params, request}: LoaderFunctionArgs) {
  const selected = params.category ?? "running";
  if (!isCategory(selected)) throw new Response("找不到此分類", {status:404});
  const now = Date.now();
  const search = getRaceSearch(new URL(request.url).searchParams);
  const base = {selected, search, now};
  try {
    const snapshot = await readSnapshot(requireBlogDb(context), selected);
    const all = snapshot?.items ?? [];
    const results = raceSearch(all, search, now);
    return data({...base, updatedAt:snapshot?.updatedAt ?? null, results, total:all.length, unavailable:false},
      {headers: {"Cache-Control":"no-store"}});
  } catch {
    return data({...base, updatedAt:null, results:[] as ReturnType<typeof raceSearch>, total:0, unavailable:true},
      {status:503, headers: {"Cache-Control":"no-store"}});
  }
}

function RunningCard({item, groups, status}: {item: PublicItem; groups: RaceGroup[]; status: ReturnType<typeof registrationState>}) {
  const details = (["aid","finishFood","entryKit","finisherGift","offer","scale","verification"] as const).filter(k => item.fields[k]);
  return <article id={"tracking-item-" + item.id} className="min-w-0 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm sm:p-6">
    <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
      <span className={"rounded-full px-3 py-1 font-medium " + (status === "window" ? "bg-emerald-100 text-emerald-900" : "bg-stone-100 text-stone-700")}>{stateLabels[status]}</span>
      {item.eventDate && <time className="font-semibold tabular-nums text-stone-700" dateTime={item.eventDate}>{item.eventDate}</time>}
    </div>
    <h3 className="text-xl leading-tight font-extrabold text-stone-900">{item.title}</h3>
    {item.location && <p className="mt-1 text-sm text-stone-600">{item.location}</p>}
    {item.summary && <p className="mt-4 leading-relaxed text-stone-800">{item.summary}</p>}
    <dl className="mt-4 grid gap-2 rounded-xl bg-stone-50 p-3 text-sm">
      {(["registrationOpens","registrationCloses"] as const).map(key => <div key={key} className="grid grid-cols-[6em_minmax(0,1fr)] gap-2">
        <dt className="font-semibold text-stone-700">{runningFields[key]}</dt>
        <dd className="break-words text-stone-800">{item.fields[key] ? displayTime(item.fields[key]) : "待查"}</dd>
      </div>)}
    </dl>
    {groups.length > 0 && <div className="mt-4 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="pb-2 text-left font-bold text-stone-800">組別、起跑與報名費</caption>
        <thead className="border-b text-stone-600"><tr><th scope="col" className="pb-1 pr-2">距離</th><th scope="col" className="pb-1 pr-2">起跑</th><th scope="col" className="pb-1">報名費</th></tr></thead>
        <tbody>{groups.map((g,i) => <tr key={i} className="border-b border-stone-100 tabular-nums">
          <th scope="row" className="py-2 pr-2 font-semibold">{g.distanceKm}K</th>
          <td className="pr-2">{g.startTime ?? "待查"}</td>
          <td>{g.feeTwd == null ? "待查" : "NT$" + g.feeTwd.toLocaleString("en-US")}</td>
        </tr>)}</tbody>
      </table>
    </div>}
    {groups.length === 0 && <p className="mt-4 text-sm text-stone-600">組別、起跑時間與費用待公告。</p>}
    {details.length > 0 && <details className="mt-4 text-sm text-stone-800">
      <summary className="cursor-pointer rounded-sm py-2 font-semibold text-emerald-900">補給、贈品與查核說明</summary>
      <dl className="grid gap-3 pt-2">
        {details.map(key => <div key={key}><dt className="font-bold">{runningFields[key]}</dt><dd className="leading-relaxed text-stone-700">{item.fields[key]}</dd></div>)}
      </dl>
    </details>}
    <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block rounded-lg bg-emerald-900 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800">{item.sourceKind === "listing" ? "看賽事來源" : "看官方簡章"} ↗<span className="sr-only">（另開分頁）</span></a>
  </article>;
}

const fieldClass = "block w-full min-w-0 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900";
const labelClass = "mb-1 block font-semibold text-stone-800";
function DateFilter({name, label, value}: {name: string; label: string; value: string}) {
  const id = `tracking-${name}`;
  return <div className="min-w-0"><label htmlFor={id} className={labelClass}>{label}</label>
    <div className="flex min-w-0 gap-1">
      <input id={id} name={name} type="date" defaultValue={value} className={fieldClass + " min-h-10"} />
      <button type="button" aria-label={`選擇${label}`} className="shrink-0 rounded-lg border border-stone-300 bg-white px-2 text-sm text-emerald-900" onClick={() => {
        const input = document.getElementById(id) as HTMLInputElement | null;
        if (!input) return;
        input.focus();
        try { input.showPicker?.(); } catch { /* Manual date entry remains available. */ }
      }}>選日期</button>
    </div>
  </div>;
}
const halfHourOptions = Array.from({length: 48}, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
function RunningSearch({value, base}: {value: RaceSearch; base: string}) {
  const fields = [
    ["dateFrom","比賽最早日期","date"],["dateTo","比賽最晚日期","date"],
    ["startFrom","起跑不早於","time"],["startTo","起跑不晚於","time"],
    ["minFee","最低費用 NT$","number"],["maxFee","最高費用 NT$","number"],
  ] as const;
  return <Form method="get" action={base} key={JSON.stringify(value)} className="mb-5 space-y-3 rounded-2xl border border-emerald-950/10 bg-white p-4">
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto] lg:items-end">
      <label><span className={labelClass}>搜尋賽事</span><input name="q" type="search" defaultValue={value.q} maxLength={100} placeholder="例：宜蘭、21K、06:30、1000" className={fieldClass}/></label>
      <label><span className={labelClass}>報名狀態</span><select name="status" defaultValue={value.status} className={fieldClass}>
        <option value="all">全部</option><option value="active">報名期間</option><option value="upcoming">尚未開放</option><option value="check">待查</option><option value="closed">已過報名期限</option>
      </select></label>
      <label><span className={labelClass}>排序</span><select name="sort" defaultValue={value.sort} className={fieldClass}>
        {Object.entries(sortOptions).map(([k,name]) => <option key={k} value={k}>{name}</option>)}
      </select></label>
      <button type="submit" className="rounded-lg bg-emerald-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">搜尋</button>
    </div>
    <details open={fields.some(([k]) => !!value[k]) || !!value.distance} className="rounded-lg bg-stone-50 px-3 py-2 text-sm">
      <summary className="cursor-pointer font-semibold text-emerald-900">進階篩選：日期、起跑、預算、距離</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {fields.map(([key,label,type]) => type === "date" ? <DateFilter key={key} name={key} label={label} value={value[key]}/> : type === "time" ? <label key={key}><span className={labelClass}>{label}</span><select name={key} defaultValue={value[key]} className={fieldClass}>
          <option value="">不限</option>
          {[...new Set([...halfHourOptions, ...(value[key] ? [value[key]] : [])])].sort().map(time => <option key={time} value={time}>{time}</option>)}
        </select></label> : <label key={key}><span className={labelClass}>{label}</span><input type={type} name={key} defaultValue={value[key]} min={type==="number" ? 0 : undefined} max={type==="number" ? 100000 : undefined} className={fieldClass}/></label>)}
        <label><span className={labelClass}>距離</span><select name="distance" defaultValue={value.distance} className={fieldClass}>
          <option value="">不限</option><option value="short">20K 以下</option><option value="half">半馬附近（20 至未滿 30K）</option><option value="full">全馬以上（40K 起）</option>
        </select></label>
      </div>
      <p className="mt-3 text-stone-600">起跑、費用和距離必須是同一個組別符合；沒有公告的數值不會列為符合。</p>
      <button type="submit" className="mt-3 rounded-lg bg-emerald-900 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800">套用進階篩選</button>
    </details>
    <Link to={base} className="inline-block px-1 py-1 text-sm text-emerald-900 underline">清除篩選</Link>
  </Form>;
}

const cards = { running: RunningCard };

export default function Tracking() {
  const {selected, search, updatedAt, results, total, unavailable} = useLoaderData<typeof loader>();
  const Card = cards[selected];
  const base = "/tracking/" + selected;
  return <div data-tracking-search="v4" className="mx-auto max-w-6xl space-y-7 px-4 pt-5 sm:px-7">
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

      </div>
      {selected === "running" && <RunningSearch value={search} base={base}/>}
      {unavailable ? <p className="rounded-xl bg-stone-100 p-5">暫時讀不到資料，請稍後再試。</p>
      : !total ? <p className="rounded-xl bg-stone-100 p-5">這個分類還沒有公開資料。</p>
      : !results.length ? <p className="rounded-xl bg-stone-100 p-5">沒有符合此篩選的項目。<Link className="ml-2 underline" to={base}>清除篩選</Link></p>
      : <><p className="mb-3 text-sm text-stone-600">顯示 {results.length} / {total} 筆 · 台北時間 · 費用以組別報名費計，不含押金或選購。</p>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">{results.map(result => <Card key={result.item.id} {...result} />)}</div></>}
    </section>
  </div>;
}
