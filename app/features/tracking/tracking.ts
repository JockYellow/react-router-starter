export const categories = {
  running: { label: "路跑賽事", description: "看報名時間、組別與費用，也比較補給、贈品和賽事特色。" },
} as const;
export type Category = keyof typeof categories;
export const isCategory = (value: string): value is Category => Object.hasOwn(categories, value);

export type PublicFields = Record<string, string>;
export type RaceGroup = { distanceKm: number; startTime?: string; feeTwd?: number };
export type PublicItem = {
  id: string; title: string; eventDate?: string; location?: string; summary?: string;
  sourceUrl: string; sourceKind?: "official" | "listing"; fields: PublicFields; groups?: RaceGroup[];
};
export type Snapshot = { schemaVersion: 1; category: Category; updatedAt: string; items: PublicItem[] };
export const runningFields = {
  registrationOpens: "開放報名", registrationCloses: "報名截止",
  distances: "組別・費用", aid: "沿途補給", finishFood: "完賽餐點",
  entryKit: "報名物資", finisherGift: "完賽禮", offer: "早鳥／限定",
  scale: "規模", verification: "查核說明",
} as const;

const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
const instant = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
export const clockTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const object = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const validDate = (v: string) => {
  const n = Date.parse(v);
  return Number.isFinite(n) && new Date(n).toISOString().slice(0, v.length === 10 ? 10 : 19) === v.slice(0, v.length === 10 ? 10 : 19);
};
const containsOnly = (o: Record<string, unknown>, allow: string[]) => Object.keys(o).every(k => allow.includes(k));
const nonempty = (v: unknown, max: number): v is string => typeof v === "string" && v.trim() === v && v.length > 0 && v.length <= max;

export function parseSnapshot(v: unknown): Snapshot | null {
  if (!object(v) || !containsOnly(v, ["schemaVersion", "category", "updatedAt", "items"]) ||
      v.schemaVersion !== 1 || typeof v.category !== "string" || !isCategory(v.category) ||
      typeof v.updatedAt !== "string" || !instant.test(v.updatedAt) || !validDate(v.updatedAt) ||
      !Array.isArray(v.items) || v.items.length < 1 || v.items.length > 70) return null;
  const allowedFields = { running: Object.keys(runningFields) }[v.category];
  const ids = new Set<string>();
  for (const row of v.items) {
    if (!object(row) || !containsOnly(row, ["id","title","eventDate","location","summary","sourceUrl","sourceKind","fields","groups"]) ||
        !nonempty(row.id, 64) || !slug.test(row.id) || ids.has(row.id) ||
        !nonempty(row.title, 130) || !nonempty(row.sourceUrl, 600) ||
        (row.eventDate !== undefined && (typeof row.eventDate !== "string" || !dateOnly.test(row.eventDate) || !validDate(row.eventDate))) ||
        (row.location !== undefined && !nonempty(row.location, 160)) ||
        (row.summary !== undefined && !nonempty(row.summary, 350)) ||
        (row.sourceKind !== undefined && row.sourceKind !== "official" && row.sourceKind !== "listing") ||
        (row.groups !== undefined && (v.category !== "running" || !Array.isArray(row.groups) || row.groups.length < 1 || row.groups.length > 15 ||
          row.groups.some(g => !object(g) || !containsOnly(g, ["distanceKm","startTime","feeTwd"]) ||
            typeof g.distanceKm !== "number" || !Number.isFinite(g.distanceKm) || g.distanceKm <= 0 || g.distanceKm > 500 ||
            (g.startTime !== undefined && (typeof g.startTime !== "string" || !clockTime.test(g.startTime))) ||
            (g.feeTwd !== undefined && (typeof g.feeTwd !== "number" || !Number.isInteger(g.feeTwd) || g.feeTwd < 0 || g.feeTwd > 100000))))) ||
        !object(row.fields) || !containsOnly(row.fields, allowedFields)) return null;
    try {
      const u = new URL(row.sourceUrl);
      if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
    } catch { return null; }
    for (const [key, value] of Object.entries(row.fields)) {
      if (!nonempty(value, 420)) return null;
      if (key === "registrationOpens" || key === "registrationCloses") {
        if ((!dateOnly.test(value) && !instant.test(value)) || !validDate(value)) return null;
      }
    }
    if (typeof row.fields.registrationCloses === "string" && typeof row.fields.registrationOpens === "string" &&
        row.fields.registrationCloses.length === row.fields.registrationOpens.length &&
        row.fields.registrationCloses < row.fields.registrationOpens) return null;
    ids.add(row.id);
  }
  return v as Snapshot;
}

export function registrationState(item: PublicItem, now: number) {
  const { registrationOpens: opens, registrationCloses: closes } = item.fields;
  if (closes?.length === 20 && now > Date.parse(closes)) return "closed";
  if (opens?.length === 20 && now < Date.parse(opens)) return "upcoming";
  // Don't invent an opening/closing hour if the organizer only supplied a date.
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei", dateStyle: "short" }).format(now);
  if (closes?.length === 10 && today > closes) return "closed";
  if (opens?.length === 10 && today < opens) return "upcoming";
  if (!opens || !closes || opens === today || closes === today) return "check";
  return "window";
}

export function orderItems(items: PublicItem[], now: number) {
  const score = (item: PublicItem) => {
    const status = registrationState(item, now);
    if (status === "window") return 0;
    if (status === "upcoming") return 1;
    if (status === "check") return 2;
    return 3;
  };
  return [...items].sort((a,b) => score(a)-score(b) ||
    (a.fields.registrationCloses ?? "9999").localeCompare(b.fields.registrationCloses ?? "9999") ||
    (a.eventDate ?? "9999").localeCompare(b.eventDate ?? "9999") || a.id.localeCompare(b.id));
}

export const sortOptions = {
  urgent:"報名優先", date:"比賽日期由近到遠", dateDesc:"比賽日期由遠到近",
  closes:"報名截止由近到遠", opens:"報名開放由近到遠",
  price:"費用由低到高", priceDesc:"費用由高到低", start:"起跑最早優先", startDesc:"起跑最晚優先",
} as const;
export type RaceSort = keyof typeof sortOptions;

export function getRaceSearch(params: URLSearchParams) {
  const raw = (key: string) => params.get(key)?.trim() ?? "";
  const date = (key: string) => {const x = raw(key); return dateOnly.test(x) && validDate(x) ? x : "";};
  const time = (key: string) => { const x = raw(key); return clockTime.test(x) ? x : ""; };
  const fee = (key: string) => {const x = raw(key); return /^\d{1,6}$/.test(x) && Number(x) <= 100000 ? x : "";};
  const sort = raw("sort");
  const status = raw("status");
  const distance = raw("distance");
  return {
    q:raw("q").slice(0,100), sort:(Object.hasOwn(sortOptions,sort) ? sort : "urgent") as RaceSort,
    status: ["active","upcoming","closed","check"].includes(status) ? status : "all",
    dateFrom:date("dateFrom"), dateTo:date("dateTo"), startFrom:time("startFrom"), startTo:time("startTo"),
    minFee:fee("minFee"), maxFee:fee("maxFee"),
    distance:["short","half","full"].includes(distance) ? distance : "",
  };
}
export type RaceSearch = ReturnType<typeof getRaceSearch>;

export function getRaceGroups(item: PublicItem): RaceGroup[] {
  if (item.groups) return item.groups;
  // Legacy v1 data contains a presentation string. New snapshots supply structured groups.
  return (item.fields.distances ?? "").split("／").flatMap(chunk => {
    const km = chunk.match(/(\d+(?:\.\d+)?)\s*K\b/i);
    if (!km) return [];
    const start = chunk.match(/\b(?:[01]\d|2[0-3]):[0-5]\d\b/);
    const fee = chunk.match(/NT\$\s*([\d,]+)/i);
    return [{
      distanceKm:Number(km[1]), startTime:start?.[0],
      feeTwd:fee ? Number(fee[1].replace(/,/g,"")) : undefined,
    }];
  });
}

const normalized = (s: string) => s.normalize("NFKC").toLowerCase().replace(/,/g,"");
function groupTerm(term: string): ((g: RaceGroup) => boolean) | undefined {
  const clock = term.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (clock) return g => g.startTime === clock[1].padStart(2,"0") + ":" + clock[2];
  const distance = term.match(/^(\d+(?:\.\d+)?)km?$/);
  if (distance) {
    const km = Number(distance[1]);
    return g => Math.abs(g.distanceKm - km) < (Number.isInteger(km) ? 0.2 : 0.00001);
  }
  const fee = term.match(/^(?:nt\$|\$)?(\d{1,6})元?$/);
  if (fee) {
    const value = Number(fee[1]);
    const explicitFee = term.startsWith("$") || term.startsWith("nt$") || term.endsWith("元");
    if (explicitFee || (value >= 100 && !(value >= 1900 && value <= 2100))) return g => g.feeTwd === value;
  }
  return undefined;
}

export function raceSearch(items: PublicItem[], criteria: RaceSearch, now: number) {
  const q = normalized(criteria.q).split(/\s+/).filter(Boolean);
  const termsByType = q.map(term=>({term, match:groupTerm(term)}));
  const groupTerms = termsByType.flatMap(({match})=>match ? [match] : []);
  const textTerms = termsByType.flatMap(({term, match})=>match ? [] : [term]);
  const usesGroup = Boolean(groupTerms.length || criteria.minFee || criteria.maxFee || criteria.startFrom || criteria.startTo || criteria.distance);
  const statusMap = { active:"window", upcoming:"upcoming", closed:"closed", check:"check" };
  const desiredStatus = statusMap[criteria.status as keyof typeof statusMap];
  const results: { item: PublicItem; groups: RaceGroup[]; status: ReturnType<typeof registrationState> }[] = [];
  for (const item of orderItems(items,now)) {
    const status = registrationState(item, now);
    if (desiredStatus && status !== desiredStatus) continue;
    if (criteria.dateFrom && (!item.eventDate || item.eventDate < criteria.dateFrom)) continue;
    if (criteria.dateTo && (!item.eventDate || item.eventDate > criteria.dateTo)) continue;
    const groups = getRaceGroups(item).filter(g => {
      if (criteria.minFee && (g.feeTwd == null || g.feeTwd < Number(criteria.minFee))) return false;
      if (criteria.maxFee && (g.feeTwd == null || g.feeTwd > Number(criteria.maxFee))) return false;
      if (criteria.startFrom && (!g.startTime || g.startTime < criteria.startFrom)) return false;
      if (criteria.startTo && (!g.startTime || g.startTime > criteria.startTo)) return false;
      if (criteria.distance === "short" && g.distanceKm >= 20) return false;
      if (criteria.distance === "half" && (g.distanceKm < 20 || g.distanceKm >= 30)) return false;
      if (criteria.distance === "full" && g.distanceKm < 40) return false;
      return groupTerms.every(match => match(g));
    });
    if (usesGroup && !groups.length) continue;
    const terms = [item.title,item.location,item.summary,item.eventDate,...Object.values(item.fields)];
    if (item.eventDate) terms.push(item.eventDate.replace(/-/g,"/"));
    for(const g of groups) {
      if (g.feeTwd != null) terms.push(String(g.feeTwd),"NT$"+g.feeTwd);
      if (g.startTime) terms.push(g.startTime,g.startTime.replace(/^0/,""));
      terms.push(g.distanceKm+"K");
    }
    const haystack = normalized(terms.filter(Boolean).join(" "));
    if (!textTerms.every(term => haystack.includes(term))) continue;
    results.push({item, groups, status});
  }
  const sorted = criteria.sort;
  if (sorted === "urgent") return results;
  const value = (r: typeof results[number]): string | number | undefined => {
    const {item,groups,status} = r;
    if(sorted === "date" || sorted === "dateDesc") return item.eventDate;
    if(sorted === "closes") return status === "closed" ? undefined : item.fields.registrationCloses;
    if(sorted === "opens") return status === "upcoming" ? item.fields.registrationOpens : undefined;
    if(sorted === "price" || sorted === "priceDesc") {
      const amounts = groups.flatMap(g => g.feeTwd == null ? [] : [g.feeTwd]);
      // Rank by the lowest matching entry fee, even when high-to-low is selected.
      return amounts.length ? Math.min(...amounts) : undefined;
    }
    const starts = groups.flatMap(g => g.startTime ? [g.startTime] : []).sort();
    return sorted === "start" ? starts[0] : starts.at(-1);
  };
  return results.sort((a,b) => {
    const av=value(a), bv=value(b);
    if (av === undefined) return bv === undefined ? 0 : 1;
    if (bv === undefined) return -1;
    const ascending = !(sorted === "dateDesc" || sorted === "priceDesc" || sorted === "startDesc");
    return (av < bv ? -1 : av > bv ? 1 : 0)*(ascending ? 1 : -1);
  });
}
