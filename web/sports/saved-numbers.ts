/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Makes each number of a saved sports event a number again, and each flag and trigger state one of its own words.
 *
 * Why: the event is read from localStorage, which a console file or another writer can fill, and the faces put its
 * numbers and these words into markup without an escape. A text where one belongs would become part of the page. The
 * other texts are escaped where the faces use them (faces.ts).
 *
 * Also drops what has the wrong shape (withSavedShape).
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
/** The states of a trigger. */
const TRIGGER_STATES = ['off', 'proposed', 'armed'];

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

/** Gives `saved` with each numeric field a number, each flag one of the race's flags and each trigger state one of its states. */
export function withSavedNumbers<Saved>(saved: Saved): Saved {
  const read = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(read);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).map(([name, inner]) => {
      if (name === 'flag') return [name, FLAGS.includes(inner as string) ? inner : 'GREEN'];
      if (name === 'state') return [name, TRIGGER_STATES.includes(inner as string) ? inner : 'off'];
      // whatever its form: a list or a text in the wrong place would reach the markup as text
      if (inner !== undefined && NUMBER_GROUPS.has(name)) return [name, numbersOf(inner)];
      if (inner !== undefined && NUMBERS.has(name)) return [name, numberOf(inner)];
      return [name, read(inner)];
    }));
  };
  return read(saved) as Saved;
}

/** The fields of a game that hold a list; a list of lists (`ends`) and lists of records are looked into too. */
const LISTS = ['sides', 'people', 'penalties', 'ends', 'pars', 'laps', 'judges', 'lights', 'results', 'events', 'triggers', 'clues', 'lockedOut'];
/** The lists of a game whose entries are records. */
const RECORD_LISTS = new Set(['sides', 'people', 'penalties', 'results', 'events', 'triggers', 'clues']);

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

/** Tells if each list of a saved game that is there is a list of the right kind. A field a game does not have is fine:
 *  a game saved by an older page lacks the newer ones. */
function hasSavedShape(game: unknown): boolean {
  return isRecord(game) && LISTS.every((name) => {
    const list = game[name];
    if (list === undefined) return true;
    if (!Array.isArray(list)) return false;
    if (name === 'ends') return list.every(Array.isArray);
    return !RECORD_LISTS.has(name) || list.every(isRecord);
  });
}

/** Gives the saved event without the games and venue assignments of the wrong shape; null when it is no event at all.
 *  Why: the faces and keys call list methods on these fields, and one bad entry stopped the page. */
export function withSavedShape<Saved extends { games: unknown; assignments: unknown; aired?: unknown; states?: unknown }>(saved: unknown): Saved | null {
  if (!isRecord(saved) || !isRecord(saved.games) || !isRecord(saved.assignments)) return null;
  const games = Object.fromEntries(Object.entries(saved.games).filter(([, game]) => hasSavedShape(game)));
  const assignments = Object.fromEntries(Object.entries(saved.assignments).filter(([, sports]) => Array.isArray(sports)));
  const onAir = Array.isArray(saved.aired) ? saved.aired.filter((id) => typeof id === 'string' && id in games) : [];
  // the state of each show: one of the three words, for a show that is there
  const states = isRecord(saved.states) ? Object.fromEntries(Object.entries(saved.states).filter(([id, state]) => id in games && ['off_air', 'rehearse', 'on_air'].includes(state as string))) : undefined;
  return { ...saved, games, assignments, ...(saved.aired === undefined ? {} : { aired: onAir }), ...(saved.states === undefined ? {} : { states: states ?? {} }) } as unknown as Saved;
}
