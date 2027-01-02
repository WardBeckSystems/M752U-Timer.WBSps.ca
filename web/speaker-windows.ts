/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The one speaker countdown in every window of the console (speaker.ts).
 *
 * Why: each window read the countdown once, as it opened, and stopped. A module popped out into a window of its own
 * then showed the full length while the desk counted (user, 2027-01-02). Now a change goes to the other windows on a
 * channel between them, and a window that opens asks the others for the countdown. The channel works also while each window
 * has a storage of its own (before ALLOW MEMORY), and keeps nothing on the disk. The windows are on one computer, so the
 * time a talk started means the same in each, and each counts on by itself.
 */

/** The part of a channel between windows that is used here. */
export interface SpeakerChannel {
  postMessage(message: unknown): void;
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
}
/** What the windows say: the whole countdown, or a question for it. */
type Said<State> = { state?: State; asks?: boolean } | null;

/** Gives the channel between the windows of this console, or null where the browser has none. */
export const speakerChannel = (): SpeakerChannel | null => (typeof BroadcastChannel === 'function' ? new BroadcastChannel('xtm.speaker') : null);

/**
 * Keeps `state` the same in every window on `channel`. `changedAt` is the time of its last change, 0 in a window that has just
 * opened: the newest one counts. `taken` is called after another window's countdown was put into `state`.
 * Gives the function that sends a change made in this window.
 */
export function shareCountdown<State extends { changedAt: number }>(state: State, channel: SpeakerChannel | null, taken: () => void, now: () => number = Date.now): () => void {
  channel?.addEventListener('message', ({ data }) => {
    const said = data as Said<State>;
    // a window with no change of its own knows only what was stored: another one answers
    if (said?.asks) { if (state.changedAt) channel.postMessage({ state }); return; }
    if (!said?.state || !(said.state.changedAt > state.changedAt)) return;
    Object.assign(state, said.state);
    taken();
  });
  channel?.postMessage({ asks: true });
  return () => {
    // two changes in one millisecond are still two
    state.changedAt = Math.max(now(), state.changedAt + 1);
    channel?.postMessage({ state });
  };
}
