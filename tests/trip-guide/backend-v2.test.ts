import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { handlePlanOperation } from "../../app/features/trip-guide/itinerary.server";

const columns = JSON.parse(readFileSync("sql/trip-guide/columns.json","utf8")) as Record<string,string[]>;
const schema = readFileSync("sql/trip-guide/schema.sql","utf8");
function migrate(db:DatabaseSync) {
 for (const [table, defs] of Object.entries(columns)) {
  const existing=new Set(db.prepare("PRAGMA table_info("+table+")").all().map(r=>r.name));
  for(const def of defs) if(!existing.has(def.split(" ")[0])) db.exec("ALTER TABLE "+table+" ADD COLUMN "+def);
 }
}
function binding(sql:DatabaseSync) {
 return {
  prepare(query:string) {
   let args: (string|number|null)[]=[];
   const statement={
    bind(...values:(string|number|null)[]){args=values;return statement;},
    async first(){return sql.prepare(query).get(...args)??null;},
    async all(){return {results:sql.prepare(query).all(...args)};},
    async run(){return {meta:{changes:sql.prepare(query).run(...args).changes}};}
   };
   return statement;
  },
  async batch(statements:{run:()=>Promise<unknown>}[]){sql.exec("BEGIN");try{const results=[];for(const s of statements)results.push(await s.run());sql.exec("COMMIT");return results;}catch(e){sql.exec("ROLLBACK");throw e;}}
 };
}
test("upgrade is repeatable and preserves existing choices and votes",()=>{
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE trip_guide_slots(id TEXT PRIMARY KEY, selected_place_id TEXT, skipped INTEGER); CREATE TABLE trip_guide_places(id TEXT PRIMARY KEY); CREATE TABLE trip_guide_reactions(role TEXT,place_id TEXT,favorite INTEGER,vote INTEGER); INSERT INTO trip_guide_slots VALUES ('s','p',1); INSERT INTO trip_guide_places VALUES ('p'); INSERT INTO trip_guide_reactions VALUES ('guest','p',1,1)");
 migrate(db);migrate(db);
 assert.equal(db.prepare("SELECT selected_place_id FROM trip_guide_slots").get()?.selected_place_id,"p");
 assert.equal(db.prepare("SELECT vote FROM trip_guide_reactions").get()?.vote,1);
 assert.equal(db.prepare("SELECT travel_minutes FROM trip_guide_slots").get()?.travel_minutes,null);
 db.close();
});
test("completion works for fixed slots and rejects skipped slots",async()=>{
 const db=new DatabaseSync(":memory:");db.exec(schema);
 db.exec("INSERT INTO trip_guide_slots(id,day,start_time,end_time,title,kind) VALUES ('s',1,'10:00','11:00','activity','fixed')");
 const d=binding(db) as unknown as D1Database;
 const form=new FormData();form.set("op","complete");form.set("id","s");form.set("value","1");
 assert.equal((await handlePlanOperation(d,"guest",form)).status,200);
 assert.ok(db.prepare("SELECT completed_at FROM trip_guide_slots").get()?.completed_at);
 db.exec("UPDATE trip_guide_slots SET skipped=1");
 assert.equal((await handlePlanOperation(d,"guest",form)).status,400);db.close();
});
test("flexible slot accepts empty times and guest cannot lock it",async()=>{
 const db=new DatabaseSync(":memory:");db.exec(schema);
 const d=binding(db) as unknown as D1Database;
 const f=new FormData();for(const [k,v] of Object.entries({op:"saveSlot",day:"2",title:"Breakfast",kind:"flex",time_mode:"flexible"}))f.set(k,v);
 assert.equal((await handlePlanOperation(d,"guest",f)).status,200);
 assert.equal(db.prepare("SELECT time_mode FROM trip_guide_slots").get()?.time_mode,"flexible");
 f.set("kind","fixed");assert.equal((await handlePlanOperation(d,"guest",f)).status,403);db.close();
});

test("legacy edits retain mode and metadata, start-only fixed time works",async()=>{
 const db=new DatabaseSync(":memory:");db.exec(schema);
 db.exec("INSERT INTO trip_guide_slots(id,day,start_time,end_time,title,kind,time_mode,period,travel_minutes) VALUES ('s',1,'','','Breakfast','flex','flexible','morning',15)");
 const d=binding(db) as unknown as D1Database;
 const f=new FormData();for(const [k,v] of Object.entries({op:"saveSlot",id:"s",day:"1",title:"Breakfast",kind:"flex"}))f.set(k,v);
 assert.equal((await handlePlanOperation(d,"guest",f)).status,200);
 assert.deepEqual({...db.prepare("SELECT time_mode,period,travel_minutes FROM trip_guide_slots").get()},{time_mode:"flexible",period:"morning",travel_minutes:15});
 f.set("time_mode","preferred");f.set("kind","main");f.set("start_time","12:15");
 assert.equal((await handlePlanOperation(d,"guest",f)).status,200);db.close();
});
test("import retains flexible metadata and moving untimed slots preserves time",async()=>{
 const db=new DatabaseSync(":memory:");db.exec(schema);
 const d=binding(db) as unknown as D1Database;
 const f=new FormData();f.set("op","importPlan");
 const base={day:2,start_time:"",end_time:"",title:"Breakfast",kind:"flex",notes:"",selected_place_id:null,skipped:0,time_mode:"flexible",period:"breakfast",travel_minutes:15};
 f.set("payload",JSON.stringify({version:1,slots:[{...base,id:"a"},{...base,id:"b",title:"Lunch"}],options:[]}));
 assert.equal((await handlePlanOperation(d,"owner",f)).status,200);
 assert.equal(db.prepare("SELECT time_mode FROM trip_guide_slots WHERE id='a'").get()?.time_mode,"flexible");
 f.set("op","moveSlot");f.set("id","a");f.set("direction","down");
 assert.equal((await handlePlanOperation(d,"guest",f)).status,200);
 const rows=db.prepare("SELECT id,start_time,end_time FROM trip_guide_slots ORDER BY sort_order").all();
 assert.deepEqual(rows.map(r=>r.id),["b","a"]);assert.ok(rows.every(r=>r.start_time===""&&r.end_time===""));db.close();
});

test("fixed indicators are protected even on inconsistent legacy rows",async()=>{
 const db=new DatabaseSync(":memory:");db.exec(schema);
 db.exec("INSERT INTO trip_guide_slots(id,day,start_time,end_time,title,kind,time_mode) VALUES ('a',1,'10:00','','A','flex','fixed'),('b',1,'12:00','','B','fixed','flexible')");
 const d=binding(db) as unknown as D1Database;
 const f=new FormData();
 for(const id of ["a","b"])for(const op of ["saveSlot","deleteSlot","clearSelection","addOption","removeOption","moveSlot"]){
  f.set("id",id);f.set("op",op);
  assert.equal((await handlePlanOperation(d,"guest",f)).status,403,op+":"+id);
 }
 f.set("op","unlockSlot");f.set("id","a");
 assert.equal((await handlePlanOperation(d,"guest",f)).status,403);
 assert.equal((await handlePlanOperation(d,"owner",f)).status,200);
 assert.deepEqual({...db.prepare("SELECT kind,time_mode FROM trip_guide_slots WHERE id='a'").get()},{kind:"main",time_mode:"preferred"});
 db.close();
});
test("reject mismatched kinds and modes for both roles",async()=>{
 const db=new DatabaseSync(":memory:");db.exec(schema);
 const d=binding(db) as unknown as D1Database;
 const f=new FormData();for(const [k,v] of Object.entries({op:"saveSlot",day:"1",title:"Test",kind:"flex",time_mode:"fixed",start_time:"10:00"}))f.set(k,v);
 assert.equal((await handlePlanOperation(d,"guest",f)).status,403);
 assert.equal((await handlePlanOperation(d,"owner",f)).status,400);
 f.set("kind","fixed");f.set("time_mode","flexible");
 assert.equal((await handlePlanOperation(d,"owner",f)).status,400);
 assert.equal(db.prepare("SELECT count(*) AS n FROM trip_guide_slots").get()?.n,0);db.close();
});

test("shared select endpoint rejects skip, restore and replacement on legacy fixed slots",async()=>{
 const {updateGuide}=await import("../../app/features/trip-guide/server");
 const db=new DatabaseSync(":memory:");db.exec(schema);
 db.exec("INSERT INTO trip_guide_slots(id,day,start_time,end_time,title,kind,time_mode) VALUES ('a',1,'10:00','','A','flex','fixed')");
 db.exec("INSERT INTO trip_guide_meta(key,value) VALUES ('guest_chapter','journey')");
 const guest="guest-secret-".repeat(3),owner="owner-secret-".repeat(3);
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("trip-guide/v1/"+guest));
 const cookie=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
 for(const choice of ["skip","restore","place-id"]){
  const body=new FormData();body.set("op","select");body.set("id","a");body.set("choice",choice);
  const request=new Request("https://example.test/trip-guide",{method:"POST",headers:{origin:"https://example.test",cookie:"trip_guide_access="+cookie},body});
  const context={env:{BLOG_DB:binding(db),TRIP_GUIDE_ADMIN_KEY:owner,TRIP_GUIDE_KEY:guest}};
  const response=await updateGuide({request,context} as unknown as Parameters<typeof updateGuide>[0]);
  assert.equal(response.status,400,choice);
 }
 assert.equal(db.prepare("SELECT skipped FROM trip_guide_slots").get()?.skipped,0);db.close();
});
