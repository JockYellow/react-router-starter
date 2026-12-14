import test from "node:test";
import assert from "node:assert/strict";
import { orderItems, parseSnapshot, registrationState } from "../../app/features/tracking/tracking";
import { limitedJson, saveSnapshot, readSnapshot } from "../../app/features/tracking/storage.server";
import { DatabaseSync } from "node:sqlite";

const item = {id:"event-a", title:"測試賽事", eventDate:"2027-04-10", sourceUrl:"https://example.org/race", fields:{
  registrationOpens:"2026-12-15T03:00:00Z", registrationCloses:"2026-12-23", distances:"21K · NT$1,000"}};
const payload = {schemaVersion:1, category:"running", updatedAt:"2026-12-14T09:00:00Z", items:[item]};
test("publishes only supported category fields and rejects duplicate IDs, invalid dates and unsafe URLs", () => {
  assert.ok(parseSnapshot(payload));
  assert.equal(parseSnapshot({...payload, category:"events"}), null);
  assert.equal(parseSnapshot({...payload, items:[item,item]}), null);
  for (const partial of [{privateNote:"secret"},{eventDate:"2027-02-30"},{sourceUrl:"javascript:alert(1)"},{sourceUrl:"https://me:pw@example.org/a"},{fields:{followed:"yes"}}]) {
    assert.equal(parseSnapshot({...payload,items:[{...item,...partial}]}),null);
  }
});
test("uses Taipei date-only boundaries and does not invent a time", () => {
  assert.equal(registrationState(item, Date.parse("2026-12-15T02:59:59Z")),"upcoming");
  assert.equal(registrationState(item, Date.parse("2026-12-15T03:00:00Z")),"window");
  assert.equal(registrationState(item, Date.parse("2026-12-22T16:00:00Z")),"check");
  assert.equal(registrationState(item, Date.parse("2026-12-23T16:00:00Z")),"closed");
  assert.equal(orderItems([{...item,id:"b",fields:{}},item],Date.parse("2026-12-15T05:00:00Z"))[0].id,"event-a");
});
test("bounded JSON rejects an oversized request", async () => {
  await assert.rejects(limitedJson(new Request("https://example.org", {method:"POST",body:"x".repeat(65537)})),
    (err:unknown) => err instanceof Response && err.status === 413);
});
test("SQLite write/readback, retry, stale write, and replacement", async () => {
  const sqlite = new DatabaseSync(":memory:");
  const db = {
    prepare(sql:string) {
      const wrap = (args:string[] = []) => ({
        sql, args,
        bind: (...bound:string[]) => wrap(bound),
        first: async () => sqlite.prepare(sql).get(...args) ?? null,
      });
      return wrap();
    },
    async batch(statements:{sql:string,args:string[]}[]) {
      return statements.map(({sql,args}) => {
        const stmt = sqlite.prepare(sql);
        if (sql.startsWith("SELECT")) return {results:stmt.all(...args)};
        return {meta:{changes:stmt.run(...args).changes}};
      });
    },
  } as unknown as D1Database;
  assert.equal(await readSnapshot(db,"running"),null);
  const parsed = parseSnapshot(payload)!;
  assert.deepEqual(await saveSnapshot(db,parsed),{changed:true,matches:true});
  assert.deepEqual(await saveSnapshot(db,parsed),{changed:false,matches:true});
  assert.deepEqual(await saveSnapshot(db,{...parsed,updatedAt:"2026-12-14T08:00:00Z"}),{changed:false,matches:false});
  assert.deepEqual(await readSnapshot(db,"running"),parsed);
  const latest = {...parsed,updatedAt:"2026-12-14T09:01:00Z"};
  assert.deepEqual(await saveSnapshot(db,latest),{changed:true,matches:true});
  assert.equal(await readSnapshot(db,"running").then(x=>x?.updatedAt),latest.updatedAt);
  sqlite.close();
});
