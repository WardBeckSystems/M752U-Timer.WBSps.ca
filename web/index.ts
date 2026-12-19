/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The face of the TIMER rack (TIMING ▸ TIMER): two modules, M752U-A and M752U-B, each 2 wide. Each module is one channel
 * of the dual timer.
 *
 * Why: the user asked for it (user, 2026-12-12: "in the time code I would a new module (may need to be a new
 * rack) called Up down timer … based on this [the SPOG dual timer] … it shall be generating time code LTC time code
 * as an output"). This file draws the modules and sends the keys. timer.ts holds the state.
 *
 *   the screen     red dot matrix (user: "use the dot matrix instead of seven segment"). It shows the count, with a
 *                  "-" while it counts down. The first colon blinks at 10 s left, the second at 5 s. A small line
 *                  above it shows UP / DN and what the last key did.
 *   the keys       the black keys of the INTERCOM modules (user: "black keys from the intercom modules"). The SHIFT
 *                  legend is small above each main legend. SHIFT, INPUT, PRESET and START/STOP have a lamp, lit while on.
 *
 *     SEC/FRM (GPI)   UP/DN          INPUT (RTN-IN)   CLEAR (CLR ALL)
 *     7               8              9                PRESET
 *     4               5              6                + (INC)
 *     1               2              3                − (DEC)
 *     SHIFT           0              START/STOP (FOLLOW)
 *
 * The TAP runs both timers (this repo's rust/, /api/timer). It sends each as LTC: wbs-ltc-timer-a, wbs-ltc-timer-b
 * (TC-R reads them). Without the TAP, the keys are dim.
 */

import { registerApiHover, type ApiTarget } from '../../src/app/api-hover';
import { shownFrames } from '../../src/modules/visible-loop';
import { dotName, dotNameSvg } from '../../src/views/xtm/lib/dot-name';
import { timer, type ChanId } from './timer';
import { listen, listening, stopListen, onListen } from '../../src/modules/flow-listen';

/** The pair of the two LTCs, A left and B right (the Tap's rust/src/ltc.rs): what LISTEN plays. */
const PAIR = 'wbs-ltc-timer-ab';
/** LISTEN: plays the pair on this computer's sound card, or stops it (user, 2026-12-19: "a button that allows the user
 * to listen via a sound card to the LTC. The left channel should be counter 1 and right = counter 2"). */
function toggleListen(): void {
  if (listening() === PAIR) stopListen(); else listen(PAIR);
}

/** Escapes text for HTML. Why: the status text goes into innerHTML and into attributes. */
const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** One key of the keypad: its API name, its legends, its lamp, its width and what it does (the tooltip). */
interface Key { key: string; main: string; sub?: string; lamp?: boolean; wide?: boolean; does: string }
/**
 * Gives the class of the cap's colour: the digits and START/STOP black, the function row light grey, PRESET + − SHIFT
 * white. Why: the user asked for it (user, 2026-12-12: "the number and the enter should be black keys, the rest light
 * grey and white").
 */
const cap = (k: string): string => (/^\d$/.test(k) || k === 'startstop' ? '' : ['secfrm', 'updn', 'input', 'clear'].includes(k) ? ' udt-grey' : ' udt-white');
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
const lit = (i: number, key: string): boolean => {
  const c = timer.s.chans[i]!;
  return key === 'shift' ? c.shift : key === 'input' ? c.show_input : key === 'preset' ? !!c.preset : key === 'startstop' ? c.running : false;
};

/** The width of the count screen, in characters. Why: "-HH:MM:SS" has 9 characters. */
const COLS = 9;
/**
 * A blank module of the timer's own. Why: the user asked for a blank between A and B. The rack makes and clears its
 * own blanks (rack-ratio.ts), so the timer cannot use those.
 */
const BLANK = '<div class="wbs-mod udt-blank" aria-hidden="true"><div class="wbs-mod-top"><span></span><i class="wbs-screw"></i><span></span></div></div>';

/** Gives the HTML of the module of channel `i`. Why: `render` draws both modules from it. */
function moduleHtml(i: number): string {
  const c = timer.s.chans[i]!, id = c.id, on = timer.online;
  const keys = KEYS.map((k) => `<button type="button" class="udt-key${cap(k.key)}${k.wide ? ' udt-wide' : ''}${/^\d$/.test(k.key) ? ' udt-digit' : ''}${lit(i, k.key) ? ' active' : ''}" data-udt-key="${k.key}" data-udt-chan="${id}"${on ? '' : ' disabled'} aria-label="${esc(`TIMER ${id} ${k.main}${k.sub ? ` (SHIFT: ${k.sub})` : ''}`)}" title="${esc(on ? `${k.main}: ${k.does}` : 'Start the Ward-Beck Audio Tap: it runs the timers')}">${k.lamp ? `<i class="udt-led"></i>` : ''}${k.sub ? `<small>${k.sub}</small>` : ''}<b>${k.main}</b></button>`).join('');
  // What the last key did. Not the count again: the screen below shows the count.
  const line = on ? `${c.dir === 'up' ? 'UP' : 'DN'} ${timer.s.fps} ${c.status.replace(/^(ENTRY|=) .*/, '$1')}` : 'NO TAP';
  return `<section class="wbs-mod udt-mod${on ? '' : ' udt-off'}" data-rack-units="2" style="--rack-units:2" data-udt="${id}" aria-label="M752U-${id} Up / Down Timer" title="${esc(`M752U-${id}: up / down timer, its count sent as LTC (${c.flow_id})`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="5300ET-${id}">M752U-${id}</span></div>
    <div class="udt-screen" style="opacity:${(0.42 + (timer.s.bright / 14) * 0.58).toFixed(2)}">
      <div class="udt-line">${dotName(line, 18, '', 'red')}</div>
      <div class="udt-count" data-udt-count="${i}"><span class="dm-name" style="--dm-cols:${COLS}"></span></div>
    </div>
    <div class="udt-keys">${keys}</div>
    <div class="wbs-mod-does">UP / DOWN TIMER · LTC</div>
  </section>`;
}

/**
 * The UDT-5701: both channels on one face, two modules wide, stood on end (the user's drawing, 2026-12-17: "UDT
 * module can be made into two modules", the Leitch UP/DOWN TIMER photo and its vertical drawing). Shown in the LEITCH
 * theme in place of the A / B pair (timer.css); the same keys and the same Tap timers.
 *
 *   the name     the LEITCH box, UP/DOWN TIMER, UDT-5701
 *   the screens  A over B, red dots
 *   DISPLAY      the screen of the other channel dims (A / B lamps)      CHAN    the channel the keys drive (A / B)
 *   INPUT        the input timecode on the driven channel (A / B lamps)  UP DN   its direction (UP / DN lamps)
 *   SEC/FRM GPI  CLEAR CLR ALL  PRESET  SHIFT, then 1 2 3 / 4 5 6 / 7 8 9 / 0 under the 8, + INC, − DEC, START/STOP FOLLOW DUAL
 */
function u57Html(sel: number, dim: number): string {
  const on = timer.online, ch = (i: number) => timer.s.chans[i]!, cur = ch(sel), id = cur.id;
  const lamp = (lit: boolean, amber = false) => `<i class="u57-led${amber ? ' u57-amber' : ''}${lit ? ' lit' : ''}"></i>`;
  const ab = (a: boolean, b: boolean) => `<span class="u57-ab"><em>A</em>${lamp(a)}${lamp(b)}<em>B</em></span>`;
  const k = (key: string, body: string, cls = '', does = '') => {
    const kd = KEYS.find((x) => x.key === key);
    const t = on ? `${kd ? `${kd.main}: ${kd.does}` : does} (channel ${id})` : 'Start the Ward-Beck Audio Tap: it runs the timers';
    return `<button type="button" class="udt-key u57-key${cls}${kd && lit(sel, key) ? ' active' : ''}" data-udt-key="${key}" data-udt-chan="${id}"${on || !kd ? '' : ' disabled'} aria-label="${esc(`UDT-5701 ${kd?.main ?? key.toUpperCase()}`)}" title="${esc(t)}">${body}</button>`;
  };
  const num = (d: string) => k(d, `<b>${d}</b>`, ' udt-digit');
  const fn = [
    k('display', `${ab(dim !== 0, dim !== 1)}<b>DISPLAY</b>`, '', 'the screen of this channel bright, the other dim'),
    k('chan', `${ab(sel === 0, sel === 1)}<b>CHAN</b>`, '', 'the channel the keys drive'),
    // the inputs are normalled: A to the local time, B to UTC; SHIFT 2 swaps them (user, 2026-12-19)
    k('input', `${ab(ch(0).show_input, ch(1).show_input)}<b>INPUT</b><small class="u57-norm">${timer.s.utc ? 'A UTC · B LOCAL' : 'A LOCAL · B UTC'}</small>`),
    k('updn', `<span class="u57-ab">${lamp(cur.dir === 'up')}${lamp(cur.dir !== 'up', true)}</span><b class="u57-pair"><span>UP</span><span>DN</span></b>`),
    k('secfrm', `<small>GPI</small><b>SEC/FRM</b>`),
    k('clear', `<small>CLR ALL</small><b>CLEAR</b>`),
    k('preset', `<span class="u57-ab">${lamp(!!cur.preset, true)}</span><b class="u57-yellow">PRESET</b>`),
    k('shift', `<b class="u57-blue">SHIFT</b>`),
  ].join('');
  return `<section class="wbs-mod u57-mod${on ? '' : ' udt-off'}" data-rack-units="2" style="--rack-units:2" aria-label="M752U-L UDT-5701 Up / Down Timer" title="M752U-L: both timers on one face, its counts sent as LTC (wbs-ltc-timer-a, wbs-ltc-timer-b)">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="UDT-5701">M752U-L</span></div>
    <div class="u57-name"><span class="u57-brand"><span class="u57-logo">LEITCH</span><small class="u57-ct">CLOCKS AND TECHNOLOGIES</small></span><span class="u57-model"><small>UP/DOWN TIMER</small>UDT-5701</span></div>
    <div class="u57-screen">${[0, 1].map((i) => `<div class="u57-row${dim === i ? ' u57-dim' : ''}"><span class="dm-name" data-u57-count="${i}" style="--dm-cols:${COLS}"></span><b>${'AB'[i]}</b></div>`).join('')}</div>
    <div class="u57-fn">${fn}</div>
    <div class="u57-num">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map(num).join('')}</div>
    <div class="u57-run">${k('plus', '<small>INC</small><b>+</b>')}${k('minus', '<small>DEC</small><b>−</b>')}${k('startstop', '<small>FOLLOW DUAL</small><b>START/STOP</b>', ' udt-wide')}${k('listen', `<span class="u57-ab"><em>A</em>${lamp(listening() === PAIR)}${lamp(listening() === PAIR)}<em>B</em></span><b>LISTEN</b><small>L = A · R = B</small>`, ' udt-wide u57-listen', 'plays both LTCs on this computer\'s sound card, A left, B right')}</div>
    <div class="wbs-mod-does">UP / DOWN TIMER · LTC</div>
  </section>`;
}

/**
 * The count of channel `i` as its screen shows it: the colons blink near the end of a down count, the first at 10 s,
 * the second at 5 s. Why: the TIMER rack and the UDT-5701 in the LEITCH CLOCKS bucket draw the same screens.
 */
function countText(i: number, blink: boolean): string {
  let s = timer.display(i);
  const rem = timer.remaining(i);
  if (!blink && rem <= 10) {
    const at = [...s].map((ch, j) => (ch === ':' || ch === '.' ? j : -1)).filter((j) => j >= 0);
    const off = rem <= 5 ? at : at.slice(0, 1);
    s = [...s].map((ch, j) => (off.includes(j) ? ' ' : ch)).join('');
  }
  return s;
}

/** Draws the count screens under `host` whose text changed since `shown`. Why: each frame, without a redraw. */
function paintCounts(host: HTMLElement, shown: string[]): void {
  const blink = Math.floor(performance.now() / 350) % 2 === 0;
  for (let i = 0; i < 2; i++) {
    const s = countText(i, blink);
    if (s === shown[i]) continue;
    shown[i] = s;
    host.querySelectorAll(`[data-udt-count="${i}"] .dm-name, [data-u57-count="${i}"]`).forEach((scr) => { scr.innerHTML = dotNameSvg(s, COLS, 'red', 'right'); (scr as HTMLElement).title = s; });
  }
}

/** The timer key of a key of the computer's keyboard ('' for none): 0-9 the digits, Enter START/STOP, Shift SHIFT, +
 * INC, − DEC, Delete CLEAR, / UP/DN. Why: the timers listen to the keyboard (the SPOG timer's KEYBOARD SHORTCUTS). */
function keyOf(k: string): string {
  return /^\d$/.test(k) ? k : k === 'Enter' ? 'startstop' : k === 'Shift' ? 'shift' : k === '+' ? 'plus' : k === '-' ? 'minus' : k === 'Delete' || k === 'Backspace' ? 'clear' : k === '/' ? 'updn' : '';
}
/** True when the keyboard is typing in a box (the timers leave it alone then). */
const typing = (e: KeyboardEvent): boolean => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
};
/**
 * The keys on screen follow the keyboard: a key held on the keyboard is held on the face, a new, deeper shade of black,
 * its legend lit; SHIFT lights while Shift is held (user, 2026-12-19: "this should be actively listening to the users
 * keypad", "if the user holds shift key it should light up", "and turn a new shade of black"). Every timer face on
 * screen (the TIMER bucket's A / B and UDT-5701, the LEITCH CLOCKS bucket's UDT-5701).
 */
function lightKeys(e: KeyboardEvent, down: boolean): void {
  if (e.ctrlKey || e.metaKey || e.altKey || (down && typing(e))) return;
  const key = e.key === '*' ? 'chan' : keyOf(e.key);
  if (!key) return;
  document.querySelectorAll<HTMLElement>(`:is(.u57-mod, .udt-mod) button[data-udt-key="${key}"]`).forEach((b) => {
    if (b.offsetParent) b.classList.toggle('kb-down', down);
  });
}
addEventListener('keydown', (e) => lightKeys(e, true));
addEventListener('keyup', (e) => lightKeys(e, false));
// a key let go while the window was not looking (Alt-Tab with Shift held) does not stay down
addEventListener('blur', () => document.querySelectorAll('.kb-down').forEach((b) => b.classList.remove('kb-down')));
/** The UDT-5701 alone that the keyboard drives (the last drawn), when no TIMER bucket shows. */
let alone: U57Face | null = null;
addEventListener('keydown', (e) => {
  if (!alone || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
  // the TIMER bucket, when it shows, drives the keys itself (TimerView.keyboard)
  if ([...document.querySelectorAll<HTMLElement>('.udt-bay')].some((b) => b.offsetParent)) return;
  if (![...document.querySelectorAll<HTMLElement>('.u57-alone')].some((m) => m.offsetParent)) return;
  alone.keyboard(e);
});

/**
 * The UDT-5701 alone, for another bucket: the LEITCH CLOCKS bucket shows it after the analog clock (user, 2026-12-18:
 * "the other 2 spare modules shift left then add this"). Its own CHAN and DISPLAY; the same Tap timers.
 * The host draws html() in its bay, calls touch() on a click and paint() each frame.
 */
export class U57Face {
  private sel = 0;
  private dim = -1;
  private shown = ['', ''];
  /** The face; the host's bay draws it. Its count screens are empty until paint(). */
  html(): string {
    this.shown = ['', ''];
    alone = this;
    return u57Html(this.sel, this.dim).replace('class="wbs-mod u57-mod', 'class="wbs-mod u57-mod u57-alone');
  }
  /** A touch on one of its keys: true when it took it (the host draws again on true and `redraw`). */
  touch(t: Element, redraw: () => void): boolean {
    this.redraw = redraw;
    const b = t.closest<HTMLButtonElement>('.u57-mod button[data-udt-key]');
    if (!b) return false;
    if (b.disabled) return true;
    if (b.dataset.udtKey === 'chan') { this.sel = 1 - this.sel; redraw(); return true; }
    if (b.dataset.udtKey === 'display') { this.dim = this.dim === 1 ? 0 : 1; redraw(); return true; }
    if (b.dataset.udtKey === 'listen') { toggleListen(); redraw(); return true; }
    timer.key(b.dataset.udtChan as ChanId, b.dataset.udtKey!);
    return true;
  }
  /** The host's redraw (from the last touch), for a CHAN from the keyboard. */
  private redraw: (() => void) | null = null;
  /** The keyboard drives it: * switches the channel, the rest as keyOf. Why: it listens to the keypad as the TIMER
   *  bucket does (user, 2026-12-19: "this should be actively listening to the users keypad"). */
  keyboard(e: KeyboardEvent): void {
    if (e.key === '*') { this.sel = 1 - this.sel; this.redraw?.(); e.preventDefault(); return; }
    const key = keyOf(e.key);
    if (!key || !timer.online) return;
    e.preventDefault();
    timer.key(this.sel ? 'B' : 'A', key);
  }
  /** Draws its count screens. */
  paint(host: HTMLElement): void {
    paintCounts(host, this.shown);
  }
}

/** The view of the TIMER rack. Why: the XTM (src/app.ts) mounts it on TIMING ▸ TIMER. */
export class TimerView {
  private shown = ['', ''];
  constructor(private el: HTMLElement) {}

  /** Draws the rack, connects the keys and the API hover, and starts the poll and the frame loop. Why: the XTM calls it once. */
  build(): this {
    this.el.dataset.rackAlign = 'centre';
    timer.onChange(() => this.render());
    onListen(() => this.render());
    timer.watch(this.el);
    this.render();
    this.el.addEventListener('click', (e) => {
      // a touch on a channel selects it: the keyboard drives it (user, 2026-12-17, the SPOG timer's KEYBOARD SHORTCUTS)
      const mod = (e.target as HTMLElement).closest<HTMLElement>('[data-udt]');
      if (mod) this.select(mod.dataset.udt === 'B' ? 1 : 0);
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-udt-key]');
      if (!b || b.disabled) return;
      // the UDT-5701's own keys: CHAN picks the channel the keys drive, DISPLAY dims the other screen
      if (b.dataset.udtKey === 'chan') { this.select(1 - this.sel); this.render(); return; }
      if (b.dataset.udtKey === 'display') { this.dim = this.dim === 1 ? 0 : 1; this.render(); return; }
      if (b.dataset.udtKey === 'listen') { toggleListen(); return; }
      timer.key(b.dataset.udtChan as ChanId, b.dataset.udtKey!);
    });
    window.addEventListener('keydown', (e) => this.keyboard(e));
    registerApiHover((el) => this.apiOf(el));
    // Draw the counts each frame while the rack shows. Draw a screen again only when its text changed.
    shownFrames(this.el, () => this.paint());
    return this;
  }

  /** The channel the keyboard drives: 0 = A, 1 = B. Why: a touch on a channel selects it, * switches. */
  private sel = 0;
  /** The UDT-5701 screen that DISPLAY dims (0 = A, 1 = B, -1 = none). */
  private dim = -1;
  /** Selects channel `i`: it glows (if it glows it goes). Why: the keyboard drives the channel that glows. */
  private select(i: number): void {
    this.sel = i;
    this.el.querySelectorAll<HTMLElement>('[data-udt]').forEach((m) => m.classList.toggle('udt-sel', (m.dataset.udt === 'B' ? 1 : 0) === i));
  }
  /**
   * The keyboard (the SPOG timer's KEYBOARD SHORTCUTS, user, 2026-12-17): 0-9 type the time, Enter START/STOP, Shift
   * SHIFT, + INC, − DEC, Delete CLEAR, * switches channel A / B, / flips the count (UP/DN). Only while the timers show
   * and no box has the typing.
   * Why: a keypad by keyboard, as on the timer it copies.
   */
  private keyboard(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey || !this.el.offsetParent) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const k = e.key;
    if (k === '*') { this.select(1 - this.sel); this.render(); e.preventDefault(); return; }
    const key = keyOf(k);
    if (!key || !timer.online) return;
    e.preventDefault();
    timer.key(this.sel ? 'B' : 'A', key);
  }

  /** Draws both modules again. Why: a change of the keys' state changes the lamps and the line. */
  private render(): void {
    // Centred (user, 2026-12-12: "center these in the rack with a blank module between them"): a blank between A and
    // B. The rack (rack-ratio.ts, data-rack-align="centre") puts half of its blanks on each side.
    this.el.innerHTML = `<div class="wbs-bay udt-bay">${moduleHtml(0)}${BLANK}${moduleHtml(1)}${u57Html(this.sel, this.dim)}</div>`;
    this.shown = ['', ''];
    this.select(this.sel);
    this.paint();
  }

  /** Draws the two count screens. Why: the counts move each frame, without a redraw of the modules. */
  private paint(): void {
    paintCounts(this.el, this.shown);
  }

  /** Gives the API of the key under the pointer, for the API hover. Why: the hover shows the POST of each key. */
  private apiOf(el: Element): ApiTarget | null {
    if (!this.el.contains(el)) return null;
    const b = (el as HTMLElement).closest<HTMLElement>('[data-udt-key]');
    if (!b) return null;
    const k = KEYS.find((x) => x.key === b.dataset.udtKey);
    if (!k) return null;
    const id = b.dataset.udtChan!;
    return { module: `M752U-${id} Up / Down Timer`, does: `Its count sent as LTC on wbs-ltc-timer-${id.toLowerCase()}`, control: k.main, value: timer.s.chans[id === 'A' ? 0 : 1]!.status, range: k.does, method: 'POST', path: '/api/timer', body: { chan: id, key: k.key }, read: `/api/timer → .chans[${id === 'A' ? 0 : 1}]` };
  }
}
