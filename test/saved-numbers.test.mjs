/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests web/sports/saved-numbers.ts: a saved sports event cannot bring text where a number belongs.
 *
 * Run: node --test test/saved-numbers.test.mjs (Node 22.18 or later, which strips the TypeScript types by itself).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { withSavedNumbers, withSavedShape } from '../web/sports/saved-numbers.ts';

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

test('every numeric field that game.ts declares is read as a number', () => {
  const source = readFileSync(new URL('../web/sports/game.ts', import.meta.url), 'utf8');
  const declarations = source.match(/^export interface \w+ \{(?:.*\}$|[\s\S]*?^\})/gm).join('\n');
  const numericField = /(\w+)\??: (?:number\b|PersonPlace|Record<string, number>|\(number \| null\)\[\]\[\]|\[number, number\])/g;
  const names = new Set([...declarations.matchAll(numericField)].map((match) => match[1]));
  assert.ok(names.size > 30, `only ${names.size} numeric fields found`);
  for (const name of names) assert.doesNotMatch(JSON.stringify(withSavedNumbers({ [name]: attack })), /alert/, name);
});

test('a trigger state is one of its own words', () => {
  assert.deepEqual(withSavedNumbers({ triggers: [{ state: attack }, { state: 'armed' }] }), { triggers: [{ state: 'off' }, { state: 'armed' }] });
});

test('load() of game.ts reads a saved event through withSavedNumbers', async () => {
  // game.ts imports the shell's shows, which is not in this repository: a stand-in gives the names it takes
  const shows = 'data:text/javascript,export const ON_AIR_LIMIT = 2, SHOW_CURRENT_EVENT = "current", SHOW_SLOTS = 24, SHOW_STATES = ["off_air", "rehearse", "on_air"], SHOWS_EVENT = "shows";';
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.endsWith('/src/core/shows')) return { url: shows, shortCircuit: true };
      return nextResolve(/^\.\/[\w-]+$/.test(specifier) ? `${specifier}.ts` : specifier, context);
    },
  });
  const stored = JSON.stringify({ assignments: {}, games: { a: { label: 'A', period: attack } } });
  globalThis.localStorage = { getItem: () => stored, setItem() {} };
  globalThis.window = { addEventListener() {}, dispatchEvent() {} };
  const { sportsEvent } = await import('../web/sports/game.ts');
  assert.equal(sportsEvent.games.a.period, 0);
});

test('a game or an assignment of the wrong shape is dropped, the others stay', () => {
  const good = { sides: [{ score: 1 }], ends: [[1, null]], lights: [true] };
  const saved = withSavedShape({
    games: { good, older: { sides: [] }, text: 'x', sides: { sides: attack }, person: { people: [null] }, ends: { ends: [1] } },
    assignments: { arena: ['hockey'], field: 'golf' }, aired: ['good', 'text', 7], shown: 'good',
  });
  assert.deepEqual(Object.keys(saved.games), ['good', 'older']);
  assert.deepEqual(saved.games.good, good);
  assert.deepEqual([saved.assignments, saved.aired, saved.shown], [{ arena: ['hockey'] }, ['good'], 'good']);
  // the on-air state of a show: only one of the three words stays, and a text in place of the states is dropped
  assert.deepEqual(withSavedShape({ games: { good }, assignments: {}, states: { good: 'rehearse', gone: 'on_air' } }).states, { good: 'rehearse' });
  assert.deepEqual(withSavedShape({ games: { good }, assignments: {}, states: { good: attack } }).states, {});
  assert.deepEqual(withSavedShape({ games: { good }, assignments: {}, states: attack }).states, {});
});

test('what is no event at all gives nothing', () => {
  for (const bad of [null, attack, 3, [], {}, { games: [], assignments: {} }, { games: {} }]) assert.equal(withSavedShape(bad), null);
});
