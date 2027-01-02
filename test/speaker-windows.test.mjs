/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests web/speaker-windows.ts: a window that opens takes over the running speaker countdown, and a change goes both ways.
 *
 * Run: node --test test/speaker-windows.test.mjs (Node 22.18 or later, which strips the TypeScript types by itself).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { shareCountdown } from '../web/speaker-windows.ts';

/** Pretended windows: what one says, every other one hears as a copy. */
function windows() {
  const all = [];
  return (state) => {
    const listeners = [], own = { state, taken: 0 };
    const channel = {
      postMessage: (message) => { const text = JSON.stringify(message); for (const other of all) if (other !== listeners) for (const listener of other) listener({ data: JSON.parse(text) }); },
      addEventListener: (type, listener) => listeners.push(listener),
    };
    all.push(listeners);
    own.changed = shareCountdown(state, channel, () => { own.taken++; }, () => 1000);
    return own;
  };
}
const stored = () => ({ running: false, remaining: 600_000, startedAt: 0, changedAt: 0 });

test('a window popped out while the desk counts shows the same countdown', () => {
  const open = windows(), desk = open(stored());
  Object.assign(desk.state, { running: true, startedAt: 500 });
  desk.changed();
  const popped = open(stored());
  assert.deepEqual(popped.state, desk.state);
  assert.equal(popped.taken, 1);
  assert.equal(desk.taken, 0);
});

test('a change in either window goes to the other, also twice in one millisecond', () => {
  const open = windows(), desk = open(stored()), popped = open(stored());
  desk.state.running = true; desk.changed();
  popped.state.running = false; popped.changed();
  assert.equal(desk.state.running, false);
  desk.state.remaining = 5; desk.changed();
  assert.deepEqual([popped.state.remaining, popped.state.changedAt], [5, desk.state.changedAt]);
});

test('a desk that is loaded again takes the countdown back from the window that still counts', () => {
  const open = windows(), popped = open(stored());
  popped.state.running = true; popped.changed();
  assert.equal(open(stored()).state.running, true);
});

test('with no channel, and with words that are not a countdown, nothing changes', () => {
  const state = stored();
  shareCountdown(state, null, () => assert.fail('taken'))();
  assert.equal(state.running, false);
  let hear;
  const other = stored();
  shareCountdown(other, { postMessage: () => {}, addEventListener: (type, listener) => { hear = listener; } }, () => assert.fail('taken'));
  for (const data of [null, {}, { state: {} }, { state: { changedAt: 0, running: true } }]) hear({ data });
  assert.deepEqual(other, stored());
});
