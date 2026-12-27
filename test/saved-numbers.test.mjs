/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests web/sports/saved-numbers.ts: a saved sports event cannot bring text where a number belongs.
 *
 * Run: node --test test/saved-numbers.test.mjs (Node 22.6+ strips the TypeScript types).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { withSavedNumbers } from '../web/sports/saved-numbers.ts';

const attack = '" onmouseover="alert(1)';

test('a text in a numeric field becomes 0; a number in text stays a number', () => {
  const saved = withSavedNumbers({ games: { a: {
    period: attack, flag: attack, sides: [{ name: 'HOME', score: '7', fouls: attack }],
    people: [{ number: '00', tallies: { POINTS: attack, GOALS: 2 } }], ends: [[1, null, attack]], pars: ['4'], judges: [9.5, attack], clue: null,
  } }, assignments: {} });
  const game = saved.games.a;
  assert.deepEqual([game.period, game.flag, game.sides[0].score, game.sides[0].fouls], [0, 'GREEN', 7, 0]);
  assert.deepEqual(game.people[0], { number: '00', tallies: { POINTS: 0, GOALS: 2 } });
  assert.deepEqual([game.ends, game.pars, game.judges, game.clue], [[[1, null, 0]], [4], [9.5, 0], null]);
  assert.equal(game.sides[0].name, 'HOME');
});

test('a list or a text in the wrong place does not reach the markup', () => {
  const saved = withSavedNumbers({ sides: [{ score: [attack], fouls: { toString: attack } }], judges: attack, clue: [attack, 1] });
  assert.deepEqual(saved, { sides: [{ score: 0, fouls: 0 }], judges: 0, clue: [0, 1] });
});

test('a good event comes back as it was', () => {
  const event = { assignments: { arena: ['hockey'] }, onAir: 'x', collection: false, games: { x: { id: 'x', flag: 'RED', period: 2, lights: [true, false], clue: [1, 3], clues: [{ category: 'A', rows: [{ value: 200, used: true }] }] } } };
  assert.deepEqual(withSavedNumbers(event), event);
});
