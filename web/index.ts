/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The face of the TIMER rack (TIMING ▸ TIMER): two modules, M752U-A and M752U-B, each 2 wide. Each module is one channel
 * of the dual timer.
 *
 * Why: the user asked for it (user, 2026-12-12: "in the time code I would a new module (may need to be a new
 * rack) called Up down timer … based on this [the SPOG (Like.audio SPOG) dual timer] … it shall be generating time code
 * LTC (Linear Timecode) time code as an output"). This file draws the modules and sends the keys. timer.ts holds the state.
 *
 *   the screen     red dot matrix (user: "use the dot matrix instead of seven segment"). It shows the count, with a
 *                  "-" while it counts down. The first colon blinks at 10 seconds left, the second at 5 seconds. A small line
 *                  above it shows UP / DN and what the last key did.
 *   the keys       the black keys of the INTERCOM modules (user: "black keys from the intercom modules"). The SHIFT
 *                  legend is small above each main legend. SHIFT, INPUT, PRESET and START/STOP have a lamp, lit while on.
 *
 *     SEC/FRM (`GPI`) UP/DN          INPUT (RTN-IN)   CLEAR (CLR ALL)
 *     7               8              9                PRESET
 *     4               5              6                + (`INC`)
 *     1               2              3                − (`DEC`)
 *     SHIFT           0              START/STOP (FOLLOW)
 *
 * The TAP runs both timers (this repository's rust/, /api/timer). It sends each as LTC: wbs-ltc-timer-a, wbs-ltc-timer-b
 * (TC-R reads them). Without the TAP, the keys are dim.
 */

import { registerApiHover, type ApiTarget } from '../../src/app/api-hover';
import { shownFrames } from '../../src/modules/visible-loop';
import { dotName, dotNameSvg } from '../../src/views/xtm/lib/dot-name';
import { timer, type ChannelName } from './timer';
import { scoreboardModulesHtml, wireScoreboard } from './scoreboard';
import { wireSpeaker } from './speaker';
import { listen, listening, stopListen, onListen } from '../../src/modules/flow-listen';

/** The pair of the two LTCs, A left and B right (the Tap's rust/src/ltc.rs): what LISTEN plays. */
const PAIR = 'wbs-ltc-timer-ab';
/** LISTEN: plays the pair on this computer's sound card, or stops it (user, 2026-12-19: "a button that allows the user
 * to listen via a sound card to the LTC. The left channel should be counter 1 and right = counter 2"). */
function toggleListen(): void {
  if (listening() === PAIR) stopListen(); else listen(PAIR);
}

/** Escapes text for HTML (HyperText Markup Language). Why: the status text goes into innerHTML and into attributes. */
const escapeHtml = (text: unknown): string =>
  String(text ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** One key of the keypad: its API (Application Programming Interface) name, its legends, its lamp, its width and what it does (the tooltip). */
interface Key { key: string; main: string; sub?: string; lamp?: boolean; wide?: boolean; does: string }
/**
 * Gives the class of the cap's colour: the digits and START/STOP black, the function row light grey, PRESET + − SHIFT
 * white. Why: the user asked for it (user, 2026-12-12: "the number and the enter should be black keys, the rest light
 * grey and white").
 */
const cap = (key: string): string => (/^\d$/.test(key) || key === 'startstop' ? '' : ['secfrm', 'updn', 'input', 'clear'].includes(key) ? ' udt-grey' : ' udt-white');
/** The 19 keys, in the order of the panel (4 columns). Why: the drawing, the tooltips and the API hover use them. */
const KEYS: Key[] = [
  { key: 'secfrm', main: 'SEC/FRM', sub: 'GPI', does: 'HH:MM:SS ⇄ MM:SS.FF' },
  { key: 'updn', main: 'UP/DN', does: 'count up or down' },
  { key: 'input', main: 'INPUT', sub: 'RTN-IN', lamp: true, does: 'the input timecode (time of day) shown and sent; SHIFT: back to it when a down count ends' },
  { key: 'clear', main: 'CLEAR', sub: 'CLR ALL', does: 'the last digit typed; SHIFT: everything (the screen dashes)' },
  { key: '7', main: '7', does: '7' }, { key: '8', main: '8', does: '8' }, { key: '9', main: '9', does: '9' },
  { key: 'preset', main: 'PRESET', lamp: true, does: 'then a digit: store what was typed, or recall (SHIFT digit: 10-19)' },
  { key: '4', main: '4', does: '4' }, { key: '5', main: '5', does: '5' }, { key: '6', main: '6', does: '6' },
  { key: 'plus', main: '+', sub: 'INC', does: 'add (START/STOP is =); SHIFT: one second more (a frame at MM:SS.FF)' },
  { key: '1', main: '1', does: '1' }, { key: '2', main: '2', does: '2' }, { key: '3', main: '3', does: '3' },
  { key: 'minus', main: '−', sub: 'DEC', does: 'subtract (START/STOP is =); SHIFT: one second less' },
  { key: 'shift', main: 'SHIFT', lamp: true, does: 'the small legend of the next key' },
  { key: '0', main: '0', does: '0' },
  { key: 'startstop', main: 'START/STOP', sub: 'FOLLOW', lamp: true, wide: true, does: 'run / stop (typed: take it and run); SHIFT: queue this count after the one running, both channels run' },
];

/** True when the lamp of `key` on channel `i` is on. Why: the lamps of SHIFT, INPUT, PRESET and START/STOP show their state. */
const lit = (channelIndex: number, key: string): boolean => {
  const channel = timer.s.chans[channelIndex]!;
  return key === 'shift' ? channel.shift : key === 'input' ? channel.show_input : key === 'preset' ? !!channel.preset : key === 'startstop' ? channel.running : false;
};

/** The width of the count screen, in characters. Why: `"-HH:MM:SS"` has 9 characters. */
const SCREEN_COLUMNS = 9;
/**
 * A blank module of the timer's own. Why: the user asked for a blank between A and B. The rack makes and clears its
 * own blanks (rack-ratio.ts), so the timer cannot use those.
 */
const BLANK = '<div class="wbs-mod udt-blank" aria-hidden="true"><div class="wbs-mod-top"><span></span><i class="wbs-screw"></i><span></span></div></div>';

/** Gives the HTML of the module of channel `i`. Why: `render` draws both modules from it. */
function moduleHtml(channelIndex: number): string {
  const channel = timer.s.chans[channelIndex]!, id = channel.id, on = timer.online;
  const keys = KEYS.map((keyCap) => `<button type="button" class="udt-key${cap(keyCap.key)}${keyCap.wide ? ' udt-wide' : ''}${/^\d$/.test(keyCap.key) ? ' udt-digit' : ''}${lit(channelIndex, keyCap.key) ? ' active' : ''}" data-udt-key="${keyCap.key}" data-udt-chan="${id}"${on ? '' : ' disabled'} aria-label="${escapeHtml(`TIMER ${id} ${keyCap.main}${keyCap.sub ? ` (SHIFT: ${keyCap.sub})` : ''}`)}" title="${escapeHtml(on ? `${keyCap.main}: ${keyCap.does}` : 'Start the Ward-Beck Audio Tap: it runs the timers')}">${keyCap.lamp ? `<i class="udt-led"></i>` : ''}${keyCap.sub ? `<small>${keyCap.sub}</small>` : ''}<b>${keyCap.main}</b></button>`).join('');
  // What the last key did. Not the count again: the screen below shows the count.
  const line = on ? `${channel.dir === 'up' ? 'UP' : 'DN'} ${timer.s.fps} ${channel.status.replace(/^(ENTRY|=) .*/, '$1')}` : 'NO TAP';
  return `<section class="wbs-mod udt-mod${on ? '' : ' udt-off'}" data-rack-units="2" style="--rack-units:2" data-udt="${id}" aria-label="M752U-${id} Up / Down Timer" title="${escapeHtml(`M752U-${id}: up / down timer, its count sent as LTC (${channel.flow_id})`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="5300ET-${id}">M752U-${id}</span></div>
    <div class="udt-screen" style="opacity:${(0.42 + (timer.s.bright / 14) * 0.58).toFixed(2)}">
      <div class="udt-line">${dotName(line, 18, '', 'red')}</div>
      <div class="udt-count" data-udt-count="${channelIndex}"><span class="dm-name" style="--dm-cols:${SCREEN_COLUMNS}"></span></div>
    </div>
    <div class="udt-keys">${keys}</div>
    <div class="wbs-mod-does">UP / DOWN TIMER · LTC</div>
  </section>`;
}

/**
 * The UDT-5701: both channels on one face, two modules wide, stood on end (the user's drawing, 2026-12-17: "UDT
 * module can be made into two modules", the Leitch UP/DOWN TIMER photo and its vertical drawing). Shown in the
 * LEITCH (Leitch Technology) theme in place of the A / B pair (timer.css); the same keys and the same Tap timers.
 *
 *   (no name on the face: the module top already says LEITCH and UDT-5701; user, 2026-12-19: "remove the double logo
 *   and double model and move this up")
 *   laid out 1:1 as the drawing (gemini-svg 13; user, 2026-12-21: "needed 1:1"):
 *   UP/DOWN TIMER                                  the title, on the right
 *   A / B, the screens   DISPLAY over `CHAN`       one dark red window, A over B; the lamps above each key
 *   SEC/FRM `GPI` · UP DN · INPUT · CLEAR `CLR ALL` in one well
 *   7 8 9 PRESET / 4 5 6 + `INC` / 1 2 3 − `DEC` / SHIFT 0 START/STOP `FOLLOW DUAL`, inside the yellow L
 *   below it: LISTEN and the inputs' normalling (not on the drawing; kept, as it was asked for on 2026-12-19)
 */
function dualTimerFaceHtml(selected: number, dim: number): string {
  const on = timer.online, channelOf = (channelIndex: number) => timer.s.chans[channelIndex]!, current = channelOf(selected), id = current.id;
  const lamp = (lit: boolean, amber = false) => `<i class="u57-led${amber ? ' u57-amber' : ''}${lit ? ' lit' : ''}"></i>`;
  const lampPair = (left: boolean, right: boolean) => `<span class="u57-ab"><em>A</em>${lamp(left)}${lamp(right)}<em>B</em></span>`;
  const keyButton = (key: string, body: string, extraClass = '', does = '') => {
    const keyFound = KEYS.find((candidate) => candidate.key === key);
    const title = on ? `${keyFound ? `${keyFound.main}: ${keyFound.does}` : does} (channel ${id})` : 'Start the Ward-Beck Audio Tap: it runs the timers';
    return `<button type="button" class="udt-key u57-key${extraClass}${keyFound && lit(selected, key) ? ' active' : ''}" data-udt-key="${key}" data-udt-chan="${id}"${on || !keyFound ? '' : ' disabled'} aria-label="${escapeHtml(`UDT-5701 ${keyFound?.main ?? key.toUpperCase()}`)}" title="${escapeHtml(title)}">${body}</button>`;
  };
  // one key as the drawing has it (gemini-svg 13, user 2026-12-21: "needed 1:1"): its legend and lamps above the cap,
  // the cap carrying its name only
  const cell = (key: string, above: string, body: string, extraClass = '', does = '') =>
    `<div class="u57-cell${extraClass}"><span class="u57-above">${above}</span>${keyButton(key, body, '', does)}</div>`;
  const digitCell = (digit: string) => `<div class="u57-cell u57-digit-cell"><span class="u57-above"></span>${keyButton(digit, `<b>${digit}</b>`, ' udt-digit')}</div>`;
  const sideKeys = [
    cell('display', lampPair(dim !== 0, dim !== 1), '<b>DISPLAY</b>', '', 'the screen of this channel bright, the other dim'),
    cell('chan', lampPair(selected === 0, selected === 1), '<b>CHAN</b>', '', 'the channel the keys drive'),
  ].join('');
  const functionKeys = [
    cell('secfrm', '<small class="u57-blue">GPI</small>', '<b>SEC/FRM</b>'),
    cell('updn', `<span class="u57-ab">${lamp(current.dir === 'up')}${lamp(current.dir !== 'up', true)}</span>`, '<b class="u57-pair"><span>UP</span><span>DN</span></b>'),
    // the inputs are normalled: A to the local time, B to UTC (Coordinated Universal Time); SHIFT 2 swaps them (user, 2026-12-19)
    cell('input', lampPair(channelOf(0).show_input, channelOf(1).show_input), `<b>INPUT</b>`, ' u57-input-cell'),
    cell('clear', '<small class="u57-blue">CLR ALL</small>', '<b>CLEAR</b>'),
  ].join('');
  const padKeys = [
    ...['7', '8', '9'].map(digitCell), cell('preset', `<span class="u57-ab">${lamp(!!current.preset, true)}</span>`, '<b class="u57-yellow">PRESET</b>'),
    ...['4', '5', '6'].map(digitCell), cell('plus', '<small class="u57-blue">INC</small>', '<b>+</b>'),
    ...['1', '2', '3'].map(digitCell), cell('minus', '<small class="u57-blue">DEC</small>', '<b>−</b>'),
    cell('shift', '', '<b class="u57-blue">SHIFT</b>'), digitCell('0'), cell('startstop', '<small class="u57-blue">FOLLOW DUAL</small>', '<b>START/STOP</b>', ' u57-wide-cell'),
  ].join('');
  return `<section class="wbs-mod u57-mod${on ? '' : ' udt-off'}" data-rack-units="2" style="--rack-units:2" aria-label="M752U-L UDT-5701 Up / Down Timer" title="M752U-L: both timers on one face, its counts sent as LTC (wbs-ltc-timer-a, wbs-ltc-timer-b)">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="UDT-5701">M752U-L</span></div>
    <div class="u57-head"><b>UP/DOWN TIMER</b></div>
    <div class="u57-upper">
      <div class="u57-letters"><b>A</b><b>B</b></div>
      <div class="u57-screen">${[0, 1].map((channelIndex) => `<div class="u57-row${dim === channelIndex ? ' u57-dim' : ''}"><span class="dm-name" data-u57-count="${channelIndex}" style="--dm-cols:${SCREEN_COLUMNS}"></span></div>`).join('')}</div>
      <div class="u57-side">${sideKeys}</div>
    </div>
    <div class="u57-fn">${functionKeys}</div>
    <div class="u57-pad">${padKeys}</div>
    <div class="u57-foot">${keyButton('listen', `<span class="u57-ab"><em>A</em>${lamp(listening() === PAIR)}${lamp(listening() === PAIR)}<em>B</em></span><b>LISTEN</b>`, ' u57-listen', 'plays both LTCs on this computer\'s sound card, A left, B right')}<small class="u57-norm">${timer.s.utc ? 'A UTC · B LOCAL' : 'A LOCAL · B UTC'}</small></div>
    <div class="wbs-mod-does">UP / DOWN TIMER · LTC</div>
  </section>`;
}

/**
 * The count of channel `i` as its screen shows it: the colons blink near the end of a down count, the first at 10 s,
 * the second at 5 s. Why: the TIMER rack and the UDT-5701 in the LEITCH CLOCKS bucket draw the same screens.
 */
function countText(channelIndex: number, blink: boolean): string {
  let text = timer.display(channelIndex);
  const remaining = timer.remaining(channelIndex);
  if (!blink && remaining <= 10) {
    const at = [...text].map((character, position) => (character === ':' || character === '.' ? position : -1)).filter((position) => position >= 0);
    const blanked = remaining <= 5 ? at : at.slice(0, 1);
    text = [...text].map((character, position) => (blanked.includes(position) ? ' ' : character)).join('');
  }
  return text;
}

/** Draws the count screens under `host` whose text changed since `shown`. Why: each frame, without a redraw. */
function paintCounts(host: HTMLElement, shown: string[]): void {
  const blink = Math.floor(performance.now() / 350) % 2 === 0;
  for (let channelIndex = 0; channelIndex < 2; channelIndex++) {
    const text = countText(channelIndex, blink);
    if (text === shown[channelIndex]) continue;
    shown[channelIndex] = text;
    host.querySelectorAll(`[data-udt-count="${channelIndex}"] .dm-name, [data-u57-count="${channelIndex}"]`).forEach((screen) => { screen.innerHTML = dotNameSvg(text, SCREEN_COLUMNS, 'red', 'right'); (screen as HTMLElement).title = text; });
  }
}

/** The timer key of a key of the computer's keyboard ('' for none): 0-9 the digits, Enter START/STOP, Shift SHIFT, +
 * `INC`, − `DEC`, Delete CLEAR, / UP/DN. Why: the timers listen to the keyboard (the SPOG timer's KEYBOARD SHORTCUTS). */
function keyOf(keyName: string): string {
  return /^\d$/.test(keyName) ? keyName : keyName === 'Enter' ? 'startstop' : keyName === 'Shift' ? 'shift' : keyName === '+' ? 'plus' : keyName === '-' ? 'minus' : keyName === 'Delete' || keyName === 'Backspace' ? 'clear' : keyName === '/' ? 'updn' : '';
}
/** True when the keyboard is typing in a box (the timers leave it alone then). */
const typing = (keyEvent: KeyboardEvent): boolean => {
  const target = keyEvent.target as HTMLElement | null;
  return !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
};
/**
 * The keys on screen follow the keyboard: a key held on the keyboard is held on the face, a new, deeper shade of black,
 * its legend lit; SHIFT lights while Shift is held (user, 2026-12-19: "this should be actively listening to the users
 * keypad", "if the user holds shift key it should light up", "and turn a new shade of black"). Every timer face on
 * screen (the TIMER bucket's A / B and UDT-5701, the LEITCH CLOCKS bucket's UDT-5701).
 */
function lightKeys(keyEvent: KeyboardEvent, down: boolean): void {
  if (keyEvent.ctrlKey || keyEvent.metaKey || keyEvent.altKey || (down && typing(keyEvent))) return;
  const key = keyEvent.key === '*' ? 'chan' : keyOf(keyEvent.key);
  if (!key) return;
  document.querySelectorAll<HTMLElement>(`:is(.u57-mod, .udt-mod) button[data-udt-key="${key}"]`).forEach((button) => {
    if (button.offsetParent) button.classList.toggle('kb-down', down);
  });
}
addEventListener('keydown', (keyEvent) => lightKeys(keyEvent, true));
addEventListener('keyup', (keyEvent) => lightKeys(keyEvent, false));
// a key let go while the window was not looking (Alt-Tab with Shift held) does not stay down
addEventListener('blur', () => document.querySelectorAll('.kb-down').forEach((element) => element.classList.remove('kb-down')));
/** The UDT-5701 alone that the keyboard drives (the last drawn), when no TIMER bucket shows. */
let alone: U57Face | null = null;
addEventListener('keydown', (keyEvent) => {
  if (!alone || keyEvent.ctrlKey || keyEvent.metaKey || keyEvent.altKey || typing(keyEvent)) return;
  // the TIMER bucket, when it shows, drives the keys itself (TimerView.keyboard)
  if ([...document.querySelectorAll<HTMLElement>('.udt-bay')].some((bay) => bay.offsetParent)) return;
  if (![...document.querySelectorAll<HTMLElement>('.u57-alone')].some((face) => face.offsetParent)) return;
  alone.keyboard(keyEvent);
});

/**
 * The UDT-5701 alone, for another bucket: the LEITCH CLOCKS bucket shows it after the analog clock (user, 2026-12-18:
 * "the other 2 spare modules shift left then add this"). Its own `CHAN` and DISPLAY; the same Tap timers.
 * The host draws html() in its bay, calls touch() on a click and paint() each frame.
 */
export class U57Face {
  private selected = 0;
  private dim = -1;
  private shown = ['', ''];
  /** The face; the host's bay draws it. Its count screens are empty until paint(). */
  html(): string {
    this.shown = ['', ''];
    alone = this;
    return dualTimerFaceHtml(this.selected, this.dim).replace('class="wbs-mod u57-mod', 'class="wbs-mod u57-mod u57-alone');
  }
  /** A touch on one of its keys: true when it took it (the host draws again on true and `redraw`). */
  touch(target: Element, redraw: () => void): boolean {
    this.redraw = redraw;
    const button = target.closest<HTMLButtonElement>('.u57-mod button[data-udt-key]');
    if (!button) return false;
    if (button.disabled) return true;
    if (button.dataset.udtKey === 'chan') { this.selected = 1 - this.selected; redraw(); return true; }
    if (button.dataset.udtKey === 'display') { this.dim = this.dim === 1 ? 0 : 1; redraw(); return true; }
    if (button.dataset.udtKey === 'listen') { toggleListen(); redraw(); return true; }
    timer.key(button.dataset.udtChan as ChannelName, button.dataset.udtKey!);
    return true;
  }
  /** The host's redraw (from the last touch), for a `CHAN` from the keyboard. */
  private redraw: (() => void) | null = null;
  /** The keyboard drives it: * switches the channel, the rest as keyOf. Why: it listens to the keypad as the TIMER
   *  bucket does (user, 2026-12-19: "this should be actively listening to the users keypad"). */
  keyboard(keyEvent: KeyboardEvent): void {
    if (keyEvent.key === '*') { this.selected = 1 - this.selected; this.redraw?.(); keyEvent.preventDefault(); return; }
    const key = keyOf(keyEvent.key);
    if (!key || !timer.online) return;
    keyEvent.preventDefault();
    timer.key(this.selected ? 'B' : 'A', key);
  }
  /** Draws its count screens. */
  paint(host: HTMLElement): void {
    paintCounts(host, this.shown);
  }
}

/** The view of the TIMER rack. Why: the XTM (Ward-Beck XTM console) (src/app.ts) mounts it on TIMING ▸ TIMER. */
export class TimerView {
  private shown = ['', ''];
  /** Where the timers are drawn. Why: render() draws them again on each change; the scoreboard keeps its own bay. */
  private timersHost!: HTMLElement;
  constructor(private element: HTMLElement) {}

  /** Draws the rack, connects the keys and the API hover, and starts the poll and the frame loop. Why: the XTM calls it once. */
  build(): this {
    this.element.dataset.rackAlign = 'centre';
    // The timers, then the arena SCOREBOARD and its controllers in a bay of their own (user, 2026-12-20: "to the Timers,
    // I would like to add a score board"): a redraw of the timers keeps what is typed in the scoreboard's controllers.
    // The SPEAKER COUNTDOWN in the rack with the M752U-B (user, 2026-12-21: "the rack with the [M752U-B] is where this
    // speaker counter light module and controller shall live"): its timer, its rundown and its cue lights, a bay of its own.
    this.element.innerHTML = `<div class="udt-host"></div><div class="wbs-bay spk-bay"></div><div class="wbs-bay sb-bay">${scoreboardModulesHtml()}</div>`;
    wireSpeaker(this.element.querySelector<HTMLElement>('.spk-bay')!);
    this.timersHost = this.element.querySelector<HTMLElement>('.udt-host')!;
    wireScoreboard(this.element.querySelector<HTMLElement>('.sb-bay')!);
    timer.onChange(() => this.render());
    onListen(() => this.render());
    timer.watch(this.element);
    this.render();
    this.element.addEventListener('click', (clickEvent) => {
      // a touch on a channel selects it: the keyboard drives it (user, 2026-12-17, the SPOG timer's KEYBOARD SHORTCUTS)
      const channelModule = (clickEvent.target as HTMLElement).closest<HTMLElement>('[data-udt]');
      if (channelModule) this.select(channelModule.dataset.udt === 'B' ? 1 : 0);
      const button = (clickEvent.target as HTMLElement).closest<HTMLButtonElement>('button[data-udt-key]');
      if (!button || button.disabled) return;
      // the UDT-5701's own keys: `CHAN` picks the channel the keys drive, DISPLAY dims the other screen
      if (button.dataset.udtKey === 'chan') { this.select(1 - this.selected); this.render(); return; }
      if (button.dataset.udtKey === 'display') { this.dim = this.dim === 1 ? 0 : 1; this.render(); return; }
      if (button.dataset.udtKey === 'listen') { toggleListen(); return; }
      timer.key(button.dataset.udtChan as ChannelName, button.dataset.udtKey!);
    });
    window.addEventListener('keydown', (keyEvent) => this.keyboard(keyEvent));
    registerApiHover((element) => this.apiOf(element));
    // Draw the counts each frame while the rack shows. Draw a screen again only when its text changed.
    shownFrames(this.element, () => this.paint());
    return this;
  }

  /** The channel the keyboard drives: 0 = A, 1 = B. Why: a touch on a channel selects it, * switches. */
  private selected = 0;
  /** The UDT-5701 screen that DISPLAY dims (0 = A, 1 = B, -1 = none). */
  private dim = -1;
  /** Selects channel `i`: it glows (if it glows it goes). Why: the keyboard drives the channel that glows. */
  private select(channelIndex: number): void {
    this.selected = channelIndex;
    this.element.querySelectorAll<HTMLElement>('[data-udt]').forEach((channelModule) => channelModule.classList.toggle('udt-sel', (channelModule.dataset.udt === 'B' ? 1 : 0) === channelIndex));
  }
  /**
   * The keyboard (the SPOG timer's KEYBOARD SHORTCUTS, user, 2026-12-17): 0-9 type the time, Enter START/STOP, Shift
   * SHIFT, + `INC`, − `DEC`, Delete CLEAR, * switches channel A / B, / flips the count (UP/DN). Only while the timers show
   * and no box has the typing.
   * Why: a keypad by keyboard, as on the timer it copies.
   */
  private keyboard(keyEvent: KeyboardEvent): void {
    if (keyEvent.ctrlKey || keyEvent.metaKey || keyEvent.altKey || !this.element.offsetParent) return;
    const target = keyEvent.target as HTMLElement | null;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    const keyName = keyEvent.key;
    if (keyName === '*') { this.select(1 - this.selected); this.render(); keyEvent.preventDefault(); return; }
    const key = keyOf(keyName);
    if (!key || !timer.online) return;
    keyEvent.preventDefault();
    timer.key(this.selected ? 'B' : 'A', key);
  }

  /** Draws both modules again. Why: a change of the keys' state changes the lamps and the line. */
  private render(): void {
    // Centred (user, 2026-12-12: "center these in the rack with a blank module between them"): a blank between A and
    // B. The rack (rack-ratio.ts, data-rack-align="centre") puts half of its blanks on each side.
    this.timersHost.innerHTML = `<div class="wbs-bay udt-bay">${moduleHtml(0)}${BLANK}${moduleHtml(1)}${dualTimerFaceHtml(this.selected, this.dim)}</div>`;
    this.shown = ['', ''];
    this.select(this.selected);
    this.paint();
  }

  /** Draws the two count screens. Why: the counts move each frame, without a redraw of the modules. */
  private paint(): void {
    paintCounts(this.element, this.shown);
  }

  /** Gives the API of the key under the pointer, for the API hover. Why: the hover shows the POST of each key. */
  private apiOf(element: Element): ApiTarget | null {
    if (!this.element.contains(element)) return null;
    const keyElement = (element as HTMLElement).closest<HTMLElement>('[data-udt-key]');
    if (!keyElement) return null;
    const keyCap = KEYS.find((candidate) => candidate.key === keyElement.dataset.udtKey);
    if (!keyCap) return null;
    const id = keyElement.dataset.udtChan!;
    return { module: `M752U-${id} Up / Down Timer`, does: `Its count sent as LTC on wbs-ltc-timer-${id.toLowerCase()}`, control: keyCap.main, value: timer.s.chans[id === 'A' ? 0 : 1]!.status, range: keyCap.does, method: 'POST', path: '/api/timer', body: { chan: id, key: keyCap.key }, read: `/api/timer → .chans[${id === 'A' ? 0 : 1}]` };
  }
}
