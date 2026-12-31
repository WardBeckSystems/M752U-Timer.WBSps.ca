/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The bridges in the OBS (Open Broadcaster Software) bucket to the graphics of the TIMING rack, a module each (user,
 * 2026-12-21: "each could be a module... lots of space"; before, one M830S with a picker):
 *
 *   M830T  OBS COUNTER     the counts of timer A and timer B, as the TIMER rack shows them
 *   M830K  OBS CLOCK       the time of day, hours:minutes:seconds, then the PERIOD, each score and its penalties below it, each an element of its own
 *   M830S  OBS SCOREBOARD  the arena board, each part from the stream it takes (scoreboard.ts)
 *
 * They draw what the main tab draws, from the same clients (timer.ts, scoreboard.ts), so the two never disagree.
 * Used by: Ward-Beck-OBS-Plugin/web/index.ts (ObsView).
 */

import './scoreboard.css';
import { dotNameSvg } from '../../src/views/xtm/lib/dot-name';
import { shownFrames } from '../../src/modules/visible-loop';
import { setSign } from '../../src/modules/module-behaviour';
import { timer } from './timer';
import { boardCabinetHtml, paintBoard, PART_NAMES, pickStream, scoreboard } from './scoreboard';

/** The columns of the dot screens of the COUNTER and the CLOCK. */
const COLUMNS = 12;

/** The parts of the board that the CLOCK carries as elements (user, 2026-12-24: "the penalty number and period numbers can be with it as elements"). */
const ELEMENT_PARTS = ['period', 'home', 'home-penalty-1', 'home-penalty-2', 'visitor', 'visitor-penalty-1', 'visitor-penalty-2'];

/** Gives the time of day as hours:minutes:seconds. */
const timeOfDay = (): string => new Date().toLocaleTimeString('en-GB', { hour12: false });

/** Gives one of the modules: its model, its width in modules, its name (also its card) and its picture. */
const graphicModule = (model: string, units: number, kind: string, name: string, picture: string, title: string): string =>
  `<section class="wbs-mod sb-mod og-mod og-${kind}" data-rack-units="${units}" style="--rack-units:${units}" data-card="${name}" aria-label="${model} ${name}" title="${model}: ${title}">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>
      <div class="og-picture">${picture}</div>
      <div class="wbs-mod-does">${name.toUpperCase()}</div>
    </section>`;

/** A dot screen of the COUNTER or the CLOCK, with the word over it. */
const screenHtml = (source: string, label: string): string => `<div class="og-label">${label}</div><div class="og-screen dm-window" data-og-screen="${source}"></div>`;

/** A dot screen of one part of the board; a touch picks its stream, as on the SCOREBOARD. */
const elementHtml = (part: string): string => `<div class="og-element" data-sb-part="${part}" role="button" tabindex="0" title="${PART_NAMES[part]}: touch to pick the stream it takes">${screenHtml(part, PART_NAMES[part]!)}</div>`;

/** Gives what the screen of `part` shows: its value, with the player number before a penalty's time; dashes with no stream. */
function partText(part: string): string {
  const heard = scoreboard.state.heard[part];
  if (!heard?.fresh) return '--';
  if (!part.includes('penalty')) return heard.value;
  return heard.on ? `${heard.player} ${heard.value}` : '';
}

/** The OBS graphic modules: draws them into `element` (a bay of its own) and keeps them live. */
export class ObsGraphicBridge {
  constructor(private element: HTMLElement) {}

  /** Draws the modules and starts the clients they need. Why: ObsView calls it once. */
  build(): this {
    this.element.innerHTML = graphicModule('M830T', 3, 'counter', 'OBS Counter', screenHtml('0', 'TIMER A') + screenHtml('1', 'TIMER B'), 'the counts of timer A and timer B, for OBS')
      + graphicModule('M830K', 3, 'clock', 'OBS Clock', screenHtml('clock', 'TIME OF DAY') + ELEMENT_PARTS.map(elementHtml).join(''), 'the time of day, the period, the scores and the penalties, for OBS')
      + graphicModule('M830S', 4, 'scoreboard', 'OBS Scoreboard', boardCabinetHtml(), 'the arena scoreboard, each part from its stream, for OBS');
    timer.watch(this.element);
    scoreboard.watch(this.element);
    scoreboard.onChange(() => paintBoard(this.element));
    this.element.addEventListener('click', (clickEvent) => {
      const part = (clickEvent.target as HTMLElement).closest<HTMLElement>('[data-sb-part]');
      if (part) pickStream(part, part.dataset.sbPart!);
    });
    paintBoard(this.element);
    this.paint();
    // the counts and the clock move each frame; a screen draws again only when its text changed
    shownFrames(this.element, () => this.paint());
    return this;
  }

  /** Draws the dot screens of the COUNTER and the CLOCK (the SCOREBOARD draws on each reply of the Tap). */
  private paint(): void {
    this.element.querySelectorAll<HTMLElement>('[data-og-screen]').forEach((screen) => {
      const source = screen.dataset.ogScreen!;
      if (ELEMENT_PARTS.includes(source)) {
        const heard = scoreboard.state.heard[source];
        // a part that was heard and went quiet is offline: its window inverts (XTM (Ward-Beck XTM console) #428). Never heard is plain.
        setSign(screen, heard && !heard.fresh ? 'offline' : 'plain');
      }
      const text = source === 'clock' ? timeOfDay() : ELEMENT_PARTS.includes(source) ? partText(source) : timer.online ? timer.display(Number(source)) : 'NO TAP';
      // not the title: a new screen and a blank value both have an empty title, and the blank cells must be drawn
      if (screen.dataset.ogText === text) return;
      screen.dataset.ogText = text;
      screen.title = text;
      screen.innerHTML = dotNameSvg(text, COLUMNS, 'red', 'right');
    });
  }
}
