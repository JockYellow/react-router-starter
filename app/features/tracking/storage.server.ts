import { parseSnapshot, type Category, type Snapshot } from "./tracking";
export const MAX_BYTES = 65536;
const TABLE = "public_tracking_snapshots";

export async function readSnapshot(db: D1Database, category: Category) {
  try {
    const row = await db.prepare("SELECT payload FROM " + TABLE + " WHERE category = ?").bind(category).first<{ payload: string }>();
    if (!row) return null;
    const parsed = parseSnapshot(JSON.parse(row.payload));
    if (!parsed || parsed.category !== category) throw new Error("Invalid stored public snapshot");
    return parsed;
  } catch (error) {
    if (error instanceof Error && /no such table: (?:main\.)?public_tracking_snapshots\b/.test(error.message)) return null;
    throw error;
  }
}

export async function saveSnapshot(db: D1Database, snapshot: Snapshot) {
  const payload = JSON.stringify(snapshot);
  if (new TextEncoder().encode(payload).length > MAX_BYTES) throw new Error("Snapshot too large");
  const [, write, read] = await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS " + TABLE + " (category TEXT PRIMARY KEY NOT NULL, updated_at TEXT NOT NULL, payload TEXT NOT NULL)"),
    db.prepare("INSERT INTO " + TABLE + " (category, updated_at, payload) VALUES (?, ?, ?) " +
      "ON CONFLICT(category) DO UPDATE SET updated_at=excluded.updated_at,payload=excluded.payload " +
      "WHERE excluded.updated_at > " + TABLE + ".updated_at")
      .bind(snapshot.category, snapshot.updatedAt, payload),
    db.prepare("SELECT payload FROM " + TABLE + " WHERE category = ?").bind(snapshot.category),
  ]);
  return { changed: write.meta.changes === 1, matches: (read.results[0] as {payload?: string})?.payload === payload };
}

export async function limitedJson(request: Request) {
  const len = Number(request.headers.get("Content-Length"));
  if (len > MAX_BYTES) throw new Response(null, { status: 413 });
  const reader = request.body?.getReader();
  if (!reader) throw new Response(null, { status: 400 });
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let total = 0, body = "";
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) {
        await reader.cancel().catch(() => {});
        throw new Response(null, { status: 413 });
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode()) as unknown;
  } catch (error) {
    if (error instanceof Response) throw error;
    throw new Response(null, { status: 400 });
  } finally {
    reader.releaseLock();
  }
}
