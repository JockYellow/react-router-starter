import type { DeckState } from "./duo-progress";

export const chapters = [
  { name: "從前的你", when: "行前", ids: [1,2,3,4,21] },
  { name: "慢慢認識", when: "行前", ids: [5,6,7,8,10] },
  { name: "關於我們", when: "見面後", ids: [11,12,13,14,22] },
  { name: "心的距離", when: "第二天", ids: [9,15,16,17,23] },
  { name: "未完待續", when: "第三天", ids: [18,19,20,24,25] },
  { name: "往後的日子", when: "旅後", ids: [26,27,28,29,30] },
];
export const moonModes = { pose: "雙人體位", hand: "手部", oral: "口部", all: "混抽" };
export type MoonMode = keyof typeof moonModes;
export function moonGroup(n: number) {
  return n >= 13 && n <= 15 ? "hand" : n >= 16 && n <= 20 ? "oral" : "pose";
}
export function openChapters(now = Date.now()) {
  const day = new Date(now + 8 * 3600000).toISOString().slice(0,10);
  return 4 + ["2027-01-03","2027-01-04"].filter(d => day >= d).length;
}
export function chapterOf(id: string) {
  const i = chapters.findIndex(c => c.ids.includes(Number(id.split("-")[1])));
  return i < 0 ? 1 : i + 1;
}
function selectedChapter(state: DeckState, opened: number) {
  // Chapter choices saved before mixed draws became the default should not pin a deck.
  if (!state.singleChapter || (opened === 6 && !state.dailyChoice)) return 0;
  return state.chapter ?? 0;
}
export function talkInfo(state: DeckState, ids: string[], opened = openChapters()) {
  const limit = Math.max(opened, state.unlocked);
  const selected = selectedChapter(state,opened);
  const available = ids.filter(id => !state.removed.includes(id) && chapterOf(id) <= limit);
  const pending = available.filter(id => !state.resolved.includes(id));
  const counts = chapters.map((_, i) => pending.filter(id => !state.held.includes(id) && chapterOf(id) === i+1).length);
  const held = pending.filter(id => state.held.includes(id));
  return { limit, selected, daily: opened === 6, counts, held: held.length,
    ready: pending.filter(id => (!selected || chapterOf(id) === selected) && !held.includes(id)).length };
}
export function inPool(s: DeckState, id: string, talk: boolean) {
  if (talk) {
    const opened = openChapters();
    const chapter = selectedChapter(s,opened);
    return (!chapter || chapterOf(id) === chapter) && !s.held.includes(id) && chapterOf(id) <= Math.max(opened,s.unlocked);
  }
  return s.moon === "all" || moonGroup(Number(id.split("-")[1])) === s.moon;
}

// Completed IDs are shared between filters. Old shuffled queues may predate the new cards.
export function drawFromPool(state: DeckState, ids: string[], talk: boolean, op: string, id: string, random = Math.random) {
  const s = { ...state };
  if (op === "duoRestore") return { ...s, removed: s.removed.filter(x => x !== id) };
  if (op === "duoReturn") s.held = [];
  if (op === "duoRemove") {
    s.removed = [...s.removed,id];
    s.favorites = s.favorites.filter(x => x !== id);
  }
  if (op === "duoHold") s.held = [...s.held,id];
  if (op === "duoComplete" || op === "duoSkip") s.resolved = [...new Set([...s.resolved,id])];
  if (id && s.active === id && op !== "duoDraw") {
    s.last = id;
    s.active = null;
    s.deferred = s.deferred.filter(x => x !== id);
    if (op === "duoDefer") s.deferred.push(id);
  }
  const pool = ids.filter(x => !s.removed.includes(x) && inPool(s,x,talk));
  if (s.active && pool.includes(s.active) && !s.resolved.includes(s.active)) return s;
  s.active = null;
  let left = pool.filter(x => !s.resolved.includes(x));
  if (!left.length && !talk && pool.length) {
    s.cycle++;
    s.resolved = s.resolved.filter(x => !pool.includes(x));
    left = pool;
  }
  const fresh = left.filter(x => !s.deferred.includes(x));
  const choices = fresh.length ? fresh : s.deferred.filter(x => left.includes(x));
  const candidates = choices.length > 1 ? choices.filter(x => x !== s.last) : choices;
  s.active = candidates[fresh.length ? Math.floor(random()*candidates.length) : 0] ?? null;
  s.deferred = s.deferred.filter(x => x !== s.active);
  return s;
}
