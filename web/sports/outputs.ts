/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * "Ward-Beck Scores" (user, 2026-12-21: "needs all the sports as outputs as it shows up"): tells the Tap each game, so
 * that the Tap sends its score as a stream of its own and writes its sounds into a flow of its own
 * (rust/src/sports_outputs.rs, /api/sports/outputs). The games live in this page, so this page tells them.
 */

import { tapBase } from '../../../src/core/tap-base';
import { SPORTS } from './profiles';
import { clockNow, gamesMade, onSportsChange, type Game } from './game';

/** How often the games are told again. Why: a Tap started after the page, or started again, learns them, and keeps them. */
const AGAIN_MILLISECONDS = 5000;

/** Sends one POST /api/sports/outputs. Without the Tap there are no outputs, and the page works on. */
const send = (body: unknown): Promise<unknown> =>
  fetch(`${tapBase()}/api/sports/outputs`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .catch(() => undefined);

/** Gives a game as the Tap reads it. */
const told = (game: Game): object => {
  const profile = SPORTS[game.sport]!;
  return {
    id: game.id, venue: game.venue, sport: game.sport, name: profile.name, ordinal: Object.keys(SPORTS).indexOf(game.sport),
    category: profile.category, home: game.sides[0]?.score ?? 0, visitor: game.sides[1]?.score ?? 0, period: game.period,
    clock_milliseconds: Math.round(clockNow(game)), running: game.running, count_up: profile.clockDirection === 'up',
    possession: profile.architecture === 'clock' || profile.architecture === 'rally' ? (profile.architecture === 'rally' ? game.serve : game.possession) : -1,
    goal_light: Date.now() < (game.goalUntil ?? 0),
    period_end_light: profile.clockDirection === 'down' && profile.clockSeconds > 0 && !game.running && clockNow(game) <= 0,
  };
};

/** Tells the Tap every game. */
const tellGames = (): void => { void send({ games: gamesMade().map(told) }); };

/**
 * Calls `call` every `milliseconds`, timed by a worker of its own, or by the page where no worker can be made.
 *
 * Why: a browser slows a hidden tab's own timers to as little as once a minute, and the Tap removes a game not told for
 * 30 seconds (Ward-Beck-Audio-Tap#100). A worker's timer is not slowed so.
 */
const every = (milliseconds: number, call: () => void): void => {
  try {
    const script = URL.createObjectURL(new Blob([`setInterval(() => postMessage(null), ${milliseconds});`], { type: 'text/javascript' }));
    new Worker(script).onmessage = call;
  } catch {
    window.setInterval(call, milliseconds);
  }
};

let publishing = false;
/** Starts telling the Tap the games: now, on each change and every few seconds. A second call does nothing. */
export function publishSports(): void {
  if (publishing) return;
  publishing = true;
  onSportsChange(tellGames);
  every(AGAIN_MILLISECONDS, tellGames);
  tellGames();
}

/** Puts a sound of `game` into its flow. */
export function publishSound(game: Game, kind: 'horn' | 'buzzer' | 'chime', seconds: number, podium = 0): void {
  void send({ sound: { id: game.id, kind, seconds, podium } });
}
