// The orthodox engine, move grading and opening names.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Chess } from 'chess.js';
import { grade } from '../src/lib/analysis';
import { openingOf } from '../src/lib/openings';
import { MATE, think } from '../src/lib/search';

const played = (fen: string, level = 8, depth = 4, ms = 1500) => {
  const r = think(fen, level, depth, ms);
  return { san: new Chess(fen).move({ from: r.from, to: r.to, promotion: r.promotion }).san, score: r.score };
};

test('finds a back-rank mate in one', () => {
  const r = played('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1');
  assert.equal(r.san, 'Ra8#');
  assert.ok(r.score > MATE - 10);
});

test('takes a hanging queen', () => {
  assert.equal(played('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1').san, 'Rxd5');
});

test('finds a smothered mate', () => {
  const r = played('6rk/6pp/8/6N1/8/8/8/6QK w - - 0 1');
  assert.equal(r.san, 'Nf7#');
});

test('every move the engine plays is legal', () => {
  const c = new Chess();
  for (let i = 0; i < 16 && !c.isGameOver(); i++) {
    const r = think(c.fen(), 3);
    c.move({ from: r.from, to: r.to, promotion: r.promotion });
  }
  assert.ok(c.history().length > 0);
});

test('grades a thrown-away piece as a blunder and the best move as best', () => {
  assert.equal(grade(80, -420, false, false).verdict, 'blunder');
  assert.equal(grade(80, 75, true, false).verdict, 'best');
  assert.equal(grade(80, 80, false, true).verdict, 'forced');
});

test('missing a mate is a miss, not a heavenly move', () => {
  const g = grade(MATE - 3, 250, false, false);
  assert.equal(g.verdict, 'miss');
  assert.ok(g.missedMate);
});

test('names openings by position', () => {
  const c = new Chess();
  for (const m of 'e4 e5 Nf3 Nc6 Bb5'.split(' ')) c.move(m);
  assert.equal(openingOf(c.history({ verbose: true })).name, 'Ruy López');
});
