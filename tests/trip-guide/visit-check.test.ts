import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { updateV4 } from "../../app/features/trip-guide/plan-v4.server";

test("city check persists, restores, and validates candidate membership", async () => {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync("sql/trip-guide/schema.sql","utf8"));
  sql.exec("INSERT INTO trip_guide_slots(id,day,start_time,end_time,title,kind) VALUES ('v4-d1-city',1,'','','City','flex')");
  sql.exec("INSERT INTO trip_guide_places(id,day,name,category,status) VALUES ('p',1,'Place','景點','正常'),('other',1,'Other','景點','正常')");
  sql.exec("INSERT INTO trip_guide_options(slot_id,place_id,position) VALUES ('v4-d1-city','p',0)");
  const db = { prepare(query:string) {
    let args: (string|number|null)[] = [];
    const stmt = {
      bind(...values:(string|number|null)[]) { args=values; return stmt; },
      async first() { return sql.prepare(query).get(...args) ?? null; },
      async run() { return sql.prepare(query).run(...args); }
    };
    return stmt;
  }} as unknown as D1Database;
  const f = new FormData();
  for (const [k,v] of Object.entries({op:"visitCheck",id:"v4-d1-city",place:"p",value:"1"})) f.set(k,v);
  assert.equal((await updateV4(db,"owner",f)).status,200);
  assert.ok(sql.prepare("SELECT completed_at FROM trip_guide_visits").get()?.completed_at);
  assert.equal((await updateV4(db,"owner",f)).status,200);
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM trip_guide_visits").get()?.n,1);
  f.set("value","0");
  assert.equal((await updateV4(db,"owner",f)).status,200);
  assert.equal(sql.prepare("SELECT completed_at FROM trip_guide_visits").get()?.completed_at,null);
  f.set("place","other");
  assert.equal((await updateV4(db,"owner",f)).status,400);
  sql.close();
});
