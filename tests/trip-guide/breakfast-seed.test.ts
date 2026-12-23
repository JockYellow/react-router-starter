import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { seedBreakfastCandidates } from "../../app/features/trip-guide/breakfast-seed.server";

function makeDb(sql: DatabaseSync) {
  return {
    prepare(query: string) {
      let args: (string | number)[] = [];
      return {
        bind(...values: (string | number)[]) { args = values; return this; },
        async first() { return sql.prepare(query).get(...args) ?? null; },
        async all() { return { results: sql.prepare(query).all(...args) }; },
        run() { return sql.prepare(query).run(...args); }
      };
    },
    async batch(statements: {run(): unknown}[]) {
      sql.exec("BEGIN");
      try { for (const statement of statements) statement.run(); sql.exec("COMMIT"); }
      catch (error) { sql.exec("ROLLBACK"); throw error; }
    }
  };
}

test("breakfast seed preserves existing selections and does not restore removed options", async () => {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync("sql/trip-guide/schema.sql", "utf8"));
  sql.exec("INSERT INTO trip_guide_slots(id,day,start_time,end_time,title,kind) VALUES ('breakfast',2,'08:00','09:00','早餐','main')");
  sql.exec("INSERT INTO trip_guide_places(id,day,name,category,notes) VALUES ('existing',2,'新銘早餐店','餐廳','使用者備註')");
  const db = makeDb(sql);
  sql.exec("INSERT INTO trip_guide_places(id,day,name,category) VALUES ('duplicate',2,'新銘早餐店','餐廳')");
  await seedBreakfastCandidates(db as unknown as D1Database);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_meta").get()?.n, 0);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_options").get()?.n, 0);
  sql.exec("DELETE FROM trip_guide_places WHERE id='duplicate'");
  await seedBreakfastCandidates(db as unknown as D1Database);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_options").get()?.n, 18);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_options WHERE place_id='existing'").get()?.n, 1);
  assert.equal(sql.prepare("SELECT notes FROM trip_guide_places WHERE id='existing'").get()?.notes, "使用者備註");
  assert.equal(sql.prepare("SELECT price_min FROM trip_guide_places WHERE id='existing'").get()?.price_min, null);
  assert.equal(sql.prepare("SELECT price_min FROM trip_guide_places WHERE id='d2-breakfast-miku'").get()?.price_min, 150);
  assert.equal(sql.prepare("SELECT duration_max FROM trip_guide_places WHERE id='d2-breakfast-miku'").get()?.duration_max, 60);
  assert.equal(JSON.parse(String(sql.prepare("SELECT opening_hours FROM trip_guide_places WHERE id='d2-breakfast-miku'").get()?.opening_hours)).verified, false);
  sql.exec("UPDATE trip_guide_slots SET selected_place_id='existing'; DELETE FROM trip_guide_options WHERE place_id='d2-breakfast-shuba';");
  await seedBreakfastCandidates(db as unknown as D1Database);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_options").get()?.n, 17);
  assert.equal(sql.prepare("SELECT selected_place_id FROM trip_guide_slots").get()?.selected_place_id, "existing");
  sql.close();
});

test("new breakfast slot is flexible and has no time or selected place", async () => {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync("sql/trip-guide/schema.sql", "utf8"));
  await seedBreakfastCandidates(makeDb(sql) as unknown as D1Database);
  const slot = sql.prepare("SELECT * FROM trip_guide_slots").get();
  assert.equal(slot?.time_mode, "flexible");
  assert.equal(slot?.start_time, "");
  assert.equal(slot?.end_time, "");
  assert.equal(slot?.selected_place_id, null);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_options").get()?.n, 18);
  sql.close();
});

test("v3 repairs mixed v2 slot without changing its selection or options", async () => {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync("sql/trip-guide/schema.sql", "utf8"));
  const db = makeDb(sql);
  await seedBreakfastCandidates(db as unknown as D1Database);
  sql.exec("DELETE FROM trip_guide_meta WHERE key='seed_d2_breakfast_slot_repair_v3'; INSERT INTO trip_guide_slots(id,day,start_time,end_time,title,kind,time_mode) VALUES ('legacy-mixed',2,'08:00','09:00','早餐、取車','flex','flexible'); UPDATE trip_guide_options SET slot_id='legacy-mixed'; DELETE FROM trip_guide_slots WHERE id='d2-breakfast-flex-v3'; UPDATE trip_guide_slots SET title='早餐、取車',start_time='08:00',end_time='09:00'; INSERT INTO trip_guide_places(id,day,name,category) VALUES ('wemo',2,'WeMo','交通'); UPDATE trip_guide_slots SET selected_place_id='wemo';");
  const old = sql.prepare("SELECT id FROM trip_guide_slots").get()?.id;
  await seedBreakfastCandidates(db as unknown as D1Database);
  assert.equal(sql.prepare("SELECT selected_place_id FROM trip_guide_slots WHERE id=?").get(old!)?.selected_place_id, "wemo");
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_options WHERE slot_id=?").get(old!)?.n, 18);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_options WHERE slot_id='d2-breakfast-flex-v3'").get()?.n, 18);
  assert.equal(sql.prepare("SELECT start_time FROM trip_guide_slots WHERE id='d2-breakfast-flex-v3'").get()?.start_time, "");
  await seedBreakfastCandidates(db as unknown as D1Database);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_slots").get()?.n, 2);
  sql.close();
});
