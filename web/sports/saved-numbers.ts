/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Makes each number of a saved sports event a number again.
 *
 * Why: the event is read from localStorage, which a console file or another writer can fill, and the faces put its
 * numbers into markup without an escape. A text where a number belongs would become part of the page.
 *
 * Used by: load() of game.ts.
 */

/** The fields that hold one number, wherever they are in the event. */
const NUMBERS = new Set([
  'side', 'place', 'microphone', 'score', 'fouls', 'timeouts', 'won', 'shots', 'warnings', 'at', 'period', 'seconds', 'fired',
  'remainingMilliseconds', 'slot', 'channelBank', 'channelBanks', 'clockMilliseconds', 'startedAt', 'shotClockMilliseconds',
  'possession', 'serve', 'timePenaltySeconds', 'difficulty', 'roundSeconds', 'cueYellow', 'cueRed', 'armedAt', 'reaction',
  'goalUntil', 'monitorDecibels', 'value', 'points', 'column', 'row',
]);
/** The fields that hold a list, a table or a named set of numbers. */
const NUMBER_GROUPS = new Set(['tallies', 'ends', 'pars', 'laps', 'judges', 'clue']);
/** The flags of a race. */
const FLAGS = ['GREEN', 'YELLOW', 'SAFETY CAR', 'RED', 'CHEQUERED'];

/** A number stays; nothing (null) stays; text is read as a number, else 0; a list or an object becomes 0. */
const numberOf = (value: unknown): number | null => {
  if (value === null) return null;
  const read = typeof value === 'object' ? 0 : Number(value);
  return Number.isFinite(read) ? read : 0;
};

/** Gives a list, a table or a named set with each of its values a number. */
function numbersOf(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(numbersOf);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([name, inner]) => [name, numbersOf(inner)]));
  return numberOf(value);
}

/** Gives `saved` with each numeric field a number and each flag one of the race's flags. */
export function withSavedNumbers<Saved>(saved: Saved): Saved {
  const read = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(read);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).map(([name, inner]) => {
      if (name === 'flag') return [name, FLAGS.includes(inner as string) ? inner : 'GREEN'];
      // whatever its form: a list or a text in the wrong place would reach the markup as text
      if (inner !== undefined && NUMBER_GROUPS.has(name)) return [name, numbersOf(inner)];
      if (inner !== undefined && NUMBERS.has(name)) return [name, numberOf(inner)];
      return [name, read(inner)];
    }));
  };
  return read(saved) as Saved;
}
