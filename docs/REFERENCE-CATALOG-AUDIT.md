# Audit: a scoreboard maker's sports catalog (2025, 92 pages) against the SPORTS racks

Why: user, 2026-12-21: "do an audit of this for sports and their specialty", "propose new issues on this". The catalog
is read for what each sport needs from its board, clock, control and audio. No maker's or league's name or model
number is used in any module (`no brands`); this file keeps only the needs.

## What the catalog covers

| Sport (catalog) | Its specialty (what the board shows or the control does) | Ours (profiles.ts) | Gap |
|---|---|---|---|
| Basketball | team fouls, player + foul, time-outs left, shot clock, possession arrow, end-of-period light strip, score to 199 | `basketball`: shot 24/14, fouls, possession, T.O. | end-of-period strip; score above 99 (the Tap's `HIGHEST_SCORE` is 99) |
| Volleyball | set, aces, kills (per player), digs, blocks | `volleyball`, `beachvolley` | none in the data; the board has no per-player strip |
| Wrestling | weight class, home/guest weight, advantage (riding) time, team score, 10–12 weight-class result table | `wrestling` | advantage time, weight-class result table |
| Aquatics | lane / place / time to 1/100 s, fed by the pool's touch pads | `swimming` (timing) | touch-pad interface (see issues) |
| Hockey | period, SOG, up to 4 player penalty times with jersey numbers, goal lights (goal: red beacons; end of period: green lamp) | `hockey`: penalties, SOG, horn | goal lights; 4 timed penalties on the board (the arena board has 2 a team) |
| Baseball / softball | innings (7, 8, 9, up to 19), ball–strike–out, hits/errors, at bat, pitch count past 99, speed of pitch | `baseball` | softball (7 innings), pitch speed, pitch clock |
| Football | down, to go, ball on, quarter, time-outs left, play (delay-of-game) clock 40/25 | `football` | none |
| Soccer | halves, shots, shots on goal, corner kicks, saves, fouls | none | **soccer is missing** |
| Field hockey | S.O.G., quarters, penalties | `fieldhockey` | none |
| Lacrosse | shot clock, penalties with arrow or circle markers | `lacrosse` | penalty direction markers |
| Track | place / event / heat / lane, time to 1/100 s, wind | `athletics` | wind (see issues) |
| Multisport | one board that changes mode by caption | the S763 (board by architecture) | none |
| Practice | segment timers, locker-room timer, time of day | TIMER racks | segment timer with horn |

## What the catalog does beyond sports

- **Control**: a wired console with radio, handheld remote start/stop + horn, and a phone or tablet app by Bluetooth; anyone can be given access.
- **Software**: scoring and video from one device; smart buttons (a script a button); real-time data fields dragged onto any graphic; one-button live score bug over the video feed.
- **Audio**: indoor systems by gym size (wall single-point, ceiling single-point), outdoor by seats (3 000, 8 000, 25 000), a portable speaker with Bluetooth and XLR; each is picked by the venue and its coverage pattern.
- **Build**: weather-sealed digits, mixed digit colours, electronic captions that change the sport.

## Audio, by venue (the emojis)

The venue keys of the S750 wear emojis (🎭 stage, 🏒 arena, 🏟️ stadium, 🎙️ studio, 👥 gathering, 👏 audience, 🎻 concert hall, 🌾 open field). The sound flow of each game now carries its venue's emoji first, so every router and device list shows where a horn sounds:
`🏒 Ward-Beck Scores HOCKEY (ARENA) SOUND`. (The score stream's SDP name stays plain text.)

## Proposed issues

1. **SOCCER profile** (clock up, two halves, shots, shots on goal, corner kicks, saves, fouls; `clock` architecture, cards as penalties).
2. **SOFTBALL profile** (7 innings) and baseball additions: pitch speed key, pitch count over 99, pitch clock.
3. **Goal lights**: a GOAL lamp output (red) and an END OF PERIOD lamp (green) on the hockey game, as a logic output and as a score-stream field.
4. **Four timed penalties a side** on the hockey board (the arena board holds two) and a direction marker (arrow or circle) on penalties.
5. **Wrestling**: advantage (riding) time and team score; the weight-class result table (10–12 classes, winner and points).
6. **Score above 99** (today the Tap clamps to 99; the catalog scores to 199).
7. **Touch-pad timing interface** for swimming and track: a swim timing system's lane results into the game (lane, place, time to 1/100 s).
8. **Phone / tablet control**: a link that gives one person the controller keys of one game (start, stop, horn, score), with a way to take the access away; the existing member mode is the model.
9. **Score bug**: a one-key lower-third of the game on the OBS bridge (clock, score, period), automatic for every sport.
10. **Real-time data fields**: the game's values (clock, scores, tallies) as named fields a graphic can take from the Tap (the score streams are the source).
11. **Audio by venue**: a PA zone for each venue; the horn and buzzer of each game routed to its venue's zone; the announcer and music on the same zone; ducking of music under the announcer; a level that follows the crowd's noise (the catalog's systems "overcome crowd noise").
12. **Portable speaker input**: a Bluetooth and XLR source as a flow in the venue's zone.
13. **Practice segment timer** with an internal horn, run from the phone control.
14. **Horn at clock zero on the Tap**: today the page plays the horn; the Tap's game clock should sound it itself so that it sounds with no page open.
15. **End-of-period light strip** and **possession arrow** as score-stream fields for basketball, hockey and football.
