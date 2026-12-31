import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { advanceDeck, initialDeck } from "../app/features/trip-guide/duo-progress";
import { loadDuo, updateDuo } from "../app/features/trip-guide/duo.server";
import type { DuoDeck, DuoCard } from "../app/features/trip-guide/duo-types";
import { guestSettings } from "../app/features/trip-guide/guest-policy";
const journeyGuest = guestSettings({ guest_chapter: "journey" });

function cards(deck: DuoDeck, count: number): Pick<DuoCard, "id" | "kind">[] {
  return Array.from({ length: count }, (_, i) => ({
    id: deck + "-" + i,
    kind: deck === "flirt" ? (i % 2 ? "activity" : "disclosure") : deck,
  }));
}
function database(migrate = true) {
  const sqlite = new DatabaseSync(":memory:");
  if (migrate) {
    sqlite.exec(readFileSync("migrations/2026-12-29-trip-guide-duo.sql", "utf8"));
    sqlite.exec(readFileSync("migrations/2026-12-30-duo-todo-author.sql", "utf8"));
  }
  function prepare(sql: string, args: (string | number | null)[] = []) {
    const statement = sqlite.prepare(sql);
    return {
      bind: (...values: (string | number | null)[]) => prepare(sql, values),
      first: async () => statement.get(...args) ?? null,
      all: async () => ({ results: statement.all(...args) }),
      run: async () => ({ meta: { changes: Number(statement.run(...args).changes) } }),
    };
  }
  return { sqlite, db: { prepare } as unknown as D1Database };
}
function form(fields: Record<string, string>) {
  const result = new FormData();
  for (const [key, value] of Object.entries(fields)) result.set(key, value);
  return result;
}

test("all photo and talk cards appear once, then stop", () => {
  for (const [deck, count] of [["photo", 30], ["talk", 20]] as const) {
    const items = cards(deck, count);
    let state = initialDeck();
    const seen = new Set<string>();
    for (let i = 0; i < count; i++) {
      state = advanceDeck(state, items, "duoDraw", deck, () => 0.25);
      assert.ok(state.active);
      seen.add(state.active);
      state = advanceDeck(state, items, i % 2 ? "duoSkip" : "duoComplete", deck);
    }
    assert.equal(seen.size, count);
    assert.equal(advanceDeck(state, items, "duoDraw", deck).active, null);
  }
});

test("flirt alternates unique disclosures and level-specific random activities, with manual stage changes", () => {
  const items: (Pick<DuoCard, "id" | "kind" | "subtitle">)[] = [
    ...Array.from({length: 20}, (_, i) => ({ id: "d" + i, kind: "disclosure" as const })),
    ...[8, 7, 5].flatMap((n, level) => Array.from({length: n}, (_, i) => ({
      id: "a" + level + "-" + i, kind: "activity" as const, subtitle: "L" + (level + 1),
    }))),
  ];
  let state = initialDeck();
  const disclosures = new Set<string>();
  for (let i = 0; i < 20; i++) {
    if (i === 3 || i === 12) state = advanceDeck(state, items, "duoNextStage", "flirt");
    state = advanceDeck(state, items, "duoDraw", "flirt", () => 0.5);
    assert.equal(state.active, "d" + i);
    disclosures.add(state.active!);
    state = advanceDeck(state, items, "duoComplete", "flirt");
    state = advanceDeck(state, items, "duoDraw", "flirt");
    const active = items.find(c => c.id === state.active);
    assert.equal(active?.kind, "activity");
    assert.equal(active?.subtitle, "L" + state.stage);
    state = advanceDeck(state, items, "duoSkip", "flirt");
  }
  assert.equal(disclosures.size, 20);
  for (let i = 0; i < 12; i++) {
    state = advanceDeck(state, items, "duoDraw", "flirt");
    assert.equal(items.find(c => c.id === state.active)?.kind, "activity");
    state = advanceDeck(state, items, "duoComplete", "flirt");
  }
});

test("intimacy cycles and deferred cards return after unseen cards", () => {
  const items = cards("intimacy", 20);
  let state = advanceDeck(initialDeck(), items, "duoDraw", "intimacy", () => 0.5);
  const first = state.active;
  state = advanceDeck(state, items, "duoDefer", "intimacy");
  for (let i = 0; i < 19; i++) {
    state = advanceDeck(state, items, "duoDraw", "intimacy");
    assert.notEqual(state.active, first);
    state = advanceDeck(state, items, "duoComplete", "intimacy");
  }
  state = advanceDeck(state, items, "duoDraw", "intimacy");
  assert.equal(state.active, first);
  state = advanceDeck(state, items, "duoComplete", "intimacy");
  state = advanceDeck(state, items, "duoDraw", "intimacy");
  assert.equal(state.cycle, 2);
  assert.ok(state.active);
});

test("D1 actions auto-advance, reject stale revisions, remove and restore cards", async () => {
  const { sqlite, db } = database();
  try {
    const insert = sqlite.prepare("INSERT INTO trip_guide_duo_cards(id,deck,kind,sort_order,title,text) VALUES (?,?,?,?,?,?)");
    for (let i = 0; i < 3; i++) insert.run("p" + i, "photo", "photo", i, "test", "test");
    const call = (op: string, fields: Record<string,string>) => updateDuo(db, op, form({deck: "photo", ...fields}));
    assert.equal((await call("duoDraw", {revision: "0"})).status, 200);
    let state = await loadDuo(db);
    const first = state.current.photo!.id;
    assert.equal(state.progress.photo, 0);
    assert.equal((await call("duoComplete", {id: first, revision: String(state.revisions.photo)})).status, 200);
    const staleRevision = state.revisions.photo;
    state = await loadDuo(db);
    assert.notEqual(state.current.photo?.id, first);
    assert.equal(state.progress.photo, 1);
    assert.equal((await call("duoComplete", {id: first, revision: String(staleRevision)})).status, 409);
    const removed = state.current.photo!.id;
    assert.equal((await call("duoRemove", {id: removed, revision: String(state.revisions.photo)})).status, 200);
    state = await loadDuo(db);
    assert.equal(state.removed.photo[0].id, removed);
    assert.equal(state.totals.photo, 2);
    assert.ok(state.current.photo);
    assert.equal((await call("duoComplete", {id: state.current.photo!.id, revision: String(state.revisions.photo)})).status, 200);
    state = await loadDuo(db);
    assert.equal(state.finished.photo, true);
    assert.equal(state.current.photo, null);
    assert.equal((await call("duoRestore", {id: removed, revision: String(state.revisions.photo)})).status, 200);
    state = await loadDuo(db);
    assert.equal(state.finished.photo, false);
    assert.equal((await call("duoDraw", {revision: String(state.revisions.photo)})).status, 200);
    assert.equal((await loadDuo(db)).current.photo?.id, removed);
  } finally { sqlite.close(); }
});

test("todos are idempotent and editable", async () => {
  const { sqlite, db } = database();
  try {
    const id = "123e4567-e89b-12d3-a456-426614174000";
    assert.equal((await updateDuo(db, "duoTodoAdd", form({id, text: " "}))).status, 400);
    for (let i = 0; i < 2; i++) assert.equal((await updateDuo(db, "duoTodoAdd", form({id, text: "Pack"}))).status, 200);
    assert.equal((await loadDuo(db)).todos.filter(t => t.id === id).length, 1);
    assert.equal((await updateDuo(db, "duoTodoAdd", form({id, text: "Other"}))).status, 409);
    await updateDuo(db, "duoTodoRename", form({id, text: "Pack bags"}));
    await updateDuo(db, "duoTodoToggle", form({id, done: "1"}));
    const todo = (await loadDuo(db)).todos.find(t => t.id === id)!;
    assert.equal(todo.text, "Pack bags");
    assert.equal(todo.done, 1);
    await updateDuo(db, "duoTodoDelete", form({id}));
    assert.equal((await loadDuo(db)).todos.filter(t => t.id === id).length, 0);
  } finally { sqlite.close(); }
});

test("legacy databases remain usable before migration", async () => {
  const { sqlite, db } = database(false);
  try {
    assert.equal((await loadDuo(db)).available, false);
    assert.equal((await updateDuo(db, "duoDraw", form({ deck: "photo" }))).status, 503);
  } finally { sqlite.close(); }
});

test("stage selection draws immediately and preserves per-stage cycles", async () => {
  const {sqlite, db} = database();
  try {
    const insert = sqlite.prepare("INSERT INTO trip_guide_duo_cards(id,deck,kind,sort_order,title,text,subtitle) VALUES (?,?,?,?,?,?,?)");
    insert.run("d1", "flirt", "disclosure", 1, "test", "test", null);
    insert.run("a1", "flirt", "activity", 2, "test", "test", "L1");
    insert.run("a2", "flirt", "activity", 3, "test", "test", "L2");
    const call = async (op: string, fields: Record<string,string>) => {
      const state = await loadDuo(db);
      return updateDuo(db, op, form({deck: "flirt", revision: String(state.revisions.flirt), ...fields}));
    };
    await call("duoDraw", {});
    await call("duoComplete", {id: "d1"});
    assert.equal((await loadDuo(db)).current.flirt?.id, "a1");
    const oldRevision = (await loadDuo(db)).revisions.flirt;
    assert.equal((await call("duoSetStage", {stage: "2"})).status, 200);
    let state = await loadDuo(db);
    assert.equal(state.stage, 2);
    assert.equal(state.current.flirt?.id, "a2");
    assert.equal((await call("duoSetStage", {stage: "3", revision: String(oldRevision)})).status, 409);
    await call("duoComplete", {id: "a2"});
    await call("duoSetStage", {stage: "1"});
    state = await loadDuo(db);
    assert.equal(state.stage, 1);
    assert.equal(state.current.flirt?.id, "a1");
    await call("duoComplete", {id: "a1"});
    assert.notEqual((await loadDuo(db)).current.flirt?.id, "d1");
  } finally { sqlite.close(); }
});

test("flirt falls back to remaining disclosures when all current-stage activities are removed", async () => {
  const { sqlite, db } = database();
  try {
    const insert = sqlite.prepare("INSERT INTO trip_guide_duo_cards(id,deck,kind,sort_order,title,text,subtitle) VALUES (?,?,?,?,?,?,?)");
    insert.run("d1", "flirt", "disclosure", 1, "test", "test", null);
    insert.run("a1", "flirt", "activity", 2, "test", "test", "L1");
    insert.run("d2", "flirt", "disclosure", 3, "test", "test", null);
    const call = async (op: string, id = "") => {
      const state = await loadDuo(db);
      return updateDuo(db, op, form({deck: "flirt", revision: String(state.revisions.flirt), id}));
    };
    await call("duoDraw");
    await call("duoComplete", "d1");
    assert.equal((await loadDuo(db)).current.flirt?.id, "a1");
    await call("duoRemove", "a1");
    assert.equal((await loadDuo(db)).current.flirt?.id, "d2");
    await call("duoComplete", "d2");
    const finished = await loadDuo(db);
    assert.equal(finished.current.flirt, null);
    assert.equal(finished.finished.flirt, true);
    await call("duoRestore", "a1");
    assert.equal((await loadDuo(db)).finished.flirt, false);
    await call("duoDraw");
    assert.equal((await loadDuo(db)).current.flirt?.id, "a1");
  } finally { sqlite.close(); }
});

test("restoring the last removed card after exhaustion makes it drawable without repeating completed cards", async () => {
  const {sqlite, db} = database();
  try {
    const insert = sqlite.prepare("INSERT INTO trip_guide_duo_cards(id,deck,kind,sort_order,title,text) VALUES (?,?,?,?,?,?)");
    insert.run("p1", "photo", "photo", 1, "test", "test");
    insert.run("p2", "photo", "photo", 2, "test", "test");
    const call = async (op: string, id = "") => {
      const state = await loadDuo(db);
      return updateDuo(db, op, form({deck: "photo", revision: String(state.revisions.photo), id}));
    };
    await call("duoDraw");
    await call("duoComplete", (await loadDuo(db)).current.photo!.id);
    const last = (await loadDuo(db)).current.photo!.id;
    await call("duoRemove", last);
    assert.equal((await loadDuo(db)).finished.photo, true);
    await call("duoRestore", last);
    await call("duoDraw");
    assert.equal((await loadDuo(db)).current.photo?.id, last);
    await call("duoComplete", last);
    assert.equal((await loadDuo(db)).finished.photo, true);
  } finally {sqlite.close();}
});
test("reset clears progress while preserving removed cards and rejects stale revisions", async () => {
  const { sqlite, db } = database();
  try {
    const insert = sqlite.prepare("INSERT INTO trip_guide_duo_cards(id,deck,kind,sort_order,title,text) VALUES (?,?,?,?,?,?)");
    for (let i = 0; i < 3; i++) insert.run("p" + i, "photo", "photo", i, "test", "test");
    const call = (op: string, fields: Record<string,string>) => updateDuo(db, op, form({deck: "photo", ...fields}));
    await call("duoDraw", {revision: "0"});
    let state = await loadDuo(db);
    await call("duoRemove", {id: state.current.photo!.id, revision: String(state.revisions.photo)});
    state = await loadDuo(db);
    await call("duoComplete", {id: state.current.photo!.id, revision: String(state.revisions.photo)});
    state = await loadDuo(db);
    const removed = state.removed.photo[0].id;
    const revision = String(state.revisions.photo);
    assert.equal((await call("duoReset", {revision})).status, 200);
    assert.equal((await call("duoReset", {revision})).status, 409);
    state = await loadDuo(db);
    assert.equal(state.progress.photo, 0);
    assert.equal(state.current.photo, null);
    assert.equal(state.removed.photo[0].id, removed);
    assert.equal(state.allCards.photo.length, 3);
  } finally { sqlite.close(); }
});

test("guest cannot access or change private decks and wishes are shared without author attribution", async () => {
  const { sqlite, db } = database();
  try {
    const insert = sqlite.prepare("INSERT INTO trip_guide_duo_cards(id,deck,kind,sort_order,title,text) VALUES (?,?,?,?,?,?)");
    insert.run("f1", "flirt", "disclosure", 1, "private", "private");
    insert.run("i1", "intimacy", "intimacy", 1, "private", "private");
    await updateDuo(db, "duoDraw", form({deck: "flirt", revision: "0"}), "owner");
    const guest = await loadDuo(db, "guest");
    assert.equal(guest.current.flirt, undefined);
    assert.equal(guest.totals.flirt, undefined);
    assert.equal(guest.revisions.flirt, undefined);
    assert.equal(guest.allCards.intimacy, undefined);
    assert.equal(guest.removed.flirt, undefined);
    assert.equal((await updateDuo(db, "duoDraw", form({deck: "intimacy", revision: "0"}), "guest")).status, 403);
    assert.equal((await updateDuo(db, "duoReset", form({deck: "photo", revision: "0"}), "guest")).status, 403);
    const id = "123e4567-e89b-12d3-a456-426614174000";
    assert.equal((await updateDuo(db, "duoTodoAdd", form({id, text: "願望", author: "owner"}), "guest")).status, 200);
    assert.equal(sqlite.prepare("SELECT author FROM trip_guide_duo_todos WHERE id=?").get(id)?.author, null);
    sqlite.prepare("UPDATE trip_guide_duo_todos SET author='owner' WHERE id=?").run(id);
    const ownerWish = (await loadDuo(db, "owner")).todos.find(t => t.id === id);
    const guestWish = (await loadDuo(db, "guest")).todos.find(t => t.id === id);
    assert.ok(ownerWish);
    assert.deepEqual(ownerWish, guestWish);
    assert.equal(Object.hasOwn(ownerWish, "author"), false);
  } finally { sqlite.close(); }
});

test("guest chapter and switches control both API data and writes", async () => {
  const {sqlite, db} = database();
  try {
    sqlite.prepare("INSERT INTO trip_guide_duo_cards(id,deck,kind,sort_order,title,text) VALUES (?,?,?,?,?,?)").run("p1","photo","photo",1,"photo","photo");
    sqlite.prepare("INSERT INTO trip_guide_duo_cards(id,deck,kind,sort_order,title,text) VALUES (?,?,?,?,?,?)").run("f1","flirt","disclosure",1,"private","private");
    const before = guestSettings({guest_wishes_visible:"0"});
    const journey = guestSettings({guest_chapter:"journey"});
    const full = guestSettings({guest_chapter:"full",guest_flirt_visible:"1"});
    assert.deepEqual((await loadDuo(db,"guest",before)).todos, []);
    assert.equal((await updateDuo(db,"duoTodoAdd",form({id:"123e4567-e89b-12d3-a456-426614174000",text:"x"}),"guest",before)).status,403);
    assert.equal((await updateDuo(db,"duoDraw",form({deck:"photo",revision:"0"}),"guest",before)).status,403);
    assert.equal((await updateDuo(db,"duoDraw",form({deck:"photo",revision:"0"}),"guest",journey)).status,200);
    assert.equal((await loadDuo(db,"guest",journey)).current.photo?.id,"p1");
    assert.equal((await updateDuo(db,"duoDraw",form({deck:"flirt",revision:"0"}),"guest",journey)).status,403);
    assert.equal((await updateDuo(db,"duoDraw",form({deck:"flirt",revision:"0"}),"guest",guestSettings({guest_chapter:"full"}))).status,403);
    assert.equal((await updateDuo(db,"duoDraw",form({deck:"intimacy",revision:"0"}),"guest",full)).status,403);
    assert.equal((await updateDuo(db,"duoDraw",form({deck:"flirt",revision:"0"}),"guest",full)).status,200);
    assert.ok((await loadDuo(db,"guest",full)).current.flirt);
    assert.equal((await loadDuo(db,"guest",journey)).current.flirt,undefined);
  } finally {sqlite.close();}
});

test("flirt mode changes preserve unfinished cards and respect one-shot questions, stage and removal", async () => {
  const {sqlite, db} = database();
  try {
    const insert = sqlite.prepare("INSERT INTO trip_guide_duo_cards(id,deck,kind,sort_order,title,text,subtitle) VALUES (?,'flirt',?,?,'test','test',?)");
    insert.run("d1","disclosure",1,null);
    insert.run("d2","disclosure",2,null);
    insert.run("a1","activity",3,"L1");
    insert.run("a2","activity",4,"L2");
    async function act(op: string, fields: Record<string,string> = {}) {
      const before = await loadDuo(db);
      const result = await updateDuo(db, op, form({deck:"flirt", revision:String(before.revisions.flirt), id:before.current.flirt?.id ?? "", ...fields}));
      assert.equal(result.status, 200);
      return loadDuo(db);
    }
    assert.equal((await act("duoDraw")).current.flirt?.id, "d1");
    assert.equal((await act("duoSetMode",{mode:"activity"})).current.flirt?.id,"a1");
    assert.equal((await act("duoComplete")).current.flirt?.id,"a1");
    assert.equal((await act("duoSetStage",{stage:"2"})).current.flirt?.id,"a2");
    assert.equal((await act("duoSetMode",{mode:"disclosure"})).current.flirt?.id,"d1");
    assert.equal((await act("duoDefer")).current.flirt?.id,"d2");
    assert.equal((await act("duoComplete")).current.flirt?.id,"d1");
    const finished = await act("duoComplete");
    assert.equal(finished.finished.flirt,true);
    assert.equal(finished.current.flirt,null);
    assert.equal(finished.flirtMode,"disclosure");
    assert.equal((await act("duoSetMode",{mode:"mixed"})).current.flirt?.id,"a2");
    assert.equal((await act("duoRemove")).finished.flirt,true);
    assert.equal((await act("duoSetStage",{stage:"1"})).current.flirt?.id,"a1");
    assert.equal((await updateDuo(db,"duoSetMode",form({deck:"flirt",mode:"mixed",revision:"0"}),"guest")).status,403);
    assert.equal((await updateDuo(db,"duoSetMode",form({deck:"flirt",mode:"bad",revision:"0"}))).status,400);
  } finally { sqlite.close(); }
});

test("shared favorites survive completing and resetting a deck, and removal clears them", async () => {
  const { sqlite, db } = database();
  try {
    sqlite.prepare("INSERT INTO trip_guide_duo_cards(id,deck,kind,sort_order,title,text) VALUES ('p1','photo','photo',1,'test','test')").run();
    // A pre-existing deck JSON contains no favorites property.
    const legacy = initialDeck() as Partial<ReturnType<typeof initialDeck>>;
    delete legacy.favorites;
    sqlite.prepare("INSERT INTO trip_guide_duo_decks(deck,state_json,revision) VALUES ('photo',?,0)").run(JSON.stringify(legacy));
    const act = async (op: string, payload: Record<string, string> = {}, role: "owner" | "guest" = "owner") => {
      const before = await loadDuo(db, role, journeyGuest);
      return updateDuo(db, op, form({ deck: "photo", revision: String(before.revisions.photo), ...payload }), role, journeyGuest);
    };
    assert.deepEqual((await loadDuo(db)).favorites.photo, []);
    assert.equal((await act("duoDraw")).status, 200);
    const original = await loadDuo(db);
    assert.equal((await act("duoFavorite", { id: "p1", value: "1" }, "guest")).status, 200);
    const saved = await loadDuo(db);
    assert.equal(saved.current.photo?.id, original.current.photo?.id);
    assert.equal(saved.progress.photo, original.progress.photo);
    assert.equal(saved.favorites.photo[0].id, "p1");
    assert.equal((await act("duoFavorite", { id: "p1", value: "0", revision: String(original.revisions.photo) })).status, 409);
    assert.equal((await act("duoComplete", { id: "p1" })).status, 200);
    assert.equal((await loadDuo(db, "guest", journeyGuest)).favorites.photo[0].id, "p1");
    assert.equal((await act("duoReset")).status, 200);
    assert.equal((await loadDuo(db)).favorites.photo[0].id, "p1");
    assert.equal((await act("duoDraw")).status, 200);
    assert.equal((await act("duoRemove", { id: "p1" })).status, 200);
    assert.deepEqual((await loadDuo(db)).favorites.photo, []);
    assert.equal((await act("duoFavorite", { id: "p1", value: "1" })).status, 400);
    assert.equal((await act("duoFavorite", { deck: "flirt", id: "p1", value: "1" }, "guest")).status, 403);
  } finally { sqlite.close(); }
});

test("owner text edits preserve card identity, stage and progress, and reject stale edits", async () => {
  const {db,sqlite}=database();
  sqlite.prepare("INSERT INTO trip_guide_duo_cards(id,deck,kind,sort_order,title,text,depths) VALUES (?,?,?,?,?,?,?)").run("test-talk","talk","talk",1,"原名稱","原內容",JSON.stringify(["一","二","三"]));
  const before=await loadDuo(db,"owner");
  const card=before.allCards.talk[0];
  const draft={...card,title:"測試文字",depths:card.depths?.map((_,i)=>`問題 ${i+1}`)};
  const payload=form({op:"duoEditText",deck:card.deck,id:card.id,original:JSON.stringify(card),draft:JSON.stringify(draft)});
  assert.equal((await updateDuo(db,"duoEditText",payload,"guest",journeyGuest)).status,403);
  assert.equal((await updateDuo(db,"duoEditText",payload,"owner")).status,200);
  const after=await loadDuo(db,"owner");
  assert.equal(after.allCards.talk[0].title,draft.title);
  assert.deepEqual(after.allCards.talk[0].depths,draft.depths);
  assert.deepEqual(after.revisions,before.revisions);
  assert.equal((await updateDuo(db,"duoEditText",payload,"owner")).status,409);
  sqlite.close();
});

import { chapters, openChapters, chapterOf, drawFromPool, moonGroup, talkInfo } from "../app/features/trip-guide/duo-pools";

test("Taipei chapter boundaries and daily mode cover 30 distinct questions", () => {
  const ids = chapters.flatMap(c => c.ids.map(n => "talk-"+String(n).padStart(2,"0")));
  assert.equal(new Set(ids).size,30);
  for (let day=3;day<=4;day++) {
    const midnight=Date.parse("2027-01-0"+day+"T00:00:00+08:00");
    assert.equal(openChapters(midnight-1),day+1);
    assert.equal(openChapters(midnight),day+2);
  }
  const s={...initialDeck(),resolved:["talk-02"],removed:["talk-12"],held:["talk-24"]};
  assert.equal(talkInfo(s,ids,6).ready,27);
  assert.equal(openChapters(Date.parse("2026-12-31T12:00:00+08:00")),4);
  assert.equal(talkInfo({...s,chapter:2},ids,4).ready,18);
  assert.equal(talkInfo(s,ids,5).ready,22);
});

test("old shuffled decks gain new cards, held cards wait for return and completed chapters stop", () => {
  const ids=Array.from({length:30},(_,i)=>"talk-"+String(i+1).padStart(2,"0"));
  let s=initialDeck();
  s.singleChapter=true; s.chapter=1; s.order=ids.slice(0,20); s.cursor=20; s.resolved=ids.slice(0,20);
  s=drawFromPool(s,ids,true,"duoDraw","");assert.equal(s.active,"talk-21");
  s=drawFromPool(s,ids,true,"duoHold","talk-21");assert.equal(s.active,null);
  s=drawFromPool(s,ids,true,"duoReturn","");assert.equal(s.active,"talk-21");
  s=drawFromPool(s,ids,true,"duoComplete","talk-21");assert.equal(s.active,null);
  s.chapter=3;s.unlocked=3;
  s=drawFromPool(s,ids,true,"duoPool","");assert.equal(chapterOf(s.active!),3);
  assert.equal(s.resolved.length,21);
});

test("moon categories consume shared progress and repeat only after the selected pool ends",()=>{
  const ids=Array.from({length:30},(_,i)=>"intimacy-"+String(i+1).padStart(2,"0"));
  const draw=(s:ReturnType<typeof initialDeck>,op:string)=>drawFromPool(s,ids,false,op,op==="duoComplete"?s.active!:"",()=>0);
  let s=draw(initialDeck(),"duoDraw");
  const seen=new Set();
  for(let i=0;i<22;i++){
    assert.equal(moonGroup(Number(s.active!.slice(-2))),"pose");
    seen.add(s.active);s=draw(s,"duoComplete");
  }
  assert.equal(seen.size,22);assert.equal(s.cycle,2);
  s=draw(s,"duoComplete");const previous=s.last;
  s.moon="hand";s=draw(s,"duoPool");assert.equal(s.active,"intimacy-13");
  s=draw(s,"duoComplete");s.moon="all";s=draw(s,"duoPool");
  assert(s.resolved.includes(previous!) && s.resolved.includes("intimacy-13"));
});

test("repeatable inserts, guest chapter restrictions, shared selections and revision checks", async t=>{
  t.mock.method(Date,"now",()=>Date.parse("2026-12-31T12:00:00+08:00"));
  const {db,sqlite}=database();
  try {
    const sql=readFileSync("migrations/2026-12-31-duo-thirty.sql","utf8");
    sqlite.exec(sql);sqlite.exec(sql);
    const before=await loadDuo(db);
    assert.equal(before.allCards.talk.length,10);assert.equal(before.allCards.intimacy.length,10);
    assert(before.allCards.talk.every(c=>c.depths?.length===3&&c.depths[0]===c.text));
    const payload=form({deck:"talk",mode:"5",unlock:"1",revision:"0"});
    assert.equal((await updateDuo(db,"duoPool",payload,"guest",journeyGuest)).status,403);
    assert.equal((await updateDuo(db,"duoPool",payload)).status,200);
    assert.equal((await updateDuo(db,"duoPool",payload)).status,409);
    const guest=await loadDuo(db,"guest",journeyGuest);
    assert.equal(chapterOf(guest.current.talk!.id),5);assert.equal(guest.moonMode,undefined);
    assert.equal(guest.allCards.talk.length,0);
  } finally {sqlite.close();}
});

test("after the trip, unfinished chapters mix by default until a chapter is chosen again", async t=>{
  let now=Date.parse("2027-01-03T23:59:00+08:00");
  t.mock.method(Date,"now",()=>now);
  const {db,sqlite}=database();
  try {
    sqlite.exec(readFileSync("migrations/2026-12-31-duo-thirty.sql","utf8"));
    const pick=(mode:string,revision:string)=>updateDuo(db,"duoPool",form({deck:"talk",mode,revision}));
    assert.equal((await pick("3","0")).status,200);
    assert.equal((await loadDuo(db)).talkInfo?.selected,3);
    now+=60000;
    const daily=await loadDuo(db);
    assert.equal(daily.talkInfo?.selected,0);assert.equal(daily.talkInfo?.ready,10);
    assert.equal(daily.current.talk?.id,"talk-22");
    assert.equal((await pick("6","1")).status,200);
    assert.equal((await loadDuo(db)).talkInfo?.selected,6);
  } finally {sqlite.close();}
});

test("mixed conversation draws include chapters 1–4, with 5 and 6 added on their own dates", t => {
  let now=Date.parse("2026-12-31T12:00:00+08:00");
  t.mock.method(Date,"now",()=>now);
  const ids=Array.from({length:30},(_,i)=>"talk-"+String(i+1).padStart(2,"0"));
  let state=initialDeck();
  state.chapter=2; // legacy single chapter
  for (const [day,limit,count] of [[0,4,20],[3,5,5],[4,6,5]]) {
    if(day) now=Date.parse("2027-01-0"+day+"T00:00:00+08:00");
    assert.equal(talkInfo(state,ids).selected,0);
    assert.equal(talkInfo(state,ids).ready,count);
    state=drawFromPool(state,ids,true,"duoDraw","");
    const seen=new Set<string>();
    while(state.active){
      assert(chapterOf(state.active)<=limit);
      assert(!seen.has(state.active));
      seen.add(state.active);
      state=drawFromPool(state,ids,true,"duoComplete",state.active);
    }
    assert.equal(seen.size,count);
  }
  assert.equal(state.resolved.length,30);
});
