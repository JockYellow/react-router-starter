import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { migrate } from "../../scripts/trip-guide-migration-plan.mjs";
const columns=JSON.parse(readFileSync("sql/trip-guide/columns.json","utf8"));
const schema=readFileSync("sql/trip-guide/schema.sql","utf8");
function executor(db, failUpdate=false) {
 return sql=>{
  if(failUpdate&&sql.startsWith("UPDATE trip_guide_slots"))throw Error("simulated interruption");
  if(sql.startsWith("PRAGMA"))return [{results:db.prepare(sql).all()}];
  db.exec(sql);return [{results:[]}];
 };
}
test("interrupted upgrade retries only uninitialized rows",()=>{
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE trip_guide_slots(id TEXT PRIMARY KEY,kind TEXT); CREATE TABLE trip_guide_places(id TEXT PRIMARY KEY); INSERT INTO trip_guide_slots VALUES ('a','flex'),('b','main'),('c','fixed')");
 assert.throws(()=>migrate(executor(db,true),columns,()=>{}),/interruption/);
 db.exec("UPDATE trip_guide_slots SET time_mode='fixed' WHERE id='b'");
 migrate(executor(db),columns,()=>{});migrate(executor(db),columns,()=>{});
 assert.deepEqual(db.prepare("SELECT time_mode FROM trip_guide_slots ORDER BY id").all().map(r=>r.time_mode),["flexible","fixed","fixed"]);
 db.close();
});
test("fresh schema and migrated schema accept modes and preserve explicit settings",()=>{
 const db=new DatabaseSync(":memory:");db.exec(schema);
 db.exec("INSERT INTO trip_guide_slots(id,day,start_time,end_time,title,kind,time_mode) VALUES ('a',1,'','','A','flex','preferred'),('b',1,'','','B','flex',NULL)");
 migrate(executor(db),columns,()=>{});
 assert.deepEqual(db.prepare("SELECT time_mode FROM trip_guide_slots ORDER BY id").all().map(r=>r.time_mode),["preferred","flexible"]);
 assert.throws(()=>db.exec("UPDATE trip_guide_slots SET time_mode='invalid'"));db.close();
});

test("earlier non-null schema remains unchanged when mode provenance is unknown",()=>{
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE trip_guide_slots(id TEXT PRIMARY KEY,kind TEXT,time_mode TEXT NOT NULL DEFAULT 'fixed'); CREATE TABLE trip_guide_places(id TEXT PRIMARY KEY); INSERT INTO trip_guide_slots VALUES ('a','flex','fixed'),('b','main','preferred')");
 migrate(executor(db),columns,()=>{});
 assert.deepEqual(db.prepare("SELECT time_mode FROM trip_guide_slots ORDER BY id").all().map(r=>r.time_mode),["fixed","preferred"]);
 db.close();
});
