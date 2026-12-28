# Block diagrams: Timer.WBSps.ca

Written from `blocks.json` by `tools/block_diagrams.py`; do not edit by hand. Solid lines: audio or data. Dotted lines: side chain or control.

## M752U Up/Down Timers: M752U-A, -B, -L

Read from: [rust/src/engine.rs](rust/src/engine.rs), [rust/src/lib.rs](rust/src/lib.rs), [rust/src/ltc.rs](rust/src/ltc.rs), [rust/src/clock.rs](rust/src/clock.rs), [rust/src/events.rs](rust/src/events.rs), [web/timer.ts](web/timer.ts)

```mermaid
flowchart LR
    M752U__keys[["KEYS AND RUN"]]
    M752U__clock(["MXL CLOCK INPUT"])
    M752U__counter["COUNTERS A AND B"]
    M752U__select{{"COUNT OR INPUT"}}
    M752U__encode(["LTC ENCODERS"])
    M752U__flows(["TIMER LTC FLOWS"])
    M752U__screen(["SCREENS"])
    M752U__events>"TIMER EVENTS"]
    M752U__tallies(["TALLIES"])
    M752U__keys -.-> M752U__counter
    M752U__clock --> M752U__select
    M752U__counter --> M752U__select
    M752U__select --> M752U__encode
    M752U__encode --> M752U__flows
    M752U__select --> M752U__screen
    M752U__counter --> M752U__events
    M752U__events --> M752U__tallies
    M752U__clock -.-> M752U__counter
```

| Block | Role | What it does | Parameters |
|---|---|---|---|
| KEYS AND RUN | control | the face keys and /api/timer; digits, presets (20), add and subtract, backtime, follow | – |
| MXL CLOCK INPUT | generator | TAI (International Atomic Time) at 48 kHz as time of day: A local, B UTC (SHIFT 2 swaps) | – |
| COUNTERS A AND B | processor | counts up or down in samples; at zero takes the next follow count, returns to input or counts over | `timer/a/running` `timer/b/running` |
| COUNT OR INPUT | switch | the count, or the time of day while INPUT is shown | – |
| LTC ENCODERS | generator | SMPTE 12M at 24, 25 or 30 fps, default 30 | – |
| TIMER LTC FLOWS | output | mono wbs-ltc-timer-a and -b, and the pair wbs-ltc-timer-ab (A left, B right) | – |
| SCREENS | output | HH:MM:SS or MM:SS.FF | – |
| TIMER EVENTS | detector | every 100 ms: running, up, warning at 10 s, zero, overtime, seconds | – |
| TALLIES | output | timer/a and timer/b in the Tap | – |

## M752S-C Scoreboard Controllers: M752S-C, -GH, -GV, S751

Read from: [rust/src/scoreboard.rs](rust/src/scoreboard.rs), [rust/src/scoreboard_send.rs](rust/src/scoreboard_send.rs), [web/scoreboard.ts](web/scoreboard.ts)

```mermaid
flowchart LR
    M752S_C__keys[["CONTROLLER KEYS"]]
    M752S_C__game["GAME STATE"]
    M752S_C__records["PART RECORDS"]
    M752S_C__send(["ST 2110-40 SEND"])
    M752S_C__keys -.-> M752S_C__game
    M752S_C__game --> M752S_C__records
    M752S_C__records --> M752S_C__send
```

| Block | Role | What it does | Parameters |
|---|---|---|---|
| CONTROLLER KEYS | control | clock, scores, period, horn and penalties, by /api/scoreboard | – |
| GAME STATE | processor | 20 minute periods; scores 0 to 199, period 0 to 9; penalties run with the game clock; the horn sounds 1.1 s at zero | – |
| PART RECORDS | processor | nine parts, each its own record, 10 a second | – |
| ST 2110-40 SEND | output | RTP (Real-time Transport Protocol) to 239.41.host.1 to 9, ports 5041 up; announced by SAP (Session Announcement Protocol) | – |

## M752S BOARD M752S Arena Scoreboard

Read from: [rust/src/scoreboard_receive.rs](rust/src/scoreboard_receive.rs), [rust/src/scoreboard.rs](rust/src/scoreboard.rs), [web/scoreboard.ts](web/scoreboard.ts)

```mermaid
flowchart LR
    M752S_BOARD__pick{{"STREAM PICKS"}}
    M752S_BOARD__receive(["ST 2110-40 RECEIVE"])
    M752S_BOARD__decode["RECORD DECODE"]
    M752S_BOARD__fresh>"FRESH CHECK"]
    M752S_BOARD__board(["BOARD"])
    M752S_BOARD__pick -.-> M752S_BOARD__receive
    M752S_C__send --> M752S_BOARD__receive
    M752S_BOARD__receive --> M752S_BOARD__decode
    M752S_BOARD__decode --> M752S_BOARD__fresh
    M752S_BOARD__fresh --> M752S_BOARD__board
    M752S_C__send["M752S-C · ST 2110-40 SEND"]:::outside
    classDef outside stroke-dasharray: 4 4
```

| Block | Role | What it does | Parameters |
|---|---|---|---|
| STREAM PICKS | switch | for each of nine parts its own stream, or another announced ancillary data stream | – |
| ST 2110-40 RECEIVE | input | joins each multicast group on every interface | – |
| RECORD DECODE | processor | takes the DID 50 SDID 03 record out of the packet | – |
| FRESH CHECK | detector | a part older than 2 s goes blank | – |
| BOARD | output | the LED digits, in /api/scoreboard | – |

## SPORTS Sports controller and game desks: S750, S751, S752 to S763 (game desks), S772

Read from: [web/sports/view.ts](web/sports/view.ts), [web/sports/game.ts](web/sports/game.ts), [web/sports/outputs.ts](web/sports/outputs.ts), [rust/src/sports_outputs.rs](rust/src/sports_outputs.rs)

```mermaid
flowchart LR
    SPORTS__keys[["DESK KEYS"]]
    SPORTS__game["GAME STATE"]
    SPORTS__post["GAME POST"]
    SPORTS__records["GAME RECORDS"]
    SPORTS__send(["ST 2110-40 SEND"])
    SPORTS__sound(["GAME SOUNDS"])
    SPORTS__flow(["SOUND FLOWS"])
    SPORTS__keys -.-> SPORTS__game
    SPORTS__game --> SPORTS__post
    SPORTS__post --> SPORTS__records
    SPORTS__records --> SPORTS__send
    SPORTS__post --> SPORTS__sound
    SPORTS__sound --> SPORTS__flow
```

| Block | Role | What it does | Parameters |
|---|---|---|---|
| DESK KEYS | control | the sports, show and quiz desks; one handler for the keys | – |
| GAME STATE | processor | one game for each sport at a venue, run and kept in the page | – |
| GAME POST | processor | the page tells the Tap the games and sounds; a game not told for 30 s is removed; at most 64 | – |
| GAME RECORDS | processor | clock, home, visitor, period, possession, goal and period end lights, 10 a second | – |
| ST 2110-40 SEND | output | RTP to 239.42.host.slot, ports 5060 up; announced by SAP | – |
| GAME SOUNDS | generator | horn or buzzer (146.8 and 220 Hz saws), 0.1 to 10 s, or a 0.58 s two-tone chime; level 0.2 | – |
| SOUND FLOWS | output | mono wbs-score-sound-<venue>-<sport>-mono | – |

## S770 Triggers and Video Writer: S770, S771

Read from: [web/sports/game.ts](web/sports/game.ts), [web/sports/faces.ts](web/sports/faces.ts)

```mermaid
flowchart LR
    S770__event(["GAME EVENT"])
    S770__match>"TRIGGER MATCH"]
    S770__fire(["TRIGGER EVENT"])
    S770__preview(["VIDEO PREVIEW"])
    SPORTS__game --> S770__event
    S770__event --> S770__match
    S770__match --> S770__fire
    S770__match --> S770__preview
    S770__event --> S770__preview
    SPORTS__game["SPORTS · GAME STATE"]:::outside
    classDef outside stroke-dasharray: 4 4
```

| Block | Role | What it does | Parameters |
|---|---|---|---|
| GAME EVENT | input | each key that changes the game records an event | – |
| TRIGGER MATCH | detector | only an armed trigger of the same kind fires, for its set seconds | – |
| TRIGGER EVENT | output | the page event wbs-sports-trigger with the OBS (Open Broadcaster Software) scene and graphic | – |
| VIDEO PREVIEW | output | score bug and lower third drawn in the page; the Tap writes no video flow yet | – |

## M752U-S Speaker Timer: M752U-S, -R, -Q, -T

Read from: [web/speaker.ts](web/speaker.ts)

```mermaid
flowchart LR
    M752U_S__keys[["KEYS AND RUNDOWN"]]
    M752U_S__timer["SPEAKER COUNT"]
    M752U_S__lamp>"LAMP LOGIC"]
    M752U_S__subscribe(["TALLY SUBSCRIBE"])
    M752U_S__lights(["CUE LIGHTS"])
    M752U_S__publish(["PUBLISH TALLIES"])
    M752U_S__keys -.-> M752U_S__timer
    M752U_S__timer --> M752U_S__lamp
    M752U_S__lamp --> M752U_S__lights
    M752U_S__subscribe -.-> M752U_S__lights
    M752U_S__lamp --> M752U_S__publish
```

| Block | Role | What it does | Parameters |
|---|---|---|---|
| KEYS AND RUNDOWN | control | the speakers with their length (default 600 s), yellow (120 s) and red (30 s) points | – |
| SPEAKER COUNT | processor | runs in the page and is kept in this browser | – |
| LAMP LOGIC | detector | green, yellow, red, over by the seconds left | – |
| TALLY SUBSCRIBE | input | a lamp can take a tally of the Tap (/api/is07) | – |
| CUE LIGHTS | output | the lamps and the countdown; red flashes over time | – |
| PUBLISH TALLIES | output | running, over, lamp colours and seconds left as IS-07 tallies | – |
