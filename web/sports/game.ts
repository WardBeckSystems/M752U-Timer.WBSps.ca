/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The GAMES of the event: one game for each sport assigned to a venue (user, 2026-12-21: "sports should be assignable
 * but one instantiated per venue per sport as its needed"), each with its sheet of people, its clock and score, its
 * event stream and its triggers (docs/SPORTS-PLAN.md sections 5 to 8).
 *
 * This is the prototype's game: it lives in the page and is kept in localStorage (xtm.sports.v1), one shape for all six
 * architectures, the parts a sport does not use left empty; the Tap takes it over later (scoreboard.rs, phase 7).
 *
 * COLLECTION ON (user: "ai on is more collection on"): every event is stamped and kept, and each person's tallies build
 * up. Off, the board still runs and nothing is kept.
 */

import { SPORTS, clockStart, type SportProfile, type Venue } from './profiles';
import { withSavedNumbers, withSavedShape } from './saved-numbers';
import { ON_AIR_LIMIT, SHOW_CURRENT_EVENT, SHOW_SLOTS, SHOW_STATES, SHOWS_EVENT, type ShowState } from '../../../src/core/shows';

/** Where a person is: in play, waiting, out (the sport's own words are in its profile's sheet.places). */
export type PersonPlace = 0 | 1 | 2;

/** One person on the sheet: a player, a golfer, a driver, an official. Each wears a microphone. */
export interface Person {
  id: string;
  /** The side (0, 1); -1 for an official. */
  side: number;
  number: string;
  name: string;
  /** Their organization or team, for an entrant in a field or a speaker. */
  organization: string;
  role: string;
  place: PersonPlace;
  /** Their microphone's channel in the event (1 up), 0 when they wear none. */
  microphone: number;
  /** Their tallies, by the profile's tally names. */
  tallies: Record<string, number>;
}

/** One side: its name and what the board shows of it. */
export interface Side {
  name: string;
  score: number;
  fouls: number;
  timeouts: number;
  /** Sets, games or ends won. */
  won: number;
  shots: number;
  warnings: number;
}

/** One game event, as the event log and the triggers see it. */
export interface GameEvent {
  /** The time of day, milliseconds since 1970. */
  at: number;
  /** The game clock when it happened ('12:34'). */
  clock: string;
  period: number;
  /** What happened ('goal', 'penalty', 'period-end' …), the trigger's key. */
  kind: string;
  /** The side (-1: none). */
  side: number;
  /** The person's id ('' : none). */
  person: string;
  /** The words the log shows. */
  text: string;
}

/** One trigger: a game event and what OBS (Open Broadcaster Software) does on it. */
export interface Trigger {
  id: string;
  kind: string;
  /** The OBS scene to cut to ('' : none). */
  scene: string;
  /** The graphic layer the VIDEO WRITER shows ('' : none). */
  graphic: string;
  /** How long, in seconds, before going back (0: stays). */
  seconds: number;
  state: 'proposed' | 'armed' | 'off';
  fired: number;
}

/** One penalty on the clock. */
export interface Penalty { side: number; person: string; number: string; remainingMilliseconds: number }

/** A game: one sport in one venue. */
export interface Game {
  id: string;
  venue: Venue;
  sport: string;
  /** The bucket of its own (show1 up), the title that tells it from others of its type ('' : none), and its menu item. */
  slot?: number;
  /** Its block of console channel banks, kept when it leaves the air so that it comes back to the same channels. */
  channelBank?: number;
  channelBanks?: number;
  title?: string;
  label?: string;
  sides: Side[];
  people: Person[];
  period: number;
  clockMilliseconds: number;
  running: boolean;
  /** When the clock started, performance-free: Date.now() at the last start, 0 when stopped. */
  startedAt: number;
  shotClockMilliseconds: number;
  possession: number;
  penalties: Penalty[];
  /** Rally: the serving side. Ends: the side with the hammer (the last stone). */
  serve: number;
  /** Ends: the points of each side for each end (or the strokes of each golfer for each hole), null when not played. */
  ends: (number | null)[][];
  /** Golf: the par of each hole. */
  pars: number[];
  /** Timing: the laps, each the clock in milliseconds when it was taken. */
  laps: number[];
  flag: 'GREEN' | 'YELLOW' | 'SAFETY CAR' | 'RED' | 'CHEQUERED';
  armed: boolean;
  timePenaltySeconds: number;
  /** Judged: five judges' scores and the difficulty factor; three lights (true: good). */
  judges: number[];
  difficulty: number;
  lights: boolean[];
  /** The people's results in the field, committed (judged and timing). */
  results: { person: string; value: number }[];
  /** The person the next scoring key gives the score to (an id; '' : ask). */
  scorer: string;
  /** Quiz: the person who buzzed first ('' : the podiums are armed); the round's length, and the yellow and red points
   *  (seconds left). Missing in a game saved before them: read through the defaults of quizOf. */
  buzzed?: string;
  roundSeconds?: number;
  cueYellow?: number;
  cueRed?: number;
  /** Quiz: the clue board, a column a category (each column a module, S762); the clue open ([column, row]); its answer
   *  shown; since when the buzzers are armed (`armed`, shared with the timing gate), for the buzz time; the last buzz time; a wrong answer costs its value;
   *  who answered this clue wrong (they cannot buzz again on it). */
  clues?: ClueColumn[];
  clue?: [number, number] | null;
  revealed?: boolean;
  armedAt?: number;
  reaction?: number;
  penalty?: boolean;
  lockedOut?: string[];
  events: GameEvent[];
  triggers: Trigger[];
  /** The goal light is on until this time (Date.now()); 0 or missing: off. */
  goalUntil?: number;
}

/** The whole event: the sports assigned to each venue, their games, and the master keys. */
export interface SportsEvent {
  assignments: Partial<Record<Venue, string[]>>;
  /** The venue that a new show is declared in: the one last picked. Each show keeps its own venue (XTM (Ward-Beck XTM console) issue 450). */
  venue?: Venue;
  games: Record<string, Game>;
  /** The game on the air that the console shows (its id, '' : none): the one last declared or picked. */
  onAir: string;
  /** Every game that is not OFF AIR, in the order they left it. */
  aired?: string[];
  /** The state of each game that is not OFF AIR: REHEARSE or ON AIR (at most ON_AIR_LIMIT are ON AIR). Missing in an
   *  event kept before the states: every aired game is ON AIR. With an Audio Tap these are a copy of the Tap's (show-tap.ts). */
  states?: Record<string, ShowState>;
  /** The game whose rack shows (its id). */
  shown: string;
  collection: boolean;
  lock: boolean;
  /** The control rooms, by place (the venue, the remote): who sits where, and the cinema monitor's level. Missing in an event saved before them. */
  rooms?: Partial<Record<Venue, ControlRoomState>>;
}

/** What a place keeps of its control rooms (user, 2026-12-21: "the place is the REMOTE", "we need a CONTROL ROOM"). */
export interface ControlRoomState {
  /** The name written at a position, by `room.row.position` ("main.front.1"); missing: the position's standard title. */
  seats: Record<string, string>;
  /** The cinema monitor's level in decibels (0 is reference). */
  monitorDecibels: number;
}

/** The rooms of a place, made when first asked for. */
export function roomsOf(venue: Venue): ControlRoomState {
  sportsEvent.rooms ??= {};
  return (sportsEvent.rooms[venue] ??= { seats: {}, monitorDecibels: 0 });
}

/** The highest score: each score has three digits on the board (the Tap's scoreboard.rs has the same). */
const HIGHEST_SCORE = 199;
/** How many clicks it takes to shut a show off: a sport assigned has a show (its game, its outputs), and one click must not end it. */
export const CLICKS_TO_SHUT_OFF = 3;
/** The clicks given so far to shut off each show (`venue:sport`); each count lapses after a few seconds. */
export const shutOffClicks = new Map<string, number>();
/** Counts one click toward shutting a show off; true on the last one, when the count starts again. */
export function countShutOffClick(showKey: string): boolean {
  const clicks = (shutOffClicks.get(showKey) ?? 0) + 1;
  if (clicks >= CLICKS_TO_SHUT_OFF) { shutOffClicks.delete(showKey); return true; }
  shutOffClicks.set(showKey, clicks);
  return false;
}
/** How long the goal light stays on after a goal. */
const GOAL_LIGHT_MILLISECONDS = 5000;
/** The key in localStorage. */
const STORE_KEY = 'xtm.sports.v1';

/** Reads the event, or gives an empty one. */
const load = (): SportsEvent => {
  try {
    const saved = withSavedShape<SportsEvent>(JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null'));
    if (saved) return withSavedShape<SportsEvent>(withSavedNumbers(saved))!;
  } catch { /* a bad value: start again */ }
  return { assignments: {}, games: {}, onAir: '', shown: '', collection: false, lock: true };
};

/** Nothing was kept in this browser yet. Why exported: show-tap.ts does not give the Tap the automatic first show of a new browser. */
export const firstTime = (() => { try { return localStorage.getItem(STORE_KEY) === null; } catch { return false; } })();
/** The event of this page. */
export const sportsEvent: SportsEvent = load();

/** The listeners told after each change. */
const listeners = new Set<() => void>();
/** Adds a listener; gives the function that removes it. */
export function onSportsChange(listener: () => void): () => void { listeners.add(listener); return () => listeners.delete(listener); }
/** Keeps the event and tells the listeners. Why: every key of every module ends here. */
export function saveSports(): void {
  labelShows();
  try { localStorage.setItem(STORE_KEY, JSON.stringify(sportsEvent)); } catch { /* a private window: this page only */ }
  listeners.forEach((listener) => listener());
  window.dispatchEvent(new Event(SHOWS_EVENT));
}

/** Gives each show its bucket (the lowest free one) and the name of its menu item. */
function labelShows(): void {
  const games = Object.values(sportsEvent.games);
  const taken = new Set(games.map((game) => game.slot));
  for (const game of games) {
    if (!game.slot) { let free = 1; while (taken.has(free)) free++; game.slot = free; taken.add(free); }
    game.label = `${SPORTS[game.sport]?.name ?? game.sport}${game.title ? ` · ${game.title}` : ''}`.toUpperCase();
  }
}

/** The id of a game. */
export const gameId = (venue: Venue, sport: string): string => `${venue}:${sport}`;
/** The profile of a game. */
export const profileOfGame = (game: Game): SportProfile => SPORTS[game.sport]!;

/** The default par of each of 18 holes. */
const PARS = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 4, 5, 3, 4, 4, 5];

/** Makes the sheet of a new game: each side's people, numbered, then the officials; each a microphone. */
function newPeople(profile: SportProfile): Person[] {
  const people: Person[] = [];
  let microphone = 1;
  const tallies = () => Object.fromEntries(profile.sheet.tallies.map((tally) => [tally, 0]));
  profile.sheet.sides.forEach((_, side) => {
    for (let row = 0; row < profile.sheet.dressed; row++) {
      const inPlay = profile.sheet.inPlay === 0 || row < profile.sheet.inPlay;
      people.push({ id: `p${side}-${row + 1}`, side, number: String(row + 1), name: '', organization: '', role: profile.sheet.roles[0]!,
        place: inPlay ? 0 : 1, microphone: microphone++, tallies: tallies() });
    }
  });
  profile.sheet.officials.forEach((official, row) =>
    people.push({ id: `official-${row + 1}`, side: -1, number: '', name: '', organization: '', role: official, place: 0, microphone: microphone++, tallies: {} }));
  return people;
}

/** Makes a new game of `sport` in `venue`. */
export function newGame(venue: Venue, sport: string): Game {
  const profile = SPORTS[sport]!;
  // a field has one list (its side 0); the quiz's is its contestants, named so on the sheet
  const sides = profile.sheet.sides.length === 1 && profile.architecture !== 'quiz' && profile.architecture !== 'talk' ? ['HOME', 'AWAY'] : profile.sheet.sides;
  const endCount = profile.architecture === 'ends' ? (profile.id === 'golf' ? 18 : profile.periodCount + 1) : 0;
  const people = newPeople(profile);
  // golf keeps a card for each golfer of the group; the other end sports one row for each side
  const endRows = profile.id === 'golf' ? people.filter((person) => person.side === 0).length : 2;
  return {
    id: gameId(venue, sport), venue, sport,
    sides: sides.map((name) => ({ name, score: 0, fouls: 0, timeouts: profile.architecture === 'clock' ? 3 : 0, won: 0, shots: 0, warnings: 0 })),
    people, period: 1, clockMilliseconds: clockStart(profile, 1), running: false, startedAt: 0,
    shotClockMilliseconds: (profile.shotClockPresets[0] ?? 0) * 1000, possession: 0, penalties: [], serve: 0,
    ends: Array.from({ length: endRows }, () => Array<number | null>(endCount).fill(null)), pars: profile.id === 'golf' ? [...PARS] : [],
    laps: [], flag: 'GREEN', armed: false, timePenaltySeconds: 0,
    judges: [0, 0, 0, 0, 0], difficulty: 1, lights: [true, true, true], results: [], scorer: '', events: [],
    buzzed: '', roundSeconds: profile.clockSeconds, cueYellow: Math.min(15, Math.round(profile.clockSeconds / 3)), cueRed: Math.min(5, Math.round(profile.clockSeconds / 6)),
    clues: profile.architecture === 'quiz' ? newClueBoard(profile.scoreKeys[0] ?? 100) : [], clue: null, revealed: false, armedAt: 0, reaction: 0, penalty: true, lockedOut: [],
    triggers: profile.triggers.map((kind, index) => ({ id: `t${index + 1}`, kind, scene: '', graphic: '', seconds: 8, state: 'off', fired: 0 })),
  };
}

/** Keeps the venues' lists of sports as the shows are. */
export function listAssignments(): void {
  sportsEvent.assignments = {};
  for (const game of Object.values(sportsEvent.games)) {
    const list = (sportsEvent.assignments[game.venue] ??= []);
    if (!list.includes(game.sport)) list.push(game.sport);
  }
}

/** Why a show cannot have `title` ('' : it can). Another show of its type makes a title of its own necessary. */
export function titleRefusal(sport: string, title: string, self = ''): string {
  const others = Object.values(sportsEvent.games).filter((game) => game.sport === sport && game.id !== self);
  if (!others.length) return '';
  if (!title) return 'TITLE IT';
  return others.some((game) => (game.title ?? '') === title) ? 'TITLE TAKEN' : '';
}

/**
 * Declares a show: its type, its placement (which drives the console, the intercom and the crew) and its title. Gives
 * the show, or the words that say why not. (user, 2026-12-25: "a user can make more than one of the same shows but has
 * to title them"; "each show that is declared should have a placement decalred for it")
 */
export function declareShow(venue: Venue, sport: string, title = ''): Game | string {
  const named = title.toUpperCase().trim().slice(0, 24);
  const refusal = titleRefusal(sport, named);
  if (refusal) return refusal;
  if (Object.keys(sportsEvent.games).length >= SHOW_SLOTS) return 'END A SHOW FIRST';
  let id = gameId(venue, sport);
  for (let again = 2; sportsEvent.games[id]; again++) id = `${gameId(venue, sport)}:${again}`;
  sportsEvent.games[id] = { ...newGame(venue, sport), id, title: named };
  listAssignments();
  if (!sportsEvent.shown) sportsEvent.shown = id;
  saveSports();
  return sportsEvent.games[id]!;
}

/** Declares `sport` in `venue` once: a second call gives the same show. */
export function assignSport(venue: Venue, sport: string): Game {
  const made = Object.values(sportsEvent.games).find((game) => game.venue === venue && game.sport === sport);
  return made ?? (declareShow(venue, sport, Object.values(sportsEvent.games).some((game) => game.sport === sport) ? venue : '') as Game);
}

/** The user's venue. */
export const userVenue = (): Venue => sportsEvent.venue ?? Object.values(sportsEvent.games)[0]?.venue ?? 'arena';

/**
 * Sets the venue: the shown show moves to it, and a new show is declared in it. No other show moves, so that two
 * shows can be in two venues, each with its own ON AIR light (XTM issue 450).
 */
export function setVenue(venue: Venue): void {
  sportsEvent.venue = venue;
  const shown = sportsEvent.games[sportsEvent.shown];
  if (shown) shown.venue = venue;
  listAssignments();
  saveSports();
}

/** Ends a show: its bucket and its menu item go. */
export function endShow(id: string): void {
  delete sportsEvent.games[id];
  listAssignments();
  if (sportsEvent.shown === id) sportsEvent.shown = Object.keys(sportsEvent.games)[0] ?? '';
  takeOffAir(id);
  // HOCKEY is always there (user, 2026-12-25: "since hockey is the first it should always be there")
  if (!Object.values(sportsEvent.games).some((game) => game.sport === 'hockey')) assignSport(userVenue(), 'hockey');
  saveSports();
}

/** The shows that are not OFF AIR (their ids), in the order they left it. */
export const airedShows = (): string[] => (sportsEvent.aired ??= sportsEvent.onAir ? [sportsEvent.onAir] : []).filter((id) => sportsEvent.games[id]);

/** The state of a show: OFF AIR, REHEARSE or ON AIR. */
export function stateOfShow(id: string): ShowState {
  if (!airedShows().includes(id)) return 'off_air';
  const kept = sportsEvent.states?.[id];
  // a state that this browser kept is one of the three, or it counts as ON AIR, as before the states
  return kept !== undefined && SHOW_STATES.includes(kept) ? kept : 'on_air';
}

/** How many banks of eight the show's microphones need, of the 24 channels a placement fills. */
export const banksWanted = (game: Game): number => Math.ceil(Math.min(24, Math.max(0, ...game.people.map((person) => person.microphone)) || 24) / 8);

/** Gives a show a block of banks that no other show on the air holds: the one it had, else the lowest free one. */
function takeBlock(game: Game): void {
  const banks = banksWanted(game);
  const held = airedShows().filter((id) => id !== game.id).map((id) => sportsEvent.games[id]!);
  const free = (first: number) => held.every((other) => first + banks <= (other.channelBank ?? 0) || first >= (other.channelBank ?? 0) + (other.channelBanks ?? 3));
  let first = game.channelBank ?? 0;
  if (!free(first)) for (first = 0; !free(first); first++);
  game.channelBank = first;
  game.channelBanks = banks;
}

/**
 * Sets the state of a show in this browser alone (no Audio Tap holds the shows); '' when done, else why not. Only a
 * third show ON AIR is refused. A show that leaves OFF AIR takes a block of banks and is the one shown.
 * The Audio Tap has the same rule (apps/shows); show-tap.ts asks the Tap when there is one.
 */
export function setStateAlone(id: string, state: ShowState): string {
  const game = sportsEvent.games[id];
  if (!game) return 'NO SUCH SHOW';
  const states = (sportsEvent.states ??= Object.fromEntries(airedShows().map((aired): [string, ShowState] => [aired, 'on_air'])));
  if (state === 'off_air') { takeOffAir(id); return ''; }
  const others = airedShows().filter((other) => other !== id && states[other] === 'on_air').length;
  if (state === 'on_air' && others >= ON_AIR_LIMIT) return `${ON_AIR_LIMIT} SHOWS ARE ON AIR, THE MOST THERE CAN BE: TAKE ONE OFF THE AIR FIRST`;
  if (!airedShows().includes(id)) {
    takeBlock(game);
    sportsEvent.aired = [...airedShows(), id];
  }
  states[id] = state;
  sportsEvent.onAir = id;
  return '';
}

/** Puts a show ON AIR and makes it the one shown; '' when done, else why not. */
export const goOnAir = (id: string): string => setStateAlone(id, 'on_air');

/** Takes a show OFF AIR; the one that left OFF AIR last of those left is shown. */
export function takeOffAir(id: string): void {
  sportsEvent.aired = airedShows().filter((other) => other !== id);
  if (sportsEvent.states) delete sportsEvent.states[id];
  if (sportsEvent.onAir === id) sportsEvent.onAir = sportsEvent.aired[sportsEvent.aired.length - 1] ?? '';
}

// a show picked in a menu (src/core/shows.ts makeShowCurrent) is the one the master keys drive
window.addEventListener(SHOW_CURRENT_EVENT, (showEvent) => {
  sportsEvent.onAir = sportsEvent.shown = (showEvent as CustomEvent<string>).detail;
  saveSports();
});

/** The games made, in the order of the venues, then of the sports assigned. */
export const gamesMade = (): Game[] => Object.values(sportsEvent.games);
/** The show in a bucket of its own, if one is declared there. */
export const showInSlot = (slot: number): Game | undefined => Object.values(sportsEvent.games).find((game) => game.slot === slot);
/** The game whose rack shows, if any. */
export const shownGame = (): Game | undefined => sportsEvent.games[sportsEvent.shown];

// ───────────────────────────────────────── the clock

/** The game clock now, in milliseconds (counting while it runs). */
export function clockNow(game: Game): number {
  if (!game.running) return game.clockMilliseconds;
  const elapsed = Date.now() - game.startedAt;
  return profileOfGame(game).clockDirection === 'down' ? Math.max(0, game.clockMilliseconds - elapsed) : game.clockMilliseconds + elapsed;
}
/** The shot clock now, in milliseconds. */
export function shotClockNow(game: Game): number {
  return game.running ? Math.max(0, game.shotClockMilliseconds - (Date.now() - game.startedAt)) : game.shotClockMilliseconds;
}
/** Each penalty's time left now, in milliseconds. */
export const penaltyNow = (game: Game, penalty: Penalty): number =>
  game.running ? Math.max(0, penalty.remainingMilliseconds - (Date.now() - game.startedAt)) : penalty.remainingMilliseconds;

/** Writes `milliseconds` as minutes:seconds (with tenths under a minute, when `tenths`). */
export function clockText(milliseconds: number, tenths = false): string {
  const total = Math.max(0, milliseconds);
  const minutes = Math.floor(total / 60000), seconds = Math.floor(total / 1000) % 60;
  if (tenths && total < 60000) return `${seconds}.${Math.floor(total / 100) % 10}`;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
/** Writes `milliseconds` to the thousandth (timing). */
export const preciseText = (milliseconds: number): string =>
  `${Math.floor(milliseconds / 60000)}:${String(Math.floor(milliseconds / 1000) % 60).padStart(2, '0')}.${String(Math.floor(milliseconds) % 1000).padStart(3, '0')}`;

/** Folds the running time into the stored values. Why: before a change, so that the change starts from now. */
function settle(game: Game): void {
  if (!game.running) return;
  const now = Date.now(), elapsed = now - game.startedAt;
  game.clockMilliseconds = clockNow(game);
  game.shotClockMilliseconds = Math.max(0, game.shotClockMilliseconds - elapsed);
  for (const penalty of game.penalties) penalty.remainingMilliseconds = Math.max(0, penalty.remainingMilliseconds - elapsed);
  game.startedAt = now;
}

/** Starts or stops the game clock. */
export function toggleClock(game: Game): void {
  settle(game);
  game.running = !game.running;
  game.startedAt = game.running ? Date.now() : 0;
  record(game, game.running ? 'clock-start' : 'clock-stop', -1, '', game.running ? 'CLOCK STARTED' : 'CLOCK STOPPED');
}
/** Sets the game clock (stopped). */
export function setClock(game: Game, milliseconds: number): void {
  settle(game);
  game.running = false;
  game.startedAt = 0;
  game.clockMilliseconds = milliseconds;
  saveSports();
}
/** Sets the shot clock. */
export function setShotClock(game: Game, seconds: number): void { settle(game); game.shotClockMilliseconds = seconds * 1000; saveSports(); }

/**
 * Runs the time: ends penalties that ran out, stops the clock at 0, sounds the end of a period. Gives true when
 * something changed. Why: the rack calls it each tick while a game runs.
 */
export function tick(game: Game): boolean {
  if (!game.running) return false;
  let changed = false;
  const ended = game.penalties.filter((penalty) => penaltyNow(game, penalty) === 0);
  if (ended.length) {
    settle(game);
    game.penalties = game.penalties.filter((penalty) => penalty.remainingMilliseconds > 0);
    for (const penalty of ended) {
      const person = game.people.find((candidate) => candidate.id === penalty.person);
      if (person && person.place === 2) person.place = 1;
      record(game, 'penalty-end', penalty.side, penalty.person, `PENALTY OVER #${penalty.number}`);
    }
    changed = true;
  }
  const profile = profileOfGame(game);
  if (profile.clockDirection === 'down' && profile.clockSeconds > 0 && clockNow(game) === 0) {
    settle(game);
    game.running = false;
    game.startedAt = 0;
    if (profile.architecture === 'quiz') game.armed = false;
    if (profile.architecture === 'quiz') record(game, 'times-up', -1, '', `TIME'S UP · ${profile.periodName} ${game.period}`);
    else record(game, 'period-end', -1, '', `END OF ${profile.periodName} ${game.period}`);
    changed = true;
  }
  return changed;
}

// ───────────────────────────────────────── events and the collection

/** The person named by `id`. */
export const personOf = (game: Game, id: string): Person | undefined => game.people.find((person) => person.id === id);
/** How a person shows on a tape: `#12 SMITH`, or their role when nameless. */
export const personLabel = (person: Person): string =>
  `${person.number ? `#${person.number} ` : ''}${person.name || (person.side < 0 ? person.role : `PLAYER ${person.number}`)}`.trim();
/** A person's score line for the scribble strip: their tallies that are not 0 (`G 2 A 1`). */
export const scoreLine = (person: Person): string =>
  Object.entries(person.tallies).filter(([, value]) => value !== 0).map(([tally, value]) => `${tally.split(' ').map((word) => word[0]).join('')} ${value}`).join(' ');

/**
 * Records an event: into the log when COLLECTION is on, and to the triggers in every case. Saves the event.
 *
 * Why: every key that changes the game ends here, so the log, the triggers and the people's tallies agree.
 */
export function record(game: Game, kind: string, side: number, person: string, text: string): void {
  const event: GameEvent = { at: Date.now(), clock: clockText(clockNow(game)), period: game.period, kind, side, person, text };
  if (sportsEvent.collection) {
    game.events.unshift(event);
    if (game.events.length > 500) game.events.length = 500;
  }
  fireTriggers(game, event);
  saveSports();
}

/** One category of the clue board: its name and its clues, the cheapest first. */
export interface ClueColumn { category: string; rows: { value: number; question: string; answer: string; used: boolean }[] }
/** The board a new quiz starts with: five categories of five clues, `base` to five times it (typed over on the desk). */
export function newClueBoard(base: number): ClueColumn[] {
  const board: [string, [string, string][]][] = [
    ['SOUND', [['The unit of loudness for broadcast, measured to −23 or −24.', 'LUFS'], ['A microphone that needs phantom power.', 'Condenser'], ['The frequency of the line-up tone.', '1 kHz'], ['Two signals out of phase do this.', 'Cancel'], ['The sample rate of broadcast audio.', '48 kHz']]],
    ['TIME', [['Seconds in an hour.', '3600'], ['The time code on an audio track.', 'LTC'], ['Frames a second in Europe.', '25'], ['The protocol that sets clocks to the microsecond.', 'PTP'], ['The year of the first leap second.', '1972']]],
    ['SPORTS', [['Players a side on the ice in hockey.', 'Six'], ['The last stone of an end in curling.', 'Hammer'], ['Two under par on a hole.', 'Eagle'], ['Seconds on the basketball shot clock.', '24'], ['Rounds in a title boxing bout.', 'Twelve']]],
    ['SCIENCE', [['The speed of sound in air, metres a second.', '343'], ['The planet nearest the sun.', 'Mercury'], ['H2O.', 'Water'], ['The unit of frequency.', 'Hertz'], ['The element with the symbol Au.', 'Gold']]],
    ['CANADA', [['The capital.', 'Ottawa'], ['Provinces and territories together.', 'Thirteen'], ['The leaf on the flag.', 'Maple'], ['The longest river.', 'Mackenzie'], ['The year of Confederation.', '1867']]],
  ]
  return board.map(([category, clues]) => ({ category, rows: clues.map(([question, answer], row) => ({ value: base * (row + 1), question, answer, used: false })) }));
}

/** A quiz game's round and cue points, with their defaults. */
export const quizOf = (game: Game): { buzzed: string; roundSeconds: number; cueYellow: number; cueRed: number } => ({
  buzzed: game.buzzed ?? '', roundSeconds: game.roundSeconds || profileOfGame(game).clockSeconds, cueYellow: game.cueYellow ?? 15, cueRed: game.cueRed ?? 5,
});
/** The cue of a quiz clock now: green, yellow, red, or expired (none while it is set and not yet started). */
export function quizPhase(game: Game): 'ready' | 'green' | 'yellow' | 'red' | 'expired' {
  const quiz = quizOf(game), left = clockNow(game) / 1000;
  if (left <= 0) return 'expired';
  if (!game.running && left >= quiz.roundSeconds) return 'ready';
  return left <= quiz.cueRed ? 'red' : left <= quiz.cueYellow ? 'yellow' : 'green';
}
/** A contestant's points: the show's score, kept whether COLLECTION is on or not (it is the game, as a side's score). */
export function addPoints(game: Game, personId: string, points: number, tally: 'RIGHT' | 'WRONG'): void {
  const person = personOf(game, personId);
  if (!person) return;
  person.tallies.POINTS = (person.tallies.POINTS ?? 0) + points;
  person.tallies[tally] = (person.tallies[tally] ?? 0) + 1;
}

/** Adds `amount` to a person's tally `tally`, when COLLECTION is on. */
export function tallyPerson(game: Game, personId: string, tally: string, amount: number): void {
  const person = personOf(game, personId);
  if (!person || !sportsEvent.collection) return;
  person.tallies[tally] = (person.tallies[tally] ?? 0) + amount;
}

/** Scores `points` for side `side`, to the person chosen (game.scorer), and records it as `kind`. */
export function score(game: Game, side: number, points: number, kind = 'goal'): void {
  const target = game.sides[side];
  if (!target) return;
  target.score = Math.min(HIGHEST_SCORE, Math.max(0, target.score + points));
  const scorer = personOf(game, game.scorer);
  const byScorer = scorer && scorer.side === side ? scorer : undefined;
  if (byScorer && points > 0) tallyPerson(game, byScorer.id, profileOfGame(game).sheet.tallies[0]!, points);
  game.scorer = '';
  if (points > 0 && kind === 'goal') game.goalUntil = Date.now() + GOAL_LIGHT_MILLISECONDS;
  record(game, points < 0 ? 'score-off' : kind, side, byScorer?.id ?? '', `${target.name} ${points > 0 ? '+' : ''}${points}${byScorer ? ` ${personLabel(byScorer)}` : ''} → ${target.score}`);
}

/** Puts a penalty of `seconds` on the person chosen (or the side), runs with the clock. */
export function penalize(game: Game, side: number, seconds: number): void {
  settle(game);
  const person = personOf(game, game.scorer);
  const number = person?.number ?? '';
  game.penalties.push({ side, person: person?.id ?? '', number, remainingMilliseconds: seconds * 1000 });
  if (person) { person.place = 2; tallyPerson(game, person.id, profileOfGame(game).sheet.tallies.find((tally) => /PENALT|FOUL|CARD|EXCLUSION/.test(tally)) ?? 'FOULS', game.sport === 'hockey' ? seconds / 60 : 1); }
  game.scorer = '';
  record(game, 'penalty', side, person?.id ?? '', `${game.sides[side]?.name} PENALTY ${clockText(seconds * 1000)}${number ? ` #${number}` : ''}`);
}

// ───────────────────────────────────────── triggers

/** What the triggers fired last, for the VIDEO WRITER and the TRIGGERS module to show. */
export const firedNow: { trigger: Trigger | null; event: GameEvent | null; until: number } = { trigger: null, event: null, until: 0 };

/** Fires the armed triggers that match `event`. */
function fireTriggers(game: Game, event: GameEvent): void {
  for (const trigger of game.triggers) {
    if (trigger.state !== 'armed' || trigger.kind !== event.kind) continue;
    trigger.fired++;
    firedNow.trigger = trigger;
    firedNow.event = event;
    firedNow.until = Date.now() + trigger.seconds * 1000;
    window.dispatchEvent(new CustomEvent('wbs-sports-trigger', { detail: { game: game.id, trigger, event } }));
  }
}

/**
 * Proposes triggers from the game's profile and what has been collected: for each event kind the sport has (and each
 * kind seen in the log), a scene and a graphic, marked *proposed* for the operator to arm (docs/SPORTS-PLAN.md
 * section 7). Gives how many it proposed.
 */
export function proposeTriggers(game: Game): number {
  const profile = profileOfGame(game);
  const kinds = new Set([...profile.triggers, ...game.events.map((event) => event.kind).filter((kind) => !kind.startsWith('clock-'))]);
  let proposed = 0;
  for (const kind of kinds) {
    let trigger = game.triggers.find((candidate) => candidate.kind === kind);
    if (!trigger) { trigger = { id: `t${game.triggers.length + 1}`, kind, scene: '', graphic: '', seconds: 8, state: 'off', fired: 0 }; game.triggers.push(trigger); }
    if (trigger.state === 'armed') continue;
    const loud = /goal|touchdown|basket|three|six|four|wicket|birdie|eagle|hole-in-one|try|run|won|leader|finish/.test(kind);
    trigger.scene ||= loud ? `${profile.name} ${kind.toUpperCase()} REPLAY` : `${profile.name} WIDE`;
    trigger.graphic ||= /penalty|warning|foul/.test(kind) ? 'LOWER THIRD: PENALTY' : /end|finish|won/.test(kind) ? 'FULL SCORE' : 'LOWER THIRD: SCORER';
    trigger.seconds = loud ? 8 : 5;
    trigger.state = 'proposed';
    proposed++;
  }
  saveSports();
  return proposed;
}

// to start with there is one show, HOCKEY (user, 2026-12-25: "by default HOCKEY is the show")
if (firstTime) assignSport('arena', 'hockey');
// shows kept before each had a bucket of its own are given one
if (Object.values(sportsEvent.games).some((game) => !game.label)) saveSports();
