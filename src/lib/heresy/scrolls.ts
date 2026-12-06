// The heterodox archive: matches on the hidden paths, kept in this browser so they can be
// picked back up or reviewed later. Moves are stored as coordinates and replayed by the rules.
import type { Outcome, VariantId } from './rules';

export interface HScroll {
  id: string;
  variant: VariantId;
  /** The back rank the match began with (only the Thousand Faces Cult changes it). */
  back: string;
  moves: string[];
  mode: 'ai' | 'local' | 'lan';
  you: 'w' | 'b' | null;
  level: number;
  opponent: string;
  result: Outcome | null;
  startedAt: number;
  updatedAt: number;
  clock?: { base: number; inc: number; left: { w: number; b: number } };
}

const KEY = 'nine-peaks-heresy-scrolls';
const MAX = 60;

export function scrolls(): HScroll[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]') as HScroll[];
    return Array.isArray(list) ? list.sort((a, b) => b.updatedAt - a.updatedAt) : [];
  } catch {
    return [];
  }
}

function write(list: HScroll[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch { /* storage full or blocked: the match still plays, it just isn't kept */ }
}

export function keepScroll(s: HScroll) {
  write([s, ...scrolls().filter((x) => x.id !== s.id)]);
}

export function dropScroll(id: string) {
  write(scrolls().filter((x) => x.id !== id));
}
