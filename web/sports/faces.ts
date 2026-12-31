/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The faces of the SPORTS modules (docs/SPORTS-PLAN.md section 4), each a function that gives its HTML (HyperText Markup Language):
 *
 *   S750  SPORTS CONTROLLER  the event's master: HORN, START, STOP, `PGM LOCK`, COLLECTION ON; the venues and the sports
 *                            assigned to them (a game made for each); the games made; the event log
 *   S763  the board face of the game's architecture (clock, rally, bout, timing, judged, ends)
 *   S752-S757  the architecture's desk: GAME DESK, RALLY DESK, BOUT DESK, TIMING GATE, JUDGES, END CARD
 *   S751  PENALTIES (the game's own, when its sport has timed penalties)
 *   S758  8-KEY BANK         the sport's eight keys, the destructive ones guarded by `PGM LOCK`
 *   S760  TEAM SHEET         the sides and their people: number, name, organization, role, place, microphone
 *   S761  PLAYER STRIPS      one strip a person: their tape, their score on the scribble strip, their keys
 *   S770  TRIGGERS           game event → OBS (Open Broadcaster Software) scene and graphic: off, proposed, armed; PROPOSE writes them
 *   S771  VIDEO WRITER       the graphic the Tap writes as an MXL (Media eXchange Layer) video flow for OBS
 *
 * The keys carry data-sp-action (and data-sp-value): one handler for them all (view.ts). No brand from the prototypes
 * is drawn (user, 2026-12-21: "dont use the brands").
 */

import { ledText } from '../scoreboard';
import { maskingTape } from '../../../src/modules/masking-tape';
import { CLICKS_TO_SHUT_OFF, roomsOf, shutOffClicks } from './game';
import { airedShows, stateOfShow, userVenue } from './game';
import { SHOW_STATE_WORDS, type ShowState } from '../../../src/core/shows';
import { CREW_PLACES, crewEdited, crewGroups, crewNames, productionNow, type CrewGroup, type Production } from '../../../src/core/crew';
/** Where each position sits on its row, left to right: counted from the middle out, so 3 · 1 · 2 · 4. */
const ROOM_ORDER = [3, 1, 2, 4];
import { consoleSaved } from '../../../src/core/placement-console';
import { ARCHITECTURE_MODELS, ARCHITECTURE_NAMES, CATEGORIES, SPORTS, SPORT_ORDER, VENUES, clockStart, keepsScore, type SportProfile, type Venue } from './profiles';
import {
  clockNow, clockText, firedNow, gameId, penaltyNow, personLabel, preciseText, profileOfGame, quizOf, quizPhase, scoreLine, shotClockNow, sportsEvent,
  type Game, type Person,
} from './game';
import { escapeMarkup } from '../../../src/core/escape-markup';


/** The top of a module: Ward-Beck Systems, the screw, the model. */
const top = (model: string): string => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A whole module: its section, top, body and foot. */
const moduleHtml = (model: string, card: string, units: number, does: string, body: string, extraClass = ''): string =>
  `<section class="wbs-mod sp-mod ${extraClass}" data-rack-units="${units}" style="--rack-units:${units}" data-card="${escapeMarkup(card)}" aria-label="${model} ${escapeMarkup(card)}" title="${model}: ${escapeMarkup(card)}">
    ${top(model)}<div class="sp-body">${body}</div><div class="wbs-mod-does">${escapeMarkup(does)}</div></section>`;

/** A key. `guarded`: the programme lock (`PGM LOCK`) blocks it (it shows LOCK). */
export const key = (action: string, label: string, title: string, options: { value?: string | number; extraClass?: string; lit?: boolean; guarded?: boolean } = {}): string =>
  `<button type="button" class="sp-key${options.extraClass ? ` ${options.extraClass}` : ''}${options.lit ? ' sp-lit' : ''}${options.guarded ? ' sp-guarded' : ''}" data-sp-action="${action}"${options.value !== undefined ? ` data-sp-value="${escapeMarkup(options.value)}"` : ''} title="${escapeMarkup(title)}">${label}${options.guarded && sportsEvent.lock ? '<i class="sp-lock">LOCK</i>' : ''}</button>`;

/** The names of the venues on their keys. */
const VENUE_NAMES: Record<Venue, string> = {
  stage: 'STAGE', arena: 'ARENA', stadium: 'STADIUM', studio: 'STUDIO', gathering: 'GATHERING', audience: 'AUDIENCE', concerthall: 'CONCERT HALL', openfield: 'OPEN FIELD',
};
/** The emoji on each venue's key (user, 2026-12-21: "these can be emojis or groupings"). */
const VENUE_ICONS: Record<Venue, string> = {
  stage: '🎭', arena: '🏒', stadium: '🏟️', studio: '🎙️', gathering: '👥', audience: '👏', concerthall: '🎻', openfield: '🌾',
};
/** The venue whose sports the controller's matrix shows (the one last picked). */
export const controllerState: { venue: Venue; title: string; refusal: string } = { venue: userVenue(), title: '', refusal: '' };

// ───────────────────────────────────────── S750 SPORTS CONTROLLER

/** The key of each state, and what it tells the operator. */
const STATE_KEYS: [ShowState, string, string, string][] = [
  ['off_air', 'air-off', '', 'Take this show OFF AIR: the ON AIR light of its venue goes out when no other show of the venue is on'],
  ['rehearse', 'air-rehearse', 'sp-rehearse', 'REHEARSE this show: its lamps are amber, never red, and its placement loads'],
  ['on_air', 'air-on', 'sp-red', 'Put this show ON AIR: the ON AIR light of its venue is lit until the show is taken off, and its placement loads'],
];
/** Gives the three state keys of a show: OFF AIR, REHEARSE, ON AIR; the one that holds is lit. */
export function stateKeysHtml(id: string): string {
  const now = stateOfShow(id);
  return `<span class="sp-state-keys" data-show-state="${escapeMarkup(now)}">${STATE_KEYS.map(([state, action, extraClass, title]) =>
    key(action, SHOW_STATE_WORDS[state], title, { value: id, lit: state === now, extraClass })).join('')}</span>`;
}

/** True while a show of `sport` is not OFF AIR. */
const sportOnAir = (sport: string): boolean => airedShows().some((id) => sportsEvent.games[id]!.sport === sport);

/** Gives the S750 SPORTS CONTROLLER. */
export function controllerHtml(): string {
  const venue = controllerState.venue;
  const assigned = new Set(sportsEvent.assignments[venue] ?? []);
  const master = `<div class="sp-row sp-master">
      ${key('horn', 'HORN', 'Sound the horn on the game on the air', { extraClass: 'sp-amber' })}
      ${key('start', 'START', 'Start the clock of the game on the air', { extraClass: 'sp-go' })}
      ${key('stop', 'STOP', 'Stop the clock of the game on the air', { extraClass: 'sp-stop' })}
      ${key('lock', sportsEvent.lock ? 'PGM LOCK ON' : 'PGM LOCK OFF', 'PGM LOCK: while on, the keys marked LOCK (resets, red flag, disqualify) are refused', { lit: sportsEvent.lock, extraClass: 'sp-red' })}
      ${key('collection', sportsEvent.collection ? 'COLLECTION ON' : 'COLLECTION OFF', 'COLLECTION: while on, every event is stamped and kept, and each person\'s scores build up on the sheet', { lit: sportsEvent.collection, extraClass: 'sp-green' })}
    </div>`;
  const venues = `<div class="sp-row sp-venues"><span class="sp-legend">VENUE</span>${VENUES.map((each) =>
    key('venue', `<span class="sp-icon" aria-hidden="true">${VENUE_ICONS[each]}</span> ${VENUE_NAMES[each]}${(sportsEvent.assignments[each]?.length ?? 0) ? ` <em>${escapeMarkup(sportsEvent.assignments[each]!.length)}</em>` : ''}`, `Show the sports of the ${VENUE_NAMES[each]}`, { value: each, lit: each === venue })).join('')}</div>`;
  // each category of sports is a module of its own (user, 2026-12-21: "each should be a module")
  const categoryModules = CATEGORIES.map((category, position) => moduleHtml(`S750-${position + 1}`, category === 'SHOWS' ? 'Shows' : `${category.charAt(0)}${category.slice(1).toLowerCase()} Sports`, 2, category,
    `<div class="sp-column">${SPORT_ORDER
      .filter((sport) => SPORTS[sport]!.category === category)
      // the sports on the air at the top, the rest as they were (user, 2026-12-25)
      .sort((first, second) => Number(sportOnAir(second)) - Number(sportOnAir(first)))
      .map((sport) => key('assign', `${escapeMarkup(SPORTS[sport]!.name)}${sportsEvent.games && Object.values(sportsEvent.games).some((game) => game.sport === sport) ? ` <em>${Object.values(sportsEvent.games).filter((game) => game.sport === sport).length}</em>` : ''}`, assigned.has(sport) ? `Shut off the show of ${SPORTS[sport]!.name} in the ${VENUE_NAMES[venue]}: ${CLICKS_TO_SHUT_OFF} clicks (its game and its outputs go)` : `Assign ${SPORTS[sport]!.name} to the ${VENUE_NAMES[venue]}: its game is made`, { value: sport, lit: assigned.has(sport), extraClass: sportOnAir(sport) ? 'sp-chip sp-on-air' : 'sp-chip' }))
      .join('')}</div>`, 'sp-category')).join('');
  const games = Object.values(sportsEvent.games).sort((first, second) => Number(airedShows().includes(second.id)) - Number(airedShows().includes(first.id)));
  // declaring a show: it is in the user's one venue (its console, intercom and crew); a title when another of its type is made
  const declare = `<div class="sp-row sp-declare"><span class="sp-legend">NEW SHOW</span><span class="sp-small">IN ${VENUE_NAMES[venue]}: ITS CONSOLE, INTERCOM AND CREW</span>
      <input type="text" maxlength="24" data-sp-input="show-title" value="${escapeMarkup(controllerState.title)}" placeholder="TITLE" aria-label="Title of the new show"><span class="sp-small">${controllerState.refusal || 'THEN PUSH ITS TYPE'}</span></div>`;
  const gameList = `${declare}<div class="sp-row sp-games"><span class="sp-legend">SHOWS</span>${games.length ? games.map((game) =>
    `<span class="sp-game${game.id === sportsEvent.shown ? ' sp-shown' : ''}">${key('show', escapeMarkup(game.label ?? ''), 'Pick this show: the log and the master keys', { value: game.id, lit: game.id === sportsEvent.shown })}${stateKeysHtml(game.id)}${key('end', `END${shutOffClicks.has(game.id) ? ` <em>${CLICKS_TO_SHUT_OFF - shutOffClicks.get(game.id)!} MORE</em>` : ''}`, 'End this show: push three times', { value: game.id, guarded: true })}</span>`).join('')
    : '<span class="sp-empty">NONE YET: PUSH THE TYPE OF A SHOW OR A SPORT</span>'}</div>`;
  const shown = sportsEvent.games[sportsEvent.shown];
  const log = `<div class="sp-log"><span class="sp-legend">EVENT LOG${shown ? ` · ${VENUE_NAMES[shown.venue]} ${escapeMarkup(SPORTS[shown.sport]!.name)}` : ''}${sportsEvent.collection ? '' : ' · COLLECTION OFF: NOTHING KEPT'}</span>${
    (shown?.events ?? []).slice(0, 40).map((event) => `<div class="sp-log-row"><span>${new Date(event.at).toTimeString().slice(0, 8)}</span><span>${escapeMarkup(event.clock)} P${event.period}</span><span>${escapeMarkup(event.kind.toUpperCase())}</span><span>${escapeMarkup(event.text)}</span></div>`).join('')}</div>`;
  return moduleHtml('S750', 'Sports Controller', 6, 'SPORTS CONTROLLER', `${master}${venues}${gameList}${log}`, 'sp-controller') + categoryModules + controlRoomHtml(venue);
}

// ───────────────────────────────────────── the control rooms

/** Gives one control room of a production: its three rows of four positions, each a mnemonic and the name on its tape (src/core/crew.ts). */
function roomHtml(room: CrewGroup['room'], production: Production): string {
  const names = crewNames();
  return crewGroups().filter((crewGroup) => crewGroup.room === room).map((crewGroup) => `<div class="sp-room-row" data-crew-group="${escapeMarkup(crewGroup.name)}"><span class="sp-legend">${escapeMarkup(crewGroup.row.toUpperCase())}</span>${ROOM_ORDER.map((place) => {
    const position = crewGroup.positions[place - 1]!;
    return `<label class="sp-seat" title="${escapeMarkup(`${production.name} · group ${crewGroup.name} · ${position.title || 'SPARE'}`)}"><span class="sp-seat-title">${escapeMarkup(position.mnemonic || '----')}</span>
      <input type="text" class="sp-tape" maxlength="20" data-sp-input="seat:${escapeMarkup(position.seat)}" value="${escapeMarkup(names[position.seat] ?? '')}" placeholder="${escapeMarkup(position.title || 'SPARE')}" aria-label="${escapeMarkup(`${position.title || 'Spare'} ${crewGroup.name}`)}"/></label>`;
  }).join('')}</div>`).join('');
}

/** Gives S757 PRODUCTIONS: the productions, the one chosen in PLACEMENT open with the crew's groups. A push chooses one. */
function productionsHtml(chosen: Production): string {
  const names = crewNames();
  const groups = crewGroups().map((crewGroup) => `<div class="sp-crew-group"><span>${escapeMarkup(chosen.name)} · ${escapeMarkup(crewGroup.name)}</span>${crewGroup.positions.filter((position) => position.title).map((position) =>
    `<i title="${escapeMarkup(`${position.title}: ${names[position.seat] ?? 'nobody'}`)}">${escapeMarkup(position.mnemonic)}${names[position.seat] ? `<b class="sp-tape">${escapeMarkup(names[position.seat]!)}</b>` : ''}</i>`).join('')}</div>`).join('');
  // the eight venues, and the field of SPORTS or PLACES when that is the pick
  const listed: [string, string][] = CREW_PLACES.some(([place]) => place === chosen.key) ? CREW_PLACES : [[chosen.key, chosen.name], ...CREW_PLACES];
  const productions = listed.map(([place, name]) => `<div class="sp-production">${key('production', escapeMarkup(name), `${name}: choose this venue in PLACEMENT`, { value: place, lit: place === chosen.key })}${place === chosen.key ? groups : ''}</div>`).join('');
  return moduleHtml('S757', 'Productions', 4, 'PRODUCTIONS · CREW', `<div class="sp-productions">${productions}</div>`, 'sp-room-mod');
}

/** Gives S773 CREW EDITOR: the rows of the crew, and each seat's mnemonic, title and name on its tape. */
function crewEditorHtml(): string {
  const names = crewNames(), groups = crewGroups();
  const rooms: [CrewGroup['room'], string][] = [['main', 'CONTROL'], ['replay', 'REPLAY'], ['acquisitions', 'ACQUISITIONS']];
  const field = (input: string, value: string, label: string, length: number) => `<input type="text" maxlength="${length}" data-sp-input="${escapeMarkup(input)}" value="${escapeMarkup(value)}" placeholder="${label}" aria-label="${escapeMarkup(label)}">`;
  const rows = groups.map((crewGroup, groupNumber) => `<div class="sp-edit-row">
      <div class="sp-edit-head">${field(`crewgroup:${groupNumber}.name`, crewGroup.name, 'ROW NAME', 24)}${key('crew-room', rooms.find(([room]) => room === crewGroup.room)![1], 'The room of this row: push for the next', { value: groupNumber })}${key('crew-remove', 'REMOVE', `Remove ${crewGroup.name}`, { value: groupNumber })}</div>
      <div class="sp-edit-seats">${crewGroup.positions.map((position, place) => `<div class="sp-seat">
          ${field(`crew:${groupNumber}.${place}.mnemonic`, position.mnemonic, 'MNEMONIC', 4)}${field(`crew:${groupNumber}.${place}.title`, position.title, 'TITLE (EMPTY: SPARE)', 24)}${field(`seat:${position.seat}`, names[position.seat] ?? '', 'NAME', 20)}
          <div class="sp-edit-move">${key('crew-move', '◀', 'Swap with the seat before', { value: `${groupNumber}.${place}.-1` })}${key('crew-move', '▶', 'Swap with the seat after', { value: `${groupNumber}.${place}.1` })}</div></div>`).join('')}</div></div>`).join('');
  return moduleHtml('S773', 'Crew Editor', 6, 'CREW EDITOR', `<div class="sp-editor"><div class="sp-row">${key('crew-add', 'ADD ROW', 'Add a row of four seats')}${key('crew-reset', 'BUILT-IN ROWS', 'Put the built-in rows back')}
      <span class="sp-small">${crewEdited() ? 'EDITED · ON THE PAGE\'S INTERCOM MATRIX, FIRST 30 SEATS (THE AUDIO TAP KEEPS THE BUILT-IN CREW)' : 'BUILT-IN ROWS'}</span></div>${rows}</div>`, 'sp-editor-mod');
}

/** Gives the CREW view of INTERCOM (user, 2026-12-23: "this should be in the intercom tab under a bucket called CREW"): the productions, then the three crew rooms of the chosen one (S753 CONTROL ROOM, S754 REPLAY, S755 ACQUISITIONS). */
export function crewRoomsHtml(): string {
  const production = productionNow();
  return productionsHtml(production) + crewEditorHtml() + moduleHtml('S753', 'Control Room', 4, `CONTROL ROOM · ${production.name}`, `<div class="sp-room">${roomHtml('main', production)}</div>`, 'sp-room-mod')
    + moduleHtml('S754', 'Replay Room', 4, `REPLAY · ${production.name}`, `<div class="sp-room">${roomHtml('replay', production)}</div>`, 'sp-room-mod')
    + moduleHtml('S755', 'Acquisitions Room', 4, `ACQUISITIONS · ${production.name}`, `<div class="sp-room">${roomHtml('acquisitions', production)}</div>`, 'sp-room-mod');
}

/** The speakers of the cinema monitor: left, centre, right, two surrounds and the subwoofer. */
const CINEMA_SPEAKERS = ['L', 'C', 'R', 'LS', 'RS', 'SUB'];

/** Gives the S756 CINEMA MONITOR for the speakers of a place. */
export function controlRoomHtml(venue: Venue): string {
  const decibels = roomsOf(venue).monitorDecibels;
  const shownNow = sportsEvent.games[sportsEvent.onAir] ?? sportsEvent.games[sportsEvent.shown];
  return moduleHtml('S756', 'Cinema Monitor', 3, `CINEMA MONITOR · ${VENUE_NAMES[venue]}`, `<div class="sp-cinema"><div class="sp-cinema-picture" title="The picture monitor: the programme"><span>PROGRAMME</span><b>${shownNow ? escapeMarkup(SPORTS[shownNow.sport]!.name) : 'NO GAME'}</b></div><div class="sp-cinema-speakers">${CINEMA_SPEAKERS.map((speaker) => `<span class="sp-speaker sp-speaker-${speaker.toLowerCase()}">${speaker}</span>`).join('')}</div>
      <div class="sp-row">${key('monitor', '−', 'Monitor level down 1 dB', { value: '-1' })}<span class="sp-monitor-level">${decibels > 0 ? '+' : ''}${decibels} dB</span>${key('monitor', '+', 'Monitor level up 1 dB', { value: '1' })}${key('monitor', '0', 'Monitor level back to reference', { value: '0' })}</div></div>`, 'sp-cinema-mod');
}

// ───────────────────────────────────────── the board

/** LED digits for `text`, `width` wide, a colon after `colonAfter` (−1 none). */
const led = (text: string, width: number, colonAfter = -1, extraClass = ''): string =>
  `<div class="sb-led sp-led ${extraClass}">${ledText(text, width, colonAfter)}</div>`;
/** A score on its LED: two digits, three from 100 (some sports score to 199). */
const scoreLed = (score: number): string => led(String(score), score > 99 ? 3 : 2);
/** The game clock as the board shows it, `MMSS` for the LED row. */
const clockDigits = (game: Game): string => clockText(clockNow(game)).replace(':', '').padStart(4, ' ');

/** Gives the board's body for the game's architecture. */
function boardBody(game: Game): string {
  const profile = profileOfGame(game);
  const [first, second] = game.sides;
  const sideName = (side: number) => `<span class="sb-placard">${escapeMarkup(game.sides[side]?.name ?? '')}</span>`;
  switch (profile.architecture) {
    case 'clock': {
      const penaltiesOf = (side: number) => game.penalties.filter((penalty) => penalty.side === side).slice(0, 2)
        .map((penalty) => `<div class="sp-penalty-line">${led(penalty.number, 2, -1, 'sb-small')}${led(clockText(penaltyNow(game, penalty)).replace(':', ''), 3, 1, 'sb-small sb-amber')}</div>`).join('');
      return `<div class="sb-cabinet sp-board-clock">
        <div class="sp-board-top">${profile.shotClockPresets.length ? `<div class="sp-shot"><span class="sb-placard sb-small-placard">SHOT</span>${led(String(Math.ceil(shotClockNow(game) / 1000)), 2, -1, 'sb-small')}</div>` : ''}
          <div class="sp-clock-digits" data-sp-clock>${led(clockDigits(game), 4, 2)}</div></div>
        <div class="sb-teams">
          <div class="sb-team">${sideName(0)}${scoreLed(first?.score ?? 0)}<span class="sp-possession${game.possession === 0 ? ' sp-lit' : ''}">◀</span>
            <span class="sp-small">FOULS ${first?.fouls ?? 0} · T.O. ${first?.timeouts ?? 0}</span>${penaltiesOf(0)}</div>
          <div class="sb-middle"><span class="sb-placard">${profile.periodName}</span>${led(String(game.period), 1)}</div>
          <div class="sb-team">${sideName(1)}${scoreLed(second?.score ?? 0)}<span class="sp-possession${game.possession === 1 ? ' sp-lit' : ''}">▶</span>
            <span class="sp-small">FOULS ${second?.fouls ?? 0} · T.O. ${second?.timeouts ?? 0}</span>${penaltiesOf(1)}</div>
        </div></div>`;
    }
    case 'rally':
    case 'bout':
      return `<div class="sb-cabinet sp-board-duel">
        <div class="sp-board-top"><span class="sb-placard">${profile.periodName} ${game.period}</span>${profile.clockSeconds ? `<div data-sp-clock>${led(clockDigits(game), 4, 2)}</div>` : ''}</div>
        <div class="sp-duel">${[0, 1].map((side) => `<div class="sp-duel-side${profile.architecture === 'rally' && game.serve === side ? ' sp-serving' : ''}">${sideName(side)}
          <div class="sp-duel-score">${scoreLed(game.sides[side]?.score ?? 0)}</div>
          <span class="sp-small">${profile.architecture === 'rally' ? `${profile.periodName}S ${game.sides[side]?.won ?? 0}${game.serve === side ? ' · SERVE' : ''}` : `WARNINGS ${game.sides[side]?.warnings ?? 0}`}</span></div>`).join('')}</div></div>`;
    case 'timing': {
      const now = clockNow(game);
      const last = game.laps.slice(-3).map((lap, index, list) => `<span>LAP ${game.laps.length - list.length + index + 1} ${preciseText(lap - (game.laps[game.laps.length - list.length + index - 1] ?? 0))}</span>`).join('');
      return `<div class="sb-cabinet sp-board-timing sp-flag-${game.flag.toLowerCase().replace(' ', '-')}">
        <div class="sp-board-top"><span class="sb-placard">${game.flag}</span><span class="sb-placard">${profile.periodName} ${game.laps.length + 1}</span></div>
        <div class="sp-precise" data-sp-precise>${preciseText(now)}</div>
        <div class="sp-laps">${last || '<span>NO LAP YET</span>'}${game.timePenaltySeconds ? `<span>PENALTY +${game.timePenaltySeconds} s</span>` : ''}</div></div>`;
    }
    case 'judged': {
      const { dropped, final } = judgesResult(game);
      return `<div class="sb-cabinet sp-board-judged">
        <div class="sp-board-top"><span class="sb-placard">${profile.periodName} ${game.period}</span>${profile.clockSeconds ? `<div data-sp-clock>${led(clockDigits(game), 4, 2)}</div>` : ''}</div>
        <div class="sp-judges">${game.judges.map((value, index) => `<div class="sp-judge${dropped.includes(index) ? ' sp-dropped' : ''}"><span>J${index + 1}</span>${led(value.toFixed(1).replace('.', ''), 3, -1, 'sb-small')}</div>`).join('')}</div>
        <div class="sp-final"><span class="sb-placard">FINAL</span>${led(final.toFixed(2).replace('.', ''), 4, -1)}<span class="sp-lights">${game.lights.map((good) => `<i class="${good ? 'sp-white' : 'sp-red-light'}"></i>`).join('')}</span></div></div>`;
    }
    case 'ends': {
      const golf = game.sport === 'golf';
      const columns = game.ends[0]?.length ?? 0;
      const rowNames = golf ? game.people.filter((person) => person.side === 0).map((person) => personLabel(person)) : game.sides.map((side) => side.name);
      const header = `<tr><th></th>${Array.from({ length: columns }, (_, index) => `<th class="${index === game.period - 1 ? 'sp-current' : ''}">${golf ? index + 1 : index === columns - 1 ? 'EE' : index + 1}</th>`).join('')}<th>${golf ? 'TO PAR' : 'TOT'}</th></tr>`;
      const parRow = golf ? `<tr class="sp-par"><td>PAR</td>${game.pars.map((par) => `<td>${par}</td>`).join('')}<td>${game.pars.reduce((sum, par) => sum + par, 0)}</td></tr>` : '';
      const rows = game.ends.map((row, rowIndex) => {
        const total = golf ? row.reduce<number>((sum, strokes, hole) => sum + (strokes === null ? 0 : strokes - game.pars[hole]!), 0) : row.reduce<number>((sum, points) => sum + (points ?? 0), 0);
        return `<tr><td class="sp-row-name">${escapeMarkup(rowNames[rowIndex] ?? '')}${!golf && game.serve === rowIndex ? ' <i class="sp-hammer">H</i>' : ''}</td>${row.map((value, index) => {
          const relative = golf && value !== null ? value - game.pars[index]! : 0;
          const notation = golf && value !== null ? (relative <= -2 ? 'sp-eagle' : relative === -1 ? 'sp-birdie' : relative === 1 ? 'sp-bogey' : relative >= 2 ? 'sp-double' : '') : '';
          return `<td class="${index === game.period - 1 ? 'sp-current' : ''}"><span class="${notation}">${value === null ? '' : value === 0 && !golf ? '-' : value}</span></td>`;
        }).join('')}<td class="sp-total">${golf ? (total === 0 ? 'E' : total > 0 ? `+${total}` : total) : total}</td></tr>`;
      }).join('');
      return `<div class="sb-cabinet sp-board-ends${golf ? ' sp-golf' : ''}"><div class="sp-board-top"><span class="sb-placard">${profile.periodName} ${game.period}</span>${profile.clockSeconds ? `<div data-sp-clock>${led(clockDigits(game), 4, 2)}</div>` : ''}</div>
        <div class="sp-ends-wrap"><table class="sp-ends">${header}${parRow}${rows}</table></div></div>`;
    }
    case 'talk':
      return `<div class="sb-cabinet sp-board-duel">
        <div class="sp-board-top"><span class="sb-placard">${profile.periodName} ${game.period}</span><div data-sp-clock>${led(clockDigits(game), 4, 2)}</div></div>
        <div class="sp-laps">${contestants(game).filter((person) => person.place === 0 && person.name).map((person) => `<span>${escapeMarkup(person.name)}</span>`).join('') || '<span>NOBODY NAMED ON THE SHEET YET</span>'}</div></div>`;
    case 'quiz': {
      const quiz = quizOf(game), phase = quizPhase(game);
      const lamp = (colour: string) => `<i class="sp-cue-lamp sp-cue-${colour}${phase === colour || (colour === 'red' && phase === 'expired') ? ' sp-on' : ''}"></i>`;
      const status = quiz.buzzed ? `${personLabel(personOf(game, quiz.buzzed)!)} BUZZED IN · ${((game.reaction ?? 0) / 1000).toFixed(2)} S`
        : phase === 'expired' ? 'TIME\'S UP' : game.armed ? 'BUZZERS OPEN' : 'BUZZERS LOCKED';
      const podiums = contestants(game).map((person, index) => `<div class="sp-podium${quiz.buzzed === person.id ? ' sp-buzzed' : ''}${(game.lockedOut ?? []).includes(person.id) ? ' sp-locked-out' : ''}" style="--podium:${PODIUM_COLOURS[index % PODIUM_COLOURS.length]}">
          <span class="sp-podium-key">${index + 1}</span><span class="sp-podium-name">${escapeMarkup(person.name || `PLAYER ${person.number}`)}</span>
          <b class="sp-podium-points">${person.tallies.POINTS ?? 0}</b></div>`).join('');
      return `<div class="sb-cabinet sp-board-quiz sp-phase-${phase}">
        <div class="sp-board-top"><span class="sb-placard">${profile.periodName} ${game.period}</span><span class="sp-cue-lamps">${lamp('green')}${lamp('yellow')}${lamp('red')}</span></div>
        <div class="sp-quiz-clock" data-sp-clock>${led(clockDigits(game), 4, 2, phase === 'yellow' ? 'sb-amber' : '')}</div>
        <div class="sp-quiz-status">${escapeMarkup(status)}</div>
        <div class="sp-podiums">${podiums}</div></div>`;
    }
  }
}

/** The colours of the podiums, one each, as the buzzers light. */
const PODIUM_COLOURS = ['#38bdf8', '#f59e0b', '#f472b6', '#34d399', '#a78bfa', '#f87171', '#facc15', '#2dd4bf'];
/** The contestants at their podiums (not the officials, not those out). */
export const contestants = (game: Game): Person[] => game.people.filter((person) => person.side >= 0 && person.place !== 2);
/** A person of the game by id. */
const personOf = (game: Game, id: string): Person | undefined => game.people.find((person) => person.id === id);

/** The judges' result: the high and the low dropped, the rest averaged, times the difficulty. */
export function judgesResult(game: Game): { dropped: number[]; final: number } {
  const order = game.judges.map((value, index) => ({ value, index })).sort((left, right) => left.value - right.value);
  const dropped = [order[0]!.index, order[order.length - 1]!.index];
  const kept = game.judges.filter((_, index) => !dropped.includes(index));
  const average = kept.reduce((sum, value) => sum + value, 0) / Math.max(1, kept.length);
  return { dropped, final: average * game.difficulty };
}

/** Gives the game's board (S763). */
export function boardHtml(game: Game): string {
  const profile = profileOfGame(game);
  return moduleHtml('S763', `${profile.name} Scoreboard`, 4, `SCOREBOARD · ${profile.name}`, boardBody(game), `sp-board sp-architecture-${profile.architecture}`);
}

// ───────────────────────────────────────── the desks

/** A side's score keys. */
const scoreKeys = (game: Game, side: number): string => {
  const profile = profileOfGame(game);
  const name = game.sides[side]?.name ?? '';
  const keys = (profile.scoreKeys.length ? profile.scoreKeys : [1]).map((points) => key('score', `+${points}`, `${name}: +${points} (to the person picked on the sheet, else asks)`, { value: `${side}:${points}` })).join('');
  return `<div class="sp-row"><span class="sp-row-name">${escapeMarkup(name)}</span>${keys}${key('score', '−1', `${name}: one off`, { value: `${side}:-1` })}</div>`;
};

/** Gives the desk of the game's architecture. */
export function deskHtml(game: Game): string {
  const profile = profileOfGame(game);
  const model = ARCHITECTURE_MODELS[profile.architecture], name = ARCHITECTURE_NAMES[profile.architecture];
  const clockKeys = profile.clockSeconds || profile.architecture === 'timing'
    ? `<div class="sp-row">${key('clock', game.running ? 'STOP' : 'START', 'Start or stop the game clock (the penalties run with it)', { extraClass: game.running ? 'sp-stop' : 'sp-go' })}${key('clock-reset', `RESET ${clockText(clockStart(profile, game.period))}`, 'Stop the clock and set it back', { guarded: true })}<label class="sp-field">SET<input type="text" inputmode="numeric" maxlength="5" data-sp-input="clock-set" value="${clockText(clockNow(game))}" aria-label="Set the clock, minutes:seconds"/></label>${key('clock-set', 'SET', 'Set the clock to the time typed')}</div>`
    : '';
  const periodKeys = `<div class="sp-row"><span class="sp-row-name">${profile.periodName} ${game.period}</span>${key('period', '−', `${profile.periodName}: back one`, { value: -1 })}${key('period', '+', `${profile.periodName}: the next`, { value: 1 })}${key('horn', 'HORN', 'Sound the horn', { extraClass: 'sp-amber' })}</div>`;
  let body = '';
  switch (profile.architecture) {
    case 'clock':
      body = `${clockKeys}${scoreKeys(game, 0)}${scoreKeys(game, 1)}${periodKeys}
        <div class="sp-row">${profile.shotClockPresets.map((seconds) => key('shot', `SHOT ${seconds}`, `Shot clock to ${seconds} s`, { value: seconds })).join('')}${key('possession', 'POSS ◀▶', 'Possession to the other side')}
          ${key('foul', 'FOUL H', 'A team foul, home', { value: 0 })}${key('foul', 'FOUL V', 'A team foul, visitor', { value: 1 })}${key('timeout', 'T.O. H', 'A time-out, home', { value: 0 })}${key('timeout', 'T.O. V', 'A time-out, visitor', { value: 1 })}</div>`;
      break;
    case 'rally':
      body = `${scoreKeys(game, 0)}${scoreKeys(game, 1)}${periodKeys}
        <div class="sp-row">${key('serve', 'SERVE ◀▶', 'The serve to the other side')}${key('set-won', `${profile.periodName} TO ${escapeMarkup(game.sides[0]?.name ?? '')}`, `${profile.periodName} won: ${keepsScore(profile) ? 'the runs stay' : 'its points to 0'}, the next ${profile.periodName.toLowerCase()}`, { value: 0 })}${key('set-won', `${profile.periodName} TO ${escapeMarkup(game.sides[1]?.name ?? '')}`, `${profile.periodName} won`, { value: 1 })}
          ${['FAULT', 'LET', 'OUT', 'CHALLENGE'].map((call) => key('call', call, `Umpire's call: ${call}`, { value: call })).join('')}</div>`;
      break;
    case 'bout':
      body = `${clockKeys}${scoreKeys(game, 0)}${scoreKeys(game, 1)}${periodKeys}
        <div class="sp-row">${key('warning', `WARN ${escapeMarkup(game.sides[0]?.name ?? '')}`, 'A warning to this corner', { value: 0 })}${key('warning', `WARN ${escapeMarkup(game.sides[1]?.name ?? '')}`, 'A warning to this corner', { value: 1 })}
          ${key('medical', 'INJURY 1:30', 'The injury clock', { value: 90 })}${key('medical', 'BLOOD 5:00', 'The blood clock', { value: 300 })}${key('rest', 'REST 60', 'The rest between rounds', { value: 60 })}</div>`;
      break;
    case 'timing':
      body = `${clockKeys}<div class="sp-row">${key('arm', game.armed ? 'GATE ARMED' : 'ARM GATE', 'Arm the start gate', { lit: game.armed })}${key('lap', 'LAP / SPLIT', 'Take a lap or split now')}${key('false-start', 'FALSE START', 'A false start')}</div>
        <div class="sp-row">${[2, 5, 10].map((seconds) => key('time-penalty', `+${seconds} s`, `A time penalty of ${seconds} s`, { value: seconds })).join('')}</div>
        <div class="sp-row sp-flags">${(['GREEN', 'YELLOW', 'SAFETY CAR', 'RED', 'CHEQUERED'] as const).map((flag) => key('flag', flag, `Race control: ${flag}`, { value: flag, lit: game.flag === flag, extraClass: `sp-flag-key sp-flag-${flag.toLowerCase().replace(' ', '-')}`, guarded: flag === 'RED' })).join('')}</div>`;
      break;
    case 'judged': {
      const { final } = judgesResult(game);
      body = `${clockKeys}<div class="sp-row sp-judge-inputs">${game.judges.map((value, index) => `<label class="sp-field">J${index + 1}<input type="number" step="0.1" min="0" max="10" data-sp-input="judge-${index}" value="${value.toFixed(1)}"/></label>`).join('')}
          <label class="sp-field">DD<input type="number" step="0.1" min="0.1" max="9" data-sp-input="difficulty" value="${game.difficulty.toFixed(1)}"/></label></div>
        <div class="sp-row">${key('commit', `COMMIT ${final.toFixed(2)}`, 'Commit the score to the athlete picked on the sheet')}${game.lights.map((good, index) => key('light', `J${index + 1} ${good ? 'WHITE' : 'RED'}`, 'A judge\'s light: white good, red no', { value: index, extraClass: good ? 'sp-white-key' : 'sp-red' })).join('')}</div>${periodKeys}`;
      break;
    }
    case 'talk':
      body = `${clockKeys}${periodKeys}`;
      break;
    case 'quiz': {
      const quiz = quizOf(game);
      const open = game.clue ? game.clues?.[game.clue[0]]?.rows[game.clue[1]] : undefined;
      const category = game.clue ? game.clues?.[game.clue[0]]?.category ?? '' : '';
      const clue = open
        ? `<div class="sp-clue"><span class="sp-legend">${escapeMarkup(category)} · ${open.value}</span>
            <textarea data-sp-input="clue-question" rows="2" aria-label="Question">${escapeMarkup(open.question)}</textarea>
            <label class="sp-field sp-answer${game.revealed ? ' sp-revealed' : ''}">ANSWER<input type="text" data-sp-input="clue-answer" value="${escapeMarkup(open.answer)}"/></label></div>`
        : '<div class="sp-clue sp-empty">NO CLUE OPEN: PUSH A VALUE ON A CLUE COLUMN (S762), OR PLAY WITHOUT ONE</div>';
      body = `${clue}
        <div class="sp-row">${key('reveal', 'REVEAL (A)', 'Show the answer', { lit: !!game.revealed })}${key('correct', 'CORRECT (Y)', `The one who buzzed is right: +${open?.value ?? profile.scoreKeys[0]}`, { extraClass: 'sp-go' })}${key('wrong', 'WRONG (N)', `The one who buzzed is wrong${game.penalty === false ? '' : `: −${open?.value ?? profile.scoreKeys[0]}`}; the others may buzz`, { extraClass: 'sp-stop' })}${key('skip', 'SKIP / CLOSE', 'Close the clue, used')}</div>
        <div class="sp-row">${key('quiz-arm', game.armed ? 'BUZZERS OPEN' : 'ARM (SPACE)', 'Open the buzzers and run the clock', { lit: !!game.armed, extraClass: 'sp-go' })}${key('quiz-reset', 'RESET / LOCK (R)', 'Lock the buzzers, the clock back to the round\'s length')}${key('buzzer', 'BUZZER (B)', 'Sound the buzzer', { extraClass: 'sp-amber' })}${key('bonus', '+10 S', 'Ten seconds more on the clock')}${key('penalty-toggle', game.penalty === false ? 'PENALTY OFF' : 'PENALTY ON', 'A wrong answer costs its value', { lit: game.penalty !== false, extraClass: 'sp-red' })}</div>
        <div class="sp-row"><span class="sp-row-name">ROUND</span>${[5, 10, 15, 30, 60, 90, 120].map((seconds) => key('round-length', seconds < 60 ? `${seconds} S` : `${seconds / 60} MIN`.replace('1.5 MIN', '90 S'), `The round: ${seconds} s`, { value: seconds, lit: quiz.roundSeconds === seconds })).join('')}
          <label class="sp-field">YEL<input type="number" min="0" max="600" data-sp-input="cue-yellow" value="${quiz.cueYellow}"/></label><label class="sp-field">RED<input type="number" min="0" max="600" data-sp-input="cue-red" value="${quiz.cueRed}"/></label></div>
        <div class="sp-row"><span class="sp-row-name">BUZZ IN</span>${contestants(game).map((person, index) => key('buzz', `${index + 1}`, `${personLabel(person)} buzzes (key ${index + 1})`, { value: person.id, lit: quiz.buzzed === person.id, extraClass: 'sp-buzz-key' })).join('')}${key('lockout-clear', 'CLEAR LOCKOUT', 'Every podium may buzz again')}</div>
        ${periodKeys}`;
      break;
    }
    case 'ends': {
      const golf = game.sport === 'golf';
      body = golf
        ? `<div class="sp-row"><span class="sp-row-name">HOLE ${game.period} · PAR ${game.pars[game.period - 1]}</span>${key('period', 'PREV HOLE', 'The hole before', { value: -1 })}${key('period', 'NEXT HOLE', 'The next hole', { value: 1 })}</div>
          <div class="sp-row">${[[-2, 'EAGLE'], [-1, 'BIRDIE'], [0, 'PAR'], [1, 'BOGEY'], [2, 'DOUBLE']].map(([relative, label]) => key('hole', `${label} ${Number(relative) > 0 ? '+' : ''}${relative || 'E'}`, `The golfer picked on the sheet: ${label} on this hole`, { value: relative! })).join('')}</div>
          ${clockKeys}`
        : `<div class="sp-row"><span class="sp-row-name">${profile.periodName} ${game.period} · HAMMER ${escapeMarkup(game.sides[game.serve]?.name ?? '')}</span>${key('hammer', 'HAMMER ◀▶', 'The hammer to the other side')}${key('blank-end', 'BLANK END', 'Nobody scores: the hammer stays')}${key('end-undo', 'UNDO END', 'Back one end', { guarded: true })}</div>
          ${[0, 1].map((side) => `<div class="sp-row"><span class="sp-row-name">${escapeMarkup(game.sides[side]?.name ?? '')}</span>${profile.scoreKeys.map((points) => key('end-score', `+${points}`, `${game.sides[side]?.name} scores ${points} this ${profile.periodName.toLowerCase()}`, { value: `${side}:${points}` })).join('')}</div>`).join('')}
          ${clockKeys}`;
      break;
    }
  }
  return moduleHtml(model, name, 3, `${name} · ${profile.name}`, `<div class="sp-rows">${body}</div>`, 'sp-desk');
}

/** Gives the S762 CLUE COLUMNS of a quiz: a module for each category (user, 2026-12-21: "one module per columns"). */
export function clueColumnsHtml(game: Game): string {
  return (game.clues ?? []).map((column, columnIndex) => moduleHtml('S762', 'Clue Column', 1, 'CLUE COLUMN', `<div class="sp-clue-column">
      <input class="sp-category" type="text" maxlength="18" data-sp-input="category:${columnIndex}" value="${escapeMarkup(column.category)}" aria-label="Category"/>
      ${column.rows.map((row, rowIndex) => {
        const open = game.clue?.[0] === columnIndex && game.clue?.[1] === rowIndex;
        return key('clue', row.used ? '' : String(row.value), row.used ? 'Played (push to play again)' : `Open: ${row.question}`, { value: `${columnIndex}:${rowIndex}`, lit: open, extraClass: `sp-tile${row.used ? ' sp-used' : ''}` });
      }).join('')}</div>`, 'sp-clue-mod')).join('');
}

/** Gives the game's own PENALTIES (S751) when its sport has timed penalties. */
export function penaltiesHtml(game: Game): string {
  const profile = profileOfGame(game);
  if (!profile.penaltyPresets.length) return '';
  const side = (index: number) => `<div class="sp-rows sp-penalty-side"><span class="sp-legend">${escapeMarkup(game.sides[index]?.name ?? '')}</span>
    <div class="sp-row">${profile.penaltyPresets.map((seconds) => key('penalty', clockText(seconds * 1000), `A ${clockText(seconds * 1000)} penalty to the player picked on the sheet (else to the side)`, { value: `${index}:${seconds}` })).join('')}</div>
    ${game.penalties.filter((penalty) => penalty.side === index).map((penalty) => `<div class="sp-row sp-penalty-running"><span>#${escapeMarkup(penalty.number || '–')}</span><span data-sp-penalty>${clockText(penaltyNow(game, penalty))}</span></div>`).join('') || '<span class="sp-empty">NONE</span>'}
    ${key('penalties-clear', 'CLR', `Take ${game.sides[index]?.name}'s penalties off`, { value: index, guarded: true, extraClass: 'sp-stop' })}</div>`;
  return moduleHtml('S751', 'Penalties', 2, 'PENALTIES', `<div class="sp-penalty-sides">${side(0)}${side(1)}</div>`, 'sp-penalties');
}

/** Gives the S758 8-KEY BANK. */
export function bankHtml(game: Game): string {
  const profile = profileOfGame(game);
  return moduleHtml('S758', `${profile.name} Keys`, 2, `8 KEYS · ${profile.name}`, `<div class="sp-bank">${profile.bank.map((label) =>
    key('bank', escapeMarkup(label), `${label}${profile.destructive.includes(label) ? ' (guarded by PGM LOCK)' : ''}`, { value: label, guarded: profile.destructive.includes(label) })).join('')}</div>`, 'sp-bank-mod');
}

// ───────────────────────────────────────── the people

/** One row of the TEAM SHEET. */
function sheetRow(game: Game, person: Person, profile: SportProfile): string {
  const place = person.side < 0 ? '' : key('place', profile.sheet.places[person.place], 'Where they are: in play, waiting, out (a click moves them on)', { value: person.id, extraClass: `sp-place sp-place-${person.place}` });
  const field = profile.sheet.inPlay === 0;
  return `<div class="sp-sheet-row${game.scorer === person.id ? ' sp-picked' : ''}" data-sp-person="${escapeMarkup(person.id)}">
    ${key('pick', 'PICK', 'Pick this person: the next score or penalty is theirs', { value: person.id, lit: game.scorer === person.id, extraClass: 'sp-pick' })}
    <input class="sp-number" type="text" maxlength="3" data-sp-input="number:${escapeMarkup(person.id)}" value="${escapeMarkup(person.number)}" placeholder="#" aria-label="Number"/>
    <input class="sp-name" type="text" maxlength="24" data-sp-input="name:${escapeMarkup(person.id)}" value="${escapeMarkup(person.name)}" placeholder="${escapeMarkup(person.side < 0 ? person.role : 'NAME')}" aria-label="Name"/>
    ${field ? `<input class="sp-organization" type="text" maxlength="24" data-sp-input="organization:${escapeMarkup(person.id)}" value="${escapeMarkup(person.organization)}" placeholder="${field ? 'TEAM / COUNTRY' : 'ORGANIZATION'}" aria-label="Organization"/>` : ''}
    ${person.side < 0 ? `<span class="sp-role">${escapeMarkup(person.role)}</span>` : `<select data-sp-input="role:${escapeMarkup(person.id)}" aria-label="Role">${profile.sheet.roles.map((role) => `<option${role === person.role ? ' selected' : ''}>${escapeMarkup(role)}</option>`).join('')}</select>`}
    ${place}<span class="sp-microphone" title="Their microphone's channel in the event">MIC ${person.microphone}</span></div>`;
}

/** Gives the S760 TEAM SHEET. */
export function sheetHtml(game: Game): string {
  const profile = profileOfGame(game);
  const sides = profile.sheet.sides.map((sideName, side) => `<div class="sp-sheet-side"><input class="sp-side-name" type="text" maxlength="20" data-sp-input="side:${side}" value="${escapeMarkup(game.sides[side]?.name ?? sideName)}" aria-label="Side name"/>
    ${game.people.filter((person) => person.side === side).map((person) => sheetRow(game, person, profile)).join('')}
    ${key('add-person', '+ PERSON', 'Add a person to this side (a microphone of their own)', { value: side })}</div>`).join('');
  const officials = `<div class="sp-sheet-side sp-officials"><span class="sp-legend">OFFICIALS</span>${game.people.filter((person) => person.side < 0).map((person) => sheetRow(game, person, profile)).join('')}</div>`;
  return moduleHtml('S760', 'Team Sheet', 6, `TEAM SHEET · ${profile.name}`, `<div class="sp-sheet">${sides}${officials}</div>`, 'sp-sheet-mod');
}

/** Gives the S761 PLAYER STRIPS: a strip for each person in play or waiting, and each official. */
export function stripsHtml(game: Game): string {
  const profile = profileOfGame(game);
  const firstTally = profile.sheet.tallies[0]!;
  const strips = game.people.filter((person) => person.side < 0 || person.place !== 2 || game.penalties.some((penalty) => penalty.person === person.id)).map((person) =>
    `<div class="sp-strip sp-strip-place-${person.place}${person.side < 0 ? ' sp-strip-official' : ''}${game.scorer === person.id ? ' sp-picked' : ''}" data-sp-strip="${escapeMarkup(person.id)}">
      <span class="sp-strip-channel">MIC ${person.microphone}</span>
      ${maskingTape(null, '', personLabel(person).toUpperCase(), { seed: `${game.id}:${person.id}`, className: 'sp-tape' })}
      <span class="sp-scribble" title="Their score, as the channel's scribble strip shows it">${escapeMarkup(scoreLine(person) || '—')}</span>
      <span class="sp-strip-place">${person.side < 0 ? escapeMarkup(person.role) : escapeMarkup(profile.sheet.places[person.place])}</span>
      ${person.side < 0 ? '' : key('person-score', escapeMarkup(firstTally.split(' ')[0]!), `${firstTally} for ${personLabel(person)}`, { value: person.id, extraClass: 'sp-strip-key' })}
      ${key('pick', 'PICK', 'Pick: the next score or penalty is theirs', { value: person.id, lit: game.scorer === person.id, extraClass: 'sp-strip-key' })}</div>`).join('');
  return moduleHtml('S761', 'Player Strips', 4, 'PLAYER STRIPS · EACH A MICROPHONE', `<div class="sp-strips">${strips}</div>`, 'sp-strips-mod');
}

// ───────────────────────────────────────── outputs

/** Gives the S770 TRIGGERS. */
export function triggersHtml(game: Game): string {
  const rows = game.triggers.map((trigger) => `<div class="sp-trigger sp-trigger-${trigger.state}">
      <span class="sp-trigger-kind">${escapeMarkup(trigger.kind.toUpperCase())}</span>
      <input type="text" data-sp-input="scene:${escapeMarkup(trigger.id)}" value="${escapeMarkup(trigger.scene)}" placeholder="OBS SCENE" aria-label="OBS scene"/>
      <input type="text" data-sp-input="graphic:${escapeMarkup(trigger.id)}" value="${escapeMarkup(trigger.graphic)}" placeholder="GRAPHIC" aria-label="Graphic"/>
      <input type="number" min="0" max="120" data-sp-input="seconds:${escapeMarkup(trigger.id)}" value="${trigger.seconds}" aria-label="Seconds"/>
      ${key('trigger-state', trigger.state.toUpperCase(), 'OFF → PROPOSED → ARMED: only ARMED fires', { value: trigger.id, lit: trigger.state === 'armed' })}
      <span class="sp-fired">${trigger.fired}</span></div>`).join('');
  return moduleHtml('S770', 'Triggers', 4, 'TRIGGERS · OBS THROUGH MXL', `<div class="sp-row">${key('propose', 'PROPOSE', 'Write a trigger for each event the sport has and the log holds, marked PROPOSED, for you to arm')}${key('arm-all', 'ARM PROPOSED', 'Arm every proposed trigger')}
    <span class="sp-small">${sportsEvent.collection ? 'COLLECTION ON: PROPOSALS LEARN FROM THE LOG' : 'COLLECTION OFF: PROPOSALS FROM THE SPORT ONLY'}</span></div>
    <div class="sp-trigger-head"><span>EVENT</span><span>OBS SCENE</span><span>GRAPHIC</span><span>SECONDS</span><span>STATE</span><span>FIRED</span></div><div class="sp-triggers">${rows}</div>`, 'sp-triggers-mod');
}

/** Gives the S771 VIDEO WRITER: what it writes, and the flow OBS reads. */
export function videoWriterHtml(game: Game): string {
  const profile = profileOfGame(game);
  const showing = firedNow.trigger && firedNow.until > Date.now() && firedNow.event ? firedNow : null;
  const person = showing?.event?.person ? game.people.find((candidate) => candidate.id === showing.event!.person) : undefined;
  const quizBug = profile.architecture === 'quiz'
    ? `<div class="sp-bug">${contestants(game).map((person) => `<span>${escapeMarkup(person.name || `P${person.number}`)} ${person.tallies.POINTS ?? 0}</span>`).join('')}<span data-sp-bug-clock>${clockText(clockNow(game))}</span></div>` : '';
  const talkBug = profile.architecture === 'talk' ? `<div class="sp-bug"><span>${escapeMarkup(profile.name)}</span><span>${profile.periodName} ${game.period}</span><span data-sp-bug-clock>${clockText(clockNow(game))}</span></div>` : '';
  const bug = quizBug || talkBug || `<div class="sp-bug"><span>${escapeMarkup(game.sides[0]?.name ?? '')} ${game.sides[0]?.score ?? 0}</span><span>${escapeMarkup(game.sides[1]?.name ?? '')} ${game.sides[1]?.score ?? 0}</span><span data-sp-bug-clock>${profile.clockSeconds ? clockText(clockNow(game)) : profile.periodName + ' ' + game.period}</span></div>`;
  const lower = showing ? `<div class="sp-lower-third"><b>${escapeMarkup(showing.trigger!.graphic || showing.event!.kind.toUpperCase())}</b><span>${escapeMarkup(person ? personLabel(person) : showing.event!.text)}</span></div>` : '';
  const flow = `wbs-sports-${game.venue}-${game.sport}`;
  return moduleHtml('S771', 'Video Writer', 3, 'VIDEO WRITER · MXL', `<div class="sp-video"><div class="sp-picture">${bug}${lower}</div>
    <div class="sp-small">FLOW <b>${escapeMarkup(flow)}</b> · 1920 × 1080 WITH ALPHA · THE OBS PLUGIN'S <b>WBS VIDEO</b> SOURCE READS IT</div>
    <div class="sp-small sp-honest">THE TAP'S WRITER IS PHASE 6 OF THE PLAN: THIS PICTURE IS WHAT IT WILL WRITE</div></div>`, 'sp-video-mod');
}

/** Gives the strip above a show's rack: its title, its placement and what the placement drives. */
export function showHeaderHtml(game: Game): string {
  const saved = consoleSaved(game.venue);
  return `<div class="sp-tabs"><span class="sp-legend">${escapeMarkup((SPORTS[game.sport]?.name ?? game.sport).toUpperCase())}</span>
    <input type="text" maxlength="24" data-sp-input="title" value="${escapeMarkup(game.title ?? '')}" placeholder="TITLE" aria-label="Title of this show">
    ${key('console-save', 'SAVE CONSOLE', 'Keep the console as it is set now as the venue\'s setup')}
    <span class="sp-small">${saved ? `CONSOLE SAVED ${new Date(saved).toTimeString().slice(0, 5)}` : 'NO CONSOLE SAVED'} · VENUE ${VENUE_NAMES[game.venue]}: ITS INTERCOM AND CREW</span>
    ${stateKeysHtml(game.id)}</div>`;
}

/** Every module of a game's rack, in order: the board, the controllers, the people, the outputs. */
export function gameRackHtml(game: Game): string {
  // two bays, a page of the rack each (src/app/rack-ratio.ts): the score board first, the score controller on the second
  // page (user, 2026-12-25: "mvoe the score controller to the second page of panels")
  return `<div class="wbs-bay sp-bay">${boardHtml(game)}${clueColumnsHtml(game)}${penaltiesHtml(game)}</div>`
    + `<div class="wbs-bay sp-bay" data-rack-break="page">${deskHtml(game)}${bankHtml(game)}${sheetHtml(game)}${stripsHtml(game)}${triggersHtml(game)}${videoWriterHtml(game)}</div>`;
}

/** Re-exported for the view. */
export { gameId };
