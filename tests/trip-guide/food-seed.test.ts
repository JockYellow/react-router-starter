import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { seedWantToGoFood } from "../../app/features/trip-guide/food-seed.server";

function makeDb(sql: DatabaseSync) {
  return {
    prepare(query: string) {
      let args: (string | number | null)[] = [];
      return {
        bind(...values: (string | number | null)[]) { args = values; return this; },
        async first() { return sql.prepare(query).get(...args) ?? null; },
        async all() { return { results: sql.prepare(query).all(...args) }; },
        run() { return sql.prepare(query).run(...args); },
      };
    },
    async batch(statements: { run(): unknown }[]) {
      sql.exec("BEGIN");
      try { for (const statement of statements) statement.run(); sql.exec("COMMIT"); }
      catch (error) { sql.exec("ROLLBACK"); throw error; }
    },
  };
}

test("want-to-go food seed inserts a capped curated set once", async () => {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync("sql/trip-guide/schema.sql", "utf8"));
  const db = makeDb(sql);
  await seedWantToGoFood(db as unknown as D1Database);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_places").get()?.n, 22);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_places WHERE rank='S'").get()?.n, 10);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_places WHERE day=0").get()?.n, 22);
  const bebu = sql.prepare("SELECT * FROM trip_guide_places WHERE id='want-bebu'").get();
  assert.equal(bebu?.rank, "S");
  assert.equal(JSON.parse(String(bebu?.opening_hours))["6"][0].opens, "11:00");
  assert.equal(JSON.parse(String(bebu?.opening_hours)).verified, false);
  // Rerunning is a no-op once the marker is set.
  await seedWantToGoFood(db as unknown as D1Database);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_places").get()?.n, 22);
  sql.close();
});

test("want-to-go food seed preserves an existing same-name record", async () => {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync("sql/trip-guide/schema.sql", "utf8"));
  sql.exec("INSERT INTO trip_guide_places(id,day,name,category,notes) VALUES ('mine',1,'廟口鴨香飯','小吃','使用者備註')");
  await seedWantToGoFood(makeDb(sql) as unknown as D1Database);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_places WHERE name='廟口鴨香飯'").get()?.n, 1);
  assert.equal(sql.prepare("SELECT notes FROM trip_guide_places WHERE id='mine'").get()?.notes, "使用者備註");
  assert.equal(sql.prepare("SELECT count(*) AS n FROM trip_guide_places").get()?.n, 22);
  sql.close();
});
