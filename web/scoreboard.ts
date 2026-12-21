/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The arena SCOREBOARD of the TIMER rack and its controllers, each a module (user, 2026-12-20: "to the Timers, I would
 * like to add a score board", "the score board and the score board controller are actually modules", "the controllers
 * is several modules", and the PENALTY module of the arena console):
 *
 *   M752S     SCOREBOARD          the board: GAME CLOCK, HOME, PERIOD, VISITOR, two penalties a team, the horn lamp.
 *                                 It draws only what it receives: each part takes its own SMPTE (Society of Motion
 *                                 Picture and Television Engineers) ST 2110-40 stream (a touch on a part picks the stream)
 *   M752S-C   GAME CLOCK          START / STOP, RESET 20:00, SET minutes:seconds
 *   M752S-G   SCORE               HOME and VISITOR − 1, + 1, + 2, + 3; PERIOD − and +; HORN
 *   S751      PENALTIES           HOME and VISITOR in one module: PEN 1, PEN 2 each (number, time, 2:00, 5:00, ON, CLR), WAIT
 *
 * The Tap runs the game (this repository's rust/src/scoreboard.rs, /api/scoreboard) and sends each part as its own
 * stream (scoreboard_send.rs), so the graphical elements travel independently (user, 2026-12-20). The controllers
 * send the keys; the SCOREBOARD shows what came back over the network. Without the Tap, the keys are dim and the
 * board is dark.
 *
 * Used by: index.ts (the TIMER rack), the OBS (Open Broadcaster Software) bucket's bridge (Ward-Beck-OBS-Plugin).
 */

import './scoreboard.css';
import { ShownTimer } from '../../src/modules/visible-loop';
import { tapBase } from '../../src/core/tap-base';
import { openDotMenu, type DotChoice } from '../../src/views/xtm/lib/dot-select';

/** The address of the Tap. Why: the Tap runs the game and its API (Application Programming Interface). */
const DAEMON = tapBase();

/** One part as GET /api/scoreboard gives it: what the Tap sends on its stream. */
export interface ScoreboardPart { id: string; name: string; value: string; player: string; on: boolean; group: string; port: number; source: string }
/** What one part of the SCOREBOARD received last (empty when its stream is quiet). */
export interface HeardPart { value: string; player: string; on: boolean; fresh: boolean; from: string; source: string; age_seconds: number | null; error: string }
/** One penalty as the game holds it. */
export interface GamePenalty { id: string; player: string; on: boolean; time: string }
/** The game as the Tap holds it: what the controllers show. */
export interface ScoreboardGame { clock: string; clock_milliseconds: number; running: boolean; home: number; visitor: number; period: number; horn: boolean; penalties: GamePenalty[] }
/** GET /api/scoreboard. */
export interface ScoreboardState { parts: ScoreboardPart[]; game: ScoreboardGame; heard: Record<string, HeardPart>; sources: { id: string; name: string }[]; sending: boolean; error: string }

/** The parts in the Tap's order (rust/src/scoreboard.rs PARTS). */
export const PART_NAMES: Record<string, string> = {
  clock: 'GAME CLOCK', home: 'HOME', visitor: 'VISITOR', period: 'PERIOD', 'home-penalty-1': 'HOME PENALTY 1', 'home-penalty-2': 'HOME PENALTY 2',
  'visitor-penalty-1': 'VISITOR PENALTY 1', 'visitor-penalty-2': 'VISITOR PENALTY 2', horn: 'HORN',
};

/** Escapes text for HTML (HyperText Markup Language). Why: values and names go into innerHTML and attributes. */
const escapeHtml = (text: unknown): string =>
  String(text ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** The state with no Tap: nothing heard, the game at its start. Why: the modules draw before the Tap answers. */
const emptyState = (): ScoreboardState => ({
  parts: [], heard: {}, sources: [], sending: false, error: '',
  game: { clock: '20:00', clock_milliseconds: 1_200_000, running: false, home: 0, visitor: 0, period: 1, horn: false,
    penalties: ['home-penalty-1', 'home-penalty-2', 'visitor-penalty-1', 'visitor-penalty-2'].map((id) => ({ id, player: '', on: false, time: '0:00' })) },
});

/** The client of /api/scoreboard. Why: one poll serves the board, the controllers and the OBS bridge. */
class ScoreboardClient {
  state: ScoreboardState = emptyState();
  online = false;
  private listeners = new Set<() => void>();
  private poller = new ShownTimer(250, () => void this.poll());
  private busy = false;

  /** Adds a listener for each new reply. Gives the function that removes it. */
  onChange(listener: () => void): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  /** Polls while `element` shows. Why: a hidden rack must not load the Tap. */
  watch(element: Element): void { this.poller.watch(element); }

  /** Reads GET /api/scoreboard once. Why: the poll. */
  private async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      this.take(await (await fetch(`${DAEMON}/api/scoreboard`, { cache: 'no-store' })).json());
    } catch {
      if (this.online) { this.online = false; this.state = emptyState(); this.emit(); }
    } finally { this.busy = false; }
  }
  /** Keeps a reply and tells the listeners. */
  private take(reply: ScoreboardState): void {
    this.state = reply;
    this.online = true;
    this.emit();
  }
  /** Calls each listener. */
  private emit(): void { this.listeners.forEach((listener) => listener()); }

  /** Sends one POST /api/scoreboard and takes the state that comes back. Why: each key of a controller. */
  send(body: Record<string, unknown>): void {
    void fetch(`${DAEMON}/api/scoreboard`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then((reply) => (reply.ok ? reply.json() : null))
      .then((reply: ScoreboardState | null) => { if (reply) this.take(reply); })
      .catch(() => undefined);
  }
}

/** The one client. */
export const scoreboard = new ScoreboardClient();

// ───────────────────────────────────────── the LED digits

/** The seven segments of a digit on a 60 × 100 box: top, upper right, lower right, bottom, lower left, upper left, middle. */
const SEGMENT_POINTS: Record<string, string> = {
  a: '13,4 47,4 41,11 19,11', b: '49,7 49,46 43,42 43,13', c: '49,54 49,93 43,87 43,58', d: '13,96 47,96 41,89 19,89',
  e: '11,54 17,58 17,87 11,93', f: '11,7 17,13 17,42 11,46', g: '13,50 19,46 41,46 47,50 41,54 19,54',
};
/** The segments that each character lights. */
const LIT: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', ' ': '',
};

/** Gives one LED digit: every segment drawn, the lit ones bright. Why: an arena board shows its dark segments too. */
function digitSvg(character: string): string {
  const lit = LIT[character] ?? '';
  return `<svg class="sb-digit" viewBox="0 0 60 100" aria-hidden="true">${Object.entries(SEGMENT_POINTS)
    .map(([segment, points]) => `<polygon points="${points}"${lit.includes(segment) ? ' class="sb-lit"' : ''}/>`).join('')}</svg>`;
}
/** Gives the colon of a clock. */
const colonSvg = (lit: boolean): string =>
  `<svg class="sb-colon" viewBox="0 0 24 100" aria-hidden="true"><circle cx="12" cy="34" r="6"${lit ? ' class="sb-lit"' : ''}/><circle cx="12" cy="66" r="6"${lit ? ' class="sb-lit"' : ''}/></svg>`;

/**
 * Gives a row of LED digits for `text`, right aligned in `width` digits, with a colon after digit `colonAfter` of the
 * row (-1: none). The colon takes no digit; it stays, dark, when the text is empty (a part with no stream).
 *
 * Why: the board and the controllers draw their numbers alike.
 */
export function ledText(text: string, width: number, colonAfter = -1): string {
  const padded = text.replace(':', '').padStart(width, ' ').slice(-width);
  let out = '';
  for (let place = 0; place < width; place++) {
    if (place === colonAfter) out += colonSvg(text !== '');
    out += digitSvg(padded[place]!);
  }
  return out;
}

// ───────────────────────────────────────── the modules

/** Gives the top of a module: WBS (Ward-Beck Systems), the screw, the model number (and the homage). */
const top = (model: string, homage = ''): string =>
  `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span${homage ? ` data-homage="${homage}"` : ''}>${model}</span></div>`;

/** Gives one part of the board: its placard, its LED digits, and its stream on a touch. */
const boardPart = (id: string, label: string, width: number, extraClass = ''): string =>
  `<div class="sb-part ${extraClass}" data-sb-part="${id}" role="button" tabindex="0" title="${escapeHtml(`${PART_NAMES[id]}: touch to pick the stream it takes`)}">
    ${label ? `<span class="sb-placard">${label}</span>` : ''}<div class="sb-led" data-sb-led="${id}" data-sb-width="${width}" data-sb-colon="${id === 'clock' ? 2 : -1}">${ledText('', width, id === 'clock' ? 2 : -1)}</div></div>`;
/** Gives a penalty row of the board: the player's number and the time. */
const boardPenalty = (id: string): string =>
  `<div class="sb-part sb-penalty" data-sb-part="${id}" role="button" tabindex="0" title="${escapeHtml(`${PART_NAMES[id]}: touch to pick the stream it takes`)}">
    <div class="sb-led sb-small" data-sb-led="${id}-player" data-sb-width="2">${ledText('', 2)}</div>
    <div class="sb-led sb-small sb-amber" data-sb-led="${id}" data-sb-width="3" data-sb-colon="1">${ledText('', 3, 1)}</div></div>`;

/** Gives the arena board's blue cabinet: its parts, each drawn from its own stream (paintBoard). Why: the SCOREBOARD and the OBS (Open Broadcaster Software) bridge show the same board. */
export function boardCabinetHtml(): string {
  return `<div class="sb-cabinet">
      ${boardPart('clock', '', 4, 'sb-clock')}
      <div class="sb-teams">
        <div class="sb-team">${boardPart('home', 'HOME', 2)}<span class="sb-placard sb-small-placard">PENALTY</span>${boardPenalty('home-penalty-1')}${boardPenalty('home-penalty-2')}</div>
        <div class="sb-middle">${boardPart('period', 'PERIOD', 1)}<div class="sb-part sb-horn" data-sb-part="horn" role="button" tabindex="0" title="HORN: touch to pick the stream it takes"><span class="sb-placard sb-small-placard">HORN</span><i class="sb-horn-lamp" data-sb-horn></i></div></div>
        <div class="sb-team">${boardPart('visitor', 'VISITOR', 2)}<span class="sb-placard sb-small-placard">PENALTY</span>${boardPenalty('visitor-penalty-1')}${boardPenalty('visitor-penalty-2')}</div>
      </div>
    </div>`;
}

/** Gives the M752S SCOREBOARD: the arena board in its blue cabinet. */
function boardHtml(): string {
  return `<section class="wbs-mod sb-mod sb-board" data-rack-units="4" style="--rack-units:4" data-card="Arena Scoreboard" aria-label="M752S Scoreboard" title="M752S: the arena scoreboard; each part shows the stream it receives">
    ${top('M752S', 'ARENA')}
    ${boardCabinetHtml()}
    <div class="sb-status" data-sb-status></div>
    <div class="wbs-mod-does">SCOREBOARD</div>
  </section>`;
}

/** Gives a key of a controller. */
const key = (action: string, label: string, title: string, extraClass = ''): string =>
  `<button type="button" class="sb-key ${extraClass}" data-sb-key="${action}" title="${escapeHtml(title)}">${label}</button>`;

/** Gives the M752S-C GAME CLOCK controller. */
function clockControllerHtml(): string {
  return `<section class="wbs-mod sb-mod sb-control" data-rack-units="2" style="--rack-units:2" data-card="Scoreboard Game Clock" aria-label="M752S-C Game Clock" title="M752S-C: runs the game clock (sent as its own stream)">
    ${top('M752S-C')}
    <div class="sb-screen"><div class="sb-led" data-sb-game="clock" data-sb-width="4" data-sb-colon="2">${ledText('20:00', 4, 2)}</div></div>
    <div class="sb-keys">
      ${key('clock-toggle', 'START', 'START / STOP the game clock (the penalties run with it)', 'sb-go')}
      ${key('clock-reset', 'RESET 20:00', 'Stop the clock and set it to 20:00')}
      <label class="sb-field">SET<input type="text" inputmode="numeric" maxlength="5" value="20:00" data-sb-input="clock-set" aria-label="Set the game clock, minutes:seconds"/></label>
      ${key('clock-set', 'SET', 'Set the game clock to the time typed')}
    </div>
    <div class="wbs-mod-does">GAME CLOCK</div>
  </section>`;
}

/** Gives one team's score row of the SCORE controller. */
const scoreRow = (team: 'home' | 'visitor'): string =>
  `<div class="sb-row"><span class="sb-row-name">${team === 'home' ? 'HOME' : 'VISITOR'}</span>
    ${key(`${team}--1`, '−1', `${team.toUpperCase()}: one goal off`)}${key(`${team}-1`, '+1', `${team.toUpperCase()}: one goal`)}${key(`${team}-2`, '+2', `${team.toUpperCase()}: two`)}${key(`${team}-3`, '+3', `${team.toUpperCase()}: three`)}
    <div class="sb-led sb-small" data-sb-game="${team}" data-sb-width="2">${ledText('00', 2)}</div></div>`;

/** Gives the M752S-G SCORE controller: the scores, the period and the horn. */
function scoreControllerHtml(): string {
  return `<section class="wbs-mod sb-mod sb-control" data-rack-units="2" style="--rack-units:2" data-card="Scoreboard Score" aria-label="M752S-G Score" title="M752S-G: the scores, the period and the horn (each sent as its own stream)">
    ${top('M752S-G')}
    <div class="sb-rows">
      ${scoreRow('home')}${scoreRow('visitor')}
      <div class="sb-row"><span class="sb-row-name">PERIOD</span>${key('period--1', '−', 'PERIOD: back one')}${key('period-1', '+', 'PERIOD: the next')}
        <div class="sb-led sb-small" data-sb-game="period" data-sb-width="1">${ledText('1', 1)}</div></div>
      <div class="sb-row">${key('horn', 'HORN', 'Sound the horn (1.1 s)', 'sb-horn-key')}<i class="sb-horn-lamp" data-sb-game-horn></i></div>
    </div>
    <div class="wbs-mod-does">SCORE</div>
  </section>`;
}

/** Gives one penalty row of a PENALTIES controller (as the arena console: PEN n, #, the time, 2:00, 5:00, ON, CLR). */
const penaltyRow = (id: string, row: number): string =>
  `<div class="sb-row sb-penalty-row" data-sb-penalty="${id}"><span class="sb-row-name">PEN ${row}</span>
    <input type="text" inputmode="numeric" maxlength="2" placeholder="#" data-sb-input="${id}-player" aria-label="PEN ${row}: the player's number"/>
    <input type="text" inputmode="numeric" maxlength="4" value="2:00" data-sb-input="${id}-time" aria-label="PEN ${row}: the time, minutes:seconds"/>
    ${key(`${id}-2:00`, '2:00', 'A minor: 2:00')}${key(`${id}-5:00`, '5:00', 'A major: 5:00')}${key(`${id}-on`, 'ON', 'Put the penalty on the board: it runs with the game clock', 'sb-on')}${key(`${id}-clear`, 'CLR', 'Take the penalty off', 'sb-clear')}
    <span class="sb-left" data-sb-left="${id}"></span></div>`;

/** Gives one team's half of the PENALTIES module: its two rows and its waiting line. */
const penaltiesSideHtml = (team: 'home' | 'visitor'): string => {
  const name = team === 'home' ? 'HOME' : 'VISITOR';
  return `<div class="sb-rows sb-penalty-side sb-${team}" data-sb-side="${team}"><span class="sb-heading">${name}</span>
    ${penaltyRow(`${team}-penalty-1`, 1)}${penaltyRow(`${team}-penalty-2`, 2)}
    <div class="sb-row sb-wait-row">${key(`${team}-wait`, 'WAIT', `${name}: a third penalty waits here and goes on when PEN 1 or PEN 2 ends (it takes the number and time typed in PEN 1)`, 'sb-wait')}
      <span class="sb-waiting" data-sb-waiting="${team}"></span></div></div>`;
};

/**
 * Gives the S751 PENALTIES controller: HOME and VISITOR in one module, side by side (user, 2026-12-21: "i want to see
 * the penalties reduced to one module"; it was M752S-H and M752S-V). Each side has PEN 1 and PEN 2 and a waiting line
 * for stacked penalties: when a side's row ends, the first waiting penalty goes on in it.
 */
function penaltiesControllerHtml(): string {
  return `<section class="wbs-mod sb-mod sb-control sb-penalties" data-rack-units="2" style="--rack-units:2" data-card="Scoreboard Penalties" aria-label="S751 Penalties" title="S751: the home and visitor penalties in one module; they run with the game clock (each sent as its own stream)">
    ${top('S751')}
    <div class="sb-penalty-sides">${penaltiesSideHtml('home')}${penaltiesSideHtml('visitor')}</div>
    <div class="wbs-mod-does">PENALTIES</div>
  </section>`;
}

/** Gives every module of the scoreboard, in the rack's order: the board, then its controllers. */
export function scoreboardModulesHtml(): string {
  return `${boardHtml()}${clockControllerHtml()}${scoreControllerHtml()}${penaltiesControllerHtml()}`;
}

/** One penalty waiting for a free row: the player's number and the time. */
interface WaitingPenalty { player: string; time: string }
/** The waiting lines, a team each. Why: the Tap holds two rows a team; a third penalty waits in the page until one ends. */
const waiting: Record<'home' | 'visitor', WaitingPenalty[]> = { home: [], visitor: [] };

// ───────────────────────────────────────── drawing what came

/** Writes `text` in the LED row `element` when it changed. Why: the board is drawn four times a second. */
function paintLed(element: HTMLElement | null, text: string): void {
  if (!element || element.dataset.sbShown === text) return;
  element.dataset.sbShown = text;
  element.innerHTML = ledText(text, Number(element.dataset.sbWidth) || 2, Number(element.dataset.sbColon ?? -1));
}

/** Draws the board from what each part received (`root` holds a SCOREBOARD). Why: the board shows only the network. */
export function paintBoard(root: ParentNode): void {
  const { heard } = scoreboard.state;
  const led = (name: string) => root.querySelector<HTMLElement>(`[data-sb-led="${name}"]`);
  for (const id of ['clock', 'home', 'visitor', 'period']) {
    const part = heard[id];
    paintLed(led(id), part?.fresh ? part.value : '');
    root.querySelector(`[data-sb-part="${id}"]`)?.classList.toggle('sb-quiet', !part?.fresh);
  }
  for (const id of ['home-penalty-1', 'home-penalty-2', 'visitor-penalty-1', 'visitor-penalty-2']) {
    const part = heard[id];
    const on = !!part?.fresh && part.on;
    paintLed(led(id), on ? part.value : '');
    paintLed(led(`${id}-player`), on ? part.player : '');
    root.querySelector(`[data-sb-part="${id}"]`)?.classList.toggle('sb-quiet', !part?.fresh);
  }
  root.querySelector('[data-sb-horn]')?.classList.toggle('sb-lit', !!heard.horn?.fresh && heard.horn.on);
  const status = root.querySelector<HTMLElement>('[data-sb-status]');
  if (status) {
    const quiet = Object.keys(PART_NAMES).filter((id) => !heard[id]?.fresh);
    const text = !scoreboard.online ? 'NO TAP' : scoreboard.state.error ? scoreboard.state.error.toUpperCase()
      : quiet.length === 0 ? `ALL ${Object.keys(PART_NAMES).length} STREAMS IN` : `NO STREAM: ${quiet.map((id) => PART_NAMES[id]).join(' · ')}`;
    if (status.textContent !== text) status.textContent = text;
  }
}

/** Draws the controllers from the game the Tap holds. Why: they show what their keys did. */
function paintControllers(root: ParentNode): void {
  const { game } = scoreboard.state;
  paintLed(root.querySelector('[data-sb-game="clock"]'), game.clock);
  paintLed(root.querySelector('[data-sb-game="home"]'), String(game.home).padStart(2, '0'));
  paintLed(root.querySelector('[data-sb-game="visitor"]'), String(game.visitor).padStart(2, '0'));
  paintLed(root.querySelector('[data-sb-game="period"]'), String(game.period));
  root.querySelector('[data-sb-game-horn]')?.classList.toggle('sb-lit', game.horn);
  const toggle = root.querySelector<HTMLElement>('[data-sb-key="clock-toggle"]');
  if (toggle) { toggle.textContent = game.running ? 'STOP' : 'START'; toggle.classList.toggle('sb-running', game.running); }
  for (const penalty of game.penalties) {
    root.querySelector(`[data-sb-key="${penalty.id}-on"]`)?.classList.toggle('sb-lit', penalty.on);
    const left = root.querySelector<HTMLElement>(`[data-sb-left="${penalty.id}"]`);
    const text = penalty.on ? `#${penalty.player || '–'} ${penalty.time}` : '';
    if (left && left.textContent !== text) left.textContent = text;
  }
  root.querySelectorAll<HTMLElement>('.sb-control').forEach((module) => module.classList.toggle('sb-off', !scoreboard.online));
  for (const team of ['home', 'visitor'] as const) {
    // a row of the team ended and a penalty waits: it goes on there
    const free = game.penalties.find((penalty) => penalty.id.startsWith(`${team}-`) && !penalty.on);
    const next = waiting[team][0];
    if (scoreboard.online && free && next) {
      waiting[team].shift();
      scoreboard.send({ penalty: free.id, player: next.player, time: next.time, on: true });
    }
    const line = root.querySelector<HTMLElement>(`[data-sb-waiting="${team}"]`);
    const text = waiting[team].map((penalty) => `#${penalty.player || '–'} ${penalty.time}`).join(' · ');
    if (line && line.textContent !== text) line.textContent = text;
  }
}

/** Gives the value typed in the field `name` of `root`. */
const typed = (root: ParentNode, name: string): string => root.querySelector<HTMLInputElement>(`[data-sb-input="${name}"]`)?.value.trim() ?? '';

/** Does what a key of a controller asks. Why: one click handler for every key. */
function press(root: ParentNode, action: string): void {
  if (action === 'clock-toggle') return scoreboard.send({ clock: 'toggle' });
  if (action === 'clock-reset') return scoreboard.send({ clock: 'reset' });
  if (action === 'clock-set') return scoreboard.send({ clock_set: typed(root, 'clock-set') });
  if (action === 'horn') return scoreboard.send({ horn: 1.1 });
  const score = /^(home|visitor|period)-(-?\d)$/.exec(action);
  if (score) return scoreboard.send(score[1] === 'period' ? { period_add: Number(score[2]) } : { score: score[1], add: Number(score[2]) });
  const wait = /^(home|visitor)-wait$/.exec(action);
  if (wait) {
    const team = wait[1] as 'home' | 'visitor';
    waiting[team].push({ player: typed(root, `${team}-penalty-1-player`), time: typed(root, `${team}-penalty-1-time`) || '2:00' });
    return paintControllers(root);
  }
  const penalty = /^((?:home|visitor)-penalty-\d)-(.+)$/.exec(action);
  if (!penalty) return;
  const [, id, what] = penalty as unknown as [string, string, string];
  const timeField = root.querySelector<HTMLInputElement>(`[data-sb-input="${id}-time"]`);
  if (what === '2:00' || what === '5:00') { if (timeField) timeField.value = what; return; }
  if (what === 'on') return scoreboard.send({ penalty: id, player: typed(root, `${id}-player`), time: typed(root, `${id}-time`) || '2:00', on: true });
  if (what === 'clear') { const playerField = root.querySelector<HTMLInputElement>(`[data-sb-input="${id}-player"]`); if (playerField) playerField.value = ''; return scoreboard.send({ penalty: id, clear: true }); }
}

/** Opens the list of streams that part `id` can take, at `anchor`. Why: each part of the board travels on its own. */
export function pickStream(anchor: HTMLElement, id: string): void {
  const { sources, heard } = scoreboard.state;
  const own = `scoreboard-${id}`;
  const choices: DotChoice[] = [
    { value: '', label: `OWN: SCOREBOARD ${PART_NAMES[id]}`, group: 'THIS TAP' },
    ...sources.filter((source) => source.id !== own).map((source) => ({ value: source.id, label: String(source.name || source.id).toUpperCase(), group: 'ST 2110-40 ON THE NETWORK', title: source.id })),
  ];
  const current = heard[id]?.source === own ? '' : heard[id]?.source ?? '';
  openDotMenu(anchor, choices, current, (value) => scoreboard.send({ part: id, source: value }), anchor, PART_NAMES[id]);
}

/**
 * Wires the scoreboard's modules in `root` (they are drawn by scoreboardModulesHtml): the keys, the stream picks, the
 * poll and the drawing. Gives nothing; it runs while the rack shows.
 */
export function wireScoreboard(root: HTMLElement): void {
  scoreboard.watch(root);
  scoreboard.onChange(() => { paintBoard(root); paintControllers(root); });
  root.addEventListener('click', (clickEvent) => {
    const target = clickEvent.target as HTMLElement;
    const keyElement = target.closest<HTMLElement>('[data-sb-key]');
    if (keyElement && root.contains(keyElement)) { press(root, keyElement.dataset.sbKey!); return; }
    const part = target.closest<HTMLElement>('[data-sb-part]');
    if (part && root.contains(part)) pickStream(part, part.dataset.sbPart!);
  });
  root.addEventListener('keydown', (keyEvent) => {
    const field = (keyEvent.target as HTMLElement).closest<HTMLInputElement>('[data-sb-input]');
    if (keyEvent.key !== 'Enter' || !field) return;
    const name = field.dataset.sbInput!;
    press(root, name === 'clock-set' ? 'clock-set' : `${name.replace(/-(player|time)$/, '')}-on`);
  });
  paintBoard(root);
  paintControllers(root);
}
