/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the UP/DOWN TIMER face: the poll of GET /api/timer, the key POSTs and the count between two polls.
 *
 * Why a separate file: the state is one job, apart from the drawing (index.ts). The Ward-Beck Audio Tap runs the
 * timer (this repo's rust/, /api/timer). The Tap holds both counts and sends them as LTC. The face only sends keys
 * and draws. The face polls 2 times each second while the rack shows. Between two polls, a running count moves on
 * here, from the clock of this computer. index.ts uses it.
 */

import { ShownTimer } from '../../src/modules/visible-loop';
import { tapBase } from '../../src/core/tap-base';

/** The address of the Tap. Why: the Tap runs the timer and its API. */
const DAEMON = tapBase();

/** The name of a channel. Why: the API names the channels by letter. */
export type ChanId = 'A' | 'B';
/** One channel in GET /api/timer (rust/src/lib.rs `status`). Why: the face draws each channel from it. */
export interface TimerChan {
  id: ChanId; flow_id: string; label: string; display: string; value_s: number; running: boolean;
  dir: 'up' | 'down'; fmt: 'hms' | 'msf'; overtime: boolean; blank: boolean; entering: boolean;
  show_input: boolean; rtn_input: boolean; shift: boolean; preset: 'store' | 'recall' | null; calc: '+' | '-' | null;
  follow: number; status: string; remaining_s: number | null; tc: string;
}
/** The reply of GET /api/timer. Why: the face draws the rack from it. */
export interface TimerState {
  running: boolean; fps: 24 | 25 | 30; utc: boolean; lead_zero: boolean; hour12: boolean; bright: number;
  input_s: number; presets: ({ s: number; dir: string } | null)[]; chans: TimerChan[];
}

/** Gives a channel with no Tap: zero, status NO TAP. Why: the face draws the modules before the Tap answers. */
const chan = (id: ChanId): TimerChan => ({
  id, flow_id: `wbs-ltc-timer-${id.toLowerCase()}`, label: `UDT-${id} TIMER`, display: '00:00:00', value_s: 0, running: false,
  dir: 'down', fmt: 'hms', overtime: false, blank: false, entering: false, show_input: false, rtn_input: false,
  shift: false, preset: null, calc: null, follow: 0, status: 'NO TAP', remaining_s: null, tc: '',
});
/** Gives the state with no Tap. Why: the face shows it when the Tap does not answer. */
export const fresh = (): TimerState => ({
  running: false, fps: 30, utc: false, lead_zero: true, hour12: false, bright: 12, input_s: 0, presets: [], chans: [chan('A'), chan('B')],
});

/** The seconds in one day. Why: a count wraps at 24 h. */
const DAY = 86400;
/** Gives a number as two digits. Why: each field of the screen has two digits. */
const p2 = (n: number) => String(n).padStart(2, '0');

/**
 * Gives the six digits of `s` seconds at the timer's frame rate (the same as engine.rs `format`).
 *
 * Why: the face moves a running count on between two polls, so it must format the count itself.
 */
export function formatCount(s: number, fmt: 'hms' | 'msf', fps: number, blankLead: boolean): string {
  const w = ((s % DAY) + DAY) % DAY;
  const frames = Math.floor(w * fps + 1e-6), f = frames % fps, sec = Math.floor(frames / fps);
  let out = fmt === 'hms' ? `${p2(Math.floor(sec / 3600) % 100)}:${p2(Math.floor(sec / 60) % 60)}:${p2(sec % 60)}`
    : `${p2(Math.floor(sec / 60) % 100)}:${p2(sec % 60)}.${p2(f)}`;
  if (blankLead) { let i = 0; while (i < out.length - 1 && '0:.'.includes(out[i]!)) i++; out = ' '.repeat(i) + out.slice(i); }
  return out;
}

/** The client of /api/timer. Why: one poll and one state serve both modules. */
class TimerClient {
  s: TimerState = fresh();
  online = false;
  /** performance.now() when `s` came. */
  private t0 = performance.now();
  private listeners = new Set<() => void>();
  private shape = '';
  private timer = new ShownTimer(500, () => void this.poll());
  private busy = false;

  /** Adds a listener for a change of the keys' state. Gives the function that removes it. Why: index.ts redraws then. */
  onChange(cb: () => void): () => void { this.listeners.add(cb); return () => this.listeners.delete(cb); }
  /** Calls each listener. Why: a change of state must redraw the face. */
  private emit(): void { this.listeners.forEach((cb) => cb()); }
  /** Polls while `el` shows. Why: a hidden rack must not load the Tap ("lazy off screen"). */
  watch(el: Element): void { this.timer.watch(el); }

  /** Keeps a new reply, and tells the listeners when the keys' state changed. Why: a moving count alone needs no redraw. */
  private take(s: TimerState): void {
    this.s = s;
    this.t0 = performance.now();
    this.online = true;
    // The keys' state decides a redraw. The moving count does not.
    const shape = JSON.stringify({ ...s, input_s: 0, chans: s.chans.map((c) => ({ ...c, display: c.running || c.show_input ? '' : c.display, value_s: 0, remaining_s: 0, tc: '' })) });
    if (shape !== this.shape) { this.shape = shape; this.emit(); }
  }

  /** Reads GET /api/timer once. With no reply, it shows NO TAP. Why: the face follows the Tap's counts. */
  async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      this.take(await (await fetch(`${DAEMON}/api/timer`, { cache: 'no-store' })).json());
    } catch {
      if (this.online) { this.online = false; this.s = fresh(); this.shape = ''; this.emit(); }
    } finally { this.busy = false; }
  }

  /** Sends a key of the keypad of channel `id` to the Tap. Why: the Tap does each key; the reply redraws the face. */
  key(id: ChanId, key: string): void {
    if (!this.online) return;
    void fetch(`${DAEMON}/api/timer`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chan: id, key }) })
      .then(async (r) => { if (r.ok) this.take(await r.json()); })
      .catch(() => {});
  }

  /**
   * Gives what channel `i` shows now: the Tap's text, moved on from the time of the reply while the count runs.
   *
   * Why: the screen must move each frame, but the face polls only 2 times each second.
   */
  display(i: number): string {
    const c = this.s.chans[i]!;
    const dt = (performance.now() - this.t0) / 1000;
    const blank = !this.s.lead_zero;
    if (c.show_input) return formatCount(this.s.input_s + dt, c.fmt, this.s.fps, blank);
    if (!c.running || c.entering || c.blank) return c.display;
    if (c.dir === 'down' && !c.overtime) {
      // A down count shows a frame from its start to its end. At zero it stays until the Tap tells what comes next.
      const v = Math.max(0, c.value_s - dt), fps = this.s.fps;
      return '-' + formatCount(Math.ceil(v * fps - 1e-6) / fps, c.fmt, fps, blank);
    }
    return formatCount(c.value_s + dt, c.fmt, this.s.fps, blank);
  }

  /** Gives the seconds left on a running down count (Infinity if none). Why: the colons blink at 10 s and 5 s. */
  remaining(i: number): number {
    const c = this.s.chans[i]!;
    return c.remaining_s == null ? Infinity : Math.max(0, c.remaining_s - (performance.now() - this.t0) / 1000);
  }
}

/** The one client of the face. Why: both modules share the state and the poll. */
export const timer = new TimerClient();
