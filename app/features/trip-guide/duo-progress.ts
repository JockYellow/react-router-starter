import type { DuoCard, DuoDeck, DuoState } from "./duo-types";

export const duoDecks: DuoDeck[] = ["photo", "talk", "flirt", "intimacy"];
export type DeckState = {
  cursor: number; active: string | null; deferred: string[]; cycle: number; order: string[];
  resolved: string[]; stage: number; nextKind: "disclosure" | "activity"; last: string | null;
};
export type DeckAction = "duoDraw" | "duoComplete" | "duoSkip" | "duoDefer" | "duoNextStage";
export type OrderedCard = Pick<DuoCard, "id" | "kind" | "subtitle">;
export const initialDeck = (): DeckState => ({
  cursor: 0, active: null, deferred: [], cycle: 1, order: [], resolved: [],
  stage: 1, nextKind: "disclosure", last: null,
});
export function emptyDuo(): DuoState {
  return {
    available: false, stage: 1,
    finished: { photo: false, talk: false, flirt: false, intimacy: false },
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
  return (deck === "photo" || deck === "talk") && cards.length > 0 &&
    cards.every(c => state.resolved.includes(c.id));
}
/** Cards arrive in authored order. Disclosures are consumed once, in order. */
export function advanceDeck(state: DeckState, cards: OrderedCard[], action: DeckAction, deck: DuoDeck, random = Math.random): DeckState {
  if (!cards.length) return state;
  const ids = new Set(cards.map(c => c.id));
  const next: DeckState = {
    ...state, deferred: [...new Set(state.deferred.filter(id => ids.has(id)))],
    order: [...new Set(state.order.filter(id => ids.has(id)))],
    resolved: [...new Set(state.resolved.filter(id => ids.has(id)))],
    active: state.active && ids.has(state.active) ? state.active : null,
  };
  if (deck === "flirt") {
    const disclosures = cards.filter(c => c.kind === "disclosure");
    const activities = cards.filter(c => c.kind === "activity" && activityStage(c) === next.stage);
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
      const disclosure = disclosures.find(c => !next.resolved.includes(c.id));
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
      }
      return next;
    }
    if (next.active) {
      const card = cards.find(c => c.id === next.active);
      if (!card) return next;
      if (action !== "duoDefer" && !next.resolved.includes(card.id)) next.resolved.push(card.id);
      if (card.kind === "activity") next.cursor++;
      next.last = card.id;
      next.nextKind = card.kind === "disclosure" && action === "duoDefer" ? "activity" :
        card.kind === "disclosure" ? "activity" : "disclosure";
      next.active = null;
    }
    return next;
  }
  if (action === "duoNextStage") return next;
  if (action === "duoDraw") {
    if (next.active) return next;
    if (!next.order.length) next.order = shuffled(cards.map(c => c.id), random, next.last);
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
