/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SPORTS racks (docs/SPORTS-PLAN.md section 2): the CONTROLLER rack (S750) and the GAME rack, which shows the game
 * picked (its board, its desk, its penalties, its eight keys, its sheet and strips, its triggers and video writer).
 * One handler takes every key (data-sp-action) and every field (data-sp-input) of both.
 *
 * Why two views: the footer's SPORTS drop-up gets CONTROLLER and GAME; the games made are the tabs of the GAME rack,
 * as many as are assigned, none drawn by hand (user, 2026-12-21: "a rack per sport", "one instantiated per venue per
 * sport as its needed").
 */

import './sports.css';
import { ShownTimer } from '../../../src/modules/visible-loop';
import { SPORTS, clockStart, type Venue } from './profiles';
import {
  clockNow, declareShow, endShow, setVenue, showInSlot, titleRefusal, userVenue, gamesMade, onSportsChange, penalize, personOf, proposeTriggers, record, saveSports, score, setClock, setShotClock,
  roomsOf, shownGame, sportsEvent, tallyPerson, tick, toggleClock, type Game, type Person,
} from './game';
import { clockText } from './game';
import { boardHtml, contestants, controllerHtml, controllerState, crewRoomsHtml, gameRackHtml, showHeaderHtml, judgesResult, penaltiesHtml } from './faces';
import { addCrewGroup, crewGroups, moveCrewPosition, removeCrewGroup, resetCrewGroups, setCrewGroup, setCrewName, setCrewPosition } from '../../../src/core/crew';
import { onPlacement, placementPicked } from '../../../src/modules/venue/current';
import { addPoints, airedShows, countShutOffClick, profileOfGame, quizOf, shutOffClicks, stateOfShow } from './game';
import { endInTap, recallsConsole, setState } from './show-tap';
import type { ShowState } from '../../../src/core/shows';
import { closePeriod, undoEnd, writeEnd } from './periods';
import { loadConsole, saveConsole } from '../../../src/core/placement-console';
import { placeOfShow } from '../../../src/core/shows';
import { publishSports, publishSound } from './outputs';

/** How long the clicks that shut a show off count, in seconds. Why: a click long ago is no part of this one. */
const SHUT_OFF_SECONDS = 4;
/** The timer that lets the clicks of each show lapse. */
const shutOffTimers = new Map<string, number>();

/** Plays the horn (two oscillators, as the arena horn of the prototypes). Why: HORN on the controller and the desks. */
let audioContext: AudioContext | null = null;
function soundHorn(seconds = 1.1, game: Game | undefined = masterGame()): void {
  if (game) publishSound(game, seconds < 1.1 ? 'buzzer' : 'horn', seconds);
  try {
    audioContext ??= new AudioContext();
    void audioContext.resume();
    const now = audioContext.currentTime, gain = audioContext.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.2, now + 0.03);
    gain.gain.setValueAtTime(0.18, now + seconds - 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    gain.connect(audioContext.destination);
    for (const frequency of [146.8, 220]) {
      const oscillator = audioContext.createOscillator();
      oscillator.type = 'sawtooth';
      oscillator.frequency.value = frequency;
      oscillator.connect(gain);
      oscillator.start(now);
      oscillator.stop(now + seconds);
    }
  } catch { /* no sound in this page */ }
}

/** A contestant's buzz chime: a rising pair, higher for each podium. */
function chime(podium: number): void {
  const buzzed = shownGame();
  if (buzzed) publishSound(buzzed, 'chime', 0.58, podium);
  try {
    audioContext ??= new AudioContext();
    void audioContext.resume();
    const now = audioContext.currentTime, frequency = 440 * Math.pow(2, (podium * 3) / 12);
    const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.setValueAtTime(frequency * 1.25, now + 0.09);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.58);
  } catch { /* no sound in this page */ }
}

/** The value of the clue open, else the sport's first score key. */
const clueValue = (game: Game): number => {
  const open = game.clue ? game.clues?.[game.clue[0]]?.rows[game.clue[1]] : undefined;
  return open?.value ?? SPORTS[game.sport]!.scoreKeys[0] ?? 100;
};
/** Closes the clue open, as played. */
function closeClue(game: Game): void {
  const open = game.clue ? game.clues?.[game.clue[0]]?.rows[game.clue[1]] : undefined;
  if (open) open.used = true;
  game.clue = null;
  game.revealed = false;
  game.buzzed = '';
  game.lockedOut = [];
  game.armed = false;
}
/** Opens the buzzers and runs the round's clock from its length (or from where it froze, after a wrong answer). */
function arm(game: Game, fromTheTop: boolean): void {
  const quiz = quizOf(game);
  if (fromTheTop || clockNow(game) <= 0) setClock(game, quiz.roundSeconds * 1000);
  game.armed = true;
  game.armedAt = Date.now();
  game.buzzed = '';
  if (!game.running) toggleClock(game);
  record(game, 'armed', -1, '', 'BUZZERS OPEN');
}
/** A podium buzzes: the first while the buzzers are open takes it, the clock freezes, the rest are locked out. */
function buzz(game: Game, personId: string): void {
  const person = personOf(game, personId);
  if (!person || !game.armed || game.buzzed || (game.lockedOut ?? []).includes(personId)) return;
  game.buzzed = personId;
  game.reaction = Date.now() - (game.armedAt ?? Date.now());
  game.armed = false;
  if (game.running) toggleClock(game);
  chime(contestants(game).indexOf(person));
  record(game, 'buzz', person.side, person.id, `BUZZ ${person.name || '#' + person.number} ${((game.reaction ?? 0) / 1000).toFixed(2)} S`);
}

/** Parses minutes:seconds into milliseconds (null when it is not a time). */
const parseClock = (text: string): number | null => {
  const match = /^(\d{1,3}):(\d{1,2})$/.exec(text.trim()) ?? /^(\d{1,4})$/.exec(text.trim());
  if (!match) return null;
  return match.length === 3 ? (Number(match[1]) * 60 + Math.min(59, Number(match[2]))) * 1000 : Number(match[1]) * 1000;
};

/** The game a master key drives: the one on the air, else the one shown. */
const masterGame = (): Game | undefined => sportsEvent.games[sportsEvent.onAir] ?? shownGame();

/** Shakes a refused key. Why: the programme lock (`PGM LOCK`) blocks the guarded keys, and the operator must see it. */
function refuse(button: HTMLElement, game: Game | undefined, label: string): void {
  button.classList.remove('sp-refused');
  void button.offsetWidth;
  button.classList.add('sp-refused');
  if (game) record(game, 'blocked', -1, '', `BLOCKED ${label}: PGM LOCK IS ON`);
}

/** The person a scoring key gives to: the one picked, else none. */
const pickedPerson = (game: Game): Person | undefined => personOf(game, game.scorer);

/** Does what a key asks. Gives nothing; the change is saved and the racks draw again. */
function press(button: HTMLElement): void {
  const action = button.dataset.spAction!, value = button.dataset.spValue ?? '';
  const game = action === 'horn' || action === 'start' || action === 'stop' ? masterGame() : shownGame();
  if (button.classList.contains('sp-guarded') && sportsEvent.lock) return refuse(button, game, button.textContent?.replace('LOCK', '').trim() ?? action);
  switch (action) {
    // ── the master keys
    case 'lock': sportsEvent.lock = !sportsEvent.lock; return saveSports();
    case 'collection': sportsEvent.collection = !sportsEvent.collection; return saveSports();
    // ── the crew editor
    case 'crew-room': {
      const rooms = ['main', 'replay', 'acquisitions'], groupNumber = Number(value);
      setCrewGroup(groupNumber, 'room', rooms[(rooms.indexOf(crewGroups()[groupNumber]!.room) + 1) % rooms.length]!);
      return saveSports();
    }
    case 'crew-add': addCrewGroup(); return saveSports();
    case 'crew-remove': removeCrewGroup(Number(value)); return saveSports();
    case 'crew-reset': resetCrewGroups(); return saveSports();
    case 'crew-move': { const [groupNumber, place, step] = value.split('.').map(Number) as [number, number, number]; moveCrewPosition(groupNumber, place, step); return saveSports(); }
    case 'venue': {
      controllerState.venue = value as Venue;
      try { localStorage.setItem('xtm.placement.v1', value); } catch { /* a private window */ }
      placementPicked();
      return setVenue(value as Venue);
    }
    case 'production': { try { localStorage.setItem('xtm.placement.v1', value); } catch { /* a private window */ } placementPicked(); return saveSports(); }
    case 'monitor': { const room = roomsOf(controllerState.venue); room.monitorDecibels = value === '0' ? 0 : Math.max(-40, Math.min(12, room.monitorDecibels + Number(value))); return saveSports(); }
    case 'assign': {
      const made = declareShow(userVenue(), value, controllerState.title);
      controllerState.refusal = typeof made === 'string' ? made : '';
      if (typeof made !== 'string') {
        sportsEvent.shown = made.id;
        controllerState.title = '';
        // the show's placement is there as soon as it is declared
        try { localStorage.setItem('xtm.placement.v1', placeOfShow(made.sport, made.venue)); } catch { /* a private window */ }
        placementPicked();
      }
      return saveSports();
    }
    case 'end': {
      window.clearTimeout(shutOffTimers.get(value));
      if (countShutOffClick(value)) { endInTap(value); return endShow(value); }
      shutOffTimers.set(value, window.setTimeout(() => { shutOffClicks.delete(value); saveSports(); }, SHUT_OFF_SECONDS * 1000));
      return saveSports();
    }
    case 'show': sportsEvent.shown = value; return saveSports();
    case 'air-off': case 'air-rehearse': case 'air-on': {
      const state: ShowState = action === 'air-off' ? 'off_air' : action === 'air-rehearse' ? 'rehearse' : 'on_air';
      const before = stateOfShow(value), alone = !airedShows().length;
      void setState(value, state).then((refusal) => {
        controllerState.refusal = refusal;
        if (refusal) return saveSports();
        if (state !== 'off_air') {
          sportsEvent.shown = value;
          // The console set-up saved for the venue is recalled only when the show leaves OFF AIR, in the window that
          // was pressed, and only by the first show to leave it: a recall sets every fader and route of the one
          // console, and would reach into the other show. REHEARSE to ON AIR recalls nothing.
          if (recallsConsole(before, state, alone) && sportsEvent.games[value]) void loadConsole(sportsEvent.games[value]!.venue);
        }
        // the placement drives: its map, so its intercom and its crew
        const current = sportsEvent.games[sportsEvent.onAir];
        if (current) try { localStorage.setItem('xtm.placement.v1', placeOfShow(current.sport, current.venue)); } catch { /* a private window */ }
        saveSports();
        placementPicked();
      });
      return;
    }
    case 'horn': soundHorn(); if (game) record(game, 'horn', -1, '', 'HORN'); return;
    case 'start': if (game && !game.running) toggleClock(game); return;
    case 'stop': if (game && game.running) toggleClock(game); return;
  }
  if (!game) return;
  const profile = SPORTS[game.sport]!;
  switch (action) {
    case 'console-save': void saveConsole(game.venue).then(saveSports); return;
    case 'clock': return toggleClock(game);
    case 'clock-reset': setClock(game, clockStart(profile, game.period)); return record(game, 'clock-reset', -1, '', 'CLOCK RESET');
    case 'clock-set': {
      const typed = parseClock(button.closest('.sp-row')?.querySelector<HTMLInputElement>('[data-sp-input="clock-set"]')?.value ?? '');
      if (typed !== null) setClock(game, typed);
      return;
    }
    case 'period': {
      const count = profile.periodCount || 99;
      const before = game.period;
      game.period = Math.max(1, Math.min(count + (profile.architecture === 'ends' && game.sport !== 'golf' ? 1 : 0), game.period + Number(value)));
      if (profile.clockSeconds && game.period !== before && Number(value) > 0) setClock(game, clockStart(profile, game.period));
      return record(game, Number(value) > 0 ? 'period-start' : 'period-back', -1, '', `${profile.periodName} ${game.period}`);
    }
    case 'score': {
      const [side, points] = value.split(':').map(Number) as [number, number];
      const kind = points === 3 && game.sport === 'basketball' ? 'three-pointer' : points === 6 && profile.id === 'football' ? 'touchdown' : profile.triggers[0]!;
      return score(game, side, points, kind);
    }
    case 'shot': return setShotClock(game, Number(value));
    case 'possession': game.possession = 1 - game.possession; return record(game, 'possession', game.possession, '', `POSSESSION ${game.sides[game.possession]?.name}`);
    case 'foul': {
      const side = Number(value), target = game.sides[side]!;
      target.fouls++;
      const person = pickedPerson(game);
      if (person) tallyPerson(game, person.id, profile.sheet.tallies.find((tally) => /FOUL/.test(tally)) ?? 'FOULS', 1);
      game.scorer = '';
      return record(game, 'foul', side, person?.id ?? '', `${target.name} FOUL ${target.fouls}${person ? ` #${person.number}` : ''}`);
    }
    case 'timeout': { const target = game.sides[Number(value)]!; target.timeouts = Math.max(0, target.timeouts - 1); if (game.running) toggleClock(game); return record(game, 'timeout', Number(value), '', `${target.name} TIME-OUT`); }
    case 'serve': game.serve = 1 - game.serve; return record(game, 'serve', game.serve, '', `SERVE ${game.sides[game.serve]?.name}`);
    case 'set-won': return closePeriod(game, Number(value));
    case 'call': return record(game, 'challenge', -1, '', `UMPIRE: ${value}`);
    case 'warning': { const side = Number(value); game.sides[side]!.warnings++; return record(game, 'warning', side, pickedPerson(game)?.id ?? '', `WARNING ${game.sides[side]?.name}`); }
    case 'medical': setShotClock(game, Number(value)); return record(game, 'medical', -1, '', `MEDICAL ${clockText(Number(value) * 1000)}`);
    case 'rest': setClock(game, Number(value) * 1000); return record(game, 'rest', -1, '', 'REST');
    case 'arm': game.armed = !game.armed; return record(game, game.armed ? 'armed' : 'disarmed', -1, '', game.armed ? 'GATE ARMED' : 'GATE DISARMED');
    case 'lap': {
      if (!game.running) toggleClock(game);
      game.laps.push(clockNow(game));
      const person = pickedPerson(game);
      if (person) tallyPerson(game, person.id, profile.sheet.tallies[0]!, 1);
      return record(game, 'lap', -1, person?.id ?? '', `LAP ${game.laps.length} ${clockText(game.laps[game.laps.length - 1]! - (game.laps[game.laps.length - 2] ?? 0), true)}`);
    }
    case 'false-start': return record(game, 'false-start', -1, pickedPerson(game)?.id ?? '', 'FALSE START');
    case 'time-penalty': {
      game.timePenaltySeconds += Number(value);
      const person = pickedPerson(game);
      if (person) tallyPerson(game, person.id, 'PENALTY SECONDS', Number(value));
      return record(game, 'time-penalty', -1, person?.id ?? '', `TIME PENALTY +${value} s`);
    }
    case 'flag': game.flag = value as Game['flag']; return record(game, 'flag', -1, '', `FLAG ${value}`);
    case 'commit': {
      const { final } = judgesResult(game);
      const person = pickedPerson(game);
      if (person) { tallyPerson(game, person.id, profile.sheet.tallies[0]!, Math.round(final * 100) / 100); game.results.push({ person: person.id, value: final }); }
      const leader = game.results.reduce((best, result) => (result.value > best ? result.value : best), 0);
      record(game, 'score-committed', -1, person?.id ?? '', `COMMITTED ${final.toFixed(2)}${person ? ` ${person.name || '#' + person.number}` : ''}`);
      if (person && final >= leader) record(game, 'new-leader', -1, person.id, `NEW LEADER ${final.toFixed(2)}`);
      return;
    }
    case 'light': game.lights[Number(value)] = !game.lights[Number(value)]; return record(game, 'lights', -1, '', `LIGHTS ${game.lights.filter(Boolean).length}/3 ${game.lights.filter(Boolean).length >= 2 ? 'GOOD LIFT' : 'NO LIFT'}`);
    case 'hole': {
      const person = pickedPerson(game) ?? game.people.find((candidate) => candidate.side === 0);
      const row = game.people.filter((candidate) => candidate.side === 0).indexOf(person!);
      if (row < 0) return;
      const hole = game.period - 1, strokes = game.pars[hole]! + Number(value);
      game.ends[row]![hole] = strokes;
      tallyPerson(game, person!.id, 'STROKES', strokes);
      tallyPerson(game, person!.id, 'TO PAR', Number(value));
      if (Number(value) === -1) tallyPerson(game, person!.id, 'BIRDIES', 1);
      const kind = strokes === 1 ? 'hole-in-one' : Number(value) <= -2 ? 'eagle' : Number(value) === -1 ? 'birdie' : 'hole';
      return record(game, kind, 0, person!.id, `HOLE ${hole + 1}: ${person!.name || '#' + person!.number} ${strokes}`);
    }
    case 'hammer': game.serve = 1 - game.serve; return record(game, 'hammer', game.serve, '', `HAMMER ${game.sides[game.serve]?.name}`);
    case 'blank-end': return record(game, 'blank-end', -1, '', `END ${writeEnd(game, 0, 0)} BLANK`);
    case 'end-score': {
      const [side, points] = value.split(':').map(Number) as [number, number];
      const end = writeEnd(game, side, points);
      game.serve = 1 - side;
      const person = pickedPerson(game);
      if (person) tallyPerson(game, person.id, profile.sheet.tallies[0]!, points);
      game.scorer = '';
      return record(game, 'end-scored', side, person?.id ?? '', `END ${end}: ${game.sides[side]?.name} ${points}`);
    }
    case 'end-undo': return undoEnd(game);
    case 'penalty': { const [side, seconds] = value.split(':').map(Number) as [number, number]; return penalize(game, side, seconds); }
    case 'penalties-clear': {
      const side = Number(value);
      for (const penalty of game.penalties.filter((each) => each.side === side)) { const person = personOf(game, penalty.person); if (person) person.place = 1; }
      game.penalties = game.penalties.filter((penalty) => penalty.side !== side);
      return record(game, 'penalties-cleared', side, '', `${game.sides[side]?.name} PENALTIES CLEARED`);
    }
    case 'bank': return bankKey(game, value);
    case 'pick': game.scorer = game.scorer === value ? '' : value; return saveSports();
    case 'place': { const person = personOf(game, value); if (person) { person.place = ((person.place + 1) % 3) as Person['place']; record(game, 'place', person.side, person.id, `${person.name || '#' + person.number} ${profile.sheet.places[person.place]}`); } return; }
    case 'person-score': { const person = personOf(game, value); if (!person) return; game.scorer = person.id; return score(game, person.side, profile.scoreKeys[0] ?? 1, profile.triggers[0]); }
    case 'add-person': {
      const side = Number(value);
      const microphone = Math.max(0, ...game.people.map((person) => person.microphone)) + 1;
      const number = String(game.people.filter((person) => person.side === side).length + 1);
      game.people.push({ id: `p${side}-${Date.now()}`, side, number, name: '', organization: '', role: profile.sheet.roles[0]!, place: 1, microphone, tallies: Object.fromEntries(profile.sheet.tallies.map((tally) => [tally, 0])) });
      return saveSports();
    }
    // ── the quiz
    case 'clue': {
      const [column, row] = value.split(':').map(Number) as [number, number];
      const tile = game.clues?.[column]?.rows[row];
      if (!tile) return;
      tile.used = false;
      game.clue = [column, row];
      game.revealed = false;
      game.buzzed = '';
      game.lockedOut = [];
      setClock(game, quizOf(game).roundSeconds * 1000);
      return record(game, 'clue', -1, '', `${game.clues![column]!.category} ${tile.value}`);
    }
    case 'reveal': game.revealed = !game.revealed; return record(game, 'reveal', -1, '', 'ANSWER SHOWN');
    case 'correct': {
      const person = personOf(game, game.buzzed ?? '');
      if (!person) return;
      const points = clueValue(game);
      addPoints(game, person.id, points, 'RIGHT');
      record(game, 'right', person.side, person.id, `RIGHT ${person.name || '#' + person.number} +${points}`);
      closeClue(game);
      return saveSports();
    }
    case 'wrong': {
      const person = personOf(game, game.buzzed ?? '');
      if (!person) return;
      const points = game.penalty === false ? 0 : clueValue(game);
      addPoints(game, person.id, -points, 'WRONG');
      game.lockedOut = [...(game.lockedOut ?? []), person.id];
      game.buzzed = '';
      return record(game, 'wrong', person.side, person.id, `WRONG ${person.name || '#' + person.number}${points ? ` −${points}` : ''}`);
    }
    case 'skip': closeClue(game); return record(game, 'skip', -1, '', 'CLUE CLOSED');
    case 'quiz-arm':
      if (game.armed) { game.armed = false; if (game.running) toggleClock(game); return record(game, 'locked', -1, '', 'BUZZERS LOCKED'); }
      return arm(game, !game.lockedOut?.length);
    case 'quiz-reset': game.armed = false; game.buzzed = ''; setClock(game, quizOf(game).roundSeconds * 1000); return record(game, 'locked', -1, '', 'RESET / LOCK');
    case 'buzzer': soundHorn(0.8); return record(game, 'buzzer', -1, '', 'BUZZER');
    case 'bonus': { const left = clockNow(game); const running = game.running; setClock(game, left + 10_000); if (running) toggleClock(game); return record(game, 'bonus', -1, '', '+10 S'); }
    case 'penalty-toggle': game.penalty = game.penalty === false; return saveSports();
    case 'round-length': game.roundSeconds = Number(value); game.cueYellow = Math.min(quizOf(game).cueYellow, Math.round(Number(value) / 3)); game.cueRed = Math.min(quizOf(game).cueRed, Math.round(Number(value) / 6)); if (!game.running) setClock(game, Number(value) * 1000); return saveSports();
    case 'buzz': return buzz(game, value);
    case 'lockout-clear': game.lockedOut = []; game.buzzed = ''; return record(game, 'lockout-clear', -1, '', 'LOCKOUT CLEARED');
    case 'propose': proposeTriggers(game); return;
    case 'arm-all': game.triggers.forEach((trigger) => { if (trigger.state === 'proposed') trigger.state = 'armed'; }); return saveSports();
    case 'trigger-state': {
      const trigger = game.triggers.find((each) => each.id === value);
      if (trigger) trigger.state = trigger.state === 'off' ? 'proposed' : trigger.state === 'proposed' ? 'armed' : 'off';
      return saveSports();
    }
  }
}

/** Does one of the sport's eight keys: the ones the desks also have do the same; the rest are recorded as events. */
/** True for a game clock that counts up through the periods (soccer). */
const countsUp = (game: Game): boolean => { const profile = profileOfGame(game); return profile.clockDirection === 'up' && profile.clockSeconds > 0; };

function bankKey(game: Game, label: string): void {
  if (SPORTS[game.sport]!.architecture === 'quiz') {
    const action = ({ BUZZER: 'buzzer', RIGHT: 'correct', WRONG: 'wrong', '+10 S': 'bonus', LOCKOUT: 'lockout-clear' } as Record<string, string>)[label];
    if (action) return press(fakeKey(action));
    if (label === 'FREEZE') { if (game.running) toggleClock(game); game.armed = false; return record(game, 'freeze', -1, '', 'FREEZE'); }
    if (label === 'ROUND +1') { game.period++; return record(game, 'round-end', -1, '', `ROUND ${game.period}`); }
    if (label === 'CLR SCORES') { game.people.forEach((person) => { if (person.side >= 0) Object.keys(person.tallies).forEach((tally) => { person.tallies[tally] = 0; }); }); return record(game, 'scores-cleared', -1, '', 'SCORES CLEARED'); }
  }
  if (/^HORN$|^BELL$/.test(label)) { soundHorn(0.6); return record(game, 'horn', -1, '', label); }
  if (/POSS|PRIO/.test(label)) { game.possession = 1 - game.possession; return record(game, 'possession', game.possession, '', label); }
  if (/SERVE/.test(label)) { game.serve = 1 - game.serve; return record(game, 'serve', game.serve, '', label); }
  if (/^(PER|RND|QTR|SET|GAME|END|HOLE|HALF|INN|DIVE|HEAT|MOTO|ATT|SEC|ARCH) ?\+1$/.test(label)) { game.period++; if (countsUp(game)) setClock(game, clockStart(profileOfGame(game), game.period)); return record(game, 'period-start', -1, '', label); }
  if (/^SHOT (\d+)$/.test(label)) return setShotClock(game, Number(/\d+/.exec(label)![0]));
  if (/^RED FLAG$/.test(label)) { game.flag = 'RED'; return record(game, 'flag', -1, '', label); }
  if (/LAP/.test(label)) { game.laps.push(clockNow(game)); return record(game, 'lap', -1, '', label); }
  if (/^(RST|CLR|TMR RST|RST BOUT|CLR SET|CLR PEN|CLR END|CLR RD|CLR MAT|CLR INN|CLR B\/S)/.test(label)) {
    if (/PEN/.test(label)) game.penalties = [];
    else { setClock(game, clockStart(profileOfGame(game), game.period)); game.laps = []; game.timePenaltySeconds = 0; }
    return record(game, 'reset', -1, '', label);
  }
  const side = /\bH\b|H\+|HOME| L$/.test(label) ? 0 : /\b[VA]\b|A\+|V\+| R$/.test(label) ? 1 : -1;
  if (/^PT [HA]\+1?$|^PT [HA]\+$|^GOAL [HV]$|^HIT [LR]$/.test(label) && side >= 0) return score(game, side, 1, SPORTS[game.sport]!.triggers[0]);
  return record(game, label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), side, pickedPerson(game)?.id ?? '', label);
}

/** A key made for `action`, to do it as its key would. */
function fakeKey(action: string, value = ''): HTMLElement {
  const button = document.createElement('button');
  button.dataset.spAction = action;
  if (value) button.dataset.spValue = value;
  return button;
}

/** Takes a typed field's change into the game. */
function typed(field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): void {
  const game = shownGame();
  const [what, id] = (field.dataset.spInput ?? '').split(':') as [string, string | undefined];
  // a seat of the crew rooms belongs to the one crew, not to a game
  if (what === 'show-title') { controllerState.title = field.value.toUpperCase().trim(); return; }
  if (what === 'title' && game) {
    const named = field.value.toUpperCase().trim();
    const refusal = titleRefusal(game.sport, named, game.id);
    if (refusal) { field.value = game.title ?? ''; field.setCustomValidity(refusal); field.reportValidity(); field.setCustomValidity(''); return; }
    game.title = named;
    return saveSports();
  }
  if (what === 'seat' && id) { setCrewName(id, field.value.toUpperCase().trim()); return saveSports(); }
  if (what === 'crew' && id) { const [groupNumber, place, name] = id.split('.'); setCrewPosition(Number(groupNumber), Number(place), name as 'mnemonic' | 'title', field.value); return saveSports(); }
  if (what === 'crewgroup' && id) { const [groupNumber, name] = id.split('.'); setCrewGroup(Number(groupNumber), name as 'name' | 'room', field.value); return saveSports(); }
  if (!game || what === 'clock-set') return;
  // the quiz: the clue open, the categories, the cue points
  const open = game.clue ? game.clues?.[game.clue[0]]?.rows[game.clue[1]] : undefined;
  if (what === 'clue-question' && open) { open.question = field.value; return saveSports(); }
  if (what === 'clue-answer' && open) { open.answer = field.value; return saveSports(); }
  if (what === 'category') { const column = game.clues?.[Number(id)]; if (column) column.category = field.value.toUpperCase(); return saveSports(); }
  if (what === 'cue-yellow' || what === 'cue-red') { game[what === 'cue-yellow' ? 'cueYellow' : 'cueRed'] = Math.max(0, Number(field.value) || 0); return saveSports(); }
  if (what === 'side') { const side = game.sides[Number(id)]; if (side) side.name = field.value.toUpperCase(); return saveSports(); }
  if (what === 'difficulty') { game.difficulty = Math.max(0.1, Number(field.value) || 1); return saveSports(); }
  if (what.startsWith('judge-')) { game.judges[Number(what.slice(6))] = Math.min(10, Math.max(0, Number(field.value) || 0)); return saveSports(); }
  const person = id ? personOf(game, id) : undefined;
  if (person && (what === 'number' || what === 'name' || what === 'organization' || what === 'role')) {
    person[what] = what === 'number' ? field.value.replace(/\D/g, '').slice(0, 3) : field.value.toUpperCase();
    window.dispatchEvent(new CustomEvent('wbs-sports-people', { detail: { game: game.id, people: game.people } }));
    return saveSports();
  }
  const trigger = game.triggers.find((each) => each.id === id);
  if (trigger && (what === 'scene' || what === 'graphic')) { trigger[what] = field.value.toUpperCase(); return saveSports(); }
  if (trigger && what === 'seconds') { trigger.seconds = Math.max(0, Number(field.value) || 0); return saveSports(); }
}

/** Draws `stage` again with `html`, unless a field in it is being typed in (then after it loses focus). */
function redraw(stage: HTMLElement, html: () => string): void {
  if (stage.contains(document.activeElement) && document.activeElement?.matches('input, select, textarea')) { stage.dataset.spStale = '1'; return; }
  delete stage.dataset.spStale;
  stage.innerHTML = html();
}

/**
 * Puts the inside of `html` (a module) in the module `selector` of `stage`. Why: the clocks redraw without the rack.
 * The module itself stays: the rack (src/app/rack-ratio.ts) fits again on each module that comes or goes, not on what
 * changes inside one.
 */
function swap(stage: HTMLElement, selector: string, html: string): void {
  const old = stage.querySelector(selector);
  if (!old || !html || old.contains(document.activeElement)) return;
  const holder = document.createElement('div');
  holder.innerHTML = html;
  const fresh = holder.firstElementChild;
  if (fresh && old.innerHTML !== fresh.innerHTML) old.innerHTML = fresh.innerHTML;
}

/** Wires the keys and fields of `stage`. */
function wire(stage: HTMLElement, html: () => string): void {
  stage.addEventListener('click', (clickEvent) => {
    const button = (clickEvent.target as HTMLElement).closest<HTMLElement>('[data-sp-action]');
    if (button && stage.contains(button)) press(button);
  });
  stage.addEventListener('change', (changeEvent) => {
    const field = (changeEvent.target as HTMLElement).closest<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[data-sp-input]');
    if (field) typed(field);
  });
  stage.addEventListener('keydown', (keyEvent) => {
    const field = (keyEvent.target as HTMLElement).closest<HTMLInputElement>('[data-sp-input="clock-set"]');
    if (keyEvent.key === 'Enter' && field) field.closest('.sp-row')?.querySelector<HTMLElement>('[data-sp-action="clock-set"]')?.click();
  });
  stage.addEventListener('focusout', () => setTimeout(() => { if (stage.dataset.spStale) redraw(stage, html); }, 0));
  onSportsChange(() => redraw(stage, html));
  redraw(stage, html);
}

/** The CONTROLLER rack: the S750. */
export class SportsControllerView {
  constructor(private readonly stage: HTMLElement) {}
  build(): this {
    this.stage.classList.add('sp-stage');
    publishSports();
    wire(this.stage, () => `<div class="wbs-bay sp-bay">${controllerHtml()}</div>`);
    return this;
  }
}

/** The CREW rack (INTERCOM): who sits where in the control, replay and acquisitions rooms of the place. */
export class CrewView {
  constructor(private readonly stage: HTMLElement) {}
  build(): this {
    this.stage.classList.add('sp-stage');
    wire(this.stage, () => `<div class="wbs-bay sp-bay">${crewRoomsHtml()}</div>`);
    // another venue in PLACEMENT is another production: the same crew is drawn under its name
    onPlacement(saveSports);
    window.addEventListener('xtm-pick', () => setTimeout(saveSports, 0));
    return this;
  }
}

/** A show's own rack, in its own bucket: the show declared in slot `slot`; the clocks run while it shows. */
export class ShowView {
  private ticker: ShownTimer;
  constructor(private readonly stage: HTMLElement, private readonly slot: number) {
    this.ticker = new ShownTimer(250, () => this.step());
  }
  /** Makes this rack's show the one its keys act on. */
  private pick(): void {
    const game = showInSlot(this.slot);
    if (game) sportsEvent.shown = game.id;
  }
  build(): this {
    this.stage.classList.add('sp-stage');
    publishSports();
    // (before the keys' own listeners: a key of this rack acts on this rack's show)
    for (const type of ['click', 'change', 'keydown']) this.stage.addEventListener(type, () => this.pick(), true);
    wire(this.stage, () => {
      const game = showInSlot(this.slot);
      return game ? `${showHeaderHtml(game)}${gameRackHtml(game)}` : '<div class="sp-tabs"><span class="sp-empty">NO SHOW HERE: DECLARE ONE ON THE S750 SPORTS CONTROLLER (SHOWS → CONTROLLER)</span></div>';
    });
    this.ticker.watch(this.stage);
    window.addEventListener('keydown', (keyEvent) => this.keyboard(keyEvent));
    return this;
  }
  /**
   * The quiz's keys, as the prototype's broadcast shortcuts: Space arms (or locks), 1-8 buzz the podiums, Y correct,
   * N wrong, A the answer, B the buzzer, R reset. Only while a quiz shows and no box has the typing.
   */
  private keyboard(keyEvent: KeyboardEvent): void {
    const game = showInSlot(this.slot);
    if (!game || SPORTS[game.sport]!.architecture !== 'quiz' || !this.stage.getClientRects().length || keyEvent.ctrlKey || keyEvent.metaKey || keyEvent.altKey) return;
    const target = keyEvent.target as HTMLElement | null;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    const name = keyEvent.key.toLowerCase();
    const podium = /^[1-8]$/.test(name) ? contestants(game)[Number(name) - 1] : undefined;
    const action = name === ' ' ? 'quiz-arm' : podium ? 'buzz' : ({ y: 'correct', n: 'wrong', a: 'reveal', b: 'buzzer', r: 'quiz-reset' } as Record<string, string>)[name];
    if (!action) return;
    keyEvent.preventDefault();
    this.pick();
    press(fakeKey(action, podium?.id ?? ''));
  }
  /** Each tenth of a second: runs every game's time; draws the clocks of the game shown. */
  private step(): void {
    let changed = false;
    for (const game of gamesMade()) {
      const quizRunning = game.running && SPORTS[game.sport]!.architecture === 'quiz';
      changed = tick(game) || changed;
      // the quiz's time ran out: the buzzer (the prototype's game-show horn)
      if (quizRunning && !game.running && clockNow(game) <= 0) soundHorn(0.8, game);
    }
    if (changed) return saveSports();
    const game = showInSlot(this.slot);
    if (!game?.running) return;
    // the running parts only, four times a second: the board and the penalty times (the rest draws on a key)
    swap(this.stage, '.sp-board', boardHtml(game));
    swap(this.stage, '.sp-penalties', penaltiesHtml(game));
  }
}
