/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * How a set, an inning and an end close, and how an end is taken back.
 *
 * Why a separate file: these rules change the score, so they are tested without a page (the tools of the XTM (Ward-Beck XTM console): check-sports-rules.mjs).
 */
import { type Game, profileOfGame, record } from './game';
import { keepsScore } from './profiles';

/** Closes the set, game or inning for `side`. The points of a set go to 0; the runs of an inning stay. */
export function closePeriod(game: Game, side: number): void {
  const profile = profileOfGame(game);
  game.sides[side]!.won++;
  if (!keepsScore(profile)) game.sides.forEach((each) => { each.score = 0; });
  game.period++;
  record(game, 'set-won', side, '', `${profile.periodName} TO ${game.sides[side]?.name} (${game.sides[0]?.won}-${game.sides[1]?.won})`);
}

/** Takes the points of end `end` (0 is the first) off the sides, and empties it. */
function clearEnd(game: Game, end: number): void {
  game.ends.forEach((row, side) => {
    const points = row[end] ?? 0;
    game.sides[side]!.score -= points;
    if (points > 0) game.sides[side]!.won--;
    row[end] = null;
  });
}

/** Writes the end being played: `points` for `side`, 0 for the other (0 points: a blank end), then goes to the next end. Gives the number of the end. */
export function writeEnd(game: Game, side: number, points: number): number {
  const end = game.period - 1;
  clearEnd(game, end); // the last end stays the current one, so a second push there writes it again
  game.ends.forEach((row, rowSide) => { row[end] = rowSide === side ? points : 0; });
  if (points > 0) { game.sides[side]!.score += points; game.sides[side]!.won++; }
  game.period = Math.min(game.ends[0]!.length, game.period + 1);
  return end + 1;
}

/** Takes the last end written back. After the last end of the card, that is the current one; else it is the one before. */
export function undoEnd(game: Game): void {
  const currentIsWritten = game.ends.some((row) => (row[game.period - 1] ?? null) !== null);
  if (!currentIsWritten) game.period = Math.max(1, game.period - 1);
  clearEnd(game, game.period - 1);
  record(game, 'end-undo', -1, '', `BACK TO END ${game.period}`);
}
