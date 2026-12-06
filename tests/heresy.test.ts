// The heterodox paths: each one's own rules, and that the engine and review play by them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { grade } from '../src/lib/analysis';
import { think } from '../src/lib/heresy/hsearch';
import { legalMoves, makeMove, RULES, san, startPos, type Pos, type VariantId } from '../src/lib/heresy/rules';

/** A position from a board diagram (rank 8 first), with the side to move. */
function place(rows: string, turn: 'w' | 'b', extra: Partial<Pos> = {}): Pos {
  const board: Pos['board'] = Array(64).fill(null);
  let i = 0;
  for (const ch of rows) {
    if (ch === '/') continue;
    if (/\d/.test(ch)) { i += +ch; continue; }
    board[i++] = { c: ch === ch.toUpperCase() ? 'w' : 'b', k: ch.toLowerCase() as never };
  }
  return { board, turn, castle: '', ep: -1, half: 0, full: 10, checks: { w: 0, b: 0 }, ...extra };
}

function line(v: VariantId, moves: string): Pos {
  const r = RULES[v];
  let p = startPos(r);
  for (const s of moves.split(' ')) {
    const l = legalMoves(p, r);
    const m = l.find((x) => san(p, x, r, l) === s);
    assert.ok(m, `${s} should be legal`);
    p = makeMove(p, m, r);
  }
  return p;
}

const best = (v: VariantId, p: Pos) => {
  const r = RULES[v];
  const res = think(p, v, 4, 500, 8);
  return { san: res.move ? san(p, res.move, r) : '-', score: res.score };
};

/** How the review grades `s` played from `p`. */
function verdict(v: VariantId, p: Pos, s: string) {
  const r = RULES[v];
  const l = legalMoves(p, r);
  const m = l.find((x) => san(p, x, r, l) === s)!;
  const b = think(p, v, 4, 500, 8);
  const a = think(makeMove(p, m, r), v, 4, 500, 8);
  const same = !!b.move && b.move.from === m.from && b.move.to === m.to;
  return grade(b.score, -a.score, same, l.length === 1).verdict;
}

test('Soul Devourer: a queen taking a pawn becomes a pawn, and the review calls it a blunder', () => {
  const p = line('devour', 'e4 d5 exd5');
  const after = makeMove(p, legalMoves(p, RULES.devour).find((m) => san(p, m, RULES.devour) === 'Qxd5')!, RULES.devour);
  assert.equal(after.board[27]?.k, 'p');
  assert.equal(verdict('devour', p, 'Qxd5'), 'blunder');
});

test('Soul Devourer: a pawn eats the queen', () => {
  assert.equal(best('devour', place('4k3/8/8/3q4/4P3/8/8/4K3', 'w')).san, 'exd5');
});

test('Blood Furnace: a capture beside the king blows it up', () => {
  assert.match(best('atomic', place('4k3/3p4/8/8/8/8/8/3QK3', 'w')).san, /^Qxd7/);
});

test('Three Palms: the third check wins', () => {
  assert.match(best('threecheck', place('4k3/8/8/8/8/8/8/R3K3', 'w', { checks: { w: 2, b: 0 } })).san, /^Ra8/);
});

test('Bongcloud: the king strides to the far rank', () => {
  const r = best('bongcloud', place('k7/p3K3/8/8/8/8/P7/8', 'w'));
  assert.match(r.san, /^K[c-g]8/);
});

test('Reversed Heart: captures are forced', () => {
  const p = place('8/8/8/8/8/1p6/P7/4k3', 'w');
  const l = legalMoves(p, RULES.antichess);
  assert.equal(l.length, 1);
  assert.equal(san(p, l[0], RULES.antichess), 'axb3');
});

test('Il Vaticano: two bishops take the pawns between them', () => {
  assert.match(best('vatican', place('4k3/8/8/8/2BppB2/8/8/4K3', 'w')).san, /⇄/);
});

test('Holy Hell: en passant is forced when it is there', () => {
  const p = line('holyhell', 'e4 a6 e5 d5');
  const l = legalMoves(p, RULES.holyhell);
  assert.deepEqual(l.map((m) => san(p, m, RULES.holyhell)), ['exd6']);
});

test('the strongest level plays its best move, not a random one', () => {
  const p = line('devour', 'e4 e5 Qh5 Nf6');
  const picks = new Set(Array.from({ length: 4 }, () => best('devour', p).san));
  assert.ok(!picks.has('Qxf7+'), 'never throws the queen away for a pawn');
});
