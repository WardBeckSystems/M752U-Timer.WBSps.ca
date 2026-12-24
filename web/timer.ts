/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the UP/DOWN TIMER face: the poll of GET /api/timer, the key POSTs and the count between two polls.
 *
 * Why a separate file: the state is one job, apart from the drawing (index.ts). The Ward-Beck Audio Tap runs the
 * timer (this repository's rust/, /api/timer). The Tap holds both counts and sends them as LTC (Linear Timecode). The face only sends keys
 * and draws. The face polls 2 times each second while the rack shows. Between two polls, a running count moves on
 * here, from the clock of this computer. index.ts uses it.
 */

import { ShownTimer } from '../../src/modules/visible-loop';
import { tapBase } from '../../src/core/tap-base';

/** The address of the Tap. Why: the Tap runs the timer and its API (Application Programming Interface). */
const DAEMON = tapBase();

/**
 * The types of GET and POST /api/timer come from the Rust structs of the Tap (rust/src/types.rs and body.rs →
 * tools/gen-types.mjs of the XTM (Ward-Beck XTM console) → api-types.ts). A field renamed in Rust then fails the type check here (#22).
 * ChannelName is the name of a channel (the API names the channels by letter).
 */
export type { ChannelName, TimerChannel, TimerState, PresetSlot, Direction, ScreenFormat, Preset, Calculation, TimerPost } from './api-types';
import type { ChannelName, TimerChannel, TimerState, TimerPost } from './api-types';

/** Gives a channel with no Tap: zero, status NO TAP. Why: the face draws the modules before the Tap answers. */
const emptyChannel = (id: ChannelName): TimerChannel => ({
  id, flow_id: `wbs-ltc-timer-${id.toLowerCase()}`, label: `M752U-${id} TIMER`, display: '00:00:00', value_s: 0, running: false,
  dir: 'down', fmt: 'hms', overtime: false, blank: false, entering: false, show_input: false, rtn_input: false,
  shift: false, preset: null, calc: null, follow: 0, status: 'NO TAP', remaining_s: null, tc: '',
});
/** Gives the state with no Tap. Why: the face shows it when the Tap does not answer. */
export const fresh = (): TimerState => ({
  running: false, fps: 30, utc: false, lead_zero: true, hour12: false, bright: 12, input_s: 0, presets: [], chans: [emptyChannel('A'), emptyChannel('B')],
});

/** The seconds in one day. Why: a count wraps at 24 h. */
const DAY = 86400;
/** Gives a number as two digits. Why: each field of the screen has two digits. */
const twoDigits = (number: number) => String(number).padStart(2, '0');

/**
 * Gives the six digits of `s` seconds at the timer's frame rate (the same as engine.rs `format`).
 *
 * Why: the face moves a running count on between two polls, so it must format the count itself.
 */
export function formatCount(seconds: number, screenFormat: 'hms' | 'msf', framesPerSecond: number, blankLead: boolean): string {
  const withinDay = ((seconds % DAY) + DAY) % DAY;
  const frames = Math.floor(withinDay * framesPerSecond + 1e-6), frame = frames % framesPerSecond, wholeSeconds = Math.floor(frames / framesPerSecond);
  let out = screenFormat === 'hms' ? `${twoDigits(Math.floor(wholeSeconds / 3600) % 100)}:${twoDigits(Math.floor(wholeSeconds / 60) % 60)}:${twoDigits(wholeSeconds % 60)}`
    : `${twoDigits(Math.floor(wholeSeconds / 60) % 100)}:${twoDigits(wholeSeconds % 60)}.${twoDigits(frame)}`;
  if (blankLead) { let blankCount = 0; while (blankCount < out.length - 1 && '0:.'.includes(out[blankCount]!)) blankCount++; out = ' '.repeat(blankCount) + out.slice(blankCount); }
  return out;
}

/** The client of /api/timer. Why: one poll and one state serve both modules. */
class TimerClient {
  reply: TimerState = fresh();
  online = false;
  /** performance.now() when `s` came. */
  private replyTime = performance.now();
  private listeners = new Set<() => void>();
  private shape = '';
  private timer = new ShownTimer(500, () => void this.poll());
  private busy = false;

  /** Adds a listener for a change of the keys' state. Gives the function that removes it. Why: index.ts redraws then. */
  onChange(listener: () => void): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  /** Calls each listener. Why: a change of state must redraw the face. */
  private emit(): void { this.listeners.forEach((listener) => listener()); }
  /** Polls while `el` shows. Why: a hidden rack must not load the Tap ("lazy off screen"). */
  watch(element: Element): void { this.timer.watch(element); }

  /** Keeps a new reply, and tells the listeners when the keys' state changed. Why: a moving count alone needs no redraw. */
  private take(reply: TimerState): void {
    this.reply = reply;
    this.replyTime = performance.now();
    this.online = true;
    // The keys' state decides a redraw. The moving count does not.
    const shape = JSON.stringify({ ...reply, input_s: 0, chans: reply.chans.map((channel) => ({ ...channel, display: channel.running || channel.show_input ? '' : channel.display, value_s: 0, remaining_s: 0, tc: '' })) });
    if (shape !== this.shape) { this.shape = shape; this.emit(); }
  }

  /** Reads GET /api/timer once. With no reply, it shows NO TAP. Why: the face follows the Tap's counts. */
  async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      this.take(await (await fetch(`${DAEMON}/api/timer`, { cache: 'no-store' })).json());
    } catch {
      if (this.online) { this.online = false; this.reply = fresh(); this.shape = ''; this.emit(); }
    } finally { this.busy = false; }
  }

  /** Sends a key of the keypad of channel `id` to the Tap. Why: the Tap does each key; the reply redraws the face. */
  key(id: ChannelName, key: string): void {
    if (!this.online) return;
    void fetch(`${DAEMON}/api/timer`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chan: id, key } satisfies TimerPost) })
      .then(async (response) => { if (response.ok) this.take(await response.json()); })
      .catch(() => {});
  }

  /**
   * Gives what channel `i` shows now: the Tap's text, moved on from the time of the reply while the count runs.
   *
   * Why: the screen must move each frame, but the face polls only 2 times each second.
   */
  display(channelIndex: number): string {
    const channel = this.reply.chans[channelIndex]!;
    const elapsedSeconds = (performance.now() - this.replyTime) / 1000;
    const blank = !this.reply.lead_zero;
    if (channel.show_input) return formatCount(this.reply.input_s + elapsedSeconds, channel.fmt, this.reply.fps, blank);
    if (!channel.running || channel.entering || channel.blank) return channel.display;
    if (channel.dir === 'down' && !channel.overtime) {
      // A down count shows a frame from its start to its end. At zero it stays until the Tap tells what comes next.
      const left = Math.max(0, channel.value_s - elapsedSeconds), framesPerSecond = this.reply.fps;
      return '-' + formatCount(Math.ceil(left * framesPerSecond - 1e-6) / framesPerSecond, channel.fmt, framesPerSecond, blank);
    }
    return formatCount(channel.value_s + elapsedSeconds, channel.fmt, this.reply.fps, blank);
  }

  /** Gives the seconds left on a running down count (Infinity if none). Why: the colons blink at 10 s and 5 s. */
  remaining(channelIndex: number): number {
    const channel = this.reply.chans[channelIndex]!;
    return channel.remaining_s == null ? Infinity : Math.max(0, channel.remaining_s - (performance.now() - this.replyTime) / 1000);
  }
}

/** The one client of the face. Why: both modules share the state and the poll. */
export const timer = new TimerClient();
