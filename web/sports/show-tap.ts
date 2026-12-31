/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shows of this page joined with the shows of the Audio Tap (XTM (Ward-Beck XTM console) issue 399).
 *
 * Why: the Tap holds each declared show, its venue and its on-air state, so that every window, LOGIC and every control
 * protocol see the same. The game of a show (its score, its clock, its people) stays in this browser (game.ts).
 *
 * The rules of joining:
 * - A Tap that never knew a show: the first page declares its own shows. All are OFF AIR there, so that no light is lit.
 * - Later the Tap wins. A show of this page that the Tap ended goes. A show of this page that the Tap does not know is
 *   declared to it, but not the automatic first show of a new browser. A show of the Tap that this page does not have
 *   gets a new game here.
 * - The slot, the venue, the block of banks and the state of each show are the Tap's.
 * - What this page changes (a new show, a title, a venue, an ended show, a state) goes to the Tap.
 * - No Tap, or a Tap from before the shows: this page works alone, as before (game.ts `setStateAlone`).
 *
 * Used by: view.ts (the keys). Checked by: tools/check-shows.mjs of the XTM.
 */
import { SPORTS, VENUES, type Venue } from './profiles';
import { type Game, banksWanted, firstTime, listAssignments, newGame, onSportsChange, saveSports, setStateAlone, sportsEvent } from './game';
import { sharedShows, type ShowState, type TapShow, type TapShows } from '../../../src/core/shows';
import { TAP_SHOWS_EVENT, postShows, setShowState, sharing } from '../../../src/core/show-sync';

/** What joining asks of this page: the ids to declare to the Tap, the ids to drop here, the Tap's shows to make here. */
export interface JoinPlan { declare: string[]; drop: string[]; make: TapShow[] }

/**
 * Works out what joining the Tap's answer asks. `automatic` is the id of the first show that a new browser made by
 * itself ('' when there is none): it is dropped, not declared, when the Tap already has shows.
 */
export function joinPlan(localIds: string[], tap: TapShows, automatic: string): JoinPlan {
  if (!tap.known) return { declare: [...localIds], drop: [], make: [] };
  const inTap = new Set(tap.shows.map((show) => show.id));
  const drop = localIds.filter((id) => !inTap.has(id) && (tap.ended.includes(id) || (id === automatic && tap.shows.length > 0)));
  return {
    declare: localIds.filter((id) => !inTap.has(id) && !drop.includes(id)),
    drop,
    make: tap.shows.filter((show) => !localIds.includes(show.id)),
  };
}

/** What this page last agreed with the Tap for each show: `label|sport|venue|banks`. Why: only what this page changed after that goes to the Tap, so that an older copy here never writes over another window's change. */
const agreed = new Map<string, string>();
/** The words of a game that the Tap keeps. */
const wordsOf = (game: Game): string => `${game.label ?? ''}|${game.sport}|${game.venue}|${banksWanted(game)}`;
/** The automatic first show of a new browser, until the first join. */
let automatic = firstTime ? 'arena:hockey' : '';
/** True while a join writes: that save must not go back to the Tap. */
let joining = false;

/** Declares a game to the Tap (new, or changed). */
function declare(game: Game): void {
  agreed.set(game.id, wordsOf(game));
  void postShows({ action: 'declare', id: game.id, label: game.label ?? '', sport: game.sport, venue: game.venue, banks: banksWanted(game) });
}

/** Makes a game here for a show that only the Tap had. A show of a type that this build does not know is left out. */
function gameOfTapShow(show: TapShow): Game | undefined {
  if (!SPORTS[show.sport]) return undefined;
  const venue = (VENUES as readonly string[]).includes(show.venue) ? (show.venue as Venue) : 'arena';
  // the label is the type, then " · " and the title
  const title = show.label.includes(' · ') ? show.label.slice(show.label.indexOf(' · ') + 3) : '';
  return { ...newGame(venue, show.sport), id: show.id, title, slot: show.slot, label: show.label };
}

/** Takes the Tap's slot, venue, title, banks and block into the game of a show. */
function takeTapShow(game: Game, show: TapShow): void {
  game.slot = show.slot;
  if ((VENUES as readonly string[]).includes(show.venue)) game.venue = show.venue as Venue;
  if (show.label && show.label !== game.label) {
    game.title = show.label.includes(' · ') ? show.label.slice(show.label.indexOf(' · ') + 3) : '';
    game.label = show.label;
  }
  if (show.first_bank !== null) { game.channelBank = show.first_bank; game.channelBanks = show.banks; }
}

/** Joins the Tap's answer into this page (the rules are at the top of the file). */
export function join(tap: TapShows | null): void {
  if (!tap) return;
  const before = JSON.stringify([sportsEvent.games, sportsEvent.aired, sportsEvent.states, sportsEvent.onAir, sportsEvent.shown]);
  const plan = joinPlan(Object.keys(sportsEvent.games), tap, automatic);
  if (tap.known) automatic = '';
  for (const id of plan.drop) { delete sportsEvent.games[id]; agreed.delete(id); }
  for (const show of plan.make) {
    const made = gameOfTapShow(show);
    if (made) sportsEvent.games[show.id] = made;
  }
  if (tap.known) {
    for (const show of tap.shows) {
      const game = sportsEvent.games[show.id];
      if (!game) continue;
      // a change of this page that is on its way to the Tap is not written over by the answer from before it
      const changedHere = agreed.has(show.id) && agreed.get(show.id) !== wordsOf(game);
      if (!changedHere) { takeTapShow(game, show); agreed.set(show.id, wordsOf(game)); }
    }
    const active = tap.shows.filter((show) => show.state !== 'off_air' && sportsEvent.games[show.id]).sort((first, second) => first.since - second.since);
    sportsEvent.aired = active.map((show) => show.id);
    sportsEvent.states = Object.fromEntries(active.map((show): [string, ShowState] => [show.id, show.state]));
    if (!sportsEvent.aired.includes(sportsEvent.onAir)) sportsEvent.onAir = sportsEvent.aired[sportsEvent.aired.length - 1] ?? '';
  }
  if (!sportsEvent.games[sportsEvent.shown]) sportsEvent.shown = Object.keys(sportsEvent.games)[0] ?? '';
  listAssignments();
  if (JSON.stringify([sportsEvent.games, sportsEvent.aired, sportsEvent.states, sportsEvent.onAir, sportsEvent.shown]) !== before) {
    joining = true;
    try { saveSports(); } finally { joining = false; }
  }
  for (const id of plan.declare) {
    const game = sportsEvent.games[id];
    if (game) declare(game);
  }
}

/** After a change of this page: a new show, or a show whose title, venue or size this page changed, goes to the Tap. */
function tellTap(): void {
  if (joining || sharing() !== 'shared') return;
  const tap = sharedShows();
  for (const game of Object.values(sportsEvent.games)) {
    const known = agreed.get(game.id);
    const inTap = tap?.shows.some((show) => show.id === game.id);
    if (known === undefined ? !inTap && !tap?.ended.includes(game.id) : known !== wordsOf(game)) declare(game);
  }
}

/**
 * True when a change of state recalls the console set-up that is saved for the venue: only when the show leaves OFF
 * AIR, and only while no other show has left it (`alone`). Why: a recall sets every fader and route of the one
 * console, so it would reach into the other show; REHEARSE to ON AIR must change nothing on the console.
 */
export const recallsConsole = (before: ShowState, state: ShowState, alone: boolean): boolean => before === 'off_air' && state !== 'off_air' && alone;

/** Ends a show in the Tap too, so that every window drops it. */
export function endInTap(id: string): void {
  agreed.delete(id);
  if (sharing() === 'shared') void postShows({ action: 'end', id });
}

/**
 * Sets the state of a show: in the Tap when it holds the shows, else in this browser alone. Gives '' when done,
 * else the words that say why not.
 */
export async function setState(id: string, state: ShowState): Promise<string> {
  if (sharing() !== 'shared') return setStateAlone(id, state);
  const refusal = await setShowState(id, state);
  // the Tap's answer was joined at once (TAP_SHOWS_EVENT); the show that left OFF AIR is the one shown
  if (!refusal && state !== 'off_air' && sportsEvent.games[id]) sportsEvent.onAir = id;
  return refusal;
}

window.addEventListener(TAP_SHOWS_EVENT, (tapEvent) => join((tapEvent as CustomEvent<TapShows | null>).detail));
onSportsChange(tellTap);
// the answer that was kept before this file loaded
join(sharedShows());
