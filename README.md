# M752U-Timer.WBSps.ca: the M752U UP/DOWN TIMER

<!-- made:blocks -->
## Block diagrams

Solid lines: audio or data. Dotted lines: side chain or control. What each block does: [BLOCKS.md](BLOCKS.md).

### M752U Up/Down Timers: M752U-A, -B, -L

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

### M752S-C Scoreboard Controllers: M752S-C, -GH, -GV, S751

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

### M752S BOARD M752S Arena Scoreboard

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

### SPORTS Sports controller and game desks: S750, S751, S752 to S763 (game desks), S772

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

### S770 Triggers and Video Writer: S770, S771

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

### M752U-S Speaker Timer: M752U-S, -R, -Q, -T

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

<!-- /made:blocks -->

<!-- made:top -->
| Module | What it does | Live module | Archive document | Core code |
|---|---|---|---|---|
| **M752U-A Up/Down Timer** | COUNTS UP OR DOWN, SENT AS TIMECODE | [#timer](https://xtm.wbsps.ca/#timer) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [wbs-timer](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/rust/src) |
| **M752U-B Up/Down Timer** | COUNTS UP OR DOWN, SENT AS TIMECODE | [#timer](https://xtm.wbsps.ca/#timer) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [wbs-timer](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/rust/src) |
| **M752U-L UDT-5701 Up / Down Timer** | BOTH TIMERS ON ONE FACE, TWO WIDE, IN THE LEITCH THEME | [#timer](https://xtm.wbsps.ca/#timer) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [wbs-timer](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/rust/src) |
| **M752S-C Scoreboard Game Clock** | RUNS THE GAME CLOCK, THE PERIOD AND THE HORN, EACH SENT AS ITS OWN STREAM | [#timer](https://xtm.wbsps.ca/#timer) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [wbs-timer](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/rust/src) |
| **M752S-GH Scoreboard Home Score** | THE HOME SCORE, SENT AS ITS OWN STREAM | [#timer](https://xtm.wbsps.ca/#timer) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [wbs-timer](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/rust/src) |
| **M752S-GV Scoreboard Visitor Score** | THE VISITOR SCORE, SENT AS ITS OWN STREAM | [#timer](https://xtm.wbsps.ca/#timer) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [wbs-timer](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/rust/src) |
| **S751-H Scoreboard Home Penalties** | THE HOME PENALTIES, RUN WITH THE GAME CLOCK | [#timer](https://xtm.wbsps.ca/#timer) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [wbs-timer](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/rust/src) |
| **S751-V Scoreboard Visitor Penalties** | THE VISITOR PENALTIES, RUN WITH THE GAME CLOCK | [#timer](https://xtm.wbsps.ca/#timer) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [wbs-timer](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/rust/src) |
| **S750 Sports Controller** | THE EVENT'S SPORTS: VENUES, THE SPORTS ASSIGNED TO THEM, PGM LOCK, COLLECTION ON | [#sportscontrol](https://xtm.wbsps.ca/#sportscontrol) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S750-1 Shows** | THE SHOWS: PUSH ONE TO ASSIGN IT TO THE VENUE PICKED | [#sportscontrol](https://xtm.wbsps.ca/#sportscontrol) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S750-2 Indoor Sports** | THE INDOOR SPORTS: PUSH ONE TO ASSIGN IT TO THE VENUE PICKED | [#sportscontrol](https://xtm.wbsps.ca/#sportscontrol) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S750-3 Fields Sports** | THE FIELDS SPORTS: PUSH ONE TO ASSIGN IT TO THE VENUE PICKED | [#sportscontrol](https://xtm.wbsps.ca/#sportscontrol) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S750-4 Water Sports** | THE WATER SPORTS: PUSH ONE TO ASSIGN IT TO THE VENUE PICKED | [#sportscontrol](https://xtm.wbsps.ca/#sportscontrol) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S750-5 Street Sports** | THE STREET SPORTS: PUSH ONE TO ASSIGN IT TO THE VENUE PICKED | [#sportscontrol](https://xtm.wbsps.ca/#sportscontrol) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S750-6 Mountain Sports** | THE MOUNTAIN SPORTS: PUSH ONE TO ASSIGN IT TO THE VENUE PICKED | [#sportscontrol](https://xtm.wbsps.ca/#sportscontrol) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S750-7 Motorsport Sports** | THE MOTORSPORT SPORTS: PUSH ONE TO ASSIGN IT TO THE VENUE PICKED | [#sportscontrol](https://xtm.wbsps.ca/#sportscontrol) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S750-8 Historic Sports** | THE HISTORIC SPORTS: PUSH ONE TO ASSIGN IT TO THE VENUE PICKED | [#sportscontrol](https://xtm.wbsps.ca/#sportscontrol) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S773 Crew Editor** | THE ROWS OF THE CREW: ADD, RENAME AND REMOVE; EACH SEAT ITS MNEMONIC, TITLE AND NAME | [#crew](https://xtm.wbsps.ca/#crew) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S753 Control Room** | THREE ROWS OF FOUR SEATS OF A PLACE: THE DIRECTOR, PRODUCERS AND GRAPHICS | [#crew](https://xtm.wbsps.ca/#crew) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S754 Replay Room** | THE REPLAY OPERATORS AND THE PLAYOUT SYSTEMS OF A PLACE | [#crew](https://xtm.wbsps.ca/#crew) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S755 Acquisitions Room** | THE INGEST SEATS AND THE FEEDS FROM REMOTES AND SATELLITES OF A PLACE | [#crew](https://xtm.wbsps.ca/#crew) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S756 Cinema Monitor** | THE CINEMA SPEAKERS AND PICTURE MONITOR OF THE CONTROL ROOM, WITH ITS LEVEL | [#sportscontrol](https://xtm.wbsps.ca/#sportscontrol) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **M752S Arena Scoreboard** | SHOWS EACH PART OF THE GAME FROM ITS OWN ST 2110-40 STREAM | [#timer](https://xtm.wbsps.ca/#timer) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [wbs-timer](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/rust/src) |
| **S763 Sports Scoreboard** | THE GAME'S BOARD: CLOCK, RALLY, BOUT, TIMING, JUDGED OR ENDS | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S752 Game Desk** | CLOCK SPORTS: CLOCK, SCORES, PERIOD, SHOT CLOCK, FOULS, TIME-OUTS | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S753 Rally Desk** | RALLY SPORTS: POINTS, SETS, SERVE, THE UMPIRE'S CALLS | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S754 Bout Desk** | COMBAT SPORTS: ROUND CLOCK, POINTS, WARNINGS, INJURY AND REST CLOCKS | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S755 Timing Gate** | THE INGEST SEATS AND THE FEEDS FROM REMOTES AND SATELLITES OF A PLACE | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S756 Judges** | THE CINEMA SPEAKERS AND PICTURE MONITOR OF THE CONTROL ROOM, WITH ITS LEVEL | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S757 End Card** | END SPORTS: ENDS OR HOLES, HAMMER, PAR AND STROKES | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S758 8-Key Bank** | THE SPORT'S EIGHT KEYS; THE DESTRUCTIVE ONES GUARDED BY PGM LOCK | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S760 Team Sheet** | THE SIDES AND THEIR PEOPLE: NUMBER, NAME, ROLE, PLACE, MICROPHONE | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S761 Player Strips** | ONE STRIP A PERSON: TAPE, MICROPHONE, THEIR SCORE ON THE SCRIBBLE STRIP | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S770 Triggers** | GAME EVENT TO OBS SCENE AND GRAPHIC: OFF, PROPOSED, ARMED | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S771 Video Writer** | THE GAME'S GRAPHIC AS AN MXL VIDEO FLOW FOR OBS | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S772 Show Desk** | A TALK, CALL-IN, INTERVIEW, ENTERTAINMENT OR COMEDY SHOW: SEGMENT CLOCK AND SEGMENTS | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **M752U-S Speaker Timer** | THE SPEAKER COUNTDOWN, ON THE M752U-B'S KEYS | [#speaker](https://xtm.wbsps.ca/#speaker) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web) |
| **M752U-R Speaker Rundown** | THE RUNNING ORDER: NAME, ORGANIZATION, TITLE, LENGTH, YELLOW, RED | [#speaker](https://xtm.wbsps.ca/#speaker) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web) |
| **M752U-Q Cue Light** | A CUE LAMP A MODULE: GREEN, YELLOW, RED; RED FLASHES OVER TIME | [#speaker](https://xtm.wbsps.ca/#speaker) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web) |
| **M752U-T Cue Timer** | ALL THREE CUE LIGHTS AND THE COUNTDOWN IN ONE MODULE; THE LIGHTS CAN SUBSCRIBE TO A TALLY | [#speaker](https://xtm.wbsps.ca/#speaker) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web) |
| **S759 Quiz Desk** | THE GAME SHOW: ROUND CLOCK, CUE LAMPS, EIGHT BUZZERS, RIGHT AND WRONG | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
| **S762 Clue Column** | ONE CATEGORY OF THE CLUE BOARD: ITS NAME AND FIVE VALUES | [#sportsgame](https://xtm.wbsps.ca/#sportsgame) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web/sports](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/web/sports) |
<!-- /made:top -->

The **UP/DOWN TIMER** has two keypad timers, **M752U-A** and **M752U-B**. Each timer sends what it shows as SMPTE ST 12-1
linear timecode (LTC) on its own mono 48 kHz MXL (Media eXchange Layer) flow.

This repository also holds other modules of the timing family:

| Modules | What they are |
|---|---|
| M752S, M752S-C, M752S-GH, M752S-GV, S751-H, S751-V | The arena scoreboard and its controllers |
| S750 … S771 | The sports controller, the game desks and boards, and the control room modules |
| M752U-S, M752U-R, M752U-Q, M752U-T | The speaker timer, the rundown and the cue lights |

[module.json](module.json) gives the name, the function and the steps of each module.

- The XTM shows it under the footer's **TIMERS** menu ▸ **TIMER**.
- The Ward-Beck Audio Tap runs it (`/api/timer`, crate `wbs-timer`).
- The user asked for it (user, 2026-12-12: "in the time code I would a new module (may need to be a new rack) called
  Up down timer … it shall be generating time code LTC time code as an output").
- It follows the dual timer of the APK SPOG (LikeDotAudio/APK.softapp.SPOG, `src/editors/timer`).

| Flow | Label |
|---|---|
| `wbs-ltc-timer-a` | M752U-A TIMER |
| `wbs-ltc-timer-b` | M752U-B TIMER |
| `wbs-ltc-timer-ab` | M752U-AB TIMERS: stereo, A left, B right (LISTEN on the UDT-5701 plays it on this computer's sound card) |

The code follows the count:

- Count up: the code runs forward.
- Count down: the label of each frame is one less than the label of the frame before. Each word is written forward.
- Stopped: the same frame again and again.
- INPUT: the time of day.

The frame rate is 24, 25 or 30 fps (SHIFT 0). The TC-R of the LTC bucket reads each flow.

## Front

<!-- made:front -->
<img src="docs/front.png" alt="The front of the M752U-A Up/Down Timer" height="420">
<img src="docs/front-m752u-b.png" alt="The front of the M752U-B Up/Down Timer" height="420">
<!-- /made:front -->

## In its bucket

<!-- made:bucket -->
<img src="docs/bucket.png" alt="The whole bucket: TIMER in the XTM" width="100%">
<!-- /made:bucket -->

## Its board

<!-- made:board -->
Hold the model number M752U-A for 0.6 s: the board opens.

<img src="docs/pcb.png" alt="The board: IN, GUIDE, CIRCUIT, SETTINGS, OUT" width="100%">
<!-- /made:board -->

## How to use

<!-- made:use -->
Open the XTM at [#timer](https://xtm.wbsps.ca/#timer), [#sportscontrol](https://xtm.wbsps.ca/#sportscontrol), [#crew](https://xtm.wbsps.ca/#crew), [#sportsgame](https://xtm.wbsps.ca/#sportsgame) and [#speaker](https://xtm.wbsps.ca/#speaker). The [Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap) must run on the same computer.

**M752U-A Up/Down Timer and M752U-B Up/Down Timer**

1. PUSH UP/DN to count up or down.
2. PUSH the numbers to type a time.
3. PUSH START/STOP to run it.
4. PUSH START/STOP again to stop it.
5. WATCH the count. It goes out as LTC.

**M752U-L UDT-5701 Up / Down Timer**

1. PUSH CHAN: the channel the keys drive.
2. TYPE the time on the digits.
3. PUSH START/STOP to run it.
4. PUSH DISPLAY to dim the other screen.
5. WATCH the count. It goes out as LTC.

**M752S-C Scoreboard Game Clock**

1. PUSH START to run the clock.
2. PUSH START again to hold it.
3. TYPE a time. PUSH SET.
4. PUSH + for the next PERIOD.
5. PUSH HORN to sound it.
6. WATCH the penalties run with it.

**M752S-GH Scoreboard Home Score**

1. PUSH +1 when HOME scores.
2. PUSH +2 or +3 for more.
3. PUSH −1 to take one off.
4. WATCH the scoreboard change.

**M752S-GV Scoreboard Visitor Score**

1. PUSH +1 when VISITOR scores.
2. PUSH +2 or +3 for more.
3. PUSH −1 to take one off.
4. WATCH the scoreboard change.

**S751-H Scoreboard Home Penalties and S751-V Scoreboard Visitor Penalties**

1. TYPE the player's number in PEN 1.
2. PUSH 2:00 or 5:00 for the time.
3. PUSH ON to put it up.
4. PUSH WAIT when both rows are full.
5. PUSH CLR to take it off.
6. WATCH it count down with the clock.

**S750 Sports Controller**

1. PICK a venue.
2. PUSH a sport: its game is made.
3. PUSH COLLECTION ON to keep every event.
4. PUSH PGM LOCK to guard the resets.
5. PUSH a game to put it live.
6. WATCH the event log.

**S750-1 Shows**

1. PICK a venue on the S750 SPORTS CONTROLLER.
2. PUSH a show: it is made.
3. PUSH it again to take it off.
4. WATCH its key light up.

**S750-2 Indoor Sports**

1. PICK a venue on the S750 SPORTS CONTROLLER.
2. PUSH a indoor sport: its game is made.
3. PUSH it again to take it off.
4. WATCH its key light up.

**S750-3 Fields Sports**

1. PICK a venue on the S750 SPORTS CONTROLLER.
2. PUSH a fields sport: its game is made.
3. PUSH it again to take it off.
4. WATCH its key light up.

**S750-4 Water Sports**

1. PICK a venue on the S750 SPORTS CONTROLLER.
2. PUSH a water sport: its game is made.
3. PUSH it again to take it off.
4. WATCH its key light up.

**S750-5 Street Sports**

1. PICK a venue on the S750 SPORTS CONTROLLER.
2. PUSH a street sport: its game is made.
3. PUSH it again to take it off.
4. WATCH its key light up.

**S750-6 Mountain Sports**

1. PICK a venue on the S750 SPORTS CONTROLLER.
2. PUSH a mountain sport: its game is made.
3. PUSH it again to take it off.
4. WATCH its key light up.

**S750-7 Motorsport Sports**

1. PICK a venue on the S750 SPORTS CONTROLLER.
2. PUSH a motorsport sport: its game is made.
3. PUSH it again to take it off.
4. WATCH its key light up.

**S750-8 Historic Sports**

1. PICK a venue on the S750 SPORTS CONTROLLER.
2. PUSH a historic sport: its game is made.
3. PUSH it again to take it off.
4. WATCH its key light up.

**S773 Crew Editor**

1. TYPE a row's name, or a seat's mnemonic, title and name.
2. PUSH ◀ or ▶ to move a seat in its row.
3. PUSH ADD ROW or REMOVE.
4. PUSH BUILT-IN ROWS to undo the rows.

**S753 Control Room, S754 Replay Room and S755 Acquisitions Room**

1. PICK a venue on the S750 SPORTS CONTROLLER.
2. TYPE a name at a seat.
3. PICK another venue and back.
4. WATCH the name stay at its seat.

**S756 Cinema Monitor**

1. PUSH + to raise the level.
2. PUSH − to lower the level.
3. PUSH 0 for reference.
4. LISTEN for the monitor level change.

**M752S Arena Scoreboard**

1. PICK a part to list its streams.
2. PICK the stream that part takes.
3. WATCH HOME, VISITOR and PERIOD light.
4. WATCH the HORN lamp at 0:00.

**S763 Sports Scoreboard**

1. PUSH a sport on the S750 SPORTS CONTROLLER.
2. PUSH the keys of its desk.
3. WATCH its board: clock, score, period.

**S752 Game Desk**

1. PUSH START / STOP for the clock.
2. PICK a player on the sheet.
3. PUSH +1, +2 or +3.
4. PUSH SHOT for the shot clock.
5. WATCH the board.

**S753 Rally Desk**

1. PUSH +1 for the point.
2. PUSH SERVE to swap the serve.
3. PUSH SET TO when a set is won.
4. WATCH the board.

**S754 Bout Desk**

1. PUSH START for the round.
2. PUSH the points for each corner.
3. PUSH WARN for a warning.
4. PUSH INJURY, BLOOD or REST.
5. WATCH the board.

**S755 Timing Gate**

1. PUSH ARM GATE.
2. PUSH START, or the gate does.
3. PUSH LAP / SPLIT each lap.
4. PUSH a flag: RED is guarded.
5. WATCH the time and the laps.

**S756 Judges**

1. TYPE each judge's mark and the difficulty.
2. PICK the athlete on the sheet.
3. PUSH COMMIT.
4. WATCH the final: high and low dropped.

**S757 End Card**

1. PUSH +1 to +8 for the end.
2. PUSH BLANK END when nobody scores.
3. PICK the golfer, PUSH BIRDIE, PAR, BOGEY.
4. WATCH the card.

**S758 8-Key Bank**

1. PUSH a key: it is kept.
2. TURN PGM LOCK on to guard keys.
3. WATCH a LOCK key refuse while locked.

**S760 Team Sheet**

1. TYPE each person's number and name.
2. PICK their role.
3. PUSH their place: in play, waiting, out.
4. PUSH + PERSON for another microphone.
5. WATCH the strips follow.

**S761 Player Strips**

1. TYPE their name on the tape.
2. PUSH their key to score for them.
3. WATCH their score on the scribble strip.

**S770 Triggers**

1. PUSH PROPOSE: a trigger for each event.
2. TYPE the OBS scene and the graphic.
3. PUSH its state to ARMED.
4. WATCH FIRED count up.

**S771 Video Writer**

1. PUSH ARM on a trigger (S770).
2. SET a WBS VIDEO source in OBS.
3. WATCH the score bug and lower third.

**S772 Show Desk**

1. PICK a venue, then PUSH a show on S750-1.
2. PUSH START: the segment clock runs.
3. PUSH + for the next segment.
4. NAME the guests on the sheet.
5. WATCH the board.

**M752U-S Speaker Timer**

1. PUSH PRESET for the speaker's own length.
2. PUSH START/STOP to run it.
3. PUSH SHIFT then + for the next speaker.
4. TYPE a time, SHIFT SEC/FRM: the yellow point.
5. WATCH the count and the cue lights.

**M752U-R Speaker Rundown**

1. TYPE each speaker's name and organization.
2. TYPE the length and the yellow, red points.
3. PUSH GO to load a speaker.
4. WATCH ON NOW and NEXT.

**M752U-Q Cue Light**

1. PUSH START/STOP on the M752U-S.
2. WATCH green, then yellow, then red.
3. WATCH red flash when over time.

**M752U-T Cue Timer**

1. PUSH START/STOP on the M752U-S.
2. WATCH the count and the three lights.
3. TYPE a tally path under a cue light.
4. WATCH the light follow the tally.

**S759 Quiz Desk**

1. PUSH a value on a clue column.
2. PUSH ARM: the buzzers open, the clock runs.
3. PUSH a podium's key, or 1 to 8.
4. PUSH CORRECT or WRONG.
5. WATCH the podiums' points and the cue lamps.

**S762 Clue Column**

1. TYPE the category's name.
2. PUSH a value to open its clue.
3. TYPE the question and answer on the desk.
4. WATCH a played value go dark.
<!-- /made:use -->

In the XTM, open TIMERS → TIMER. Type the time from the right, as on a calculator: 3 0 is 30 seconds, 1 3 0 0 is 13
minutes. Pick up or down with UP/DN, then push START/STOP. A new push stops the count, and the next one goes on.

To use the code, pick the flow `wbs-ltc-timer-a` or `wbs-ltc-timer-b` (or the pair `wbs-ltc-timer-ab`) in the router, or read it on the TC-R.

The inputs are normalled: input A is the local time of the computer, input B is UTC. SHIFT 2 swaps them. LISTEN on
the UDT-5701 plays the pair on this computer's sound card: counter A left, counter B right.

## Controls

Each module has a red dot-matrix screen and 19 keys. The screen shows the count, with a "-" while it counts down. The
first colon blinks at 10 s left, the second at 5 s. A small line above the count shows UP / DN, the frame rate and
what the last key did. Without the Tap, the keys are dim and the line shows `NO TAP`.

The keyboard drives the channel that glows: touch a channel to select it.

| Key | Does |
|---|---|
| 0-9 | Types the time |
| Enter | START/STOP |
| Shift | SHIFT (the small legends) |
| + | INC (add) |
| − | DEC (subtract) |
| Delete | CLEAR |
| * | Switches channel A / B |
| / | Flips the count (UP/DN) |

| Key | With SHIFT |
|---|---|
| SEC/FRM: HH:MM:SS ⇄ MM:SS.FF | GPI (none wired) |
| UP/DN: the direction | |
| INPUT: shows and sends the input timecode (time of day, local or UTC: SHIFT 2) | RTN-IN: go back to the input when a down count ends |
| CLEAR: removes the last digit | CLR ALL: clears all; the screen shows dashes |
| 0 … 9: typed from the right, as on a calculator | 0 frame rate · 1 brightness · 2 UTC / local · 3 12 / 24 h · 4 swap A ⇄ B · 9 leading zeros |
| PRESET, then a digit: stores the typed value, or recalls a slot | (SHIFT digit: slots 10-19) |
| + / −: add / subtract (START/STOP is =) | INC / DEC: one second (one frame at MM:SS.FF) |
| START/STOP: runs / stops (a typed value: takes it and runs) | FOLLOW: puts this count in the queue after the running count; both channels run |

A down count that gets to zero takes the next FOLLOW count, goes back to INPUT (RTN-IN), or counts up as overtime.

The cap colours: the digits and START/STOP are black, the function row is light grey, PRESET + − SHIFT are white.
SHIFT, INPUT, PRESET and START/STOP have a lamp. The bucket is centred, with a blank module between A and B.

## Ins and outs

<!-- made:io -->
| Module |  | Flow | Channels | Rate |
|---|---|---|---|---|
| M752U-A | out | `wbs-ltc-timer-a` | – | – |
| M752U-B | out | `wbs-ltc-timer-b` | – | – |
| M752U-L | out | `wbs-ltc-timer-a`, `wbs-ltc-timer-b` | – | – |

Control by a protocol: each line of [Parameters](#parameters) has the same path in NMOS IS-12, NMOS IS-07 (a tally), Ember+ and SMPTE ST 2138. By RPC, `timer/a/running` is `GetTimerARunning` and `SetTimerARunning`; by OSC, the address `/timer/a/running`.
<!-- /made:io -->

## API

<!-- made:api -->
The Tap answers on `http://localhost:8467`. The answers below are from a Tap with no settings, cut where "…" stands. Send a body with `curl -s localhost:8467/<route> -d '<body>'`.

**`GET /api/timer`**

```json
{
  "running": true,
  "fps": 30,
  "utc": false,
  "lead_zero": true,
  "hour12": false,
  "bright": 12,
  "input_s": 55275.9,
  "presets": [null, null, "… 18 more"],
  "chans": [
    {
      "id": "A",
      "flow_id": "wbs-ltc-timer-a",
      "label": "M752U-A TIMER",
      "display": "00:00:00",
      "value_s": 0,
      "…": "15 more keys"
    },
    "… 1 more"
  ]
}
```

**`POST /api/timer`**. The answer is the new state, as `GET` gives it.

```jsonc
{"chan":"A","run":false}
```
<!-- /made:api -->

```
GET  /api/timer  {running, fps, utc, lead_zero, hour12, bright, input_s, presets: [{s, dir} | null], chans: [...]}
POST /api/timer  {"chan": "A", "key": "7"}
POST /api/timer  {"chan": "A", "run": true}
POST /api/timer  {"fps": 25} | {"utc": true} | {"lead_zero": false}
```

| Field | Contents |
|---|---|
| `chans[]` | `id`, `flow_id`, `label`, `display`, `value_s`, `running`, `dir`, `fmt`, `overtime`, `blank`, `entering`, `show_input`, `rtn_input`, `shift`, `preset`, `calc`, `follow`, `status`, `remaining_s`, `tc` |
| `key` | `0`-`9`, `secfrm`, `updn`, `input`, `clear`, `preset`, `plus`, `minus`, `shift`, `startstop`, `backtime`, `run`, `stop` |
| `run` | `true` or `false` (RUN / STOP as a parameter) |
| `fps` | 24, 25 or 30 |

The reply to a `POST` is the `GET` reply. `POST /api/timer` has no `set` and no `hour12` field. To select 12 h or 24 h,
send the keys `shift` and then `3`. The Tap keeps the presets and the settings in `timer.json` beside its log.
The parameters `timer/a/running` and `timer/b/running` give RUN to IS-07, IS-12, the API card and LOGIC.

### Scoreboard: `/api/scoreboard`

The Tap holds one arena game. It sends each part of the game as its own SMPTE ST 2110-40 stream.

`GET /api/scoreboard` gives `parts`, `game`, `heard`, `sources`, `sending` and `error`.

`POST /api/scoreboard` takes these bodies. The reply is the `GET` reply.

| Body | Effect |
|---|---|
| `{"clock": "start"}` | Controls the game clock. The values are `start`, `stop`, `toggle` and `reset` (20:00). |
| `{"clock_set": "20:00"}` | Sets the game clock (`MM:SS`). |
| `{"score": "home", "add": 1}` | Changes the score of `home` or `visitor` (0 to 199). |
| `{"period": 1}` or `{"period_add": 1}` | Sets or changes the period (0 to 9). |
| `{"horn": 1.1}` | Sounds the horn for this number of seconds. |
| `{"penalty": "home-penalty-1", "player": "12", "time": "2:00", "on": true}` | Sets a penalty. `"clear": true` removes it. |
| `{"part": "clock", "source": "<Discovery key>"}` | Selects the stream that a part of the board receives. `""` selects its own stream. |

The penalty names are `home-penalty-1`, `home-penalty-2`, `visitor-penalty-1` and `visitor-penalty-2`.

### Sports outputs: `/api/sports/outputs`

The games of the sports modules live in the browser page. The page tells the Tap about them. For each game, the Tap
sends the score as an ST 2110-40 stream and writes the sounds into a mono MXL flow. The maximum is 64 games. The Tap
removes a game that the page does not report for 30 seconds.

| Request | Body or reply |
|---|---|
| `GET /api/sports/outputs` | `{"games": [...]}`: the clock, the score, the stream address and the sound flow of each game |
| `POST /api/sports/outputs` | `{"games": [{id, venue, sport, name, ordinal, category, home, visitor, period, clock_milliseconds, running, count_up}]}` (optional: `possession`, `goal_light`, `period_end_light`) |
| `POST /api/sports/outputs` | `{"sound": {"id", "kind": "horn" \| "buzzer" \| "chime", "seconds", "podium"}}` (`podium` is optional) |

## Parameters

<!-- made:params -->
| Path | Label | Kind | Range | Unit | Step |  |
|---|---|---|---|---|---|---|
| `timer/a/running` | TIMER A · RUN | bool | true, false | – | – | get, set |
| `timer/b/running` | TIMER B · RUN | bool | true, false | – | – | get, set |

All of them, with their values now: `GET /api/params`.
<!-- /made:params -->

## Hooks and handles

<!-- made:hooks -->
### DSP and engine

Crate [`wbs-timer`](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/rust/src)

| Public item | What it does |
|---|---|
| `struct TimerPost` (`body`) | The POST /api/timer body: a key of a channel, RUN / STOP of a channel, and / or a shared setting. |
| `fn parse(request: &Map<String, Value>) -> Result<TimerPost, String>` (`body`) | Reads a POST /api/timer body, whole, before anything changes. |
| `fn plug()` | Registers the plugin, the signal path and the parameters with the host. |
| `fn status() -> Value` (`scoreboard`) | Gives GET /api/scoreboard. |
| `fn post(body: &Map<String, Value>) -> Result<Value, String>` (`scoreboard`) | Reads one POST /api/scoreboard (the forms are in the head of this file). |
| `struct OrNull<Inner>(pub Option<Inner>)` (`types`) | A value that the reply always sends, as null when there is none. |
| `enum ChannelName` (`types`) | The name of a channel. |
| `enum Direction` (`types`) | The way a channel counts. |
| `enum ScreenFormat` (`types`) | The format of the screen: `HH:MM:SS` or `MM:SS.FF`. |
| `enum Preset` (`types`) | What the next digit does after PRESET. |
| `enum Calculation` (`types`) | The operation of the calculator. |
| `struct TimerChannel` (`types`) | One channel (A or B) of the timer. |
| `struct PresetSlot` (`types`) | One stored count. |
| `struct TimerState` (`types`) | The GET /api/timer reply: the shared settings, the presets and the two channels. |
| `const SAMPLE_RATE: u32 = 48_000` | The sample rate of the two LTC flows, in hertz. |
| `const FLOWS: [&str; 2] = ["wbs-ltc-timer-a", "wbs-ltc-timer-b"]` | The MXL flow ids of channels A and B. |
| `const LABELS: [&str; 2] = ["M752U-A TIMER", "M752U-B TIMER"]` | The labels of the two flows. |
| `const PAIR_FLOW: &str = "wbs-ltc-timer-ab"` | The pair: A left, B right, one stereo flow. |
| `const PAIR_LABEL: &str = "M752U-AB TIMERS (L = A, R = B)"` | The label of the pair. |
| `fn status() -> Value` | Gives the state of the two timers for GET /api/timer. |
| `fn post(request: &Map<String, Value>) -> Result<Value, String>` | Applies POST /api/timer: a key, RUN / STOP, the frame rate, UTC (Coordinated Universal Time) or the leading zeros. |
| `fn start()` | Starts the clock thread (the local offset, each 1 second) and the LTC thread. |
| `fn devices() -> Vec<wbs_plugin::Device>` | Gives the two timers as the plugin's devices (GET /api/plugins). |

### Face

<details>
<summary>82 exports</summary>

| Export | File | What it is |
|---|---|---|
| `class U57Face` | [web/index.ts](web/index.ts) | The UDT-5701 alone, for another bucket: the LEITCH CLOCKS bucket shows it after the analog clock. |
| `class TimerView` | [web/index.ts](web/index.ts) | The view of the TIMER bucket. |
| `class ObsGraphicBridge` | [web/obs-bridge.ts](web/obs-bridge.ts) | The OBS graphic modules: draws them into `element` (a bay of its own) and keeps them live. |
| `const PART_NAMES` | [web/scoreboard.ts](web/scoreboard.ts) | The parts in the Tap's order (rust/src/scoreboard.rs PARTS). |
| `const scoreboard` | [web/scoreboard.ts](web/scoreboard.ts) | The one client. |
| `ledText(text, width, colonAfter)` | [web/scoreboard.ts](web/scoreboard.ts) | Gives a row of LED digits for `text`, right aligned in `width` digits, with a colon after digit `colonAfter` of the row (-1: none). |
| `boardCabinetHtml()` | [web/scoreboard.ts](web/scoreboard.ts) | Gives the arena board's blue cabinet: its parts, each drawn from its own stream (paintBoard). |
| `scoreboardModulesHtml()` | [web/scoreboard.ts](web/scoreboard.ts) | Gives every module of the scoreboard, in the bucket's order: the board, then its controllers. |
| `paintBoard(root)` | [web/scoreboard.ts](web/scoreboard.ts) | Draws the board from what each part received (`root` holds a SCOREBOARD). |
| `pickStream(anchor, id)` | [web/scoreboard.ts](web/scoreboard.ts) | Opens the list of streams that part `id` can take, at `anchor`. |
| `wireScoreboard(root)` | [web/scoreboard.ts](web/scoreboard.ts) | Wires the scoreboard's modules in `root` (they are drawn by scoreboardModulesHtml): the keys, the stream picks, the poll and the drawing. |
| `const speakerModulesHtml` | [web/speaker.ts](web/speaker.ts) | The modules of the speaker countdown. |
| `wireSpeaker(bay)` | [web/speaker.ts](web/speaker.ts) | Wires the speaker countdown's keys and fields in `bay`, and paints it each frame while shown. |
| `class SpeakerView` | [web/speaker.ts](web/speaker.ts) | The view of the SPEAKER TIMING bucket: its timer, its cue timer, its rundown and its cue lights. |
| `const escapeHtml` | [web/sports/faces.ts](web/sports/faces.ts) | Escapes text for HTML (HyperText Markup Language). |
| `const key` | [web/sports/faces.ts](web/sports/faces.ts) | A key. |
| `const controllerState` | [web/sports/faces.ts](web/sports/faces.ts) | The venue whose sports the controller's matrix shows (the one last picked). |
| `controllerHtml()` | [web/sports/faces.ts](web/sports/faces.ts) | Gives the S750 SPORTS CONTROLLER. |
| `crewRoomsHtml()` | [web/sports/faces.ts](web/sports/faces.ts) | Gives the CREW view of INTERCOM: the productions, then the three crew rooms of the chosen one (S753 CONTROL ROOM, S754 REPLAY, S755 ACQUISITIONS). |
| `controlRoomHtml(venue)` | [web/sports/faces.ts](web/sports/faces.ts) | Gives the S756 CINEMA MONITOR for the speakers of a place. |
| `const contestants` | [web/sports/faces.ts](web/sports/faces.ts) | The contestants at their podiums (not the officials, not those out). |
| `judgesResult(game)` | [web/sports/faces.ts](web/sports/faces.ts) | The judges' result: the high and the low dropped, the rest averaged, times the difficulty. |
| `boardHtml(game)` | [web/sports/faces.ts](web/sports/faces.ts) | Gives the game's board (S763). |
| `deskHtml(game)` | [web/sports/faces.ts](web/sports/faces.ts) | Gives the desk of the game's architecture. |
| `clueColumnsHtml(game)` | [web/sports/faces.ts](web/sports/faces.ts) | Gives the S762 CLUE COLUMNS of a quiz: a module for each category. |
| `penaltiesHtml(game)` | [web/sports/faces.ts](web/sports/faces.ts) | Gives the game's own PENALTIES (S751) when its sport has timed penalties. |
| `bankHtml(game)` | [web/sports/faces.ts](web/sports/faces.ts) | Gives the S758 8-KEY BANK. |
| `sheetHtml(game)` | [web/sports/faces.ts](web/sports/faces.ts) | Gives the S760 TEAM SHEET. |
| `stripsHtml(game)` | [web/sports/faces.ts](web/sports/faces.ts) | Gives the S761 PLAYER STRIPS: a strip for each person in play or waiting, and each official. |
| `triggersHtml(game)` | [web/sports/faces.ts](web/sports/faces.ts) | Gives the S770 TRIGGERS. |
| `videoWriterHtml(game)` | [web/sports/faces.ts](web/sports/faces.ts) | Gives the S771 VIDEO WRITER: what it writes, and the flow OBS reads. |
| `gameTabsHtml()` | [web/sports/faces.ts](web/sports/faces.ts) | Gives the strip above a game's bucket: the games made, to switch between them. |
| `gameRackHtml(game)` | [web/sports/faces.ts](web/sports/faces.ts) | Every module of a game's bucket, in order: the board, the controllers, the people, the outputs. |
| `roomsOf(venue)` | [web/sports/game.ts](web/sports/game.ts) | The rooms of a place, made when first asked for. |
| `const CLICKS_TO_SHUT_OFF` | [web/sports/game.ts](web/sports/game.ts) | How many clicks it takes to shut a show off: a sport assigned has a show (its game, its outputs), and one click must not end it. |
| `const shutOffClicks` | [web/sports/game.ts](web/sports/game.ts) | The clicks given so far to shut off each show (`venue:sport`); each count lapses after a few seconds. |
| `countShutOffClick(showKey)` | [web/sports/game.ts](web/sports/game.ts) | Counts one click toward shutting a show off; true on the last one, when the count starts again. |
| `const sportsEvent` | [web/sports/game.ts](web/sports/game.ts) | The event of this page. |
| `onSportsChange(listener)` | [web/sports/game.ts](web/sports/game.ts) | Adds a listener; gives the function that removes it. |
| `saveSports()` | [web/sports/game.ts](web/sports/game.ts) | Keeps the event and tells the listeners. |
| `const gameId` | [web/sports/game.ts](web/sports/game.ts) | The id of a game. |
| `const profileOfGame` | [web/sports/game.ts](web/sports/game.ts) | The profile of a game. |
| `assignSport(venue, sport)` | [web/sports/game.ts](web/sports/game.ts) | Assigns `sport` to `venue` and makes its game (once: a second call gives the same game). |
| `unassignSport(venue, sport)` | [web/sports/game.ts](web/sports/game.ts) | Takes `sport` off `venue`, and its game with it. |
| `const gamesMade` | [web/sports/game.ts](web/sports/game.ts) | The games made, in the order of the venues, then of the sports assigned. |
| `const shownGame` | [web/sports/game.ts](web/sports/game.ts) | The game whose bucket shows, if any. |
| `clockNow(game)` | [web/sports/game.ts](web/sports/game.ts) | The game clock now, in milliseconds (counting while it runs). |
| `shotClockNow(game)` | [web/sports/game.ts](web/sports/game.ts) | The shot clock now, in milliseconds. |
| `const penaltyNow` | [web/sports/game.ts](web/sports/game.ts) | Each penalty's time left now, in milliseconds. |
| `clockText(milliseconds, tenths)` | [web/sports/game.ts](web/sports/game.ts) | Writes `milliseconds` as minutes:seconds (with tenths under a minute, when `tenths`). |
| `const preciseText` | [web/sports/game.ts](web/sports/game.ts) | Writes `milliseconds` to the thousandth (timing). |
| `toggleClock(game)` | [web/sports/game.ts](web/sports/game.ts) | Starts or stops the game clock. |
| `setClock(game, milliseconds)` | [web/sports/game.ts](web/sports/game.ts) | Sets the game clock (stopped). |
| `setShotClock(game, seconds)` | [web/sports/game.ts](web/sports/game.ts) | Sets the shot clock. |
| `tick(game)` | [web/sports/game.ts](web/sports/game.ts) | Runs the time: ends penalties that ran out, stops the clock at 0, sounds the end of a period. |
| `const personOf` | [web/sports/game.ts](web/sports/game.ts) | The person named by `id`. |
| `const personLabel` | [web/sports/game.ts](web/sports/game.ts) | How a person shows on a tape: `#12 SMITH`, or their role when nameless. |
| `const scoreLine` | [web/sports/game.ts](web/sports/game.ts) | A person's score line for the scribble strip: their tallies that are not 0 (`G 2 A 1`). |
| `record(game, kind, side, person, text)` | [web/sports/game.ts](web/sports/game.ts) | Records an event: into the log when COLLECTION is on, and to the triggers in every case. |
| `newClueBoard(base)` | [web/sports/game.ts](web/sports/game.ts) | The board a new quiz starts with: five categories of five clues, `base` to five times it (typed over on the desk). |
| `const quizOf` | [web/sports/game.ts](web/sports/game.ts) | A quiz game's round and cue points, with their defaults. |
| `quizPhase(game)` | [web/sports/game.ts](web/sports/game.ts) | The cue of a quiz clock now: green, yellow, red, or expired (none while it is set and not yet started). |
| `addPoints(game, personId, points, tally)` | [web/sports/game.ts](web/sports/game.ts) | A contestant's points: the show's score, kept whether COLLECTION is on or not (it is the game, as a side's score). |
| `tallyPerson(game, personId, tally, amount)` | [web/sports/game.ts](web/sports/game.ts) | Adds `amount` to a person's tally `tally`, when COLLECTION is on. |
| `score(game, side, points, kind)` | [web/sports/game.ts](web/sports/game.ts) | Scores `points` for side `side`, to the person chosen (game.scorer), and records it as `kind`. |
| `penalize(game, side, seconds)` | [web/sports/game.ts](web/sports/game.ts) | Puts a penalty of `seconds` on the person chosen (or the side), runs with the clock. |
| `const firedNow` | [web/sports/game.ts](web/sports/game.ts) | What the triggers fired last, for the VIDEO WRITER and the TRIGGERS module to show. |
| `proposeTriggers(game)` | [web/sports/game.ts](web/sports/game.ts) | Proposes triggers from the game's profile and what has been collected: for each event kind the sport has (and each kind seen in the log), a scene and a … |
| `publishSports()` | [web/sports/outputs.ts](web/sports/outputs.ts) | Starts telling the Tap the games: now, on each change and every few seconds. |
| `publishSound(game, kind, seconds, podium)` | [web/sports/outputs.ts](web/sports/outputs.ts) | Puts a sound of `game` into its flow. |
| `const VENUES` | [web/sports/profiles.ts](web/sports/profiles.ts) | The venues a game can be made in (the PLACEMENT group's venues, src/app/lower-unit-switcher.ts VENUES). |
| `const SPORTS` | [web/sports/profiles.ts](web/sports/profiles.ts) | Every sport, by its place id. |
| `const SPORT_ORDER` | [web/sports/profiles.ts](web/sports/profiles.ts) | The sports in the table's order (by column, then as the booth console lists them). |
| `const CATEGORIES` | [web/sports/profiles.ts](web/sports/profiles.ts) | The columns, in order. |
| `const ARCHITECTURE_NAMES` | [web/sports/profiles.ts](web/sports/profiles.ts) | The name of each architecture on its controller. |
| `const ARCHITECTURE_MODELS` | [web/sports/profiles.ts](web/sports/profiles.ts) | The model of each architecture's controller (docs/SPORTS-PLAN.md section 4). |
| `class SportsControllerView` | [web/sports/view.ts](web/sports/view.ts) | The CONTROLLER bucket: the S750. |
| `class CrewView` | [web/sports/view.ts](web/sports/view.ts) | The CREW bucket (INTERCOM): who sits where in the control, replay and acquisitions rooms of the place. |
| `class SportsGameView` | [web/sports/view.ts](web/sports/view.ts) | The GAME bucket: the game picked, its modules; the clocks run while it shows. |
| `const fresh` | [web/timer.ts](web/timer.ts) | Gives the state with no Tap. |
| `formatCount(seconds, screenFormat, framesPerSecond, blankLead)` | [web/timer.ts](web/timer.ts) | Gives the six digits of `s` seconds at the timer's frame rate (the same as engine.rs `format`). |
| `const timer` | [web/timer.ts](web/timer.ts) | The one client of the face. |

</details>

`data-*` handles (the code looks for them): `data-og-screen`, `data-rack-align`, `data-sb-colon`, `data-sb-game`, `data-sb-game-horn`, `data-sb-horn`, `data-sb-input`, `data-sb-key`, `data-sb-led`, `data-sb-left`, `data-sb-part`, `data-sb-shown`, `data-sb-status`, `data-sb-waiting`, `data-sb-width`, `data-sp-action`, `data-sp-input`, `data-sp-stale`, `data-sp-value`, `data-speaker-action`, `data-speaker-count`, `data-speaker-field`, `data-speaker-key`, `data-speaker-lamp`, `data-speaker-line`, `data-speaker-row`, `data-speaker-tally`, `data-u57-count`, `data-udt`, `data-udt-chan`, `data-udt-count`, `data-udt-key`.

`data-*` marks (the face writes them; the XTM's shell or CSS reads them): `data-card`, `data-crew-group`, `data-homage`, `data-rack-units`, `data-sb-penalty`, `data-sb-side`, `data-sp-bug-clock`, `data-sp-clock`, `data-sp-penalty`, `data-sp-person`, `data-sp-precise`, `data-sp-strip`.
<!-- /made:hooks -->

## Build with it

<!-- made:build -->
The crate `wbs-timer` is a member of the workspace of the [Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap), where this repo is `modules/Timer.WBSps.ca`. It builds there, not alone. Another crate of the workspace uses it with:

```toml
[dependencies]
wbs-timer = { path = "../../Timer.WBSps.ca/rust" }
```

The example [rust/examples/use_it.rs](rust/examples/use_it.rs):

```rust
//! Checks a key for the timer, as POST /api/timer does, and shows the two counts.
use serde_json::json;
use wbs_timer::{body::parse, status, FLOWS};

fn main() {
    let body = json!({"chan": "B", "key": "startstop"});
    let change = parse(body.as_object().unwrap()).expect("a good change");
    assert_eq!(change.key.as_deref(), Some("startstop"));
    // In the Tap, `wbs_timer::post` pushes the key and `wbs_timer::plug` starts the timers.
    for (channel, flow) in status()["chans"].as_array().unwrap().iter().zip(FLOWS) {
        assert_eq!(channel["flow_id"], flow);
        println!("{}: {} sent as {} on {flow}", channel["label"], channel["display"], channel["tc"]);
    }
}
```

Build and test:

```sh
git clone --recurse-submodules https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap && cd Ward-Beck-Audio-Tap
cargo test -p wbs-timer
cargo run -p wbs-timer --example use_it

# the face, in the XTM
git clone --recurse-submodules https://github.com/WardBeckSystems/XTM.WBSps.ca && cd XTM.WBSps.ca
npm install && npx vite
```
<!-- /made:build -->

## Reuse it

<!-- made:reuse -->
- **As a Tap plugin**: `wbs-timer` plugs into the Audio Tap. Put it in the dependencies of `host/`; the host finds its `plug()`. Leave it out, and the Tap runs without it.
- **As a face**: the XTM mounts this repo as `Timer.WBSps.ca/`. The face imports the parts that it shares (the module shell, the dot screens) from the `src/` of the XTM, so it runs inside the XTM or a page with that folder. The XTM uses it so (`src/app.ts`):

  ```ts
  mountLazy(timerStageElement, () => import('../Timer.WBSps.ca/web'), (loaded, element) => new loaded.TimerView(element).build());
  ```
- **Licence**: Apache 2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)). Keep the notices. Ward-Beck Systems is a trademark; the licence does not cover the name.
<!-- /made:reuse -->

- **In the Tap:** `wbs_timer::plug()` adds the two timers, `/api/timer` and the two flows. The crate needs the Tap's
  workspace (MXL flows, LTC generator, log, plugin contract). See `rust/examples/use_it.rs`.
- **From another program:** call `/api/timer`, or read the LTC from the two MXL flows.
- **As a face:** `TimerView` in `web/index.ts` draws both modules into an element.
- It is not a plugin for an audio program, and not an insert: it takes no sound in.

## Test

<!-- made:test -->
The tests and the procedure by hand: [TEST.md](TEST.md). From the XTM's folder:

```sh
node tools/module-test.mjs Timer.WBSps.ca
```
<!-- /made:test -->

## MIDI 2.0

The draft profile is in [midi/README.md](midi/README.md) and [midi/profile.json](midi/profile.json). `tools/midi2_profiles.py` writes these files. Do not edit them.

- The profile identifier is `7D 00 00 0D 01` (bucket TIMING, 13). `7D` is the development manufacturer identifier.
- The profile has two parameters: `timer/a/running` and `timer/b/running`.
- The scoreboard and the sports outputs have no parameters in the profile.

## Install and deploy

- **Tap:** download a release of the [Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap). As an alternative, build it in its folder with `cargo build --release`.
- **Tap on Linux:** `linux/install.sh` installs the build as a user service. The Tap README gives the Windows and macOS steps.
- **Test the crate:** in the Tap folder, run `cargo test -p wbs-timer`.
- **Face:** this repository is a submodule of [XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca). Commit here first. Then update the submodule pointer in the XTM.
- **Check:** in the XTM folder, run `node tools/module-test.mjs Timer.WBSps.ca`.
- **Publish (maintainer only):** in the XTM folder, run `tools/deploy-window.sh "<short description>"`. This command builds the site, uploads it, commits and pushes.

## Files

| File | Job |
|---|---|
| `rust/src/lib.rs` | The shared state, `GET`/`POST /api/timer`, the start and the devices list |
| `rust/src/engine.rs` | The state machine of the two channels and their keys (no I/O, counted in samples) |
| `rust/src/clock.rs` | The TAI media clock in samples and the INPUT time of day |
| `rust/src/ltc.rs` | The thread that writes the LTC into the two MXL flows |
| `rust/src/store.rs` | The settings in `timer.json` |
| `rust/src/plugin.rs` | The plugin for the Tap host: the routes, the devices, the parameters and the signal path |
| `rust/src/body.rs`, `rust/src/types.rs` | The typed `POST` body and `GET` reply of `/api/timer` (JSON Schema files in `rust/schema/`) |
| `rust/src/events.rs` | The IS-07 tallies of each timer channel |
| `rust/src/scoreboard.rs` | The arena game and `/api/scoreboard` |
| `rust/src/scoreboard_send.rs`, `rust/src/scoreboard_receive.rs` | The ST 2110-40 streams of the scoreboard: transmit and receive |
| `rust/src/sports_outputs.rs` | The score streams and sound flows of the sports games, `/api/sports/outputs` |
| `rust/examples/use_it.rs` | A small program that uses the crate |
| `module.json` | The cards of the two modules: their boards, their guide and the checks read them |
| `rust/build.rs` | Writes the plugin's endpoint catalogue |
| `web/index.ts` | The face: the M752U-A and M752U-B modules, their keys and screens |
| `web/timer.ts` | The face's state: the poll of `GET /api/timer`, the key `POST`s and the count between two polls |
| `web/timer.css` | The face's styles |
| `web/scoreboard.ts` | The arena scoreboard and its controller modules |
| `web/speaker.ts` | The speaker timer, the rundown and the cue lights |
| `web/obs-bridge.ts` | The modules that send the counts and the board to OBS (Open Broadcaster Software) |
| `web/sports/` | The sports controller, the game desks and boards, and the sport profiles |
| `test/module-test.json` | The checks for `tools/module-test.mjs` (see [TEST.md](TEST.md)) |

The XTM mounts `web/` as `Timer.WBSps.ca/` ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)). The
[Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap) mounts `rust/` as
`modules/Timer.WBSps.ca/`.

## Test this repository alone

A clone of this repository is enough: the shared crates come from git. On Linux, first install `libasound2-dev libudev-dev pkg-config`.

```sh
cargo test --locked --manifest-path rust/Cargo.toml
```

## Licence

Licensed under the Apache License 2.0 (see LICENSE and NOTICE). © 2016 Tony Kuzub, contributor and maintainer.
