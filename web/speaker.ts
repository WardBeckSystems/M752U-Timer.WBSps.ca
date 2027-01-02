/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SPEAKER COUNTDOWN of the TIMER rack (docs/SPORTS-PLAN.md section 10), beside the M752U-B:
 *
 *   M752U-S SPEAKER TIMER   the M752U-B's keys (user, 2026-12-21: "the timer controller should be the same buttons"):
 *                             SEC/FRM (YEL)  UP/DN         INPUT (RED)   CLEAR (CLR ALL)
 *                             7              8             9             PRESET
 *                             4              5             6             + (NEXT)
 *                             1              2             3             − (`PREV`)
 *                             SHIFT          0             START/STOP
 *                           digits type a time (minutes:seconds); START/STOP takes it and runs, else runs / stops. PRESET loads the
 *                           speaker's own length; + / − add or take 30 s, with SHIFT the next / the previous speaker;
 *                           SHIFT SEC/FRM sets what was typed as the yellow point, SHIFT INPUT the red point; INPUT shows
 *                           who is next; UP/DN counts the talk up or down; CLEAR clears, SHIFT CLEAR goes back to the first
 *   M752U-R SPEAKER RUNDOWN  the order, as a running order: name, organization, title, length, yellow, red; ON NOW, NEXT
 *                           (user: "spekers name, organization should be entered in a run down like an RCS")
 *   M752U-Q CUE LIGHT        a lamp a module (user: "the lights should be modules"): GREEN, YELLOW, RED; red flashes
 *                           when over time
 *
 * It runs in this page and is kept in this browser (localStorage). Every window of the console shows the same countdown
 * (speaker-windows.ts). No brand from the prototype is drawn.
 */

import { shownFrames } from '../../src/modules/visible-loop';
import { tapBase } from '../../src/core/tap-base';
import { dotName, dotNameSvg } from '../../src/views/xtm/lib/dot-name';
import { maskingTape } from '../../src/modules/masking-tape';
import { openDotMenu, type DotChoice } from '../../src/views/xtm/lib/dot-select';
import { shareCountdown, speakerChannel } from './speaker-windows';
import { tell } from '../../src/app/ask';
import { keepSpeaker } from '../../src/app/performer-feed';
import './speaker.css';
import { escapeMarkup } from '../../src/core/escape-markup';

/** One speaker of the rundown. `seconds`: the talk's length; `yellow`, `red`: seconds left when each lamp comes on. */
interface Speaker { name: string; organization: string; title: string; seconds: number; yellow: number; red: number }
/** The countdown's state, kept in the browser. */
interface SpeakerState {
  rundown: Speaker[];
  current: number;
  /** Milliseconds left at `startedAt` (or now, when stopped). */
  remaining: number;
  /** The talk's full length, for UP (elapsed) counting. */
  length: number;
  startedAt: number;
  running: boolean;
  up: boolean;
  shift: boolean;
  showNext: boolean;
  typed: string;
  status: string;
  /** The time of its last change, 0 as this window opens: the newest one counts in every window (speaker-windows.ts). */
  changedAt: number;
  /** The tally (an IS-07 path, like faders/1/CH ON) each cue light subscribes to: it lights while the tally is on. */
  tallies?: Record<'green' | 'yellow' | 'red', string>;
}

const STORAGE_KEY = 'xtm.speaker.v1';
const blankSpeaker = (index: number): Speaker => ({ name: `SPEAKER ${index + 1}`, organization: '', title: '', seconds: 600, yellow: 120, red: 30 });

function load(): SpeakerState {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as SpeakerState | null;
    if (saved?.rundown?.length) return { ...saved, running: false, shift: false, typed: '', changedAt: 0 };
  } catch { /* a fresh rundown */ }
  const rundown = [0, 1, 2].map(blankSpeaker);
  return { rundown, current: 0, remaining: 600_000, length: 600_000, startedAt: 0, running: false, up: false, shift: false, showNext: false, typed: '', status: 'READY', changedAt: 0 };
}
const state = load();
state.tallies ??= { green: '', yellow: '', red: '' };

/** The cue lights' tallies as the Tap last said: colour → on. */
const tallyOn: Record<'green' | 'yellow' | 'red', boolean> = { green: false, yellow: false, red: false };
/** The newest revision of the tally list read, so each next read is only what changed. */
let tallyRevision = 0;
const tallyValues = new Map<string, unknown>();
/** Reads the tallies the lights subscribe to (GET /api/is07?since=revision), a few times a second while a light has one. */
async function readTallies(): Promise<void> {
  const paths = Object.values(state.tallies!).filter(Boolean);
  if (!paths.length) { tallyOn.green = tallyOn.yellow = tallyOn.red = false; return; }
  try {
    const answer = await (await fetch(`${tapBase()}/api/is07${tallyRevision ? `?since=${tallyRevision}` : ''}`)).json();
    const list = Array.isArray(answer.tallies) ? answer.tallies : Object.values(answer.tallies ?? {});
    for (const tally of list as { path?: string; value?: unknown }[]) if (tally?.path) tallyValues.set(tally.path, tally.value);
    tallyRevision = Number(answer.rev) || tallyRevision;
  } catch { /* no Tap: the lights keep their last */ }
  for (const colour of ['green', 'yellow', 'red'] as const) {
    const path = state.tallies![colour], value = tallyValues.get(path);
    tallyOn[colour] = !!path && (typeof value === 'boolean' ? value : typeof value === 'number' ? value !== 0 : value === 'on' || value === 'true');
  }
}
/** The label of each tally the Tap listed when a menu was last opened: path → label. Why: the button shows the label, not the path. */
const tallyLabels = new Map<string, string>();
/** The name of a tally path for the button: its label when known, else the path. */
const tallyName = (path: string): string => (path ? tallyLabels.get(path) ?? path : '');
/**
 * Lists the tallies of the Tap and opens the pick menu on `anchor` (user, 2026-12-22: "these need to be subscribers to tally events").
 * Why: a cue light subscribes by picking, not by typing a path. The timers' tallies (timer/a/zero, speaker/over …) come first.
 */
async function pickTally(anchor: HTMLElement, colour: 'green' | 'yellow' | 'red'): Promise<void> {
  let list: { path?: string; label?: string; group?: string; value?: unknown }[] = [];
  try {
    const answer = await (await fetch(`${tapBase()}/api/is07?limit=500`, { cache: 'no-store' })).json();
    list = Array.isArray(answer.tallies) ? answer.tallies : Object.values(answer.tallies ?? {});
  } catch { /* no Tap: only NONE and the current pick */ }
  const own = (group?: string) => group === 'TIMER' || group === 'SPEAKER TIMING' || group === 'CUE';
  const choices: DotChoice[] = [{ value: '', label: 'NONE' }];
  const sorted = list.filter((tally) => tally.path).sort((first, second) => Number(own(second.group)) - Number(own(first.group)) || String(first.path).localeCompare(String(second.path)));
  for (const tally of sorted) {
    tallyLabels.set(tally.path!, tally.label || tally.path!);
    choices.push({ value: tally.path!, label: (tally.label || tally.path!).toUpperCase(), group: tally.group || 'TALLIES', title: `${tally.path} = ${String(tally.value)}` });
  }
  const current = state.tallies![colour];
  if (current && !choices.some((choice) => choice.value === current)) choices.push({ value: current, label: current.toUpperCase(), group: 'PICKED' });
  openDotMenu(anchor, choices, current, (value) => { state.tallies![colour] = value; save(); anchor.textContent = tallyName(value) || 'SUBSCRIBE TO A TALLY'; void readTallies(); }, undefined, `M752U-Q ${colour} cue light`);
}

/** What this face last told the Tap about its own timer: path → value. Why: only a change is posted. */
const published = new Map<string, unknown>();
/** Publishes the speaker timer's events as IS-07 tallies (POST /api/is07 lamps): running, over, the lamp colours and the whole seconds left. */
function publishTallies(lamp: Lamp, left: number): void {
  const values: Record<string, [string, unknown]> = {
    'speaker/running': ['RUNNING', state.running],
    'speaker/green': ['GREEN LAMP', lamp === 'green'],
    'speaker/yellow': ['YELLOW LAMP', lamp === 'yellow'],
    'speaker/red': ['RED LAMP', lamp === 'red' || lamp === 'over'],
    'speaker/over': ['OVER TIME', lamp === 'over'],
    'speaker/seconds': ['SECONDS LEFT', Math.max(0, Math.ceil(left / 1000))],
  };
  const lamps: Record<string, unknown> = {};
  for (const [path, [label, value]] of Object.entries(values)) {
    if (published.get(path) === value) continue;
    published.set(path, value);
    lamps[path] = { label: `SPEAKER TIMER · ${label}`, group: 'SPEAKER TIMING', value };
  }
  if (Object.keys(lamps).length) void fetch(`${tapBase()}/api/is07`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lamps }) }).catch(() => published.clear());
}
/** Draws each face again after another window changed the countdown. */
const redraws = new Set<() => void>();
const tellWindows = shareCountdown(state, speakerChannel(), () => { for (const redraw of redraws) redraw(); });
/** Keeps a change of this window, and sends it to the others. */
const save = (): void => { tellWindows(); try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* private window */ } };

/** Milliseconds left now (below zero when over time). */
const remainingNow = (): number => state.running ? state.remaining - (Date.now() - state.startedAt) : state.remaining;
/** Each speaker is also a performer, in the group SPEAKERS of the PERFORMERS buckets. */
function alsoPerformer(speaker: Speaker, was?: string): void {
  try { if (!keepSpeaker(speaker, was)) void tell('There is no free group for the speakers in PERFORMERS. Remove a group there.'); } catch (fault) { void tell((fault as Error).message); }
}
/** The speaker on now. */
const speakerNow = (): Speaker => state.rundown[state.current] ?? blankSpeaker(0);
/** `-minutes:seconds` of `milliseconds` (the sign when over). */
const timeText = (milliseconds: number): string => {
  const over = milliseconds < 0;
  // up to the next second while counting down (0:01 shows until zero), whole seconds over
  const whole = over ? Math.floor(-milliseconds / 1000) : Math.ceil(milliseconds / 1000);
  return `${over ? '+' : ' '}${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
};
/** Seconds of a typed minutes:seconds (digits only, the last two are seconds). */
const typedSeconds = (typed: string): number => {
  const digits = typed.padStart(3, '0');
  return Number(digits.slice(0, -2)) * 60 + Math.min(59, Number(digits.slice(-2)));
};
/** The lamp now: green, yellow, red, or over. */
type Lamp = 'green' | 'yellow' | 'red' | 'over' | 'off';
function lampNow(): Lamp {
  const left = remainingNow() / 1000, speaker = speakerNow();
  if (!state.running && state.remaining === state.length && state.status === 'READY') return 'off';
  if (left < 0) return 'over';
  if (left <= speaker.red) return 'red';
  if (left <= speaker.yellow) return 'yellow';
  return 'green';
}

/** Loads speaker `index`: their length, stopped. */
function loadSpeaker(index: number): void {
  state.current = Math.max(0, Math.min(state.rundown.length - 1, index));
  state.length = state.remaining = speakerNow().seconds * 1000;
  state.running = false;
  state.status = 'READY';
}
function settle(): void { state.remaining = remainingNow(); state.startedAt = Date.now(); }

/** Does a key. */
function key(name: string): void {
  const shift = state.shift;
  if (name !== 'shift') state.shift = false;
  if (/^\d$/.test(name)) { state.typed = (state.typed + name).slice(-4); state.status = `ENTRY ${state.typed}`; return; }
  const speaker = speakerNow();
  switch (name) {
    case 'shift': state.shift = !state.shift; return;
    case 'startstop':
      if (state.typed) { state.length = state.remaining = typedSeconds(state.typed) * 1000; state.typed = ''; state.running = true; state.startedAt = Date.now(); state.status = 'RUN'; return; }
      settle(); state.running = !state.running; state.status = state.running ? 'RUN' : 'STOP'; return;
    case 'preset': loadSpeaker(state.current); state.status = 'PRESET'; return;
    case 'plus':
      if (shift) { loadSpeaker(state.current + 1); state.status = 'NEXT'; return; }
      settle(); state.remaining += 30_000; state.length += 30_000; state.status = '+30 S'; return;
    case 'minus':
      if (shift) { loadSpeaker(state.current - 1); state.status = 'PREV'; return; }
      settle(); state.remaining -= 30_000; state.status = '-30 S'; return;
    case 'secfrm':
      if (shift && state.typed) { speaker.yellow = typedSeconds(state.typed); state.typed = ''; state.status = `YEL ${timeText(speaker.yellow * 1000).trim()}`; return; }
      state.status = 'SHIFT, THEN TYPE, THEN YEL'; return;
    case 'input':
      if (shift && state.typed) { speaker.red = typedSeconds(state.typed); state.typed = ''; state.status = `RED ${timeText(speaker.red * 1000).trim()}`; return; }
      state.showNext = !state.showNext; return;
    case 'updn': state.up = !state.up; return;
    case 'clear':
      if (shift) { loadSpeaker(0); state.status = 'CLR ALL'; return; }
      if (state.typed) { state.typed = ''; state.status = 'CLEAR'; return; }
      loadSpeaker(state.current); return;
  }
}


/** The keys, as the M752U-B lays them out: [key, main legend, small (SHIFT) legend, lamp]. */
const KEYS: [string, string, string, boolean][] = [
  ['secfrm', 'SEC/FRM', 'YEL', false], ['updn', 'UP/DN', '', false], ['input', 'INPUT', 'RED', true], ['clear', 'CLEAR', 'CLR ALL', false],
  ['7', '7', '', false], ['8', '8', '', false], ['9', '9', '', false], ['preset', 'PRESET', '', false],
  ['4', '4', '', false], ['5', '5', '', false], ['6', '6', '', false], ['plus', '+', 'NEXT', false],
  ['1', '1', '', false], ['2', '2', '', false], ['3', '3', '', false], ['minus', '−', 'PREV', false],
  ['shift', 'SHIFT', '', true], ['0', '0', '', false], ['startstop', 'START/STOP', '', true],
];
const KEY_TITLES: Record<string, string> = {
  secfrm: 'SHIFT, type MM:SS, SHIFT SEC/FRM: the yellow point (seconds left)', updn: 'count the talk up (elapsed) or down (left)',
  input: 'show who is next; SHIFT: what was typed is the red point', clear: 'clear what was typed, else back to the speaker\'s length; SHIFT: back to the first speaker',
  preset: 'load the speaker\'s own length from the rundown', plus: 'add 30 s; SHIFT: the next speaker', minus: 'take 30 s; SHIFT: the previous speaker',
  shift: 'the small legend of the next key', startstop: 'run / stop; typed: take it and run',
};
const keyLit = (name: string): boolean => name === 'shift' ? state.shift : name === 'input' ? state.showNext : name === 'startstop' ? state.running : false;

function timerHtml(): string {
  const keys = KEYS.map(([name, main, small, lamp]) => `<button type="button" class="udt-key${name === 'startstop' ? ' udt-wide' : ''}${/^\d$/.test(name) ? ' udt-digit' : ''}${keyLit(name) ? ' active' : ''}" data-speaker-key="${name}" aria-label="SPEAKER TIMER ${escapeMarkup(main)}" title="${escapeMarkup(`${main}: ${KEY_TITLES[name] ?? main}`)}">${lamp ? '<i class="udt-led"></i>' : ''}${small ? `<small>${small}</small>` : ''}<b>${main}</b></button>`).join('');
  return `<section class="wbs-mod udt-mod spk-mod" data-rack-units="2" style="--rack-units:2" data-card="Speaker Timer" aria-label="M752U-S Speaker Timer" title="M752U-S: the speaker countdown, the M752U-B's keys">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M752U-S</span></div>
    <div class="udt-screen"><div class="udt-line" data-speaker-line></div><div class="udt-count" data-speaker-count><span class="dm-name" style="--dm-cols:6"></span></div></div>
    <div class="udt-keys">${keys}</div>
    <div class="wbs-mod-does">SPEAKER TIMER</div></section>`;
}

function rundownHtml(): string {
  const rows = state.rundown.map((speaker, index) => `<div class="spk-row${index === state.current ? ' spk-now' : index === state.current + 1 ? ' spk-next' : ''}" data-speaker-row="${index}">
      <span class="spk-order">${index === state.current ? 'ON NOW' : index === state.current + 1 ? 'NEXT' : index + 1}</span>
      <input data-speaker-field="name" value="${escapeMarkup(speaker.name)}" maxlength="32" placeholder="NAME" aria-label="Name"/>
      <input data-speaker-field="organization" value="${escapeMarkup(speaker.organization)}" maxlength="32" placeholder="ORGANIZATION" aria-label="Organization"/>
      <input data-speaker-field="title" value="${escapeMarkup(speaker.title)}" maxlength="40" placeholder="TITLE OF THE TALK" aria-label="Title"/>
      <input class="spk-time" data-speaker-field="seconds" value="${timeText(speaker.seconds * 1000).trim()}" aria-label="Length MM:SS" title="Length"/>
      <input class="spk-time spk-yellow" data-speaker-field="yellow" value="${timeText(speaker.yellow * 1000).trim()}" aria-label="Yellow at MM:SS left" title="Yellow at, left"/>
      <input class="spk-time spk-red" data-speaker-field="red" value="${timeText(speaker.red * 1000).trim()}" aria-label="Red at MM:SS left" title="Red at, left"/>
      <button type="button" class="spk-small-key" data-speaker-action="go" title="Load this speaker">GO</button>
      <button type="button" class="spk-small-key" data-speaker-action="up" title="Move up">▲</button>
      <button type="button" class="spk-small-key" data-speaker-action="remove" title="Take this speaker out">✕</button></div>`).join('');
  const now = speakerNow(), next = state.rundown[state.current + 1];
  return `<section class="wbs-mod spk-rundown" data-rack-units="4" style="--rack-units:4" data-card="Speaker Rundown" aria-label="M752U-R Speaker Rundown" title="M752U-R: the running order of the speakers">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M752U-R</span></div>
    <div class="spk-body">
      <div class="spk-billboard"><span class="spk-label">ON NOW</span>${maskingTape(null, '', (now.name || '—').toUpperCase(), { seed: `speaker-${state.current}`, className: 'spk-tape' })}
        <span class="spk-organization">${escapeMarkup(now.organization)}</span><span class="spk-title">${escapeMarkup(now.title)}</span>
        <span class="spk-label spk-next-label">NEXT · ${escapeMarkup(next ? `${next.name}${next.organization ? `, ${next.organization}` : ''}` : 'NONE')}</span></div>
      <div class="spk-head"><span></span><span>NAME</span><span>ORGANIZATION</span><span>TITLE</span><span>LENGTH</span><span>YELLOW</span><span>RED</span><span></span><span></span><span></span></div>
      <div class="spk-rows">${rows}</div>
      <button type="button" class="spk-small-key spk-add" data-speaker-action="add">+ SPEAKER</button>
    </div>
    <div class="wbs-mod-does">SPEAKER RUNDOWN</div></section>`;
}

function cueHtml(colour: 'green' | 'yellow' | 'red'): string {
  return `<section class="wbs-mod spk-cue spk-cue-${colour}" data-rack-units="1" style="--rack-units:1" data-card="Cue Light" aria-label="M752U-Q Cue Light ${colour.toUpperCase()}" title="M752U-Q: the ${colour} cue light">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M752U-Q</span></div>
    <div class="spk-lamp-well"><i class="spk-lamp" data-speaker-lamp="${colour}"></i><b>${colour.toUpperCase()}</b>${colour === 'red' ? '<small>FLASHES OVER TIME</small>' : ''}</div>
    <button type="button" class="spk-tally" data-speaker-tally="${colour}" aria-label="${colour} cue light subscribes to a tally" title="The tally this light subscribes to: click to pick one (a timer's event, a fader's CH ON, any IS-07 source). The light is on while the tally is on.">${escapeMarkup(tallyName(state.tallies?.[colour] ?? '') || 'SUBSCRIBE TO A TALLY')}</button>
    <div class="wbs-mod-does">CUE LIGHT</div></section>`;
}

/**
 * The M752U-T CUE TIMER: all three lights and the countdown in one module (user, 2026-12-22: "I need a module that has
 * all three lights and a count down timer"). The lights are the same lamps as the three M752U-Q modules, the count the
 * same as the M752U-S screen.
 */
function cueTimerHtml(): string {
  const lamps = (['green', 'yellow', 'red'] as const).map((colour) => `<div class="spk-lamp-well spk-cue-${colour}"><i class="spk-lamp" data-speaker-lamp="${colour}"></i><b>${colour.toUpperCase()}</b></div>`).join('');
  return `<section class="wbs-mod spk-cue-timer" data-rack-units="2" style="--rack-units:2" data-card="Cue Timer" aria-label="M752U-T Cue Timer" title="M752U-T: the green, yellow and red cue lights with the countdown">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M752U-T</span></div>
    <div class="udt-screen"><div class="udt-count" data-speaker-count><span class="dm-name" style="--dm-cols:6"></span></div></div>
    <div class="spk-lamps">${lamps}</div>
    <div class="wbs-mod-does">CUE TIMER</div></section>`;
}

/** The modules of the speaker countdown. */
export const speakerModulesHtml = (): string => `${timerHtml()}${cueTimerHtml()}${rundownHtml()}${cueHtml('green')}${cueHtml('yellow')}${cueHtml('red')}`;

/** Parses minutes:seconds (or seconds) to seconds; null when it is not a time. */
const parseTime = (text: string): number | null => {
  const match = /^\s*(\d{1,3})(?::(\d{1,2}))?\s*$/.exec(text);
  if (!match) return null;
  return match[2] === undefined ? Number(match[1]) * 60 : Number(match[1]) * 60 + Math.min(59, Number(match[2]));
};

/** Wires the speaker countdown's keys and fields in `bay`, and paints it each frame while shown. */
export function wireSpeaker(bay: HTMLElement): void {
  const redraw = () => {
    // held back while a field is typed in: drawn when the focus leaves it
    held = !!(bay.contains(document.activeElement) && document.activeElement?.matches('input'));
    if (held) return;
    bay.innerHTML = speakerModulesHtml();
    shown = '';
    paint();
  };
  let shown = '', held = false;
  const paint = () => {
    const left = remainingNow(), lamp = lampNow();
    const count = state.up ? timeText(state.length - left) : timeText(left);
    const flash = Math.floor(performance.now() / 400) % 2 === 0;
    publishTallies(lamp, left);
    const text = `${count}|${lamp}|${flash}|${state.showNext}|${state.status}|${state.typed}|${tallyOn.green}${tallyOn.yellow}${tallyOn.red}`;
    if (text === shown) return;
    shown = text;
    bay.querySelectorAll('[data-speaker-count] .dm-name').forEach((screen) => { screen.innerHTML = dotNameSvg(state.typed ? state.typed.padStart(4, ' ').replace(/(..)$/, ':$1') : count.trim(), 6, lamp === 'over' ? 'red' : lamp === 'yellow' ? 'yellow' : lamp === 'green' ? 'green' : 'red', 'right'); });
    const line = bay.querySelector('[data-speaker-line]');
    const next = state.rundown[state.current + 1];
    if (line) line.innerHTML = dotName(state.showNext ? `NEXT ${next?.name ?? 'NONE'}` : `${state.up ? 'UP' : 'DN'} ${state.status === 'RUN' || state.status === 'READY' ? speakerNow().name : state.status}`, 18, '', 'red');
    bay.querySelectorAll<HTMLElement>('[data-speaker-lamp]').forEach((element) => {
      const colour = element.dataset.speakerLamp;
      const on = colour === lamp || (colour === 'red' && lamp === 'over' && flash) || tallyOn[colour as 'green' | 'yellow' | 'red'];
      element.classList.toggle('spk-on', on);
    });
  };
  bay.addEventListener('click', (clickEvent) => {
    const target = clickEvent.target as HTMLElement;
    const tallyButton = target.closest<HTMLElement>('[data-speaker-tally]');
    if (tallyButton) { void pickTally(tallyButton, tallyButton.dataset.speakerTally as 'green' | 'yellow' | 'red'); return; }
    const keyButton = target.closest<HTMLElement>('[data-speaker-key]');
    if (keyButton) { key(keyButton.dataset.speakerKey!); save(); redraw(); return; }
    const action = target.closest<HTMLElement>('[data-speaker-action]');
    if (!action) return;
    const index = Number(action.closest<HTMLElement>('[data-speaker-row]')?.dataset.speakerRow ?? -1);
    switch (action.dataset.speakerAction) {
      case 'add': state.rundown.push(blankSpeaker(state.rundown.length)); alsoPerformer(state.rundown.at(-1)!); break;
      case 'go': loadSpeaker(index); break;
      case 'up':
        if (index > 0) {
          [state.rundown[index - 1], state.rundown[index]] = [state.rundown[index]!, state.rundown[index - 1]!];
          if (state.current === index) state.current--; else if (state.current === index - 1) state.current++;
        }
        break;
      case 'remove':
        if (state.rundown.length > 1) { state.rundown.splice(index, 1); if (state.current >= state.rundown.length) state.current = state.rundown.length - 1; else if (index < state.current) state.current--; }
        break;
    }
    save();
    redraw();
  });
  bay.addEventListener('change', (changeEvent) => {
    const field = (changeEvent.target as HTMLElement).closest<HTMLInputElement>('[data-speaker-field]');
    const index = Number(field?.closest<HTMLElement>('[data-speaker-row]')?.dataset.speakerRow ?? -1);
    const speaker = state.rundown[index];
    if (!field || !speaker) return;
    const name = field.dataset.speakerField as keyof Speaker;
    const was = speaker.name;
    if (name === 'name' || name === 'organization' || name === 'title') { speaker[name] = field.value.toUpperCase(); alsoPerformer(speaker, was); }
    else { const seconds = parseTime(field.value); if (seconds !== null) speaker[name] = seconds; }
    if (index === state.current && name === 'seconds' && !state.running) loadSpeaker(index);
    save();
  });
  // only a held redraw: a redraw at each focusout would replace a module under its open circuit board
  bay.addEventListener('focusout', () => setTimeout(() => { if (held) redraw(); }, 0));
  redraw();
  redraws.add(redraw);
  shownFrames(bay, paint);
  // the lights' tallies: read while the bay shows (a read each half second, only while a light has a tally)
  window.setInterval(() => { if (bay.offsetParent) void readTallies(); }, 500);
}

/** The view of the SPEAKER TIMING bucket: its timer, its cue timer, its rundown and its cue lights. The XTM (Ward-Beck XTM console, src/app.ts) mounts it. */
export class SpeakerView {
  constructor(private element: HTMLElement) {}
  build(): this {
    this.element.dataset.rackAlign = 'centre';
    this.element.innerHTML = '<div class="wbs-bay spk-bay"></div>';
    wireSpeaker(this.element.querySelector<HTMLElement>('.spk-bay')!);
    return this;
  }
}
