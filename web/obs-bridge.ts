/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * M830S OBS GRAPHIC: the bridge in the OBS (Open Broadcaster Software) bucket that shows one graphic of the TIMING
 * rack, picked on its face (user, 2026-12-20: "This score board should be available in the OBS tab as well as a
 * COUNTER, Clock or Score board; these are bridges from the main tab"; one module with a picker):
 *
 *   COUNTER     the count of timer A or B (A / B on the face), as the TIMER rack shows it
 *   CLOCK       the time of day, hours:minutes:seconds
 *   SCOREBOARD  the arena board, each part from the stream it takes (scoreboard.ts)
 *
 * It draws what the main tab draws, from the same clients (timer.ts, scoreboard.ts), so the two never disagree.
 * Used by: Ward-Beck-OBS-Plugin/web/index.ts (ObsView).
 */

import './scoreboard.css';
import { dotNameSvg } from '../../src/views/xtm/lib/dot-name';
import { shownFrames } from '../../src/modules/visible-loop';
import { timer } from './timer';
import { boardCabinetHtml, paintBoard, pickStream, scoreboard } from './scoreboard';

/** What the bridge can show. */
type Graphic = 'counter' | 'clock' | 'scoreboard';
/** The key in the browser's storage of the bridge's pick. Why: the pick stays after a reload. */
const STORAGE_KEY = 'wbs-obs-graphic';
/** The columns of the dot screen of COUNTER and CLOCK. */
const COLUMNS = 12;

/** Reads the stored pick: { graphic, channel }. */
function storedPick(): { graphic: Graphic; channel: number } {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    return { graphic: ['counter', 'clock', 'scoreboard'].includes(stored.graphic) ? stored.graphic : 'scoreboard', channel: stored.channel === 1 ? 1 : 0 };
  } catch { return { graphic: 'scoreboard', channel: 0 }; }
}

/** Gives the time of day as hours:minutes:seconds. */
const timeOfDay = (): string => new Date().toLocaleTimeString('en-GB', { hour12: false });

/** The M830S OBS GRAPHIC bridge: draws itself into `element` (a bay of its own) and keeps its graphic live. */
export class ObsGraphicBridge {
  private pick = storedPick();
  private shown = '';
  constructor(private element: HTMLElement) {}

  /** Draws the module, wires its keys and starts the clients it needs. Why: ObsView calls it once. */
  build(): this {
    this.render();
    timer.watch(this.element);
    scoreboard.watch(this.element);
    scoreboard.onChange(() => { if (this.pick.graphic === 'scoreboard') paintBoard(this.element); });
    this.element.addEventListener('click', (clickEvent) => {
      const target = clickEvent.target as HTMLElement;
      const keyElement = target.closest<HTMLElement>('[data-og-key]');
      if (keyElement) {
        const value = keyElement.dataset.ogKey!;
        if (value === 'A' || value === 'B') this.pick.channel = value === 'B' ? 1 : 0;
        else this.pick.graphic = value as Graphic;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.pick));
        this.render();
        return;
      }
      const part = target.closest<HTMLElement>('[data-sb-part]');
      if (part) pickStream(part, part.dataset.sbPart!);
    });
    // COUNTER and CLOCK move each frame; draw the screen again only when its text changed
    shownFrames(this.element, () => this.paint());
    return this;
  }

  /** Draws the module for the pick. */
  private render(): void {
    const { graphic, channel } = this.pick;
    const key = (value: string, label: string, lit: boolean, title: string) =>
      `<button type="button" class="sb-key og-key${lit ? ' sb-lit' : ''}" data-og-key="${value}" aria-pressed="${lit}" title="${title}">${label}</button>`;
    const picture = graphic === 'scoreboard' ? boardCabinetHtml() : '<div class="og-screen" data-og-screen></div>';
    this.element.innerHTML = `<section class="wbs-mod sb-mod og-mod og-${graphic}" data-rack-units="4" style="--rack-units:4" data-card="OBS Graphic" aria-label="M830S OBS graphic" title="M830S: one graphic of the TIMING rack, for OBS">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M830S</span></div>
      <div class="og-keys">
        ${key('counter', 'COUNTER', graphic === 'counter', 'The count of a TIMER')}${key('clock', 'CLOCK', graphic === 'clock', 'The time of day')}${key('scoreboard', 'SCOREBOARD', graphic === 'scoreboard', 'The arena scoreboard, each part from its stream')}
        ${graphic === 'counter' ? `<span class="og-channels">${key('A', 'A', channel === 0, 'Timer A')}${key('B', 'B', channel === 1, 'Timer B')}</span>` : ''}
      </div>
      <div class="og-picture">${picture}</div>
      <div class="wbs-mod-does">OBS GRAPHIC</div>
    </section>`;
    this.shown = '';
    this.paint();
  }

  /** Draws the picture of COUNTER or CLOCK (the SCOREBOARD draws on each reply of the Tap). */
  private paint(): void {
    const { graphic, channel } = this.pick;
    if (graphic === 'scoreboard') { paintBoard(this.element); return; }
    const text = graphic === 'clock' ? timeOfDay() : timer.online ? timer.display(channel) : 'NO TAP';
    if (text === this.shown) return;
    this.shown = text;
    const screen = this.element.querySelector<HTMLElement>('[data-og-screen]');
    if (screen) { screen.innerHTML = dotNameSvg(text, COLUMNS, 'red', 'right'); screen.title = text; }
  }
}
