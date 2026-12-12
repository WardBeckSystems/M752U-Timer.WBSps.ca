/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The UP/DOWN TIMER, run by the Ward-Beck Audio Tap (this repo's rust/, /api/timer): the Tap holds both counts and
 * sends them as LTC, the face only sends keys and draws. Polled twice a second while the rack shows; between polls a
 * running count moves on here, from this computer's clock.
 */

import { ShownTimer } from '../../src/modules/visible-loop';

const DAEMON = 'http://localhost:8467';

export type ChanId = 'A' | 'B';
export interface TimerChan {
  id: ChanId; flow_id: string; label: string; display: string; value_s: number; running: boolean;
  dir: 'up' | 'down'; fmt: 'hms' | 'msf'; overtime: boolean; blank: boolean; entering: boolean;
  show_input: boolean; rtn_input: boolean; shift: boolean; preset: 'store' | 'recall' | null; calc: '+' | '-' | null;
  follow: number; status: string; remaining_s: number | null; tc: string;
}
export interface TimerState {
  running: boolean; fps: 24 | 25 | 30; utc: boolean; lead_zero: boolean; hour12: boolean; bright: number;
  input_s: number; presets: ({ s: number; dir: string } | null)[]; chans: TimerChan[];
}

const chan = (id: ChanId): TimerChan => ({
  id, flow_id: `wbs-ltc-timer-${id.toLowerCase()}`, label: `UDT-${id} TIMER`, display: '00:00:00', value_s: 0, running: false,
  dir: 'down', fmt: 'hms', overtime: false, blank: false, entering: false, show_input: false, rtn_input: false,
  shift: false, preset: null, calc: null, follow: 0, status: 'NO TAP', remaining_s: null, tc: '',
});
export const fresh = (): TimerState => ({
  running: false, fps: 30, utc: false, lead_zero: true, hour12: false, bright: 12, input_s: 0, presets: [], chans: [chan('A'), chan('B')],
});

const DAY = 86400;
const p2 = (n: number) => String(n).padStart(2, '0');

/** The six digits of `s` seconds at the timer's rate (engine.rs `format`). */
export function formatCount(s: number, fmt: 'hms' | 'msf', fps: number, blankLead: boolean): string {
  const w = ((s % DAY) + DAY) % DAY;
  const frames = Math.floor(w * fps + 1e-6), f = frames % fps, sec = Math.floor(frames / fps);
  let out = fmt === 'hms' ? `${p2(Math.floor(sec / 3600) % 100)}:${p2(Math.floor(sec / 60) % 60)}:${p2(sec % 60)}`
    : `${p2(Math.floor(sec / 60) % 100)}:${p2(sec % 60)}.${p2(f)}`;
  if (blankLead) { let i = 0; while (i < out.length - 1 && '0:.'.includes(out[i]!)) i++; out = ' '.repeat(i) + out.slice(i); }
  return out;
}

class TimerClient {
  s: TimerState = fresh();
  online = false;
  /** performance.now() when `s` came */
  private t0 = performance.now();
  private listeners = new Set<() => void>();
  private shape = '';
  private timer = new ShownTimer(500, () => void this.poll());
  private busy = false;

  onChange(cb: () => void): () => void { this.listeners.add(cb); return () => this.listeners.delete(cb); }
  private emit(): void { this.listeners.forEach((cb) => cb()); }
  watch(el: Element): void { this.timer.watch(el); }

  private take(s: TimerState): void {
    this.s = s;
    this.t0 = performance.now();
    this.online = true;
    // the keys' state (not the moving count) decides a redraw
    const shape = JSON.stringify({ ...s, input_s: 0, chans: s.chans.map((c) => ({ ...c, display: c.running || c.show_input ? '' : c.display, value_s: 0, remaining_s: 0, tc: '' })) });
    if (shape !== this.shape) { this.shape = shape; this.emit(); }
  }

  async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      this.take(await (await fetch(`${DAEMON}/api/timer`, { cache: 'no-store' })).json());
    } catch {
      if (this.online) { this.online = false; this.s = fresh(); this.shape = ''; this.emit(); }
    } finally { this.busy = false; }
  }

  /** A key of channel `id`'s keypad. */
  key(id: ChanId, key: string): void {
    if (!this.online) return;
    void fetch(`${DAEMON}/api/timer`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chan: id, key }) })
      .then(async (r) => { if (r.ok) this.take(await r.json()); })
      .catch(() => {});
  }

  /** What channel `i` shows now: the Tap's own string, moved on from when it came while the count runs. */
  display(i: number): string {
    const c = this.s.chans[i]!;
    const dt = (performance.now() - this.t0) / 1000;
    const blank = !this.s.lead_zero;
    if (c.show_input) return formatCount(this.s.input_s + dt, c.fmt, this.s.fps, blank);
    if (!c.running || c.entering || c.blank) return c.display;
    if (c.dir === 'down' && !c.overtime) {
      // counting down: a frame shows from its start to its end; at zero it stays until the Tap says what follows
      const v = Math.max(0, c.value_s - dt), fps = this.s.fps;
      return '-' + formatCount(Math.ceil(v * fps - 1e-6) / fps, c.fmt, fps, blank);
    }
    return formatCount(c.value_s + dt, c.fmt, this.s.fps, blank);
  }

  /** Seconds left on a live down count (Infinity if none). */
  remaining(i: number): number {
    const c = this.s.chans[i]!;
    return c.remaining_s == null ? Infinity : Math.max(0, c.remaining_s - (performance.now() - this.t0) / 1000);
  }
}

export const timer = new TimerClient();
