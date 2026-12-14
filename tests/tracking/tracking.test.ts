import test from "node:test";
import assert from "node:assert/strict";
import { getRaceSearch, orderItems, parseSnapshot, raceSearch, registrationState } from "../../app/features/tracking/tracking";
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

test("filters fee and start against the same group; missing values are not matches", () => {
  const a = {...item,id:"split",groups:[{distanceKm:21,startTime:"06:30",feeTwd:1200},{distanceKm:10,startTime:"08:00",feeTwd:800}]};
  const b = {...item,id:"eligible",groups:[{distanceKm:21,startTime:"06:45",feeTwd:900},{distanceKm:10,startTime:"07:30",feeTwd:500}]};
  const c = {...item,id:"unknown",groups:[{distanceKm:21,startTime:"06:10"}]};
  const criteria=getRaceSearch(new URLSearchParams("maxFee=1000&startTo=07%3A00&distance=half"));
  const now=Date.parse("2026-12-15T04:00:00Z");
  assert.deepEqual(raceSearch([a,b,c],criteria,now).map(x=>[x.item.id,x.groups[0].feeTwd]),[["eligible",900]]);
  const query=getRaceSearch(new URLSearchParams({q:"6:45 NT$900"}));
  assert.deepEqual(raceSearch([a,b,c],query,now).map(x=>x.item.id),["eligible"]);
});
test("sorts by minimum matching fee or earliest/latest start with missing values last", () => {
  const a = {...item,id:"split",groups:[{distanceKm:21,startTime:"06:30",feeTwd:1200},{distanceKm:10,startTime:"08:00",feeTwd:800}]};
  const b = {...item,id:"early",groups:[{distanceKm:21,startTime:"06:00",feeTwd:900}]};
  const c = {...item,id:"unknown",groups:[{distanceKm:21}]};
  const options = (sort:string) => getRaceSearch(new URLSearchParams({sort}));
  const now=Date.parse("2026-12-15T04:00:00Z");
  for (const [sort,expect] of Object.entries({price:["split","early","unknown"],priceDesc:["early","split","unknown"],start:["early","split","unknown"],startDesc:["split","early","unknown"]})) {
    assert.deepEqual(raceSearch([a,b,c],options(sort),now).map(x=>x.item.id),expect);
  }
  assert.equal(parseSnapshot({...payload,items:[{...item,groups:[{distanceKm:21,startTime:"24:00"}]}]}),null);
});

test("plain-text search matches numeric terms against one group without confusing a year for a fee", () => {
  const race = {...item, title:"2027 杏輝宜蘭馬拉松", groups:[
    {distanceKm:21,startTime:"05:40",feeTwd:1000},
    {distanceKm:11,startTime:"05:50",feeTwd:800},
  ]};
  const find = (q:string) => raceSearch([race],getRaceSearch(new URLSearchParams({q})),Date.parse("2026-12-14T04:00:00Z"));
  assert.equal(find("杏輝 05:40 800").length,0);
  assert.equal(find("杏輝 21k 800").length,0);
  assert.deepEqual(find("2027 杏輝 5:50 NT$800").map(result=>result.groups.map(g=>g.distanceKm)),[[11]]);
});
