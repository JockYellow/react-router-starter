export type DuoDeck = "photo" | "talk" | "flirt" | "intimacy";
export type DuoCard = {
  id: string;
  deck: DuoDeck;
  kind: "photo" | "video" | "talk" | "disclosure" | "activity" | "intimacy";
  order: number;
  title: string;
  text: string;
  depths?: string[];
  subtitle?: string;
  quote?: string;
};
export type DuoTodo = { id: string; text: string; done: number; created_at: string; author?: "owner" | "guest" | null };
export type FlirtMode = "mixed" | "disclosure" | "activity";
export type DuoState = {
  flirtMode: FlirtMode;
  available: boolean;
  allCards: Record<DuoDeck, DuoCard[]>;
  current: Record<DuoDeck, DuoCard | null>;
  favorites: Record<DuoDeck, DuoCard[]>;
  todos: DuoTodo[];
  progress: Record<DuoDeck, number>;
  totals: Record<DuoDeck, number>;
  cycles: Record<DuoDeck, number>;
  finished: Record<DuoDeck, boolean>;
  stage: number;
  revisions: Record<DuoDeck, number>;
  removed: Record<DuoDeck, DuoCard[]>;
};
