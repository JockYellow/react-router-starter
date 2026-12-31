import { chapterOf, drawFromPool, inPool, moonModes, openChapters, talkInfo, type MoonMode } from "./duo-pools";
import type { DuoCard, DuoDeck, DuoState, DuoTodo } from "./duo-types";
import { deckFinished, duoDecks, emptyDuo, initialDeck, transitionDeck, type DuoCardAction, type DeckState } from "./duo-progress";
import { deckVisible, guestSettings, type GuestSettings } from "./guest-policy";

type CardRow = {
  id: string; deck: DuoDeck; kind: DuoCard["kind"]; sort_order: number;
  title: string; text: string; depths: string | null; subtitle: string | null; quote: string | null;
};
function playableCard(row: CardRow): DuoCard {
  const card = cardFromRow(row);
  if (row.deck === "talk" && openChapters() === 6 && ["talk-14","talk-15","talk-20"].includes(row.id)) {
    const recall = (q: string) => q.replace("這幾天相處下來", "回想旅行的那幾天")
      .replace("到現在可以真的待在彼此身邊", "到那次真的待在彼此身邊")
      .replace("這幾天有沒有哪個瞬間", "那幾天有沒有哪個瞬間")
      .replace("到目前為止，這趟旅行", "回想那趟旅行，");
    return { ...card, text: recall(card.text), depths: card.depths?.map(recall) };
  }
  return card;
}
function cardFromRow(row: CardRow): DuoCard {
  let depths: string[] | undefined;
  try {
    const parsed: unknown = JSON.parse(row.depths || "null");
    if (Array.isArray(parsed) && parsed.every(x => typeof x === "string")) depths = parsed;
  } catch { /* A malformed optional field does not prevent reading the card. */ }
  return { id: row.id, deck: row.deck, kind: row.kind, order: row.sort_order,
    title: row.title, text: row.text, ...(depths ? { depths } : {}),
    ...(row.subtitle ? { subtitle: row.subtitle } : {}), ...(row.quote ? { quote: row.quote } : {}) };
}
async function hasSchema(db: D1Database): Promise<boolean> {
  const row = await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('trip_guide_duo_cards','trip_guide_duo_decks','trip_guide_duo_todos')").first<{ n: number }>();
  return row?.n === 3;
}
function parseState(json: string | undefined): DeckState {
  try {
    const s = JSON.parse(json || "null") as Partial<DeckState> | null;
    if (!s || !Number.isSafeInteger(s.cursor) || !Number.isSafeInteger(s.cycle) ||
      typeof s.cursor !== "number" || s.cursor < 0 || typeof s.cycle !== "number" || s.cycle < 1 ||
      !(s.active === null || typeof s.active === "string") ||
      !Array.isArray(s.deferred) || !s.deferred.every(x => typeof x === "string")) return initialDeck();
    const strings = (value: unknown): string[] => Array.isArray(value) && value.every(x => typeof x === "string") ? value : [];
    const levels: DeckState["levels"] = {};
    for (const level of ["1", "2", "3"]) {
      const saved = s.levels?.[level];
      if (saved && Number.isSafeInteger(saved.cursor) && saved.cursor >= 0 && Number.isSafeInteger(saved.cycle) && saved.cycle >= 1)
        levels[level] = { order: strings(saved.order), cursor: saved.cursor, cycle: saved.cycle };
    }
    return { ...initialDeck(), ...s, order: strings(s.order), resolved: strings(s.resolved), removed: strings(s.removed), favorites: strings(s.favorites), levels,
      held: strings(s.held),
      chapter: Number.isInteger(s.chapter) && s.chapter! >= 0 && s.chapter! <= 6 ? s.chapter : null,
      unlocked: Number.isInteger(s.unlocked) && s.unlocked! <= 6 && s.unlocked! >= 0 ? s.unlocked : 0,
      moon: s.moon && Object.hasOwn(moonModes,s.moon) ? s.moon : s.active?.startsWith("intimacy-") ? "all" : "pose",
      mode: s.mode === "activity" || s.mode === "disclosure" ? s.mode : "mixed",
      stage: [1, 2, 3].includes(s.stage ?? 0) ? s.stage! : 1,
      nextKind: s.nextKind === "activity" ? "activity" : "disclosure",
      last: typeof s.last === "string" ? s.last : null } as DeckState;
  } catch { return initialDeck(); }
}
/** Omit unopened deck names, counts and state from guest responses as well as card text. */
function visibleDuo(result: DuoState, role: "owner" | "guest", settings: GuestSettings): DuoState {
  if (role === "owner") return result;
  const decks = duoDecks.filter(deck => deckVisible(role, settings, deck));
  const copy = { ...result } as unknown as Record<string, unknown>;
  for (const key of ["allCards","current","favorites","progress","totals","cycles","finished","revisions","removed"] as const) {
    copy[key] = Object.fromEntries(decks.map(deck => [deck, result[key][deck]]));
  }
  if (!deckVisible(role, settings, "flirt")) { delete copy.stage; delete copy.flirtMode; }
  return copy as unknown as DuoState;
}
/** Missing migrations leave the existing guide usable. */
export async function loadDuo(db: D1Database, role: "owner" | "guest" = "owner", settings: GuestSettings = guestSettings({})): Promise<DuoState> {
  const result = emptyDuo();
  if (!await hasSchema(db)) return visibleDuo(result, role, settings);
  const [cards, states, todos] = await Promise.all([
    db.prepare("SELECT * FROM trip_guide_duo_cards ORDER BY deck,sort_order").all<CardRow>(),
    db.prepare("SELECT deck,state_json,revision FROM trip_guide_duo_decks").all<{ deck: DuoDeck; state_json: string; revision: number }>(),
    db.prepare("SELECT id,text,done,created_at FROM trip_guide_duo_todos ORDER BY created_at,id").all<DuoTodo>(),
  ]);
  result.available = true;
  result.todos = role === "owner" || settings.wishesVisible ? todos.results ?? [] : [];
  for (const deck of duoDecks) {
    if (!deckVisible(role, settings, deck)) continue;
    const items = (cards.results ?? []).filter(c => c.deck === deck);
    const row = states.results?.find(s => s.deck === deck);
    const state = parseState(row?.state_json);
    if (role === "owner") result.allCards[deck] = items.map(cardFromRow);
    if (deck === "talk") result.talkInfo = talkInfo(state,items.map(c => c.id));
    if (deck === "intimacy") result.moonMode = state.moon;
    const visible = (id: string) => role === "owner" || deck !== "talk" || chapterOf(id) <= result.talkInfo!.limit;
    const current = items.find(c => c.id === state.active && ((deck !== "talk" && deck !== "intimacy") || inPool(state,c.id,deck === "talk")));
    result.current[deck] = current ? playableCard(current) : null;
    result.revisions[deck] = row?.revision ?? 0;
    result.removed[deck] = items.filter(c => visible(c.id) && state.removed.includes(c.id)).map(cardFromRow);
    if (deck === "photo" || deck === "talk") result.favorites[deck] = items.filter(c => visible(c.id) && state.favorites.includes(c.id) && !state.removed.includes(c.id)).map(playableCard);
    result.totals[deck] = items.filter(c => !state.removed.includes(c.id)).length;
    result.progress[deck] = items.filter(c => state.resolved.includes(c.id) && !state.removed.includes(c.id)).length;
    result.finished[deck] = deckFinished(state, items.map(c => ({ ...c, subtitle: c.subtitle ?? undefined })), deck);
    if (deck === "talk") result.finished.talk = !result.talkInfo!.ready;
    if (deck === "intimacy") result.finished.intimacy = !items.some(c => !state.removed.includes(c.id) && inPool(state,c.id,false));
    if (deck === "flirt") { result.stage = state.stage; result.flirtMode = state.mode; }
    result.cycles[deck] = state.cycle;
  }
  return visibleDuo(result, role, settings);
}
type OperationResult = { error?: string; status: number };
export const duoOperations = ["duoPool", "duoHold", "duoReturn", "duoDraw", "duoComplete", "duoSkip", "duoDefer", "duoRemove", "duoRestore", "duoSetStage", "duoSetMode", "duoFavorite", "duoReset", "duoEditText", "duoTodoAdd", "duoTodoToggle", "duoTodoDelete", "duoTodoRename"] as const;
const field = (form: FormData, key: string): string => typeof form.get(key) === "string" ? String(form.get(key)).trim() : "";
const fail = (error: string, status = 400): OperationResult => ({ error, status });
/** D1 compare-and-swap prevents simultaneous visitors from losing deck updates. */
export async function updateDuo(db: D1Database, op: string, form: FormData, role: "owner" | "guest" = "owner", settings: GuestSettings = guestSettings({})): Promise<OperationResult> {
  if (role === "guest" && op.startsWith("duoTodo") && !settings.wishesVisible)
    return fail("目前未開放旅行心願。", 403);
  if (role === "guest" && !op.startsWith("duoTodo") &&
    (!duoDecks.includes(field(form, "deck") as DuoDeck) || !deckVisible(role, settings, field(form, "deck") as DuoDeck)))
    return fail("目前未開放此卡組。", 403);
  if (role !== "owner" && ["duoReset","duoEditText"].includes(op))
    return fail("此卡組僅供管理旅人操作。", 403);
  if (!await hasSchema(db)) return fail("雙人卡牌資料尚未啟用。", 503);
  const id = field(form, "id");
  if (op === "duoEditText") {
    const row = await db.prepare("SELECT * FROM trip_guide_duo_cards WHERE id=? AND deck=?").bind(id,field(form,"deck")).first<CardRow>();
    if (!row) return fail("找不到卡片。",404);
    let original: DuoCard, draft: DuoCard;
    try { original = JSON.parse(field(form,"original")); draft = JSON.parse(field(form,"draft")); }
    catch { return fail("文字格式無效。"); }
    const current = cardFromRow(row);
    if (!original || !draft || JSON.stringify(original)!==JSON.stringify(current)) return fail("卡片文字已更新，請重新整理後再修改。",409);
    const valid = (value:unknown,max:number,required=false):value is string => typeof value==="string" && value.length<=max && (!required || !!value.trim());
    if (!valid(draft.title,200,true) || !valid(draft.text,1500,!current.depths?.length)) return fail("請確認名稱及主要文字長度。");
    if (current.depths && (!Array.isArray(draft.depths) || draft.depths.length!==current.depths.length || !draft.depths.every(q=>valid(q,1500,true)))) return fail("請保留每層問題並填入文字。");
    const subtitle = row.deck!=="flirt" && current.subtitle!==undefined ? draft.subtitle : row.subtitle;
    const quote = current.quote!==undefined ? draft.quote : row.quote;
    if ((subtitle!==null && !valid(subtitle,200)) || (quote!==null && !valid(quote,500))) return fail("副標題或短句格式無效。");
    const depths = current.depths ? JSON.stringify(draft.depths) : row.depths;
    const result = await db.prepare("UPDATE trip_guide_duo_cards SET title=?,text=?,depths=?,subtitle=?,quote=? WHERE id=? AND title=? AND text=? AND depths IS ? AND subtitle IS ? AND quote IS ?")
      .bind(draft.title.trim(),draft.text.trim(),depths,subtitle,quote,id,row.title,row.text,row.depths,row.subtitle,row.quote).run();
    return result.meta.changes ? {status:200} : fail("卡片文字已更新，請重新整理後再修改。",409);
  }
  if (op.startsWith("duoTodo")) {
    if (op === "duoTodoAdd" || op === "duoTodoRename") {
      const text = field(form, "text");
      if (!text || text.length > 500) return fail("請輸入 1 至 500 字的待辦事項。");
      if (op === "duoTodoAdd") {
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return fail("待辦識別碼無效。");
        await db.prepare("INSERT OR IGNORE INTO trip_guide_duo_todos(id,text) VALUES (?,?)").bind(id, text).run();
        const existing = await db.prepare("SELECT text FROM trip_guide_duo_todos WHERE id=?").bind(id).first<{ text: string }>();
        if (existing?.text !== text) return fail("待辦識別碼已使用。", 409);
        return { status: 200 };
      }
      const changed = await db.prepare("UPDATE trip_guide_duo_todos SET text=? WHERE id=?").bind(text, id).run();
      return changed.meta.changes ? { status: 200 } : fail("找不到待辦事項。", 404);
    }
    if (op === "duoTodoToggle") {
      const done = field(form, "done");
      if (done !== "0" && done !== "1") return fail("待辦狀態無效。");
      const changed = await db.prepare("UPDATE trip_guide_duo_todos SET done=? WHERE id=?").bind(Number(done), id).run();
      return changed.meta.changes ? { status: 200 } : fail("找不到待辦事項。", 404);
    }
    if (op === "duoTodoDelete") {
      const changed = await db.prepare("DELETE FROM trip_guide_duo_todos WHERE id=?").bind(id).run();
      return changed.meta.changes ? { status: 200 } : fail("找不到待辦事項。", 404);
    }
    return fail("不支援此操作。");
  }
  const deck = field(form, "deck") as DuoDeck;
  const actions = ["duoPool", "duoHold", "duoReturn", "duoDraw", "duoComplete", "duoSkip", "duoDefer", "duoRemove", "duoRestore", "duoSetStage", "duoSetMode", "duoFavorite", "duoReset"];
  if (!duoDecks.includes(deck) || !actions.includes(op)) return fail("卡牌操作無效。");
  const revisionText = field(form, "revision");
  const revision = Number(revisionText);
  if (!/^\d+$/.test(revisionText) || !Number.isSafeInteger(revision)) return fail("卡牌版本無效。");
  const mode = field(form, "mode");
  if (op === "duoSetMode" && (deck !== "flirt" || !["mixed", "activity", "disclosure"].includes(mode)))
    return fail("抽選模式無效。");
  const stageText = field(form, "stage");
  const stage = Number(stageText);
  if (op === "duoSetStage" && (deck !== "flirt" || !["1", "2", "3"].includes(stageText))) return fail("階段無效。");
  const cards = (await db.prepare("SELECT id,kind,subtitle FROM trip_guide_duo_cards WHERE deck=? ORDER BY sort_order")
    .bind(deck).all<{ id: string; kind: DuoCard["kind"]; subtitle: string | null }>()).results ?? [];
  if (!cards.length) return fail("這副卡牌尚未載入。", 503);
  await db.prepare("INSERT OR IGNORE INTO trip_guide_duo_decks(deck,state_json,revision) VALUES (?,?,0)")
    .bind(deck, JSON.stringify(initialDeck())).run();
  const row = await db.prepare("SELECT state_json,revision FROM trip_guide_duo_decks WHERE deck=?")
    .bind(deck).first<{ state_json: string; revision: number }>();
  if (!row || row.revision !== revision) return fail("卡牌已由另一位旅人更新，請重新整理。", 409);
  const state = parseState(row.state_json);
  const pooled = deck === "talk" || deck === "intimacy";
  if ((op === "duoHold" || op === "duoReturn") && deck !== "talk") return fail("僅適用於心語。");
  if (op === "duoPool") {
    if (!pooled) return fail("牌組無效。");
    if (deck === "talk") {
      const opened = openChapters();
      const chapter = Number(mode);
      if (!/^[0-6]$/.test(mode)) return fail("章節無效。");
      if (chapter > Math.max(state.unlocked,opened)) {
        if (role !== "owner" || field(form,"unlock") !== "1") return fail("章節尚未開放。",403);
        state.unlocked = chapter;
      }
      state.chapter = chapter;
      state.singleChapter = chapter !== 0;
      state.dailyChoice = opened === 6;
    } else {
      if (!Object.hasOwn(moonModes,mode)) return fail("月夜分類無效。");
      state.moon = mode as MoonMode;
    }
  }
  if (deck === "talk" && id && role !== "owner" && chapterOf(id) > Math.max(openChapters(),state.unlocked)) return fail("章節尚未開放。",403);
  if (op === "duoReset") {
    const reset = { ...initialDeck(), removed: [...state.removed], favorites: [...state.favorites] };
    const updated = await db.prepare("UPDATE trip_guide_duo_decks SET state_json=?,revision=revision+1 WHERE deck=? AND revision=?")
      .bind(JSON.stringify(reset), deck, revision).run();
    return updated.meta.changes ? { status: 200 } : fail("卡牌狀態剛被更新，請重新整理。", 409);
  }
  if (op === "duoFavorite") {
    const value = field(form, "value");
    if ((deck !== "photo" && deck !== "talk") || !["0", "1"].includes(value) ||
      !cards.some(card => card.id === id) || state.removed.includes(id)) return fail("收藏操作無效。");
    const favorites = value === "1"
      ? [...new Set([...state.favorites, id])]
      : state.favorites.filter(saved => saved !== id);
    const updated = await db.prepare("UPDATE trip_guide_duo_decks SET state_json=?,revision=revision+1 WHERE deck=? AND revision=?")
      .bind(JSON.stringify({ ...state, favorites }), deck, revision).run();
    return updated.meta.changes ? { status: 200 } : fail("卡牌狀態剛被更新，請重新整理。", 409);
  }
  if (op === "duoRestore" && !state.removed.includes(id)) return fail("找不到已移除的卡牌。", 404);
  if (!["duoPool", "duoReturn", "duoDraw", "duoRestore", "duoSetStage", "duoSetMode"].includes(op) && (!id || state.active !== id))
    return fail("卡牌已由另一位旅人更新，請重新整理。", 409);
  if (pooled && op === "duoDraw" && state.active && inPool(state,state.active,deck === "talk") &&
    !state.removed.includes(state.active) && cards.some(c => c.id === state.active)) return { status: 200 };
  if (!pooled && op === "duoDraw" && state.active) return { status: 200 };
  const next = pooled ? drawFromPool(state, cards.map(c => c.id), deck === "talk", op,
    ["duoPool","duoReturn","duoDraw"].includes(op) ? "" : id) : transitionDeck(state, cards.map(c => ({ ...c, subtitle: c.subtitle ?? undefined })),
    deck, op as DuoCardAction, id, stage, Math.random, mode === "activity" || mode === "disclosure" ? mode : "mixed");
  if (op === "duoDraw" && !next.active) return fail("這副卡牌已完成。", 409);
  const updated = await db.prepare("UPDATE trip_guide_duo_decks SET state_json=?,revision=revision+1 WHERE deck=? AND revision=?")
    .bind(JSON.stringify(next), deck, revision).run();
  return updated.meta.changes ? { status: 200 } : fail("卡牌狀態剛被更新，請重新整理。", 409);
}
