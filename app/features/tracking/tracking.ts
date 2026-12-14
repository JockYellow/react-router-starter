export const categories = {
  running: { label: "路跑賽事", description: "看報名時間、組別與費用，也比較補給、贈品和賽事特色。" },
} as const;
export type Category = keyof typeof categories;
export const isCategory = (value: string): value is Category => Object.hasOwn(categories, value);

export type PublicFields = Record<string, string>;
export type PublicItem = {
  id: string; title: string; eventDate?: string; location?: string; summary?: string;
  sourceUrl: string; fields: PublicFields;
};
export type Snapshot = { schemaVersion: 1; category: Category; updatedAt: string; items: PublicItem[] };
export const runningFields = {
  registrationOpens: "開放報名", registrationCloses: "報名截止",
  distances: "組別・費用", aid: "沿途補給", finishFood: "完賽餐點",
  entryKit: "報名物資", finisherGift: "完賽禮", offer: "早鳥／限定",
  scale: "規模",
} as const;

const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
const instant = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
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
    if (!object(row) || !containsOnly(row, ["id","title","eventDate","location","summary","sourceUrl","fields"]) ||
        !nonempty(row.id, 64) || !slug.test(row.id) || ids.has(row.id) ||
        !nonempty(row.title, 130) || !nonempty(row.sourceUrl, 600) ||
        (row.eventDate !== undefined && (typeof row.eventDate !== "string" || !dateOnly.test(row.eventDate) || !validDate(row.eventDate))) ||
        (row.location !== undefined && !nonempty(row.location, 160)) ||
        (row.summary !== undefined && !nonempty(row.summary, 350)) ||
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
