/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SPORT PROFILES: one entry for each sport that has a place (Placements.WBSps.ca/Places), 90 in all. Each says how
 * its game is kept: its architecture (which controller and board it gets), its periods and clock, who is on its sheet,
 * its eight keys and the game events it can trigger on (docs/SPORTS-PLAN.md sections 3 and 5).
 *
 * Why one table: the SPORTS group makes every game rack from it; no sport has a rack drawn by hand. The keys come from
 * the booth-console prototype (user, 2026-12-21); no maker's or league's name is used ("dont use the brands").
 */

/** How a game is kept: one controller and one board for each. */
export type Architecture = 'rally' | 'clock' | 'bout' | 'timing' | 'judged' | 'ends' | 'quiz' | 'talk';
/** The seven columns of the sports, as the booth console lists them. */
export type Category = 'INDOOR' | 'FIELDS' | 'WATER' | 'STREET' | 'MOUNTAIN' | 'MOTORSPORT' | 'HISTORIC' | 'SHOWS';
/** The venues a game can be made in (the PLACEMENT group's venues, src/app/lower-unit-switcher.ts VENUES). */
export const VENUES = ['stage', 'arena', 'stadium', 'studio', 'gathering', 'audience', 'concerthall', 'openfield'] as const;
/** One venue. */
export type Venue = (typeof VENUES)[number];

/** Who is on a sport's sheet: its two sides (or its field of entrants), their roles, their places, the officials. */
export interface SheetShape {
  /** The two sides' default names ('HOME', 'VISITOR'); one side for a field of entrants (a race, a judged event). */
  sides: string[];
  /** The roles a person can have ('PLAYER', 'GOALIE', 'SKIP' …), the first the usual one. */
  roles: string[];
  /** How many of a side are in play at once (6 on the ice); 0 for a field of entrants. */
  inPlay: number;
  /** How many a side brings (20 dressed); the sheet starts with this many rows. */
  dressed: number;
  /** The words for where a person is: in play, waiting, out ('ON ICE', 'BENCH', 'BOX'). */
  places: [string, string, string];
  /** The officials, each a person on the sheet with a microphone. */
  officials: string[];
  /** The tallies kept for each person ('GOALS', 'ASSISTS' …), the first the one a scoring key gives. */
  tallies: string[];
}

/** One sport. */
export interface SportProfile {
  /** The place's id, as its folder (Placements.WBSps.ca/Places/HOCKEY), lower case. */
  id: string;
  /** Its name on the keys and tapes. */
  name: string;
  category: Category;
  architecture: Architecture;
  /** What a period is called ('PERIOD', 'QUARTER', 'SET', 'ROUND', 'LAP', 'END', 'HOLE', 'ROUTINE'). */
  periodName: string;
  /** How many periods a game has (0: as many as it takes). */
  periodCount: number;
  /** The game clock's length in seconds (0: no game clock, or it counts up). */
  clockSeconds: number;
  /** Whether the game clock counts down or up. */
  clockDirection: 'down' | 'up';
  /** The shot or play clock's presets in seconds (empty: none). */
  shotClockPresets: number[];
  /** The scoring keys a side gets (+1, +2, +3 …). */
  scoreKeys: number[];
  /** The penalty times this sport uses, in seconds (empty: no timed penalties). */
  penaltyPresets: number[];
  sheet: SheetShape;
  /** The eight keys of the sport's bank (S758). */
  bank: string[];
  /** Those of the eight that change what cannot be undone: the programme lock (`PGM LOCK`) guards them. */
  destructive: string[];
  /** The game events this sport can trigger on. */
  triggers: string[];
}

/** The sheet of a two-side team sport. */
const teamSheet = (roles: string[], inPlay: number, dressed: number, places: [string, string, string], officials: string[], tallies: string[]): SheetShape =>
  ({ sides: ['HOME', 'VISITOR'], roles, inPlay, dressed, places, officials, tallies });
/** The sheet of a duel: two sides of one (or two, in doubles). */
const duelSheet = (sides: string[], roles: string[], officials: string[], tallies: string[]): SheetShape =>
  ({ sides, roles, inPlay: 1, dressed: 1, places: ['ON', 'WAITING', 'OUT'], officials, tallies });
/** The sheet of a field of entrants: one list in start order. */
const fieldSheet = (role: string, entrants: number, officials: string[], tallies: string[]): SheetShape =>
  ({ sides: ['FIELD'], roles: [role], inPlay: 0, dressed: entrants, places: ['RUNNING', 'WAITING', 'OUT'], officials, tallies });

/** What an architecture gives a sport unless the sport says otherwise. */
const ARCHITECTURE_DEFAULTS: Record<Architecture, Omit<SportProfile, 'id' | 'name' | 'category' | 'architecture' | 'bank' | 'destructive'>> = {
  rally: {
    periodName: 'SET', periodCount: 5, clockSeconds: 0, clockDirection: 'up', shotClockPresets: [], scoreKeys: [1], penaltyPresets: [],
    sheet: duelSheet(['HOME', 'AWAY'], ['PLAYER'], ['UMPIRE', 'LINE JUDGE'], ['POINTS', 'ACES', 'ERRORS']),
    triggers: ['point', 'set-won', 'match-won', 'challenge'],
  },
  clock: {
    periodName: 'PERIOD', periodCount: 4, clockSeconds: 12 * 60, clockDirection: 'down', shotClockPresets: [], scoreKeys: [1], penaltyPresets: [120, 300],
    sheet: teamSheet(['PLAYER', 'CAPTAIN', 'COACH'], 7, 14, ['ON FIELD', 'BENCH', 'OUT'], ['REFEREE 1', 'REFEREE 2'], ['GOALS', 'ASSISTS', 'SHOTS', 'FOULS']),
    triggers: ['goal', 'penalty', 'period-end', 'timeout', 'game-end'],
  },
  bout: {
    periodName: 'ROUND', periodCount: 3, clockSeconds: 3 * 60, clockDirection: 'down', shotClockPresets: [], scoreKeys: [1, 2, 3], penaltyPresets: [],
    sheet: duelSheet(['RED', 'BLUE'], ['ATHLETE', 'COACH', 'SECOND'], ['REFEREE', 'JUDGE 1', 'JUDGE 2', 'JUDGE 3'], ['POINTS', 'WARNINGS']),
    triggers: ['score', 'warning', 'round-end', 'medical', 'bout-won'],
  },
  timing: {
    periodName: 'LAP', periodCount: 0, clockSeconds: 0, clockDirection: 'up', shotClockPresets: [], scoreKeys: [], penaltyPresets: [],
    sheet: fieldSheet('ENTRANT', 8, ['STARTER', 'RACE CONTROL'], ['LAPS', 'PENALTY SECONDS', 'BEST LAP']),
    triggers: ['start', 'lap', 'false-start', 'flag', 'finish'],
  },
  judged: {
    periodName: 'ROUTINE', periodCount: 0, clockSeconds: 0, clockDirection: 'up', shotClockPresets: [], scoreKeys: [], penaltyPresets: [],
    sheet: fieldSheet('ATHLETE', 8, ['JUDGE 1', 'JUDGE 2', 'JUDGE 3', 'JUDGE 4', 'JUDGE 5', 'REFEREE'], ['SCORE', 'BEST', 'DEDUCTIONS']),
    triggers: ['routine-start', 'score-committed', 'new-leader', 'lights'],
  },
  ends: {
    periodName: 'END', periodCount: 10, clockSeconds: 0, clockDirection: 'up', shotClockPresets: [], scoreKeys: [1, 2, 3, 4, 5, 6, 7, 8], penaltyPresets: [],
    sheet: duelSheet(['RED', 'YELLOW'], ['LEAD', 'SECOND', 'THIRD', 'SKIP', 'ALTERNATE'], ['UMPIRE', 'TIMER'], ['POINTS', 'ENDS WON']),
    triggers: ['end-scored', 'blank-end', 'timeout', 'game-end'],
  },
  // the question-and-answer game show (user, 2026-12-21: "add a game show", "add qa game show", "8th as well"): a round
  // clock with yellow and red points, eight podiums, the first to buzz locks the others out and freezes the clock
  quiz: {
    periodName: 'ROUND', periodCount: 0, clockSeconds: 60, clockDirection: 'down', shotClockPresets: [], scoreKeys: [100, 200, 500], penaltyPresets: [],
    sheet: { sides: ['CONTESTANTS'], roles: ['CONTESTANT', 'TEAM CAPTAIN'], inPlay: 0, dressed: 8, places: ['AT PODIUM', 'WAITING', 'OUT'], officials: ['HOST', 'JUDGE', 'SCOREKEEPER'], tallies: ['POINTS', 'RIGHT', 'WRONG'] },
    triggers: ['buzz', 'right', 'wrong', 'times-up', 'round-end', 'winner'],
  },
  // a show with no score (user, 2026-12-25: "i want talk show call in show i want interview I want entertainment show. comedy
  // show"): a segment clock and who is on the set
  talk: {
    periodName: 'SEGMENT', periodCount: 0, clockSeconds: 8 * 60, clockDirection: 'down', shotClockPresets: [], scoreKeys: [], penaltyPresets: [],
    sheet: { sides: ['ON SET'], roles: ['GUEST', 'HOST', 'CO-HOST', 'PERFORMER', 'CALLER'], inPlay: 0, dressed: 8, places: ['ON SET', 'GREEN ROOM', 'GONE'], officials: ['HOST', 'PRODUCER', 'FLOOR DIRECTOR'], tallies: ['SEGMENTS'] },
    triggers: ['show-open', 'segment-start', 'applause', 'break', 'show-end'],
  },
};

/** One row of the table: place id, name, category, architecture, the eight keys, the guarded ones, and what it changes. */
type Row = [string, string, Category, Architecture, string[], string[], Partial<Omit<SportProfile, 'id' | 'name' | 'category' | 'architecture' | 'bank' | 'destructive'>>?];

/** Every sport with a place. */
const ROWS: Row[] = [
  // ── SHOWS: not a place of Placements.WBSps.ca; a studio's (or any venue's) game show
  ['gameshow', 'GAME SHOW', 'SHOWS', 'quiz', ['BUZZER', 'RIGHT', 'WRONG', '+10 S', 'FREEZE', 'LOCKOUT', 'ROUND +1', 'CLR SCORES'], ['CLR SCORES']],
  ['quizbowl', 'QUIZ BOWL', 'SHOWS', 'quiz', ['BUZZER', 'RIGHT', 'WRONG', '+10 S', 'FREEZE', 'LOCKOUT', 'ROUND +1', 'CLR SCORES'], ['CLR SCORES'], {
    clockSeconds: 10, scoreKeys: [10, 20, 30], sheet: { sides: ['TEAMS'], roles: ['PLAYER', 'CAPTAIN'], inPlay: 0, dressed: 8, places: ['AT PODIUM', 'WAITING', 'OUT'], officials: ['MODERATOR', 'JUDGE', 'SCOREKEEPER'], tallies: ['POINTS', 'RIGHT', 'WRONG'] } }],
  ['talkshow', 'TALK SHOW', 'SHOWS', 'talk', ['OPEN', 'GUEST IN', 'APPLAUSE', 'BREAK', 'BACK', 'STAND BY', 'WRAP', 'CLOSE'], []],
  ['callinshow', 'CALL-IN SHOW', 'SHOWS', 'talk', ['OPEN', 'CALL 1', 'CALL 2', 'CALL 3', 'DUMP', 'BREAK', 'WRAP', 'CLOSE'], [], { sheet: { sides: ['ON THE LINE'], roles: ['CALLER', 'HOST', 'GUEST'], inPlay: 0, dressed: 8, places: ['ON AIR', 'HOLDING', 'DROPPED'], officials: ['HOST', 'CALL SCREENER', 'PRODUCER'], tallies: ['CALLS'] } }],
  ['interview', 'INTERVIEW', 'SHOWS', 'talk', ['ROLL', 'QUESTION', 'FOLLOW UP', 'CUTAWAY', 'MARK', 'STAND BY', 'WRAP', 'CUT'], [], { periodName: 'PART', clockSeconds: 12 * 60 }],
  ['entertainment', 'ENTERTAINMENT SHOW', 'SHOWS', 'talk', ['OPEN', 'ACT IN', 'APPLAUSE', 'STING', 'PACKAGE', 'BREAK', 'WRAP', 'CLOSE'], []],
  ['comedy', 'COMEDY SHOW', 'SHOWS', 'talk', ['OPEN', 'SET IN', 'LAUGH', 'APPLAUSE', 'RIMSHOT', 'BLEEP', 'LIGHT', 'CLOSE'], [], { periodName: 'SET', clockSeconds: 5 * 60 }],
  // ── INDOOR
  ['pingpong', 'PING PONG', 'INDOOR', 'rally', ['PT H+1', 'PT A+1', 'SERVE<>', 'EXPEDITE', 'DEUCE', 'LET', 'SET +1', 'CLR SET'], ['CLR SET'], { periodName: 'GAME', periodCount: 7 }],
  ['hockey', 'HOCKEY', 'INDOOR', 'clock', ['GOAL OFF', 'SHOTS', 'PEN H', 'PEN V', 'INT TIMER', 'CLR PEN', 'PER +1', 'HORN'], ['GOAL OFF', 'CLR PEN'], {
    periodCount: 3, clockSeconds: 20 * 60, penaltyPresets: [120, 240, 300, 600],
    sheet: teamSheet(['PLAYER', 'GOALIE', 'CAPTAIN', 'COACH'], 6, 20, ['ON ICE', 'BENCH', 'BOX'], ['REFEREE 1', 'REFEREE 2', 'LINESMAN 1', 'LINESMAN 2'], ['GOALS', 'ASSISTS', 'SHOTS', 'PENALTY MINUTES']),
    triggers: ['goal', 'penalty', 'power-play', 'period-end', 'game-end'] }],
  ['boxing', 'BOXING', 'INDOOR', 'bout', ['RND +1', 'REST 60', 'KNOCKDN', '8-COUNT', 'WARN R', 'WARN B', 'CORNER', 'STOP BT'], ['STOP BT'], { periodCount: 12, scoreKeys: [] }],
  ['badminton', 'BADMINTON', 'INDOOR', 'rally', ['PT H+1', 'PT A+1', 'SERVE<>', 'COURT<>', 'FAULT', 'LET', 'SET +1', 'CLR SET'], ['CLR SET'], { periodName: 'GAME', periodCount: 3 }],
  ['basketball', 'BASKETBALL', 'INDOOR', 'clock', ['SHOT 24', 'SHOT 14', 'FOUL H', 'FOUL V', 'POSS<>', 'BONUS', 'SUB IN', 'T.O.STP'], [], {
    periodName: 'QUARTER', clockSeconds: 12 * 60, shotClockPresets: [24, 14], scoreKeys: [1, 2, 3], penaltyPresets: [],
    sheet: teamSheet(['PLAYER', 'CAPTAIN', 'COACH'], 5, 12, ['ON COURT', 'BENCH', 'FOULED OUT'], ['REFEREE 1', 'REFEREE 2', 'REFEREE 3'], ['POINTS', 'REBOUNDS', 'ASSISTS', 'FOULS']),
    triggers: ['basket', 'three-pointer', 'foul', 'timeout', 'shot-clock-violation', 'period-end'] }],
  ['handball', 'HANDBALL', 'INDOOR', 'clock', ['GOAL H', 'GOAL V', '2MIN H', '2MIN V', '7M PEN', 'TIMEOUT', 'POSS<>', 'CLR PEN'], ['CLR PEN'], { periodName: 'HALF', periodCount: 2, clockSeconds: 30 * 60, penaltyPresets: [120] }],
  ['volleyball', 'VOLLEYBALL', 'INDOOR', 'rally', ['PT H+1', 'PT A+1', 'SET W H', 'SET W A', 'KILL', 'DIG', 'TOL/MED', 'SUB IN'], [], {
    sheet: teamSheet(['PLAYER', 'LIBERO', 'CAPTAIN', 'COACH'], 6, 14, ['ON COURT', 'BENCH', 'OUT'], ['FIRST REFEREE', 'SECOND REFEREE'], ['POINTS', 'KILLS', 'BLOCKS', 'ACES']) }],
  ['fencing', 'FENCING', 'INDOOR', 'bout', ['HIT L', 'HIT R', 'PRIO<>', 'YEL CRD', 'RED CRD', '1MIN SD', 'B.PASS', 'RST BOUT'], ['RST BOUT'], { scoreKeys: [1], sheet: duelSheet(['LEFT', 'RIGHT'], ['FENCER', 'COACH'], ['REFEREE', 'VIDEO REFEREE'], ['TOUCHES', 'CARDS']) }],
  ['judo', 'JUDO', 'INDOOR', 'bout', ['IPPON', 'WAZA-ARI', 'OSAEKOMI', 'SHIDO W', 'SHIDO B', 'GOLD SC', 'MATE', 'RST 0'], ['RST 0'], { periodCount: 1, clockSeconds: 4 * 60, scoreKeys: [1, 10], sheet: duelSheet(['WHITE', 'BLUE'], ['JUDOKA', 'COACH'], ['REFEREE', 'JUDGE 1', 'JUDGE 2'], ['SCORES', 'SHIDO']) }],
  ['taekwondo', 'TAEKWONDO', 'INDOOR', 'bout', ['PUNCH', 'BODY 2', 'HEAD 3', 'TURN +1', 'GAM-JEOM', 'RND +1', 'PT GAP', 'DQ/FAULT'], ['DQ/FAULT'], { clockSeconds: 2 * 60, scoreKeys: [1, 2, 3, 4, 5] }],
  ['wrestling', 'WRESTLING', 'INDOOR', 'bout', ['WT CLS', 'TA TMR', 'PTS +1', 'PTS +3', 'INJURY', 'BLOOD', 'RECOV', 'CLR MAT'], ['CLR MAT'], { periodCount: 2, scoreKeys: [1, 2, 4, 5] }],
  ['gymnastics', 'GYMNASTICS', 'INDOOR', 'judged', ['D-SCORE', 'E-SCORE', 'PENALTY', 'APPARAT', 'INQ/VAR', 'COMMIT', 'WAIT', 'RST 0'], ['RST 0']],
  ['weightlift', 'WEIGHTLIFTING', 'INDOOR', 'judged', ['ATT +1', 'KG SET', 'CLK 1M', 'CLK 2M', 'GOOD', 'NO LIFT', 'JURY', 'RST 0'], ['RST 0'], { periodName: 'ATTEMPT', periodCount: 6, clockSeconds: 60, clockDirection: 'down' }],
  ['squash', 'SQUASH', 'INDOOR', 'rally', ['PT H+1', 'PT A+1', 'SERVE<>', 'STROKE', 'NO LET', 'YES LET', 'GAME +1', 'CLR'], ['CLR'], { periodName: 'GAME' }],
  ['skating', 'FIGURE SKATING', 'INDOOR', 'judged', ['TES +', 'PCS +', 'DEDUCT', 'FALL -1', 'ELEMENT', 'WARMUP', 'COMMIT', 'RST 0'], ['RST 0'], { clockSeconds: 4 * 60, clockDirection: 'down' }],
  ['speedskate', 'SPEED SKATING', 'INDOOR', 'timing', ['START', 'LAP/SPL', 'FALSE ST', 'LANE<>', 'PHOTO', 'PENALTY', 'SYNC', 'RST 0'], ['RST 0']],
  ['curling', 'CURLING', 'INDOOR', 'ends', ['ROCK H', 'ROCK A', 'END +1', 'HAMMER', 'CLK H', 'CLK A', 'MEASURE', 'CLR END'], ['CLR END'], { clockSeconds: 38 * 60, clockDirection: 'down' }],
  ['velodrome', 'TRACK CYCLING', 'INDOOR', 'timing', ['START', 'LAP -1', 'BELL', 'SPLIT', 'REL', 'SPRINT', 'RELEG', 'RST 0'], ['RST 0']],
  // ── FIELDS
  ['tennis', 'TENNIS', 'FIELDS', 'rally', ['PT H+', 'PT A+', 'SERVE<>', 'TIEBRK', 'SET EDT', 'CRT SEL', 'NO-AD', 'CLR SET'], ['CLR SET'], { periodCount: 5, sheet: duelSheet(['PLAYER 1', 'PLAYER 2'], ['PLAYER', 'PARTNER'], ['CHAIR UMPIRE', 'LINE JUDGE 1', 'LINE JUDGE 2'], ['POINTS', 'ACES', 'DOUBLE FAULTS', 'WINNERS']) }],
  ['athletics', 'ATHLETICS', 'FIELDS', 'timing', ['GUN ARM', 'PHOTO', 'WIND+', 'LAP/SPL', 'FALSE ST', 'ATTEMPT', 'SYNC', 'RST 0'], ['RST 0']],
  ['football', 'FOOTBALL', 'FIELDS', 'clock', ['1ST&10', 'DN +1', 'TO GO', 'BALL ON', 'TOL H', 'TOL V', 'POSS<>', 'TMR RST'], ['TMR RST'], {
    periodName: 'QUARTER', clockSeconds: 15 * 60, shotClockPresets: [40, 25], scoreKeys: [1, 2, 3, 6], penaltyPresets: [],
    sheet: teamSheet(['PLAYER', 'QUARTERBACK', 'KICKER', 'CAPTAIN', 'COACH'], 11, 46, ['ON FIELD', 'SIDELINE', 'OUT'], ['REFEREE', 'UMPIRE', 'LINE JUDGE', 'BACK JUDGE'], ['POINTS', 'TOUCHDOWNS', 'YARDS', 'TACKLES']),
    triggers: ['touchdown', 'field-goal', 'safety', 'turnover', 'timeout', 'period-end'] }],
  // soccer: two halves counting up, shots and shots on goal, corner kicks, saves, cards (the clock desk)
  ['soccer', 'SOCCER', 'FIELDS', 'clock', ['GOAL H', 'GOAL V', 'SHOT H', 'SHOT V', 'CORNER H', 'CORNER V', 'CARD', 'HALF +1'], [], {
    periodName: 'HALF', periodCount: 2, clockSeconds: 45 * 60, clockDirection: 'up', scoreKeys: [1], penaltyPresets: [],
    sheet: teamSheet(['PLAYER', 'GOALKEEPER', 'CAPTAIN', 'COACH'], 11, 18, ['ON FIELD', 'BENCH', 'OFF'], ['REFEREE', 'ASSISTANT REFEREE 1', 'ASSISTANT REFEREE 2', 'FOURTH OFFICIAL'], ['GOALS', 'ASSISTS', 'SHOTS', 'CARDS']),
    triggers: ['goal', 'card', 'corner', 'half-end', 'game-end'] }],
  ['fieldhockey', 'FIELD HOCKEY', 'FIELDS', 'clock', ['PCORN', 'GREEN', 'YELLOW', 'RED CRD', 'QTR +1', 'SOG +1', 'T.O.', 'CLR PEN'], ['CLR PEN'], { periodName: 'QUARTER', clockSeconds: 15 * 60, penaltyPresets: [120, 300, 600], sheet: teamSheet(['PLAYER', 'GOALKEEPER', 'CAPTAIN', 'COACH'], 11, 18, ['ON FIELD', 'BENCH', 'SUSPENDED'], ['UMPIRE 1', 'UMPIRE 2'], ['GOALS', 'ASSISTS', 'CORNERS', 'CARDS']) }],
  ['rugby', 'RUGBY SEVENS', 'FIELDS', 'clock', ['TRY +5', 'CONV +2', 'PEN +3', 'DROP +3', 'SIN BIN', 'HALF +1', 'H-TIME', 'CLR'], ['CLR'], { periodName: 'HALF', periodCount: 2, clockSeconds: 7 * 60, scoreKeys: [5, 2, 3], penaltyPresets: [120], sheet: teamSheet(['PLAYER', 'CAPTAIN', 'COACH'], 7, 12, ['ON FIELD', 'BENCH', 'SIN BIN'], ['REFEREE', 'ASSISTANT REFEREE 1', 'ASSISTANT REFEREE 2'], ['POINTS', 'TRIES', 'TACKLES', 'CARDS']) }],
  ['lacrosse', 'LACROSSE', 'FIELDS', 'clock', ['PEN H', 'PEN V', 'ADD PEN', 'SHOT 30', 'FACEOFF', 'CLR PEN', 'QTR +1', 'TMR RST'], ['CLR PEN'], { periodName: 'QUARTER', clockSeconds: 15 * 60, shotClockPresets: [30, 80], penaltyPresets: [30, 60, 120] }],
  ['flagfootball', 'FLAG FOOTBALL', 'FIELDS', 'clock', ['1ST&DN', 'DN +1', 'LINE', 'TOL H', 'TOL V', '2MIN W', 'POSS<>', 'RST 0'], ['RST 0'], { periodName: 'HALF', periodCount: 2, clockSeconds: 20 * 60, scoreKeys: [1, 2, 6], penaltyPresets: [] }],
  ['baseball', 'BASEBALL', 'FIELDS', 'rally', ['BALL', 'STRIKE', 'OUT+1', 'CLR B/S', 'INN ^/v', 'PITCH+1', 'HIT/ERR', 'AT BAT'], ['CLR B/S'], {
    periodName: 'INNING', periodCount: 9, sheet: teamSheet(['PLAYER', 'PITCHER', 'CATCHER', 'MANAGER'], 9, 26, ['ON FIELD', 'DUGOUT', 'OUT'], ['HOME PLATE UMPIRE', 'FIRST BASE UMPIRE', 'SECOND BASE UMPIRE', 'THIRD BASE UMPIRE'], ['RUNS', 'HITS', 'RUNS BATTED IN', 'STRIKEOUTS']),
    triggers: ['run', 'home-run', 'strikeout', 'inning-end', 'game-end'] }],
  // softball: the baseball desk over seven innings (the reference catalog's softball boards count 7 or 8)
  ['softball', 'SOFTBALL', 'FIELDS', 'rally', ['BALL', 'STRIKE', 'OUT+1', 'CLR B/S', 'INN ^/v', 'PITCH+1', 'HIT/ERR', 'AT BAT'], ['CLR B/S'], {
    periodName: 'INNING', periodCount: 7, sheet: teamSheet(['PLAYER', 'PITCHER', 'CATCHER', 'MANAGER'], 9, 20, ['ON FIELD', 'DUGOUT', 'OUT'], ['HOME PLATE UMPIRE', 'FIRST BASE UMPIRE', 'THIRD BASE UMPIRE'], ['RUNS', 'HITS', 'RUNS BATTED IN', 'STRIKEOUTS']),
    triggers: ['run', 'home-run', 'strikeout', 'inning-end', 'game-end'] }],
  ['cricket', 'CRICKET', 'FIELDS', 'rally', ['RUN +1', 'FOUR', 'SIX', 'WICKET', 'OVER +1', 'NO BALL', 'WIDE', 'CLR INN'], ['CLR INN'], {
    periodName: 'INNINGS', periodCount: 2, scoreKeys: [1, 2, 3, 4, 6], sheet: teamSheet(['BATTER', 'BOWLER', 'WICKETKEEPER', 'CAPTAIN'], 11, 12, ['BATTING', 'PAVILION', 'OUT'], ['UMPIRE 1', 'UMPIRE 2', 'THIRD UMPIRE'], ['RUNS', 'BALLS', 'WICKETS', 'CATCHES']),
    triggers: ['four', 'six', 'wicket', 'over-end', 'innings-end'] }],
  ['archery', 'ARCHERY', 'FIELDS', 'ends', ['ARROW', 'X-RING', 'CLK 20S', 'CLK 120', 'END +1', 'SHOOTOFF', 'LINE', 'CLR'], ['CLR'], { periodCount: 5, clockSeconds: 120, clockDirection: 'down', scoreKeys: [10, 9, 8, 7, 6, 5, 1], sheet: duelSheet(['ARCHER 1', 'ARCHER 2'], ['ARCHER', 'COACH'], ['JUDGE', 'DIRECTOR OF SHOOTING'], ['POINTS', 'TENS', 'X']) }],
  ['equestrian', 'EQUESTRIAN', 'FIELDS', 'judged', ['TIME', 'RAIL -4', 'REFUSAL', 'TIMEFLT', 'DRESSG', 'BELL', 'ELIM', 'RST 0'], ['ELIM', 'RST 0'], { sheet: fieldSheet('RIDER', 12, ['JUDGE 1', 'JUDGE 2', 'JUDGE 3', 'TIMEKEEPER'], ['FAULTS', 'TIME', 'SCORE']) }],
  ['pentathlon', 'MODERN PENTATHLON', 'FIELDS', 'timing', ['FENCE', 'SWIM', 'RIDE', 'LASER', 'RUN', 'PENALTY', 'SPLIT', 'RST 0'], ['RST 0']],
  ['shooting', 'SHOOTING', 'FIELDS', 'judged', ['SHOT', '10.9', 'SERIES', 'CLK 50S', 'FINAL', 'MISS', 'PROTEST', 'CLR'], ['CLR'], { clockSeconds: 50, clockDirection: 'down', sheet: fieldSheet('SHOOTER', 8, ['RANGE OFFICER', 'JURY'], ['SCORE', 'SERIES', 'INNER TENS']) }],
  ['golf', 'GOLF', 'FIELDS', 'ends', ['HOLE +1', 'PAR', 'BIRDIE', 'BOGEY', 'EAGLE', 'DROP', 'PLAYOFF', 'CLR RD'], ['CLR RD'], {
    periodName: 'HOLE', periodCount: 18, clockSeconds: 40, clockDirection: 'down', scoreKeys: [],
    sheet: { sides: ['GROUP'], roles: ['GOLFER', 'CADDIE'], inPlay: 4, dressed: 4, places: ['ON COURSE', 'CLUBHOUSE', 'WITHDRAWN'], officials: ['RULES OFFICIAL', 'STARTER'], tallies: ['STROKES', 'TO PAR', 'BIRDIES', 'PUTTS'] },
    triggers: ['birdie', 'eagle', 'hole-in-one', 'new-leader', 'round-end'] }],
  // ── WATER
  ['swimming', 'SWIMMING', 'WATER', 'timing', ['GUN', 'TOUCHPD', 'SPLIT', 'FALSE ST', 'LANE 1-8', 'HEAT +1', 'REACTION', 'RST 0'], ['RST 0'], { periodName: 'HEAT', sheet: fieldSheet('SWIMMER', 8, ['REFEREE', 'STARTER', 'STROKE JUDGE'], ['SPLITS', 'REACTION', 'PLACE']) }],
  ['diving', 'DIVING', 'WATER', 'judged', ['DD SET', 'JUDGE', 'COMMIT', 'WAIT', 'DIVE +1', 'BALK', 'RE-DIVE', 'RST 0'], ['RST 0'], { periodName: 'DIVE', periodCount: 6 }],
  ['waterpolo', 'WATER POLO', 'WATER', 'clock', ['SHOT 30', 'SHOT 20', 'EXCL 20', 'GOAL H', 'GOAL V', 'TIMEOUT', 'QTR +1', 'CLR PEN'], ['CLR PEN'], { periodName: 'QUARTER', clockSeconds: 8 * 60, shotClockPresets: [30, 20], penaltyPresets: [20], sheet: teamSheet(['PLAYER', 'GOALKEEPER', 'CAPTAIN', 'COACH'], 7, 13, ['IN POOL', 'BENCH', 'EXCLUDED'], ['REFEREE 1', 'REFEREE 2', 'GOAL JUDGE 1', 'GOAL JUDGE 2'], ['GOALS', 'ASSISTS', 'EXCLUSIONS', 'STEALS']) }],
  ['artisticswim', 'ARTISTIC SWIMMING', 'WATER', 'judged', ['EXEC', 'ART IMP', 'DIFF', 'BASIS', 'SYNC', 'PENALTY', 'COMMIT', 'RST 0'], ['RST 0']],
  ['rowing', 'ROWING', 'WATER', 'timing', ['START', '500M', '1000M', '1500M', 'FINISH', 'WARN', 'FALSE ST', 'RST 0'], ['RST 0'], { sheet: fieldSheet('CREW', 6, ['UMPIRE', 'STARTER', 'ALIGNER'], ['SPLITS', 'STROKE RATE', 'PLACE']) }],
  ['canoeslalom', 'CANOE SLALOM', 'WATER', 'timing', ['START', 'GATE +2', 'MISS 50', 'SPLIT', 'FINISH', 'RUN 2', 'PROTEST', 'RST 0'], ['RST 0']],
  ['coastalrow', 'COASTAL ROWING', 'WATER', 'timing', ['BEACH', 'WATER', 'TURN', 'BUZZER', 'FINISH', 'FALSE ST', 'LANE<>', 'RST 0'], ['RST 0']],
  ['sailing', 'SAILING', 'WATER', 'timing', ['5MIN', '4MIN', '1MIN', 'START', 'OCS', 'MARK 1', 'PROTEST', 'RST 0'], ['RST 0'], { clockSeconds: 5 * 60, clockDirection: 'down', sheet: fieldSheet('BOAT', 10, ['RACE OFFICER', 'UMPIRE'], ['MARKS', 'PLACE', 'PENALTIES']) }],
  ['openwater', 'OPEN WATER SWIMMING', 'WATER', 'timing', ['START', 'LAP +1', 'FEED', 'YELLOW', 'RED CRD', 'PHOTO', 'FINISH', 'RST 0'], ['RST 0']],
  ['surfing', 'SURFING', 'WATER', 'judged', ['WAVE +1', 'PRIO<>', 'HEAT 30', 'INTERF', 'SCORE', 'COMMIT', 'HORN', 'RST 0'], ['RST 0'], { periodName: 'HEAT', clockSeconds: 30 * 60, clockDirection: 'down', sheet: fieldSheet('SURFER', 4, ['HEAD JUDGE', 'JUDGE 1', 'JUDGE 2', 'JUDGE 3', 'PRIORITY JUDGE'], ['WAVES', 'BEST TWO', 'INTERFERENCES']) }],
  ['triathlon', 'TRIATHLON', 'WATER', 'timing', ['SWIM', 'T1', 'BIKE', 'T2', 'RUN', 'PEN BOX', 'FINISH', 'RST 0'], ['RST 0']],
  ['motorboat', 'MOTORBOAT', 'WATER', 'timing', ['START', 'LAP +1', 'BUOY', 'SPLIT', 'FINISH', 'WARN', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0']],
  ['powerboat', 'POWERBOAT', 'WATER', 'timing', ['START', 'LAP +1', 'BUOY', 'SPLIT', 'PEN +', 'FINISH', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0']],
  ['jetski', 'PERSONAL WATERCRAFT', 'WATER', 'timing', ['START', 'LAP +1', 'BUOY', 'SPLIT', 'PEN +', 'FINISH', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0']],
  // ── STREET
  ['threebythree', 'THREE BY THREE', 'STREET', 'clock', ['SHOT 12', 'PT +1', 'PT +2', 'FOUL H', 'FOUL V', 'CHECK', 'T.O. 30', 'CLR'], ['CLR'], { periodName: 'GAME', periodCount: 1, clockSeconds: 10 * 60, shotClockPresets: [12], scoreKeys: [1, 2], penaltyPresets: [], sheet: teamSheet(['PLAYER'], 3, 4, ['ON COURT', 'BENCH', 'OUT'], ['REFEREE 1', 'REFEREE 2'], ['POINTS', 'FOULS']) }],
  ['beachvolley', 'BEACH VOLLEYBALL', 'STREET', 'rally', ['PT H+1', 'PT A+1', 'SWITCH', 'SIDE-OUT', 'SET +1', 'T.O. 30', 'MED', 'CLR SET'], ['CLR SET'], { periodCount: 3, sheet: duelSheet(['TEAM 1', 'TEAM 2'], ['PLAYER 1', 'PLAYER 2'], ['FIRST REFEREE', 'SECOND REFEREE'], ['POINTS', 'BLOCKS', 'ACES']) }],
  ['bmxfreestyle', 'BMX FREESTYLE', 'STREET', 'judged', ['RUN 60S', 'BEST 2', 'JUDGE', 'TRICK', 'FALL', 'COMMIT', 'HEAT +1', 'RST 0'], ['RST 0'], { clockSeconds: 60, clockDirection: 'down' }],
  ['bmxracing', 'BMX RACING', 'STREET', 'timing', ['CADENCE', 'GATE', 'HILL', 'SPLIT', 'FINISH', 'MOTO +1', 'DQ/FAULT', 'RST 0'], ['DQ/FAULT', 'RST 0']],
  ['breaking', 'BREAKING', 'STREET', 'judged', ['ROUND', 'THROW', 'RED', 'BLUE', 'TIEBRK', 'COMMIT', 'DECID', 'RST 0'], ['RST 0'], { periodName: 'ROUND', periodCount: 3 }],
  ['skateboard', 'SKATEBOARDING', 'STREET', 'judged', ['RUN 45S', 'BEST TK', 'BAIL', 'SCORE', 'COMMIT', 'FINAL', 'RETRY', 'RST 0'], ['RST 0'], { clockSeconds: 45, clockDirection: 'down' }],
  ['climbing', 'SPORT CLIMBING', 'STREET', 'judged', ['CLK 4M', 'ZONE', 'TOP', 'ATT +1', 'HOLD', 'FLASH', 'COMMIT', 'RST 0'], ['RST 0'], { periodName: 'PROBLEM', clockSeconds: 4 * 60, clockDirection: 'down' }],
  ['marathon', 'MARATHON', 'STREET', 'timing', ['GUN', '5K', '10K', 'HALF', '30K', 'SPLIT', 'FINISH', 'RST 0'], ['RST 0'], { sheet: fieldSheet('RUNNER', 12, ['STARTER', 'COURSE REFEREE'], ['SPLITS', 'PLACE']) }],
  ['roadcycling', 'ROAD CYCLING', 'STREET', 'timing', ['START', 'PELOTON', 'KOM', 'SPRINT', 'GAP +', 'PHOTO', 'FINISH', 'RST 0'], ['RST 0']],
  ['mountainbike', 'MOUNTAIN BIKE', 'STREET', 'timing', ['START', 'LAP +1', 'FEED', 'SPLIT', 'GAP', 'DNF', 'FINISH', 'RST 0'], ['RST 0']],
  // ── MOUNTAIN
  ['bobsleigh', 'BOBSLEIGH', 'MOUNTAIN', 'timing', ['START', 'S1', 'S2', 'S3', 'FINISH', 'SPEED', 'RUN 2', 'RST 0'], ['RST 0'], { periodName: 'RUN', periodCount: 4, sheet: fieldSheet('SLED', 10, ['STARTER', 'TIMEKEEPER'], ['RUN TIMES', 'START TIME', 'TOP SPEED']) }],
  ['alpine', 'ALPINE SKIING', 'MOUNTAIN', 'timing', ['GATE', 'S1', 'S2', 'SPLIT', 'FINISH', 'DNF', 'DSQ', 'RST 0'], ['DSQ', 'RST 0'], { periodName: 'RUN', periodCount: 2 }],
  ['crosscountry', 'CROSS-COUNTRY SKIING', 'MOUNTAIN', 'timing', ['START', 'LAP +1', 'SPLIT', 'BONUS', 'PHOTO', 'FINISH', 'RANK', 'RST 0'], ['RST 0']],
  ['biathlon', 'BIATHLON', 'MOUNTAIN', 'timing', ['START', 'PRONE', 'STAND', 'MISS +1', 'PEN LP', 'SPLIT', 'FINISH', 'RST 0'], ['RST 0'], { sheet: fieldSheet('ATHLETE', 10, ['RACE DIRECTOR', 'RANGE OFFICIAL'], ['MISSES', 'PENALTY LOOPS', 'SPLITS']) }],
  ['skimo', 'SKI MOUNTAINEERING', 'MOUNTAIN', 'timing', ['START', 'TRANS', 'SKIN', 'DESCENT', 'SPLIT', 'PEN +10', 'FINISH', 'RST 0'], ['RST 0']],
  ['freestyle', 'FREESTYLE SKIING', 'MOUNTAIN', 'judged', ['AIR', 'TURNS', 'SPEED', 'DD', 'COMMIT', 'DNF', 'RUN +1', 'RST 0'], ['RST 0'], { periodName: 'RUN', periodCount: 3 }],
  ['snowboard', 'SNOWBOARD', 'MOUNTAIN', 'judged', ['RUN', 'SCORE', 'BEST', 'FALL', 'COMMIT', 'GATE', 'FINAL', 'RST 0'], ['RST 0'], { periodName: 'RUN', periodCount: 3 }],
  ['skijump', 'SKI JUMPING', 'MOUNTAIN', 'judged', ['DIST M', 'WIND+-', 'GATE+-', 'STYLE', 'TO BEET', 'COMMIT', 'HOLD', 'RST 0'], ['RST 0'], { periodName: 'JUMP', periodCount: 2 }],
  ['snowcross', 'SNOWCROSS', 'MOUNTAIN', 'timing', ['GATE', 'LAP +1', 'HOLESHT', 'RESTART', 'WHITE', 'FINISH', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0']],
  // ── MOTORSPORT
  ['openwheel', 'OPEN WHEEL', 'MOTORSPORT', 'timing', ['LIGHTS', 'LAP +1', 'S1/S2/S3', 'PIT IN', 'VSC/SC', 'TRACK L', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0'], { sheet: fieldSheet('DRIVER', 20, ['RACE DIRECTOR', 'STEWARD 1', 'STEWARD 2'], ['LAPS', 'PIT STOPS', 'BEST LAP', 'PENALTY SECONDS']) }],
  ['electric', 'ELECTRIC RACING', 'MOTORSPORT', 'timing', ['START', 'ATTACK', 'ENERGY', 'LAP +1', 'FCY', 'PIT', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0']],
  ['endurance', 'ENDURANCE RACING', 'MOTORSPORT', 'timing', ['START', 'STINT', 'DRIVER', 'PIT IN', 'FCY/SC', 'CLASS', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0']],
  ['stockcar', 'STOCK CAR', 'MOTORSPORT', 'timing', ['GREEN', 'CAUTION', 'STAGE', 'PIT RD', 'OVERTM', 'FREEZE', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0']],
  ['speedway', 'SPEEDWAY', 'MOTORSPORT', 'timing', ['TAPES', 'LAP 1-4', 'EXCL', 'RERUN', 'HEAT +1', 'POINTS', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0']],
  ['rally', 'RALLY', 'MOTORSPORT', 'timing', ['TC IN', 'SS START', 'SPLIT', 'FINISH', 'PEN +10', 'RETIRE', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0'], { periodName: 'STAGE' }],
  ['rallycross', 'RALLYCROSS', 'MOTORSPORT', 'timing', ['LIGHTS', 'JOKER', 'LAP +1', 'FALSE ST', 'HEAT', 'WARN', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0']],
  ['hillclimb', 'HILLCLIMB', 'MOTORSPORT', 'timing', ['START', 'S1', 'S2', 'FINISH', 'RECORD', 'RETRY', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0'], { periodName: 'RUN' }],
  ['offroad', 'OFF-ROAD', 'MOTORSPORT', 'timing', ['START', 'CP 1', 'CP 2', 'FINISH', 'WAYPT', 'PEN +', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0'], { periodName: 'STAGE' }],
  ['motoroad', 'MOTORCYCLE ROAD RACING', 'MOTORSPORT', 'timing', ['LIGHTS', 'LAP +1', 'SPLIT', 'LONG LP', 'LIMITS', 'CRASH', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0']],
  ['motocross', 'MOTOCROSS', 'MOTORSPORT', 'timing', ['GATE', '30M+2', 'HOLESHT', 'LAP +1', 'BLUE FL', 'WHITE', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0']],
  ['supercross', 'SUPERCROSS', 'MOTORSPORT', 'timing', ['GATE', '15M+1', 'HOLESHT', 'LAP +1', 'LCQ', 'MAIN', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0']],
  ['trial', 'TRIAL', 'MOTORSPORT', 'judged', ['SEC +1', 'CLEAN 0', 'DAB 1', '2 PTS', 'FIVE', 'CLK 90S', 'COMMIT', 'RST 0'], ['RST 0'], { periodName: 'SECTION', clockSeconds: 90, clockDirection: 'down' }],
  ['dragrace', 'DRAG RACING', 'MOTORSPORT', 'timing', ['STAGE', 'TREE', 'REACTION', '60 FT', '1/4 ET', 'MPH', 'RED LGT', 'RST 0'], ['RST 0'], { periodName: 'ROUND', sheet: fieldSheet('DRIVER', 2, ['STARTER', 'TECHNICAL STEWARD'], ['REACTION', 'ELAPSED TIME', 'SPEED']) }],
  ['karting', 'KARTING', 'MOTORSPORT', 'timing', ['LIGHTS', 'LAP +1', 'SPLIT', 'BUMPER', 'WARN', 'HEAT', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0']],
  ['timeattack', 'TIME ATTACK', 'MOTORSPORT', 'timing', ['OUT LAP', 'HOT LAP', 'S1/S2/S3', 'COOL LP', 'BEST', 'DELTA', 'RED FLAG', 'RST 0'], ['RED FLAG', 'RST 0']],
  ['drifting', 'DRIFTING', 'MOTORSPORT', 'judged', ['RUN', 'LINE', 'ANGLE', 'STYLE', 'ZONE', 'COMMIT', 'OMT', 'RST 0'], ['RST 0'], { periodName: 'RUN', periodCount: 2, sheet: fieldSheet('DRIVER', 16, ['JUDGE 1', 'JUDGE 2', 'JUDGE 3'], ['SCORE', 'BEST RUN']) }],
  // ── HISTORIC
  ['karate', 'KARATE', 'HISTORIC', 'bout', ['YUKO 1', 'WAZA 2', 'IPPON 3', 'SENSHU', 'C1/C2', 'KIKEN', 'HANTEI', 'RST 0'], ['RST 0'], { periodCount: 1, sheet: duelSheet(['AKA', 'AO'], ['KARATEKA', 'COACH'], ['REFEREE', 'JUDGE 1', 'JUDGE 2', 'JUDGE 3', 'JUDGE 4'], ['POINTS', 'WARNINGS']) }],
  ['pelota', 'PELOTA', 'HISTORIC', 'rally', ['PT H+1', 'PT A+1', 'SERVE<>', 'FAULT', 'LET', 'SET +1', 'MATCH', 'CLR'], ['CLR'], { periodName: 'GAME', periodCount: 1 }],
  ['croquet', 'CROQUET', 'HISTORIC', 'ends', ['HOOP +1', 'ROQUET', 'DEAD', 'OUT', 'TIME 75', 'PEG', 'WIN', 'CLR'], ['CLR'], { periodName: 'HOOP', periodCount: 12, scoreKeys: [1], sheet: duelSheet(['BLUE AND BLACK', 'RED AND YELLOW'], ['PLAYER'], ['REFEREE'], ['HOOPS', 'PEG']) }],
  ['jeudepaume', 'REAL TENNIS', 'HISTORIC', 'rally', ['15/30/40', 'CHASE', 'SERVE<>', 'GRILLE', 'DEDANS', 'FAULT', 'SET +1', 'CLR'], ['CLR'], { periodCount: 3 }],
  ['polo', 'POLO', 'HISTORIC', 'clock', ['CHUKKA', 'GOAL H', 'GOAL V', 'FOUL', 'BELL', '30S EX', 'THROW', 'RST 0'], ['RST 0'], { periodName: 'CHUKKA', periodCount: 6, clockSeconds: 7 * 60, penaltyPresets: [], sheet: teamSheet(['PLAYER', 'CAPTAIN'], 4, 4, ['ON FIELD', 'PONY LINES', 'OUT'], ['UMPIRE 1', 'UMPIRE 2', 'REFEREE'], ['GOALS', 'FOULS']) }],
  ['rackets', 'RACKETS', 'HISTORIC', 'rally', ['PT H+1', 'PT A+1', 'HAND IN', 'HAND OT', 'FAULT', 'LET', 'GAME +1', 'CLR'], ['CLR'], { periodName: 'GAME' }],
  ['roque', 'ROQUE', 'HISTORIC', 'ends', ['ARCH +1', 'BOUND', 'FOUL', 'STAKE', 'TURN<>', 'TIME', 'WIN', 'CLR'], ['CLR'], { periodName: 'ARCH', periodCount: 14, scoreKeys: [1], sheet: duelSheet(['PLAYER 1', 'PLAYER 2'], ['PLAYER'], ['REFEREE'], ['ARCHES', 'STAKES']) }],
  ['tugofwar', 'TUG OF WAR', 'HISTORIC', 'clock', ['PULL', 'CAUTION', 'STRIKE', 'CENTER', 'END +1', 'SWAP', 'WIN', 'DQ/FAULT'], ['DQ/FAULT'], { periodName: 'END', periodCount: 3, clockSeconds: 0, clockDirection: 'up', penaltyPresets: [], sheet: teamSheet(['PULLER', 'DRIVER'], 8, 10, ['ON ROPE', 'RESERVE', 'OUT'], ['JUDGE', 'SIDE JUDGE 1', 'SIDE JUDGE 2'], ['PULLS WON', 'CAUTIONS']) }],
];

/** Builds a profile from its row: the architecture's defaults, then the sport's own values. */
const profileOf = ([id, name, category, architecture, bank, destructive, own]: Row): SportProfile =>
  ({ id, name, category, architecture, bank, destructive, ...ARCHITECTURE_DEFAULTS[architecture], ...(own ?? {}) });

/** Where the game clock starts in a period, in milliseconds: its full length counting down; counting up, where the period before ended (soccer: 0:00, then 45:00). */
export const clockStart = (profile: SportProfile, period: number): number =>
  profile.clockSeconds * 1000 * (profile.clockDirection === 'down' ? 1 : Math.max(0, period - 1));
/** True when the score runs through the whole game and a period does not put it at 0 (the runs of baseball, softball and cricket). */
export const keepsScore = (profile: SportProfile): boolean => /^INNINGS?$/.test(profile.periodName);

/** Every sport, by its place id. */
export const SPORTS: Record<string, SportProfile> = Object.fromEntries(ROWS.map((row) => [row[0], profileOf(row)]));
/** The sports in the table's order (by column, then as the booth console lists them). */
export const SPORT_ORDER: string[] = ROWS.map((row) => row[0]);
/** The columns, in order. */
export const CATEGORIES: Category[] = ['SHOWS', 'INDOOR', 'FIELDS', 'WATER', 'STREET', 'MOUNTAIN', 'MOTORSPORT', 'HISTORIC'];
/** The name of each architecture on its controller. */
export const ARCHITECTURE_NAMES: Record<Architecture, string> = {
  rally: 'RALLY DESK', clock: 'GAME DESK', bout: 'BOUT DESK', timing: 'TIMING GATE', judged: 'JUDGES', ends: 'END CARD', quiz: 'QUIZ DESK', talk: 'SHOW DESK',
};
/** The model of each architecture's controller (docs/SPORTS-PLAN.md section 4). */
export const ARCHITECTURE_MODELS: Record<Architecture, string> = {
  clock: 'S752', rally: 'S753', bout: 'S754', timing: 'S755', judged: 'S756', ends: 'S757', quiz: 'S759', talk: 'S772',
};
