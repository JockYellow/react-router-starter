import type { DuoCard, DuoDeck, DuoState, FlirtMode } from "./duo-types";

export const duoDecks: DuoDeck[] = ["photo", "talk", "flirt", "intimacy"];
export type DeckState = {
  chapter: number | null; dailyChoice?: boolean; singleChapter?: boolean; unlocked: number; held: string[]; moon: import("./duo-pools").MoonMode;
  cursor: number; active: string | null; deferred: string[]; cycle: number; order: string[];
  resolved: string[]; stage: number; nextKind: "disclosure" | "activity"; last: string | null;
  mode: FlirtMode;
  removed: string[];
  favorites: string[];
  levels: Record<string, { order: string[]; cursor: number; cycle: number }>;
};
export type DeckAction = "duoDraw" | "duoComplete" | "duoSkip" | "duoDefer" | "duoNextStage";
export type OrderedCard = Pick<DuoCard, "id" | "kind" | "subtitle">;
export const initialDeck = (): DeckState => ({
  chapter: null, unlocked: 0, held: [], moon: "pose", cursor: 0, active: null, deferred: [], cycle: 1, order: [], resolved: [],
  stage: 1, mode: "mixed", nextKind: "disclosure", last: null, removed: [], favorites: [], levels: {},
});
export function emptyDuo(): DuoState {
  return {
    available: false, stage: 1, flirtMode: "mixed",
    allCards: { photo: [], talk: [], flirt: [], intimacy: [] },
    finished: { photo: false, talk: false, flirt: false, intimacy: false },
    revisions: { photo: 0, talk: 0, flirt: 0, intimacy: 0 },
    removed: { photo: [], talk: [], flirt: [], intimacy: [] },
    favorites: { photo: [], talk: [], flirt: [], intimacy: [] },
    current: { photo: null, talk: null, flirt: null, intimacy: null },
    progress: { photo: 0, talk: 0, flirt: 0, intimacy: 0 },
    totals: { photo: 0, talk: 0, flirt: 0, intimacy: 0 },
    cycles: { photo: 1, talk: 1, flirt: 1, intimacy: 1 }, todos: [],
  };
}
function shuffled(ids: string[], random: () => number, last: string | null): string[] {
  const result = [...ids];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  if (result.length > 1 && result[0] === last) [result[0], result[1]] = [result[1], result[0]];
  return result;
}
function activityStage(card: OrderedCard): number {
  return Number(/^L([123])/.exec(card.subtitle ?? "")?.[1] ?? 1);
}
export function deckFinished(state: DeckState, cards: OrderedCard[], deck: DuoDeck): boolean {
  if (deck === "flirt") {
    const available = cards.filter(c => !state.removed.includes(c.id));
    return !available.some(c => c.kind === "activity"
      ? state.mode !== "disclosure" && activityStage(c) === state.stage
      : state.mode !== "activity" && !state.resolved.includes(c.id));
  }
  if (deck === "intimacy") return cards.length > 0 && cards.every(c => state.removed.includes(c.id));
  return (deck === "photo" || deck === "talk") && cards.length > 0 &&
    cards.every(c => state.resolved.includes(c.id) || state.removed.includes(c.id));
}
/** Cards arrive in authored order. Disclosures are consumed once, in order. */
export function advanceDeck(state: DeckState, cards: OrderedCard[], action: DeckAction, deck: DuoDeck, random = Math.random): DeckState {
  if (!cards.length) return state;
  const ids = new Set(cards.map(c => c.id));
  const next: DeckState = {
    ...state, cursor: state.order.slice(0, state.cursor).filter(id => ids.has(id)).length,
    deferred: [...new Set(state.deferred.filter(id => ids.has(id)))],
    order: [...new Set(state.order.filter(id => ids.has(id)))],
    resolved: [...new Set(state.resolved.filter(id => ids.has(id)))],
    active: state.active && ids.has(state.active) ? state.active : null,
  };
  if (deck === "flirt") {
    const disclosures = cards.filter(c => next.mode !== "activity" && c.kind === "disclosure" && !next.resolved.includes(c.id));
    const activities = cards.filter(c => next.mode !== "disclosure" && c.kind === "activity" && activityStage(c) === next.stage);
    if (action === "duoNextStage") {
      if (next.stage < 3) {
        next.stage++;
        next.active = null;
        next.order = [];
        next.cursor = 0;
        next.cycle = 1;
      }
      return next;
    }
    if (action === "duoDraw") {
      if (next.active) return next;
      const disclosure = disclosures.find(c => !next.deferred.includes(c.id)) ??
        disclosures.find(c => c.id === next.deferred[0]);
      if (next.nextKind === "disclosure" && disclosure) {
        next.active = disclosure.id;
      } else if (activities.length) {
        if (!next.order.length) next.order = shuffled(activities.map(c => c.id), random, next.last);
        if (next.cursor >= next.order.length) {
          next.cycle++;
          next.cursor = 0;
          next.order = shuffled(activities.map(c => c.id), random, next.last);
        }
        next.active = next.order[next.cursor];
      } else if (disclosure) {
        next.active = disclosure.id;
      }
      return next;
    }
    if (next.active) {
      const card = cards.find(c => c.id === next.active);
      if (!card) return next;
      if (action !== "duoDefer" && !next.resolved.includes(card.id)) next.resolved.push(card.id);
      if (card.kind === "activity") next.cursor++;
      else {
        next.deferred = next.deferred.filter(id => id !== card.id);
        if (action === "duoDefer") next.deferred.push(card.id);
      }
      next.last = card.id;
      next.nextKind = card.kind === "disclosure" ? "activity" : "disclosure";
      next.active = null;
    }
    return next;
  }
  if (action === "duoNextStage") return next;
  if (action === "duoDraw") {
    if (next.active) return next;
    if (!next.order.length) next.order = shuffled(cards
      .filter(c => deck === "intimacy" || !next.resolved.includes(c.id))
      .map(c => c.id), random, next.last);
    if (next.cursor < next.order.length) {
      next.active = next.order[next.cursor++];
    } else if (next.deferred.length) {
      next.active = next.deferred.shift() ?? null;
    } else if (deck === "intimacy") {
      next.cycle++;
      next.order = shuffled(cards.map(c => c.id), random, next.last);
      next.cursor = 1;
      next.resolved = [];
      next.active = next.order[0];
    }
  } else if (next.active) {
    if (action === "duoDefer") {
      if (!next.deferred.includes(next.active)) next.deferred.push(next.active);
    } else if (!next.resolved.includes(next.active)) {
      next.resolved.push(next.active);
    }
    next.last = next.active;
    next.active = null;
  }
  return next;
}

export type DuoCardAction = "duoDraw" | "duoComplete" | "duoSkip" | "duoDefer" |
  "duoRemove" | "duoRestore" | "duoSetStage" | "duoSetMode";

/** Apply one user action and select its successor in the same persisted revision. */
export function transitionDeck(state: DeckState, cards: OrderedCard[], deck: DuoDeck,
  action: DuoCardAction, id = "", stage = 1, random = Math.random, mode: FlirtMode = state.mode): DeckState {
  let next: DeckState = { ...state, removed: [...state.removed], levels: { ...state.levels } };
  if (action === "duoRestore") {
    next.removed = next.removed.filter(x => x !== id);
    if (deck !== "flirt" && next.order.length && !next.order.includes(id) && !next.resolved.includes(id))
      next.order = [...next.order, id];
    return next;
  }
  if (action === "duoSetMode") {
    next.mode = mode;
    const current = cards.find(c => c.id === next.active);
    if (current && (mode === "mixed" || current.kind === mode)) return next;
    next.active = null;
  } else if (action === "duoRemove") {
    next.removed = [...new Set([...next.removed, id])];
    next.favorites = next.favorites.filter(x => x !== id);
    next.active = null;
    next.last = id;
    next.nextKind = cards.find(c => c.id === id)?.kind === "disclosure" ? "activity" : "disclosure";
  } else if (action === "duoSetStage") {
    next.levels[String(next.stage)] = { order: [...next.order], cursor: next.cursor, cycle: next.cycle };
    const saved = next.levels[String(stage)];
    next.stage = stage;
    next.order = saved ? [...saved.order] : [];
    next.cursor = saved?.cursor ?? 0;
    next.cycle = saved?.cycle ?? 1;
    next.active = null;
    next.nextKind = "activity";
  } else if (action !== "duoDraw") {
    next = advanceDeck(next, cards.filter(c => !next.removed.includes(c.id)), action, deck, random);
  }
  const available = cards.filter(c => !next.removed.includes(c.id));
  if (!available.length) return { ...next, active: null, order: [], cursor: 0 };
  return advanceDeck(next, available, "duoDraw", deck, random);
}
