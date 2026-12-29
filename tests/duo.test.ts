import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { advanceDeck, initialDeck } from "../app/features/trip-guide/duo-progress";
import { loadDuo, updateDuo } from "../app/features/trip-guide/duo.server";
import type { DuoDeck, DuoCard } from "../app/features/trip-guide/duo-types";

function cards(deck: DuoDeck, count: number): Pick<DuoCard, "id" | "kind">[] {
  return Array.from({ length: count }, (_, i) => ({
    id: deck + "-" + i,
    kind: deck === "flirt" ? (i % 2 ? "activity" : "disclosure") : deck,
  }));
}
function database(migrate = true) {
  const sqlite = new DatabaseSync(":memory:");
  if (migrate) sqlite.exec(readFileSync("migrations/2026-12-29-trip-guide-duo.sql", "utf8"));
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

test("D1 operations share state, reject stale cards, and manage todos", async () => {
  const { sqlite, db } = database();
  try {
    sqlite.prepare("INSERT INTO trip_guide_duo_cards(id,deck,kind,sort_order,title,text) VALUES (?,?,?,?,?,?)")
      .run("p1", "photo", "photo", 1, "test", "test");
    const results = await Promise.all([1, 2].map(() => updateDuo(db, "duoDraw", form({ deck: "photo" }))));
    assert.ok(results.every(r => r.status === 200));
    const state = await loadDuo(db);
    assert.equal(state.current.photo?.id, "p1");
    assert.equal(state.progress.photo, 0);
    assert.equal((await updateDuo(db, "duoComplete", form({ deck: "photo", id: "wrong" }))).status, 409);
    assert.equal((await updateDuo(db, "duoComplete", form({ deck: "photo", id: "p1" }))).status, 200);
    assert.equal((await updateDuo(db, "duoDraw", form({ deck: "photo" }))).status, 409);
    assert.equal((await updateDuo(db, "duoTodoAdd", form({ text: " " }))).status, 400);
    const todoId = "123e4567-e89b-12d3-a456-426614174000";
    await updateDuo(db, "duoTodoAdd", form({ id: todoId, text: "Pack" }));
    await updateDuo(db, "duoTodoAdd", form({ id: todoId, text: "Pack" }));
    const id = todoId;
    await updateDuo(db, "duoTodoRename", form({ id, text: "Pack bags" }));
    await updateDuo(db, "duoTodoToggle", form({ id, done: "1" }));
    const todo = (await loadDuo(db)).todos.find(item => item.id === id)!;
    assert.equal(todo.text, "Pack bags");
    assert.equal(todo.done, 1);
    await updateDuo(db, "duoTodoDelete", form({ id }));
    assert.equal((await loadDuo(db)).todos.length, 1);
  } finally { sqlite.close(); }
});

test("legacy databases remain usable before migration", async () => {
  const { sqlite, db } = database(false);
  try {
    assert.equal((await loadDuo(db)).available, false);
    assert.equal((await updateDuo(db, "duoDraw", form({ deck: "photo" }))).status, 503);
  } finally { sqlite.close(); }
});

test("stage changes are shared and stale requests cannot advance twice", async () => {
  const { sqlite, db } = database();
  try {
    const insert = sqlite.prepare("INSERT INTO trip_guide_duo_cards(id,deck,kind,sort_order,title,text,subtitle) VALUES (?,?,?,?,?,?,?)");
    insert.run("d1", "flirt", "disclosure", 1, "test", "test", null);
    insert.run("a1", "flirt", "activity", 2, "test", "test", "L1");
    insert.run("a2", "flirt", "activity", 3, "test", "test", "L2");
    await updateDuo(db, "duoDraw", form({ deck: "flirt" }));
    await updateDuo(db, "duoComplete", form({ deck: "flirt", id: "d1" }));
    await updateDuo(db, "duoDraw", form({ deck: "flirt" }));
    assert.equal((await loadDuo(db)).current.flirt?.id, "a1");
    const results = await Promise.all([1, 2].map(() => updateDuo(db, "duoNextStage", form({ deck: "flirt", stage: "1" }))));
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
    assert.equal((await loadDuo(db)).stage, 2);
    await updateDuo(db, "duoDraw", form({ deck: "flirt" }));
    assert.equal((await loadDuo(db)).current.flirt?.id, "a2");
    assert.equal((await updateDuo(db, "duoComplete", form({ deck: "flirt", id: "a1" }))).status, 409);
  } finally { sqlite.close(); }
});

