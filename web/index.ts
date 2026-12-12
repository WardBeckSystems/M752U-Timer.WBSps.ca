/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The TIMER rack (TIMING ▸ TIMER; user, 2026-12-12: "in the time code I would a new module (may need to be a new
 * rack) called Up down timer … based on this [the SPOG dual timer] … it shall be generating time code LTC time code
 * as an output"). Two modules, UDT-A and UDT-B, each two wide: one channel of the dual timer.
 *
 *   the screen     red dot matrix (user: "use the dot matrix instead of seven segment"): the count, a "-" while it
 *                  counts down; the first colon blinks at 10 s left, the second at 5 s. Over it a small line: UP / DN
 *                  and what the last key did
 *   the keys       the INTERCOM modules' black keys (user: "black keys from the intercom modules"), the SHIFT legend
 *                  small over each main one; a lamp in SHIFT, INPUT, PRESET and START/STOP, lit while on
 *
 *     SEC/FRM (GPI)   UP/DN          INPUT (RTN-IN)   CLEAR (CLR ALL)
 *     7               8              9                PRESET
 *     4               5              6                + (INC)
 *     1               2              3                − (DEC)
 *     SHIFT           0              START/STOP (FOLLOW)
 *
 * The TAP runs both timers (this repo's rust/, /api/timer) and sends each as LTC: wbs-ltc-timer-a, wbs-ltc-timer-b
 * (TC-R reads them). Without the TAP the keys are dim.
 */

import { registerApiHover, type ApiTarget } from '../../src/app/api-hover';
import { shownFrames } from '../../src/modules/visible-loop';
import { dotName, dotNameSvg } from '../../src/views/xtm/lib/dot-name';
import { timer, type ChanId } from './timer';

const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

interface Key { key: string; main: string; sub?: string; lamp?: boolean; wide?: boolean; does: string }
/** the cap's colour (user, 2026-12-12: "the number and the enter should be black keys, the rest light grey and white"):
 *  the digits and START/STOP black, the function row light grey, PRESET + − SHIFT white */
const cap = (k: string): string => (/^\d$/.test(k) || k === 'startstop' ? '' : ['secfrm', 'updn', 'input', 'clear'].includes(k) ? ' udt-grey' : ' udt-white');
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

const lit = (i: number, key: string): boolean => {
  const c = timer.s.chans[i]!;
  return key === 'shift' ? c.shift : key === 'input' ? c.show_input : key === 'preset' ? !!c.preset : key === 'startstop' ? c.running : false;
};

const COLS = 9;
/** a blank module of the timer's own (the rack's blanks, rack-ratio.ts, are made and cleared by the rack) */
const BLANK = '<div class="wbs-mod udt-blank" aria-hidden="true"><div class="wbs-mod-top"><span></span><i class="wbs-screw"></i><span></span></div></div>';

function moduleHtml(i: number): string {
  const c = timer.s.chans[i]!, id = c.id, on = timer.online;
  const keys = KEYS.map((k) => `<button type="button" class="udt-key${cap(k.key)}${k.wide ? ' udt-wide' : ''}${lit(i, k.key) ? ' active' : ''}" data-udt-key="${k.key}" data-udt-chan="${id}"${on ? '' : ' disabled'} aria-label="${esc(`TIMER ${id} ${k.main}${k.sub ? ` (SHIFT: ${k.sub})` : ''}`)}" title="${esc(on ? `${k.main}: ${k.does}` : 'Start the Ward-Beck Audio Tap: it runs the timers')}">${k.lamp ? `<i class="udt-led"></i>` : ''}${k.sub ? `<small>${k.sub}</small>` : ''}<b>${k.main}</b></button>`).join('');
  // what the last key did, never the count again (the screen under it shows that)
  const line = on ? `${c.dir === 'up' ? 'UP' : 'DN'} ${timer.s.fps} ${c.status.replace(/^(ENTRY|=) .*/, '$1')}` : 'NO TAP';
  return `<section class="wbs-mod udt-mod${on ? '' : ' udt-off'}" data-rack-units="2" style="--rack-units:2" data-udt="${id}" aria-label="UDT-${id} Up / Down Timer" title="${esc(`UDT-${id}: up / down timer, its count sent as LTC (${c.flow_id})`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>UDT-${id}</span></div>
    <div class="udt-screen" style="opacity:${(0.42 + (timer.s.bright / 14) * 0.58).toFixed(2)}">
      <div class="udt-line">${dotName(line, 18, '', 'red')}</div>
      <div class="udt-count" data-udt-count="${i}"><span class="dm-name" style="--dm-cols:${COLS}"></span></div>
    </div>
    <div class="udt-keys">${keys}</div>
    <div class="wbs-mod-does">UP / DOWN TIMER · LTC</div>
  </section>`;
}

export class TimerView {
  private shown = ['', ''];
  constructor(private el: HTMLElement) {}

  build(): this {
    this.el.dataset.rackAlign = 'centre';
    timer.onChange(() => this.render());
    timer.watch(this.el);
    this.render();
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-udt-key]');
      if (!b || b.disabled) return;
      timer.key(b.dataset.udtChan as ChanId, b.dataset.udtKey!);
    });
    registerApiHover((el) => this.apiOf(el));
    // the counts drawn each frame while the rack shows, a screen again only when what it shows moved
    shownFrames(this.el, () => this.paint());
    return this;
  }

  private render(): void {
    // centred (user, 2026-12-12: "center these in the rack with a blank module between them"): a blank between A and
    // B; the rack (rack-ratio.ts, data-rack-align="centre") puts its blanks half each side
    this.el.innerHTML = `<div class="wbs-bay udt-bay">${moduleHtml(0)}${BLANK}${moduleHtml(1)}</div>`;
    this.shown = ['', ''];
    this.paint();
  }

  private paint(): void {
    const blink = Math.floor(performance.now() / 350) % 2 === 0;
    for (let i = 0; i < 2; i++) {
      let s = timer.display(i);
      const rem = timer.remaining(i);
      // the colons blink near the end of a down count: the first at 10 s, the second at 5 s
      if (!blink && rem <= 10) {
        const at = [...s].map((ch, j) => (ch === ':' || ch === '.' ? j : -1)).filter((j) => j >= 0);
        const off = rem <= 5 ? at : at.slice(0, 1);
        s = [...s].map((ch, j) => (off.includes(j) ? ' ' : ch)).join('');
      }
      if (s === this.shown[i]) continue;
      this.shown[i] = s;
      const scr = this.el.querySelector(`[data-udt-count="${i}"] .dm-name`);
      if (scr) { scr.innerHTML = dotNameSvg(s, COLS, 'red', 'right'); (scr as HTMLElement).title = s; }
    }
  }

  private apiOf(el: Element): ApiTarget | null {
    if (!this.el.contains(el)) return null;
    const b = (el as HTMLElement).closest<HTMLElement>('[data-udt-key]');
    if (!b) return null;
    const k = KEYS.find((x) => x.key === b.dataset.udtKey)!;
    const id = b.dataset.udtChan!;
    return { module: `UDT-${id} Up / Down Timer`, does: `Its count sent as LTC on wbs-ltc-timer-${id.toLowerCase()}`, control: k.main, value: timer.s.chans[id === 'A' ? 0 : 1]!.status, range: k.does, method: 'POST', path: '/api/timer', body: { chan: id, key: k.key }, read: `/api/timer → .chans[${id === 'A' ? 0 : 1}]` };
  }
}
