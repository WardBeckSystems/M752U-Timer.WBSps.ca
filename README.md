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

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- M752U-A Up/Down Timer
- M752U-B Up/Down Timer
- M752U-L UDT-5701 Up / Down Timer
- M752S-C Scoreboard Game Clock
- M752S-GH Scoreboard Home Score
- M752S-GV Scoreboard Visitor Score
- S751-H Scoreboard Home Penalties
- S751-V Scoreboard Visitor Penalties
- M752S Arena Scoreboard
- M752U-S Speaker Timer
- M752U-T Cue Timer
- M752U-R Speaker Rundown
- M752U-Q Cue Light
- S750 Sports Controller
- S750-1 Shows
- S750-2 Indoor Sports
- S750-3 Fields Sports
- S750-4 Water Sports
- S750-5 Street Sports
- S750-6 Mountain Sports
- S750-7 Motorsport Sports
- S750-8 Historic Sports
- S757 Productions
- S773 Crew Editor
- S753 Control Room
- S754 Replay Room
- S755 Acquisitions Room
- S756 Cinema Monitor
- S763 Sports Scoreboard
- S751 Penalties
- S752 Game Desk
- S753 Rally Desk
- S754 Bout Desk
- S755 Timing Gate
- S756 Judges
- S757 End Card
- S758 8-Key Bank
- S760 Team Sheet
- S761 Player Strips
- S770 Triggers
- S771 Video Writer
- S772 Show Desk
- S759 Quiz Desk
- S762 Clue Column

### M752U-A Up/Down Timer

#### What it is for

The M752U-A counts up or down and sends its count as LTC (Linear Timecode). Use it for the time to a break, the length of an item, or a time that other equipment must follow. It is timer A of a pair. Its input is the local time of this computer.

#### How it works

The Audio Tap holds the count and makes the timecode, so the count goes on when you close the page. The timecode is mono audio in the flow M752U-A TIMER. It always has the same time as the screen. A count that stands still sends the same frame again and again. A down count that gets to zero goes on upward as overtime. The frame rate, the brightness and the presets are common to timer A and timer B.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Small line** | Shows the direction, the frame rate and what the last key did. It shows OVER in overtime and NO TAP without the Audio Tap. |
| 2 | **Count screen** | Shows the count, with a minus sign while it runs down. The first colon blinks from 10 seconds left, the second also from 5 seconds. |
| 3 | **SEC/FRM** | Changes the screen between hours, minutes and seconds, and minutes, seconds and frames. SHIFT and this key (GPI) do nothing: no contact is connected. |
| 4 | **UP/DN** | Sets the direction of the count. It starts at down. The small line shows UP or DN. |
| 5 | **INPUT** | Shows and sends the time of day in place of the count. Timer A shows the local time. The lamp lights while it is on. With SHIFT (RTN-IN), the time of day comes back when a down count gets to zero. |
| 6 | **CLEAR** | Takes off the last digit that you typed. With SHIFT (CLR ALL), it stops the count, empties the queue and shows dashes. |
| 7 | **0 to 9** | Type a time from the right, as on a calculator, at most six digits. 1 3 0 0 is 13 minutes. |
| 8 | **PRESET** | Stores or recalls a time in one of 20 places. Type a time, then PRESET and a digit: it stores. PRESET and a digit alone: it recalls. SHIFT before the digit gives places 10 to 19. |
| 9 | **+** | Adds: type a time, push +, type the second time, push START/STOP for the sum. With SHIFT (INC), the count gets one second more, or one frame more on the frames screen. |
| 10 | **−** | Subtracts in the same way. With SHIFT (DEC), the count gets one second or one frame less. |
| 11 | **SHIFT** | Gives the next key its small legend. The lamp lights while it waits. SHIFT 0 steps the frame rate, SHIFT 1 the brightness. SHIFT 2 swaps the two inputs, SHIFT 4 swaps the two timers. SHIFT 9 hides the zeros at the front. |
| 12 | **START/STOP** | Takes the typed time and runs it. With nothing typed, it runs or stops the count. The lamp lights while the count runs. With SHIFT (FOLLOW), the count runs and then runs one more time, with no gap. FOLLOW starts both timers. |

#### How to count down to the end of a break

1. Push UP/DN until the small line shows DN.
2. Type 2 0 0 for two minutes.
3. Push START/STOP at the start of the break.
4. Watch the colons: they blink in the last 10 seconds.

**Result:** The count gets to zero at the end of the break. Then it counts upward and shows how late you are.

#### How to store the usual length of a break

1. Type the length, such as 2 0 0.
2. Push PRESET, then 1.
3. Push PRESET, then 1 again when you need the length.
4. Push START/STOP to run it.

**Result:** Place 1 holds the time and its direction. It stays there after a restart of the Audio Tap.

#### How to send the count to a timecode reader

1. Push SHIFT, then 0, until the small line shows the frame rate of the reader.
2. Open the source list of the reader.
3. Pick the flow M752U-A TIMER.
4. Push START/STOP.

**Result:** The reader shows the same time as the count screen.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The small line shows NO TAP and the keys are dim. | The Audio Tap does not run on this computer. It holds the counts. | Start the Ward-Beck Audio Tap. |
| The count jumps while it runs. | You typed a digit. A digit replaces the running count at once, and the timecode follows. | Do not type on a timer that is in use. Prepare the next time on the M752U-B. |
| START/STOP does not run the timer, but shows a sum. | You pushed + or − before. Then START/STOP is the equals key. | Push START/STOP one more time to run the result. |
| The screen shows the time of day. | INPUT is on. | Push INPUT until its lamp is off. |

#### Good to know

- The computer keyboard drives the timer that glows. Enter is START/STOP, Delete is CLEAR, / is UP/DN, and \* goes to the other timer.
- The two timers also give tallies: running, 10 seconds left, at zero and overtime. A cue light M752U-Q can follow them.

### M752U-B Up/Down Timer

#### What it is for

The M752U-B is timer B of the pair: a second count that is independent of the M752U-A. Use it to prepare the next time while timer A is in use, or to show UTC (Coordinated Universal Time).

#### How it works

The keys are the same as on timer A, but the input of timer B is UTC, not the local time. The Audio Tap holds the count and sends it as LTC (Linear Timecode) in the mono flow M752U-B TIMER. A stereo flow, M752U-AB TIMERS, has timer A on the left and timer B on the right. A setting that you change with SHIFT and a digit changes for the two timers.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Small line** | Shows the direction, the frame rate and what the last key did on timer B. |
| 2 | **Count screen** | Shows the count of timer B, with a minus sign while it runs down. The colons blink near zero: one from 10 seconds, two from 5 seconds. |
| 3 | **SEC/FRM** | Changes the screen between hours, minutes and seconds, and minutes, seconds and frames. SHIFT and this key (GPI) do nothing: no contact is connected. |
| 4 | **UP/DN** | Sets the direction of the count. It starts at down. The small line shows UP or DN. |
| 5 | **INPUT** | Shows and sends the time of day in place of the count. Timer B shows UTC. The lamp lights while it is on. With SHIFT (RTN-IN), the time of day comes back when a down count gets to zero. |
| 6 | **CLEAR** | Takes off the last digit that you typed. With SHIFT (CLR ALL), it stops the count, empties the queue and shows dashes. |
| 7 | **0 to 9** | Type a time from the right, as on a calculator, at most six digits. 1 3 0 0 is 13 minutes. |
| 8 | **PRESET** | Stores or recalls a time in one of 20 places. Type a time, then PRESET and a digit: it stores. PRESET and a digit alone: it recalls. SHIFT before the digit gives places 10 to 19. |
| 9 | **+** | Adds: type a time, push +, type the second time, push START/STOP for the sum. With SHIFT (INC), the count gets one second more, or one frame more on the frames screen. |
| 10 | **−** | Subtracts in the same way. With SHIFT (DEC), the count gets one second or one frame less. |
| 11 | **SHIFT** | Gives the next key its small legend. The lamp lights while it waits. SHIFT 0 steps the frame rate, SHIFT 1 the brightness. SHIFT 2 swaps the two inputs, SHIFT 4 swaps the two timers. SHIFT 9 hides the zeros at the front. |
| 12 | **START/STOP** | Takes the typed time and runs it. With nothing typed, it runs or stops the count. The lamp lights while the count runs. With SHIFT (FOLLOW), the count runs and then runs one more time, with no gap. FOLLOW starts both timers. |

#### How to send UTC as timecode

1. Push INPUT until its lamp lights.
2. Push SEC/FRM if you want to see the frames.
3. Pick the flow M752U-B TIMER at the equipment that needs the time.

**Result:** The screen and the timecode show UTC.

#### How to find the length that is left in a programme

1. Type the full length, such as 2 8 3 0.
2. Push −.
3. Type the length that you used.
4. Push START/STOP for the result.
5. Push START/STOP again to run it.

**Result:** The screen shows the time that is left, and counts it down when DN is set.

#### How to run the same count two times with no gap

1. Push UP/DN until the small line shows DN.
2. Type the length of one part.
3. Push SHIFT, then START/STOP.
4. Watch the small line: it shows FOLLOW and the number in the queue.

**Result:** At zero the count starts again at the full length. Timer A also starts when you do this.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The small line shows NO TAP and the keys are dim. | The Audio Tap does not run on this computer. It holds the counts. | Start the Ward-Beck Audio Tap. |
| INPUT shows the local time, not UTC. | SHIFT 2 swapped the inputs of the two timers. | Push SHIFT, then 2. The small line shows INPUT A LOCAL B UTC. |
| Timer A started when you pushed a key on timer B. | SHIFT and START/STOP is FOLLOW, and FOLLOW runs the two timers. | Stop timer A with its own START/STOP. |
| The screen shows dashes. | CLR ALL emptied the timer. | Type a time, or recall one with PRESET and a digit. |

#### Good to know

- A push on this module makes it glow. The computer keyboard then drives timer B.

### M752U-L UDT-5701 Up / Down Timer

#### What it is for

The M752U-L puts timer A and timer B on one face with one set of keys. Use it when one operator runs the two counts. It is the same pair of timers as the M752U-A and the M752U-B, shown in the LEITCH look.

#### How it works

CHAN selects the timer that the keys drive. The two screens always show the two counts. The Audio Tap holds the counts and sends each one as LTC (Linear Timecode): M752U-A TIMER, M752U-B TIMER, and the stereo pair M752U-AB TIMERS. LISTEN plays the pair on this computer. Input A is the local time and input B is UTC (Coordinated Universal Time).

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Screens A and B** | Show the two counts, A above B. A minus sign shows a down count. The colons blink in the last 10 seconds. |
| 2 | **DISPLAY** | Dims one of the two screens. The next push dims the other one. The lamps A and B show the bright screen. |
| 3 | **CHAN** | Selects timer A or timer B for all keys below. The lamps A and B show which one. |
| 4 | **SEC/FRM** | Changes the selected screen between seconds and frames. Its GPI function has no contact. |
| 5 | **UP DN** | Sets the direction. The left lamp lights for up, the right lamp for down. |
| 6 | **INPUT** | Shows and sends the time of day on the selected timer. The lamps A and B show where it is on. With SHIFT, the time of day comes back after a down count. |
| 7 | **CLEAR** | Takes off the last digit. With SHIFT (CLR ALL), it stops the selected timer and shows dashes. |
| 8 | **0 to 9** | Type the time from the right, at most six digits. |
| 9 | **PRESET** | Stores a typed time under the next digit, or recalls it when nothing is typed. The lamp lights while it waits for the digit. |
| 10 | **+** | Adds a second time. START/STOP gives the sum. With SHIFT (INC), one step more. |
| 11 | **−** | Subtracts a second time. With SHIFT (DEC), one step less. |
| 12 | **SHIFT** | Gives the next key the blue legend. SHIFT 0 steps the frame rate, SHIFT 1 the brightness, SHIFT 2 swaps the inputs, SHIFT 4 swaps the timers. |
| 13 | **START/STOP** | Runs a typed time, else runs or stops the selected timer. With SHIFT (FOLLOW DUAL), the selected count runs two times and both timers start. |
| 14 | **LISTEN** | Plays the two timecodes on the sound card of this computer, A left and B right. A second push stops them. |
| 15 | **Input label** | Shows which input each timer has: A LOCAL · B UTC, or the reverse. |

#### How to run a programme time and an item time together

1. Push CHAN until lamp A lights.
2. Type the length of the programme and push START/STOP.
3. Push CHAN until lamp B lights.
4. Type the length of the item and push START/STOP.

**Result:** Screen A counts down the programme. Screen B counts down the item.

#### How to check the timecode by ear

1. Push START/STOP on the two timers.
2. Push LISTEN.
3. Listen to the left side for A and to the right side for B.
4. Push LISTEN again to stop.

**Result:** You hear the timecode signal on each side while LISTEN is on.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The keys change the wrong timer. | CHAN is on the other timer. | Look at the lamps of CHAN and push it one time. |
| One screen is hard to read. | DISPLAY dimmed it. | Push DISPLAY. |
| The keys are dim. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |

#### Good to know

- This face shows in the LEITCH look, in place of the M752U-A and the M752U-B.
- On the computer keyboard, \* does the same as CHAN.

### M752S-C Scoreboard Game Clock

#### What it is for

The M752S-C is the desk of the timekeeper in an arena. It runs the game clock, the period and the horn lamp of the M752S scoreboard. Its times are for ice hockey: a period of 20:00 that runs down.

#### How it works

The Audio Tap holds the game. Each part goes out as its own data stream, SMPTE ST 2110-40 (ancillary data on the network), ten times a second. The clock, the period and the horn are three of these streams. The penalties on the S751-H and the S751-V run only while this clock runs. At 0:00 the clock stops and the horn part is on for 1.1 seconds.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Clock screen** | Shows the game clock of the Audio Tap, minutes and seconds. |
| 2 | **START** | Runs the clock. The key shows STOP while the clock runs, and the next push stops it. |
| 3 | **RESET 20:00** | Stops the clock and sets it to 20:00. |
| 4 | **Time box** | Holds the time for SET, as minutes and seconds. A number with no colon is seconds. It starts at 20:00 and takes 99:59 at most. |
| 5 | **SET** | Puts the typed time on the clock. A clock that runs goes on from the new time. |
| 6 | **PERIOD −** | Goes back one period. |
| 7 | **PERIOD +** | Goes to the next period, 9 at most. It does not change the clock. |
| 8 | **Period screen** | Shows the period. |
| 9 | **HORN** | Puts the horn part on for 1.1 seconds. It is a lamp and a data stream; this module makes no sound. |
| 10 | **Horn lamp** | Lights while the horn part is on. |

#### How to keep the time of a hockey period

1. Push RESET 20:00 before the face-off.
2. Push START when the referee drops the puck.
3. Push STOP at each whistle.
4. Push START at the next face-off.
5. Let the clock run to 0:00 at the end.

**Result:** The clock stops at 0:00 and the horn lamp lights. The penalties lost time only while the clock ran.

#### How to correct the clock after a late stop

1. Push STOP.
2. Ask the referee for the correct time.
3. Type the time in the box, such as 12:34.
4. Push SET.
5. Push START at the face-off.

**Result:** The clock goes on from the time that the referee gave.

#### How to prepare the next period

1. Push PERIOD + one time.
2. Push RESET 20:00.
3. Look at the M752S to see the new period and 20:00.

**Result:** The board shows the new period with a full clock that stands still.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The keys are dim and the clock does not run. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |
| START does nothing at 0:00. | A clock at zero cannot run. | Push RESET 20:00, or type a time and push SET. |
| SET does nothing. | The typed text is not a time, such as 1:75. | Type minutes and seconds, with 59 seconds at most. |

#### Good to know

- This clock belongs to the M752S and its desks. A game that you make on the S750 has a clock of its own.

### M752S-GH Scoreboard Home Score

#### What it is for

The M752S-GH keeps the score of the home team on the arena scoreboard. The scorekeeper pushes a key when the referee confirms a goal for HOME.

#### How it works

Each push goes to the Audio Tap, which holds the score. The Tap sends it as the stream HOME, SMPTE ST 2110-40 (ancillary data on the network). The M752S and other receivers take that stream alone, without the clock or the other team. The score is from 0 to 199.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Score screen** | Shows the HOME score that the Audio Tap holds. |
| 2 | **+1** | Adds one: a goal in hockey. |
| 3 | **+2** | Adds two, for a sport that gives two points. |
| 4 | **+3** | Adds three, for a sport that gives three points. |
| 5 | **−1** | Takes one off. The score does not go below 0. |

#### How to put a home goal on the board

1. Wait until the referee points at the net.
2. Push +1.
3. Look at HOME on the M752S.

**Result:** The two screens show the new score.

#### How to take a goal off after a video review

1. Wait for the decision of the referee.
2. Push −1 on the team that lost the goal.
3. Correct the time on the M752S-C if the referee gives a new time.

**Result:** The score is back, and the clock has the time of the restart.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows the new score, but the scoreboard does not. | HOME on the M752S takes another stream. | Push HOME on the M752S and pick OWN: SCOREBOARD HOME. |
| The keys are dim. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |
| −1 does nothing. | The score is 0. | Check that you want this team and not VISITOR. |

#### Good to know

- The module keeps no names. To give a goal to a player, use the S752 with the S760 or the S761.

### M752S-GV Scoreboard Visitor Score

#### What it is for

The M752S-GV keeps the score of the visiting team. Keep it beside the M752S-GH, so that the scorekeeper has one module for each team.

#### How it works

The Audio Tap adds each push to the visitor score, from 0 to 199. The score leaves as its own stream, VISITOR, in SMPTE ST 2110-40 (ancillary data on the network). A graphics machine can thus take the visitor score without the home score.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Score screen** | Shows the VISITOR score that the Audio Tap holds. |
| 2 | **+1** | Adds one: a goal in hockey. |
| 3 | **+2** | Adds two, for a sport that gives two points. |
| 4 | **+3** | Adds three, for a sport that gives three points. |
| 5 | **−1** | Takes one off. The score does not go below 0. |

#### How to put a visitor goal on the board

1. Watch the signal of the referee.
2. Push +1.
3. Look at VISITOR on the M752S.

**Result:** VISITOR on the board has the new score.

#### How to move a goal from HOME to VISITOR

1. Push −1 on the M752S-GH.
2. Push +1 on the M752S-GV.
3. Read the two scores aloud to the announcer.

**Result:** Each team has the correct score.

#### How to start a new game at zero

1. Push −1 until the screen shows 00.
2. Do the same on the M752S-GH.
3. Push RESET 20:00 on the M752S-C.

**Result:** The board is ready for the first period.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows the new score, but the scoreboard does not. | VISITOR on the M752S takes another stream. | Push VISITOR on the M752S and pick OWN: SCOREBOARD VISITOR. |
| The keys are dim. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |
| The wrong team got the goal. | The key of the other module was pushed. | Push −1 there, then +1 here. |

### S751-H Scoreboard Home Penalties

#### What it is for

The S751-H puts the penalties of the home team on the arena scoreboard and counts them down. The penalty timekeeper uses it when a HOME player goes to the penalty box.

#### How it works

A penalty runs only while the game clock of the M752S-C runs. The board has two rows for each team, PEN 1 and PEN 2. At 0:00 a penalty goes off the board. The Audio Tap sends each row as its own stream, SMPTE ST 2110-40 (ancillary data on the network). A third penalty waits in this page until a row is free.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Number box** | Takes the number of the player, two digits at most. |
| 2 | **Time box** | Takes the length as minutes and seconds. It starts at 2:00. |
| 3 | **2:00** | Writes 2:00 in the time box of its row: a minor penalty. |
| 4 | **5:00** | Writes 5:00 in the time box of its row: a major penalty. |
| 5 | **ON** | Puts the number and the time on the board. The key lights while the penalty is on. Enter in one of the boxes does the same. |
| 6 | **CLR** | Takes the penalty off the board and empties the number box. |
| 7 | **Time left** | Shows the player and the time that is left, beside each row that is on. |
| 8 | **WAIT** | Puts the number and the time of PEN 1 in the line. They go on when a row is free. |
| 9 | **Line** | Lists the penalties that wait. |

#### How to give a home player a minor penalty

1. Stop the game clock on the M752S-C at the whistle.
2. Type the number of the player in PEN 1.
3. Push 2:00.
4. Push ON.
5. Start the game clock at the face-off.

**Result:** The M752S shows the number and 2:00 under HOME. The time runs down with the clock.

#### How to end a minor penalty after a goal against HOME

1. Stop the game clock.
2. Add the goal on the M752S-GV.
3. Push CLR on the row that the referee names.
4. Start the clock at the face-off.

**Result:** The row is dark and the player can go back on the ice.

#### How to put on a third penalty

1. Type the number and the time in PEN 1.
2. Push WAIT.
3. Look at the line beside WAIT.

**Result:** The penalty goes on when PEN 1 or PEN 2 ends.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The penalty does not count down. | The game clock stands still. | Push START on the M752S-C. |
| ON makes the time full again. | ON sends the number and the time from the boxes, also for a row that is on. | Type the time that is left, then push ON again. |
| A penalty that waited is lost. | You loaded the page again. The line is only in the page. | Type it again and push WAIT. |

### S751-V Scoreboard Visitor Penalties

#### What it is for

The S751-V does for the visiting team what the S751-H does for HOME. It shows two penalties at a time and keeps more in a line. The penalty timekeeper uses the two modules side by side.

#### How it works

PEN 1 and PEN 2 are the two visitor rows of the M752S. The Audio Tap counts them with the game clock and sends each row as its own stream, SMPTE ST 2110-40 (ancillary data on the network). When a row ends, the first penalty behind WAIT goes on in its place. That line is only in this page.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Number box** | Takes the number of the player, two digits at most. |
| 2 | **Time box** | Takes the length as minutes and seconds. It starts at 2:00. |
| 3 | **2:00** | Writes 2:00 in the time box of its row: a minor penalty. |
| 4 | **5:00** | Writes 5:00 in the time box of its row: a major penalty. |
| 5 | **ON** | Puts the number and the time on the board. The key lights while the penalty is on. Enter in one of the boxes does the same. |
| 6 | **CLR** | Takes the penalty off the board and empties the number box. |
| 7 | **Time left** | Shows the player and the time that is left, beside each row that is on. |
| 8 | **WAIT** | Puts the number and the time of PEN 1 in the line. They go on when a row is free. |
| 9 | **Line** | Lists the penalties that wait. |

#### How to give a visitor a major penalty

1. Stop the game clock at the whistle.
2. Type the number of the player in a row that is free.
3. Push 5:00, then ON.
4. Start the clock at the face-off.

**Result:** The M752S shows the number and 5:00 under VISITOR.

#### How to correct the number of a player

1. Type the correct number in the same row.
2. Read the time that is left and type it in the time box.
3. Push ON.

**Result:** The row shows the new number and goes on from the typed time.

#### How to keep two players of the same team in the box

1. Put the first player in PEN 1 and push ON.
2. Put the second player in PEN 2 and push ON.
3. Watch the time beside each row.

**Result:** The two penalties run together with the clock.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The penalty does not count down. | The game clock stands still. | Push START on the M752S-C. |
| ON makes the time full again. | ON sends the number and the time from the boxes, also for a row that is on. | Type the time that is left, then push ON again. |
| WAIT puts the penalty on at once. | One of the two rows was free. | Use WAIT only when PEN 1 and PEN 2 are on. |

#### Good to know

- WAIT always reads the boxes of PEN 1, also when PEN 2 will be free first.

### M752S Arena Scoreboard

#### What it is for

The M752S is the arena scoreboard: game clock, scores, period, penalties and horn. Use it to see what the audience and the graphics receive. It shows only what comes in on the network, so it is also a check of the streams.

#### How it works

Each part of the board receives its own data stream, SMPTE ST 2110-40 (ancillary data on the network). At the start each part takes the stream of this Audio Tap, which the M752S-C, M752S-GH, M752S-GV, S751-H and S751-V drive. You can give a part the stream of another machine. A part with no stream for two seconds goes dark.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Game clock** | Shows minutes and seconds. A push opens the list of streams for the clock. |
| 2 | **HOME** | Shows the home score. A push picks its stream. |
| 3 | **PENALTY under HOME** | Two rows: the number of the player and the time that is left. A push on a row picks its stream. |
| 4 | **PERIOD** | Shows the period. A push picks its stream. |
| 5 | **HORN** | The lamp lights while the horn part is on. A push picks its stream. |
| 6 | **VISITOR** | Shows the visitor score. A push picks its stream. |
| 7 | **PENALTY under VISITOR** | Two rows for the visiting team. |
| 8 | **Status line** | Shows ALL 9 STREAMS IN, or the names of the parts that receive nothing. It shows NO TAP without the Audio Tap. |

#### How to check the board before the game

1. Read the status line until it shows ALL 9 STREAMS IN.
2. Push HORN on the M752S-C and watch the lamp here.
3. Push +1, then −1, on the M752S-GH and on the M752S-GV.
4. Push PERIOD + and −, and look at PERIOD.

**Result:** Each part changes when its desk changes.

#### How to show the clock of another scoreboard

1. Push the game clock.
2. Find the stream under ST 2110-40 ON THE NETWORK.
3. Pick it.
4. Compare the time with the other board.

**Result:** The clock comes from the other machine. The scores still come from this one.

#### How to go back to your own stream

1. Push the part.
2. Pick the first line of the list, which starts with OWN.

**Result:** The part follows the desks of this console again.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A part is dark and the status line names it. | Its stream stopped, or the part takes a stream that is gone. | Push the part and pick its OWN stream. |
| The status line shows NO TAP. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |
| The penalty rows are dark, but no part is missing. | No penalty is on. That is correct. | Push ON on the S751-H or the S751-V to put one on. |

#### Good to know

- The games of the S750 have a board of their own, the S763. They do not drive the M752S.

### M752U-S Speaker Timer

#### What it is for

The M752U-S counts down the time of a speaker at a conference or in a debate. The operator loads a speaker, starts the time and gives more or less time. It has the keys of the M752U-B, but with functions for speakers.

#### How it works

The timer takes the length, the yellow point and the red point of each speaker from the M752U-R. It runs in this page, and this browser keeps it. The count also goes to the M752U-T, and the colour goes to the lamps of the M752U-T and the M752U-Q. After zero the count goes on as overtime with a plus sign. With the Audio Tap, the state also goes out as tallies for other equipment.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Small line** | Shows DN or UP and the name of the speaker, or what the last key did. With INPUT on, it shows who is next. |
| 2 | **Count screen** | Shows minutes and seconds in the colour of the lamp. While you type, it shows the typed time. |
| 3 | **SEC/FRM** | With SHIFT (YEL): the time that you typed becomes the yellow point of this speaker, in time left. |
| 4 | **UP/DN** | Shows the time that is used in place of the time that is left. The lamps do not change. |
| 5 | **INPUT** | Shows the name of the next speaker. The lamp lights while it is on. With SHIFT (RED), the typed time becomes the red point. |
| 6 | **CLEAR** | Empties what you typed. With nothing typed, it stops the count and goes back to the full length. With SHIFT (CLR ALL), it loads the first speaker. |
| 7 | **0 to 9** | Type minutes and seconds from the right, four digits at most. |
| 8 | **PRESET** | Stops the count and loads the length of this speaker from the M752U-R. |
| 9 | **+** | Adds 30 seconds, also while the count runs. With SHIFT (NEXT), it loads the next speaker. |
| 10 | **−** | Takes 30 seconds off. With SHIFT (PREV), it loads the speaker before. |
| 11 | **SHIFT** | Gives the next key its small legend. The lamp lights while it waits. |
| 12 | **START/STOP** | Runs or stops the count. With a typed time, it takes that time and runs it. The lamp lights while the count runs. |

#### How to time one speaker

1. Push GO beside the speaker on the M752U-R.
2. Read the name on the small line.
3. Push START/STOP at the first word.
4. Push + to give 30 seconds more.
5. Push START/STOP at the end.

**Result:** The speaker sees green, then yellow, then red. The count shows how long the talk was late or early.

#### How to go to the next speaker

1. Push INPUT and read who is next.
2. Push INPUT again.
3. Push SHIFT, then +.
4. Push START/STOP when the speaker starts.

**Result:** The timer has the length and the points of the new speaker.

#### How to set a yellow point during the event

1. Type the time left, such as 1 3 0.
2. Push SHIFT.
3. Push SEC/FRM.

**Result:** The small line shows YEL 01:30. The M752U-R keeps it for this speaker.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The count stopped and shows the full length. | CLEAR was pushed with nothing typed. | Type the time that is left and push START/STOP. |
| The yellow point did not change. | SHIFT came before the digits. A digit ends SHIFT. | Type the time first, then push SHIFT, then SEC/FRM. |
| The green lamp lights before the speaker starts. | You loaded the speaker with PRESET, + or −. | Push GO on the M752U-R. The lamps then stay dark until the start. |

#### Good to know

- A load of the page stops the count. The rundown stays in this browser.

### M752U-T Cue Timer

#### What it is for

The M752U-T shows a speaker the three cue lights and the count on one module. Put it on a screen in front of the stage. It has no keys: the operator works on the M752U-S.

#### How it works

The count and the lamps come from the M752U-S. Green is on while there is time. Yellow comes on at the yellow point and red at the red point of the speaker on the M752U-R. After zero the red lamp flashes and the count goes up with a plus sign. A tally that you pick on an M752U-Q also lights the same colour here.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Count screen** | Shows the time left, or the time used when UP/DN is on up. Its colour is the colour of the lamp. |
| 2 | **GREEN** | Lights while the speaker has time. |
| 3 | **YELLOW** | Lights from the yellow point. For a new speaker this is 2:00 left. |
| 4 | **RED** | Lights from the red point. For a new speaker this is 0:30 left. It flashes in overtime. |

#### How to show the time to a speaker on stage

1. Open TURRETS, then SPEAKER TIMING, on the screen of the stage computer.
2. Push GO for the speaker on the M752U-R.
3. Tell the speaker what yellow and red mean.
4. Push START/STOP on the M752U-S at the first word.

**Result:** The speaker reads the time and sees the colour change.

#### How to check the lamps before the event

1. Type 1 on the M752U-S and push START/STOP.
2. Watch red for one second, then the flash.
3. Push SHIFT, then CLEAR, on the M752U-S.

**Result:** Red lights and then flashes. The timer is back at the first speaker.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| No lamp is on. | The speaker is loaded, but the count did not start. | Push START/STOP on the M752U-S. |
| Two lamps are on. | One lamp follows the count, and one follows a tally. | Open the tally list on that M752U-Q and pick NONE. |
| The count on another computer is different. | Each browser runs its own speaker timer. | Use the same browser for the M752U-S and this screen. |

#### Good to know

- To light a lamp from a tally, use the M752U-Q of that colour.

### M752U-R Speaker Rundown

#### What it is for

The M752U-R is the running order of a conference or a debate. Write each speaker, the length of the talk and the points for the yellow and the red light. The producer sees who is on now and who is next.

#### How it works

Each row is one speaker. GO loads the row into the M752U-S with its length and points. The first row on the list is on now at the start. The next speaker does not start by itself: the operator loads each one. The list is kept in this browser.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **ON NOW** | Shows the name, the organization and the title of the speaker who is loaded. |
| 2 | **NEXT** | Shows the name and the organization of the speaker in the row below. |
| 3 | **NAME** | The name of the speaker, 32 characters at most. |
| 4 | **ORGANIZATION** | The organization of the speaker. |
| 5 | **TITLE** | The title of the talk, 40 characters at most. |
| 6 | **LENGTH** | The length of the talk, minutes and seconds. A number with no colon is minutes. A new row has 10:00. |
| 7 | **YELLOW** | The time left when the yellow light comes on. A new row has 2:00. |
| 8 | **RED** | The time left when the red light comes on. A new row has 0:30. |
| 9 | **GO** | Loads this speaker into the M752U-S and stops the count. |
| 10 | **▲** | Moves the row up one place. |
| 11 | **✕** | Takes the row out. The last row stays. |
| 12 | **+ SPEAKER** | Adds a row at the end. |

#### How to write a running order

1. Type the name, the organization and the title in the first row.
2. Type 15 in LENGTH for 15 minutes.
3. Type 3:00 in YELLOW and 1:00 in RED.
4. Push + SPEAKER for each speaker more.
5. Fill in the new rows.

**Result:** Each row has a speaker with a length and two points.

#### How to change the order during the event

1. Find the row of the speaker who must come earlier.
2. Push ▲ until the row is directly below ON NOW.
3. Read NEXT to check the name.

**Result:** The speaker is next. The speaker who talks now does not change.

#### How to bring a speaker on

1. Push GO in the row of the speaker.
2. Read ON NOW.
3. Push START/STOP on the M752U-S at the first word.

**Result:** The timer counts the length of that row.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The talk stopped when you pushed GO. | GO loads a speaker and stops the count. | Push GO only between two talks. |
| A time goes back to its old value. | The text was not a time. | Type minutes, or minutes and seconds with a colon, such as 12:30. |
| A new length does not change the count. | The count of this speaker already runs. | Use + and − on the M752U-S. They change it by 30 seconds. |

#### Good to know

- The yellow and the red point are time left, not time used.

### M752U-Q Cue Light

#### What it is for

The M752U-Q is one cue lamp on one module. The bucket has three: GREEN, YELLOW and RED. Use them as large lights for a speaker, or as lamps that follow another event, such as an open fader.

#### How it works

A lamp has two sources. The first is the M752U-S: the lamp of the present colour is on, and red flashes in overtime. The second is a tally, a signal that says on or off, which you pick on the module. The lamp is on when one of the two is on. The tallies come from the Audio Tap as NMOS IS-07 (Networked Media Open Specifications, event and tally).

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Lamp** | Lights in its colour: green, yellow or red. The red lamp flashes when the speaker is over time. |
| 2 | **SUBSCRIBE TO A TALLY** | Opens the list of tallies. The timers come first in the list. The key then shows the name of the tally. NONE takes it off. |

#### How to use the three lights for a speaker

1. Put the three modules where the speaker can see them.
2. Set the yellow and the red point on the M752U-R.
3. Push GO, then START/STOP on the M752U-S.

**Result:** Green lights at the start, then yellow, then red. Only one is on at a time.

#### How to light the red lamp when timer A is in overtime

1. Push SUBSCRIBE TO A TALLY on the red module.
2. Find TIMER A · OVERTIME in the list.
3. Pick it.
4. Run a short down count on the M752U-A.

**Result:** The red lamp comes on when timer A goes past zero.

#### How to light a lamp while a microphone is open

1. Push the tally key of the lamp.
2. Pick the CH ON tally of the fader.
3. Open the fader channel.

**Result:** The lamp is on while the channel is on.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The list has only NONE. | The Audio Tap does not run, so there are no tallies. | Start the Ward-Beck Audio Tap and open the list again. |
| The lamp stays on after the talk. | It follows a tally that is on. | Open the list and pick NONE. |
| No lamp lights when a speaker is loaded. | The count did not start. | Push START/STOP on the M752U-S. |

### S750 Sports Controller

#### What it is for

The S750 is the desk of the person who runs the whole event. Make the shows and the games here, pick the venue, put a game on the air and guard the dangerous keys. Each game then has its own bucket with its own desks.

#### How it works

You make a game with a key of the modules S750-1 to S750-8. The game is in the one venue that VENUE shows. At the start there is one game, HOCKEY in the ARENA. HORN, START and STOP drive the game on the air, or the picked game when none is on the air. The games are kept in this browser. With the Audio Tap, each game also sends its score as a data stream and its horn as sound.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **HORN** | Sounds the horn of the game for 1.1 seconds, here and in the sound flow of the game. |
| 2 | **START** | Starts the clock of the game on the air. |
| 3 | **STOP** | Stops that clock. |
| 4 | **PGM LOCK** | While it is on, the keys that show LOCK are refused: resets, RED flag, disqualify and END. It is on at the start. |
| 5 | **COLLECTION** | While it is on, each event goes into the log and the scores add up for each person. It is off at the start. |
| 6 | **VENUE** | Eight keys pick the venue: STAGE, ARENA, STADIUM, STUDIO, GATHERING, AUDIENCE, CONCERT HALL, OPEN FIELD. All shows move to it. A number shows how many it has. |
| 7 | **TITLE** | Takes the title for the next show, 24 characters at most. It is necessary when a show of the same type is there. The text beside it says why a show was refused. |
| 8 | **SHOWS** | One key for each show. A push picks it for the event log. |
| 9 | **ON AIR** | Puts the show on the air, or takes it off. Two shows at most are on the air. The first one also loads the console that you saved for the venue. |
| 10 | **END** | Ends the show and removes its bucket. Push it three times, with less than 4 seconds between. PGM LOCK guards it. |
| 11 | **EVENT LOG** | Lists the last 40 events of the picked show: time of day, game clock, period, kind and text. |

#### How to prepare a hockey game

1. Push ARENA at VENUE.
2. Push the key HOCKEY at SHOWS.
3. Push COLLECTION until it shows ON.
4. Push ON AIR beside HOCKEY.
5. Open the HOCKEY bucket in the SHOWS menu.

**Result:** HOCKEY is on the air. The log keeps each goal and each penalty.

#### How to run two games of the same sport

1. Type a title, such as COURT 2, in TITLE.
2. Push the key of the sport on its S750 module.
3. Look at SHOWS for the new key.
4. Push ON AIR for each game that you send.

**Result:** Each game has its own clock, score and people.

#### How to end a game after the event

1. Push ON AIR to take the game off the air.
2. Push PGM LOCK until it shows OFF.
3. Push END three times.
4. Push PGM LOCK again.

**Result:** The key and the bucket of the game are gone.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| TITLE IT shows beside the title. | A show of this type is there already. | Type a different title, then push the type again. |
| The log stays empty. | COLLECTION is off, or another show is picked. | Push COLLECTION to ON and push the key of the show. |
| START does not move the clock that you see. | Another game is on the air. | Use the START key on the desk of your game, or change ON AIR. |
| HOCKEY comes back after END. | The console always keeps one hockey game. | Leave it off the air when you do not need it. |

#### Good to know

- The event log does not work backward: events before COLLECTION ON are not there.
- A game takes no more than 199 points a side.

### S750-1 Shows

#### What it is for

The S750-1 makes the programmes that are not a sport: two quizzes and five talk formats. Use it when the studio must time segments, or run buzzers and points.

#### How it works

A push makes the show in the venue that the S750 shows. The show gets its own bucket in the SHOWS menu, and the S750 lists it. A quiz has a round clock: 60 seconds for GAME SHOW, 10 seconds for QUIZ BOWL. A talk format has a segment clock: 8 minutes, 12 for INTERVIEW and 5 for COMEDY SHOW. A lit key has a show already, and the number says how many. ● ON AIR marks one that is on the air.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **GAME SHOW and QUIZ BOWL** | Makes a show with the S759 QUIZ DESK: buzzers, a round clock and clue columns. |
| 2 | **Talk shows** | Makes a show with the S772 SHOW DESK: a segment clock and the names on the set. The keys are TALK SHOW, CALL-IN SHOW, INTERVIEW, ENTERTAINMENT SHOW and COMEDY SHOW. |

#### How to prepare a talk show

1. Push STUDIO at VENUE on the S750.
2. Push TALK SHOW here.
3. Open TALK SHOW in the SHOWS menu.
4. Type the names of the guests on the S760.
5. Push START on the S772 when the first segment starts.

**Result:** The board shows SEGMENT 1, the clock and the guests.

#### How to prepare two rounds of a game show with separate points

1. Type SEMIFINAL at NEW SHOW on the S750.
2. Push GAME SHOW here.
3. Type FINAL at NEW SHOW.
4. Push GAME SHOW again.

**Result:** The SHOWS menu has two game shows. Each one has its own podiums and points.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A second push on GAME SHOW makes nothing. | The first show of that type is there, so the next one must have a title. | Type a title at NEW SHOW on the S750, then push the key again. |
| A push on a lit key does not take the show off. | This module only makes shows. | Push END three times beside the show on the S750, with PGM LOCK off. |

### S750-2 Indoor Sports

#### What it is for

The S750-2 makes the games of an arena or a sports hall, from hockey and basketball to boxing and curling. HOCKEY is there from the start.

#### How it works

Each sport brings its own rules to its desk. HOCKEY has three periods of 20:00 and timed penalties. BASKETBALL has quarters of 12:00 and a shot clock of 24 or 14 seconds. BOXING has 12 rounds of 3:00. CURLING has 10 ends and a clock of 38:00. The game goes into the venue on the S750 and gets its own bucket. A lit key has a show already, and the number says how many. ● ON AIR marks one that is on the air.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Rally sports** | Makes a game with the S753 RALLY DESK: points, sets and the serve. The keys are PING PONG, BADMINTON, VOLLEYBALL and SQUASH. |
| 2 | **HOCKEY, BASKETBALL and HANDBALL** | Makes a game with the S752 GAME DESK: a game clock, scores and a period. |
| 3 | **Bouts** | Makes a game with the S754 BOUT DESK: rounds, points and warnings. The keys are BOXING, FENCING, JUDO, TAEKWONDO and WRESTLING. |
| 4 | **GYMNASTICS, WEIGHTLIFTING and FIGURE SKATING** | Makes a game with the S756 JUDGES: the marks of five judges. |
| 5 | **SPEED SKATING and TRACK CYCLING** | Makes a game with the S755 TIMING GATE: a time to the thousandth, laps and flags. |
| 6 | **CURLING** | Makes a game with the S757 END CARD: a card of ends or holes. |

#### How to prepare a basketball game

1. Push ARENA at VENUE on the S750.
2. Push BASKETBALL here.
3. Open BASKETBALL in the SHOWS menu.
4. Type the names and numbers on the S760.
5. Check that the S752 has the keys SHOT 24 and SHOT 14.

**Result:** The board shows 12:00, QUARTER 1 and a shot clock of 24.

#### How to prepare a boxing evening

1. Type the name of the bout at NEW SHOW on the S750.
2. Push BOXING here.
3. Do this again for each bout, with another title.
4. Put the first bout on the air on the S750.

**Result:** Each bout has its own rounds, points and warnings.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A second push on HOCKEY makes nothing. | The first show of that type is there, so the next one must have a title. | Type a title at NEW SHOW on the S750, then push the key again. |
| The desk has no shot clock. | Of the indoor sports, only BASKETBALL has one. | Check that you opened the correct game in the SHOWS menu. |

### S750-3 Fields Sports

#### What it is for

The S750-3 makes the games on grass, track and range: football, soccer, baseball, tennis, athletics, golf and more.

#### How it works

The desk follows the sport. FOOTBALL has quarters of 15:00, a play clock of 40 or 25 seconds and scores of 1, 2, 3 and 6. RUGBY SEVENS scores 5, 2 and 3 in halves of 7:00. SOCCER counts its halves upward. BASEBALL and SOFTBALL have innings and no clock. GOLF has a card of 18 holes for a group of four. A lit key has a show already, and the number says how many. ● ON AIR marks one that is on the air.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Rally sports** | Makes a game with the S753 RALLY DESK: points, sets and the serve. The keys are TENNIS, BASEBALL, SOFTBALL and CRICKET. |
| 2 | **ATHLETICS and MODERN PENTATHLON** | Makes a game with the S755 TIMING GATE: a time to the thousandth, laps and flags. |
| 3 | **Clock sports** | Makes a game with the S752 GAME DESK: a game clock, scores and a period. The keys are FOOTBALL, SOCCER, FIELD HOCKEY, RUGBY SEVENS, LACROSSE and FLAG FOOTBALL. |
| 4 | **ARCHERY and GOLF** | Makes a game with the S757 END CARD: a card of ends or holes. |
| 5 | **EQUESTRIAN and SHOOTING** | Makes a game with the S756 JUDGES: the marks of five judges. |

#### How to prepare a soccer match

1. Push STADIUM at VENUE on the S750.
2. Push SOCCER here.
3. Open SOCCER in the SHOWS menu.
4. Check that the board shows 0:00.
5. Push START at the kick-off.

**Result:** The clock counts upward from 0:00 in HALF 1.

#### How to prepare a football game

1. Push FOOTBALL here.
2. Open FOOTBALL in the SHOWS menu.
3. Type the two teams on the S760.
4. Check 15:00 and QUARTER 1 on the board.

**Result:** The S752 has +1, +2, +3 and +6 for each team, and SHOT 40 and SHOT 25.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The soccer clock starts at 45:00. | The game was made before the soccer clock started at 0:00. | Push RESET on the S752 in the first half. |
| A second push on TENNIS makes nothing. | The first show of that type is there, so the next one must have a title. | Type a title at NEW SHOW on the S750, then push the key again. |

#### Good to know

- For baseball, softball and cricket, read the note on innings in the manual of the S753.

### S750-4 Water Sports

#### What it is for

The S750-4 makes the races, the judged events and the water polo games of a pool, a lake or the sea.

#### How it works

Most of these sports are races against the clock, with a sheet of swimmers, crews or boats in place of two teams. SWIMMING counts heats with eight swimmers. SAILING has a countdown of 5:00 to the start. WATER POLO has quarters of 8:00, a shot clock of 30 or 20 seconds and exclusions of 20 seconds. SURFING has heats of 30:00. A lit key has a show already, and the number says how many. ● ON AIR marks one that is on the air.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Races** | Makes a game with the S755 TIMING GATE: a time to the thousandth, laps and flags. The keys are SWIMMING, ROWING, CANOE SLALOM, COASTAL ROWING, SAILING, OPEN WATER SWIMMING, TRIATHLON, MOTORBOAT, POWERBOAT and PERSONAL WATERCRAFT. |
| 2 | **DIVING, ARTISTIC SWIMMING and SURFING** | Makes a game with the S756 JUDGES: the marks of five judges. |
| 3 | **WATER POLO** | Makes a game with the S752 GAME DESK: a game clock, scores and a period. |

#### How to prepare a swimming heat

1. Push SWIMMING here.
2. Open SWIMMING in the SHOWS menu.
3. Type the swimmer and the country of each lane on the S760.
4. Push START on the S755 at the start signal.

**Result:** The board counts to the thousandth of a second, and LAP / SPLIT takes the times.

#### How to prepare a diving event

1. Push DIVING here.
2. Open DIVING in the SHOWS menu.
3. Type the divers in start order on the S760.
4. Type the difficulty of the first dive in DD on the S756.

**Result:** The S756 is ready for the five marks of the first dive.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A second push on SWIMMING makes nothing. | The first show of that type is there, so the next one must have a title. | Type a title at NEW SHOW on the S750, then push the key again. |
| The sailing clock counts down, not up. | SAILING starts with the 5:00 before the start of the race. | Let it run to 0:00. For the race time, type a longer time at SET. |

### S750-5 Street Sports

#### What it is for

The S750-5 makes the games of the city and the park: three by three basketball, beach volleyball, marathon, cycling, skateboarding and climbing.

#### How it works

THREE BY THREE is one game of 10:00 with a shot clock of 12 seconds and scores of 1 and 2. BEACH VOLLEYBALL has three sets. The judged sports have a clock for the run: 0:45 for SKATEBOARDING, 1:00 for BMX FREESTYLE and 4:00 for SPORT CLIMBING. The races count upward and keep splits. A lit key has a show already, and the number says how many. ● ON AIR marks one that is on the air.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **THREE BY THREE** | Makes a game with the S752 GAME DESK: a game clock, scores and a period. |
| 2 | **BEACH VOLLEYBALL** | Makes a game with the S753 RALLY DESK: points, sets and the serve. |
| 3 | **Judged sports** | Makes a game with the S756 JUDGES: the marks of five judges. The keys are BMX FREESTYLE, BREAKING, SKATEBOARDING and SPORT CLIMBING. |
| 4 | **Races** | Makes a game with the S755 TIMING GATE: a time to the thousandth, laps and flags. The keys are BMX RACING, MARATHON, ROAD CYCLING and MOUNTAIN BIKE. |

#### How to prepare a marathon

1. Push OPEN FIELD at VENUE on the S750.
2. Push MARATHON here.
3. Open MARATHON in the SHOWS menu.
4. Type the runners and their countries on the S760.
5. Push START on the S755 at the gun.

**Result:** The race time runs, and each LAP / SPLIT keeps the time at a point of the course.

#### How to prepare a three by three game

1. Push THREE BY THREE here.
2. Open its bucket in the SHOWS menu.
3. Type the four players of each team on the S760.
4. Push SHOT 12 on the S752 at the first possession.

**Result:** The board shows 10:00 and a shot clock of 12.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A second push on MARATHON makes nothing. | The first show of that type is there, so the next one must have a title. | Type a title at NEW SHOW on the S750, then push the key again. |
| The game is in the wrong venue. | A game goes into the venue that is lit on the S750. | Push the correct venue on the S750. All games move to it. |

### S750-6 Mountain Sports

#### What it is for

The S750-6 makes the events on snow and ice: bobsleigh, skiing, biathlon and the judged jumps and runs.

#### How it works

The races use a clock to the thousandth of a second. BOBSLEIGH has four runs and ALPINE SKIING has two. BIATHLON keeps misses and penalty loops as tallies. SKI JUMPING, SNOWBOARD and FREESTYLE SKIING go to five judges, with the high and the low mark dropped. A lit key has a show already, and the number says how many. ● ON AIR marks one that is on the air.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Races** | Makes a game with the S755 TIMING GATE: a time to the thousandth, laps and flags. The keys are BOBSLEIGH, ALPINE SKIING, CROSS-COUNTRY SKIING, BIATHLON, SKI MOUNTAINEERING and SNOWCROSS. |
| 2 | **FREESTYLE SKIING, SNOWBOARD and SKI JUMPING** | Makes a game with the S756 JUDGES: the marks of five judges. |

#### How to prepare a bobsleigh run

1. Push BOBSLEIGH here.
2. Open BOBSLEIGH in the SHOWS menu.
3. Type the sleds and their countries on the S760.
4. Push PICK for the first sled.
5. Push START on the S755 when the sled crosses the start line.

**Result:** The time runs. LAP / SPLIT takes the time at each point of the track.

#### How to prepare a ski jumping event

1. Push SKI JUMPING here.
2. Open its bucket in the SHOWS menu.
3. Type the jumpers in start order on the S760.
4. Set DD to 1.0 on the S756 when the event has no difficulty.

**Result:** The S756 waits for the five style marks of the first jump.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A second push on BOBSLEIGH makes nothing. | The first show of that type is there, so the next one must have a title. | Type a title at NEW SHOW on the S750, then push the key again. |
| The board does not show the distance of a jump. | The desk has marks and a difficulty, but no field for metres. | Record it with DIST M on the S758, and show the number in your own graphic. |

### S750-7 Motorsport Sports

#### What it is for

The S750-7 makes the races and the judged events on wheels, from open wheel and rally to drag racing and drifting.

#### How it works

The races go to the timing desk with laps, splits, time penalties and race control flags. OPEN WHEEL starts with 20 drivers on the sheet and DRAG RACING with two. TRIAL and DRIFTING go to the judges. TRIAL has 1:30 for each section. The RED flag is a guarded key in all of them. A lit key has a show already, and the number says how many. ● ON AIR marks one that is on the air.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Races** | Makes a game with the S755 TIMING GATE: a time to the thousandth, laps and flags. The keys are OPEN WHEEL, ELECTRIC RACING, ENDURANCE RACING, STOCK CAR, SPEEDWAY, RALLY, RALLYCROSS, HILLCLIMB, OFF-ROAD and MOTORCYCLE ROAD RACING. Then come MOTOCROSS, SUPERCROSS, DRAG RACING, KARTING and TIME ATTACK. |
| 2 | **TRIAL and DRIFTING** | Makes a game with the S756 JUDGES: the marks of five judges. |

#### How to prepare an open wheel race

1. Push OPEN WHEEL here.
2. Open OPEN WHEEL in the SHOWS menu.
3. Type the number, the driver and the team on the S760.
4. Push GREEN on the S755.
5. Push START when the lights go out.

**Result:** The board is green, shows LAP 1 and counts the race time.

#### How to prepare a drag race

1. Push DRAG RACING here.
2. Open its bucket in the SHOWS menu.
3. Type the two drivers on the S760.
4. Check that the clock on the S763 is at zero.

**Result:** The two drivers are on the sheet and the desk is ready for the start.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A second push on RALLY makes nothing. | The first show of that type is there, so the next one must have a title. | Type a title at NEW SHOW on the S750, then push the key again. |
| The desk shows one race time, not a time for each car. | The timing desk has one clock and one list of laps. | Push PICK for a car before LAP / SPLIT, so that its lap adds to that driver. |

#### Good to know

- PICK stays on the same driver after a lap. Push PICK again to take it off.

### S750-8 Historic Sports

#### What it is for

The S750-8 makes the sports that are old or rare: karate, pelota, croquet, real tennis, polo, rackets, roque and tug of war.

#### How it works

KARATE is one bout of 3:00 between AKA and AO, with 1, 2 or 3 points. POLO has six chukkas of 7:00. CROQUET has 12 hoops and ROQUE has 14 arches on a card. TUG OF WAR has three ends and no clock. PELOTA, REAL TENNIS and RACKETS count points and games. A lit key has a show already, and the number says how many. ● ON AIR marks one that is on the air.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **KARATE** | Makes a game with the S754 BOUT DESK: rounds, points and warnings. |
| 2 | **PELOTA, REAL TENNIS and RACKETS** | Makes a game with the S753 RALLY DESK: points, sets and the serve. |
| 3 | **CROQUET and ROQUE** | Makes a game with the S757 END CARD: a card of ends or holes. |
| 4 | **POLO and TUG OF WAR** | Makes a game with the S752 GAME DESK: a game clock, scores and a period. |

#### How to prepare a karate bout

1. Push KARATE here.
2. Open KARATE in the SHOWS menu.
3. Type the two names on the S760.
4. Check that the board shows AKA, AO and 3:00.

**Result:** The S754 has +1, +2 and +3 for each side: yuko, waza-ari and ippon.

#### How to prepare a polo match

1. Push OPEN FIELD at VENUE on the S750.
2. Push POLO here.
3. Open POLO in the SHOWS menu.
4. Type the four players of each team on the S760.

**Result:** The board shows CHUKKA 1 and 7:00.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A second push on KARATE makes nothing. | The first show of that type is there, so the next one must have a title. | Type a title at NEW SHOW on the S750, then push the key again. |
| The tug of war desk has no START key. | This sport has no game clock. | Push + when an end is won. Give the end to a team with +1. |

### S757 Productions

#### What it is for

The S757 shows the venues, and the crew of the venue that is chosen. Use it to go to another venue, and to see at one look who sits at each position. The end card for curling and golf has the same model number, but is another module.

#### How it works

A push chooses the venue in PLACEMENT. The intercom loads the show of that venue. There is one crew for all venues, so the names stay when the venue changes. Below the lit key is a list of each row of the crew with its short names and the names on tape. When a sport is on the map, its key stands first.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Venue keys** | Eight keys: STAGE, ARENA, STADIUM, STUDIO, GATHERING, STUDIO AUDIENCE, CONCERT HALL and OPEN FIELD. The lit key is the choice. |
| 2 | **Crew list** | One block for each row, such as CONTROL FRONT. Each entry is a short name and the name on its tape. Spare seats are not in the list. |

#### How to move the crew to another venue

1. Push the key of the venue.
2. Wait until the key lights.
3. Read the crew list below it.
4. Look at the foot of the S753: it names the venue.

**Result:** The placement and the intercom are those of the new venue. The names are the same.

#### How to find a seat with no name

1. Read the entries of each row.
2. Look for a short name with no tape beside it.
3. Type the name on the S773, the S753, the S754 or the S755.

**Result:** The name shows on its tape in the list.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A name is not in the list. | Its seat has no title, so it is a spare seat. | Type a title for the seat on the S773. |
| The games stay in the old venue. | The venue of the games is on the S750. | Push the venue on the S750 also. |

### S773 Crew Editor

#### What it is for

The S773 edits the crew: the rows, the seats and the names. Use it when your production has other positions than the built-in ones, such as a second graphics operator.

#### How it works

Each row has four seats and belongs to one room: CONTROL, REPLAY or ACQUISITIONS. A seat has a mnemonic for the intercom, a title and a name. The rooms S753, S754 and S755 draw the rows from here. The intercom matrix of this page takes the first 30 seats. The Audio Tap keeps the built-in crew. All of it is kept in this browser.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **ADD ROW** | Adds an empty row of four seats at the end, in the room CONTROL. |
| 2 | **BUILT-IN ROWS** | Puts the nine built-in rows back. The names on the tapes of those seats stay. |
| 3 | **State line** | Shows BUILT-IN ROWS or EDITED. |
| 4 | **ROW NAME** | The name of the row and of its intercom group, 24 characters at most. |
| 5 | **Room key** | Shows the room of the row. A push gives it to the next room. |
| 6 | **REMOVE** | Takes the row away, with its names. There is no question first. |
| 7 | **MNEMONIC** | The short name of the seat, four characters at most. |
| 8 | **TITLE** | What the person at the seat does. With no title, the seat is spare. |
| 9 | **NAME** | The person at the seat, 20 characters at most. |
| 10 | **◀ and ▶** | Swap the seat with the one before or after it. Mnemonic, title and name move together. |

#### How to add a position to the crew

1. Find a row with a spare seat.
2. Type a mnemonic of four characters, such as STAT.
3. Type the title, such as STATISTICS.
4. Type the name of the person.

**Result:** The seat shows in its room and on the S757.

#### How to add a row for a second replay team

1. Push ADD ROW.
2. Type the name of the row.
3. Push the room key until it shows REPLAY.
4. Fill in the seats.

**Result:** The S754 has one more row.

#### How to go back to the standard crew

1. Push BUILT-IN ROWS.
2. Read the state line.
3. Check the names on the S757.

**Result:** The nine standard rows are back.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A new position does not show on the intercom. | It is after the first 30 seats, or you look at the matrix of the Audio Tap. | Put the row in place of one that you do not use. |
| A seat shows ---- in its room. | It has no mnemonic. | Type a mnemonic for the seat. |
| A row went away by mistake. | REMOVE works at once. | Push ADD ROW and type it again. BUILT-IN ROWS brings back a standard row, but not its names. |

#### Good to know

- All text changes to capitals.

### S753 Control Room

#### What it is for

The S753 shows who sits where in the main control room: director, switcher, graphics, camera shading, producers and executive. Write a name at each seat before the show. The desk for tennis and volleyball has the same model number, but is another module.

#### How it works

The room has three rows of four seats. The seats stand from the middle outward, so the first seat of the row is second from the left. The standard front row is CGFX, CDIR, SWIT and SHAD, from left to right. The names belong to the one crew and stay when you go to another venue. Each row is a group of the intercom, and the seat has the same mnemonic there.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Seats** | Takes the name of the person, 20 characters at most. The grey text is the title of the seat. |
| 2 | **Mnemonic** | The short name of the seat, four characters at most. The intercom uses the same one. ---- is a spare seat. |
| 3 | **Row name** | FRONT, MIDDLE or BACK. Each row is one intercom group. |

#### How to write the crew of the control room

1. Find the seat DIRECTOR in the front row.
2. Type the name and push Enter.
3. Go on with SWITCHER, GRAPHICS and CAMERA SHADING.
4. Fill in the producers in the rows behind.

**Result:** Each seat has a name on tape. The S757 shows the same names.

#### How to change one person at a shift change

1. Push in the name at the seat.
2. Type the name of the new person.
3. Push Enter.

**Result:** The new name shows here, on the S757 and on the S773.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The seat shows SPARE. | It has no title. | Type a title and a mnemonic on the S773. |
| The names are the same in each venue. | There is one crew for all venues. | Type the new names when another crew comes in. |

#### Good to know

- To add a row or to move a seat, use the S773.

### S754 Replay Room

#### What it is for

The S754 shows who sits in the replay room: four replay operators, four playout positions, a producer and a director. The director uses it to call the correct operator by name. The desk for boxing and judo has the same model number, but is another module.

#### How it works

The front row has RPL1 to RPL4, the middle row PLY1 to PLY4. The back row has the producer RPRD and the director RDIR, with two spare seats. The seats stand from the middle outward: 3, 1, 2, 4. The rows are the intercom groups REPLAY FRONT, REPLAY MIDDLE and REPLAY BACK.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Seats** | Takes the name of the operator, 20 characters at most. The grey text is the title, such as REPLAY OPERATOR 1. |
| 2 | **Mnemonic** | The short name of the seat, four characters at most. The intercom uses the same one. ---- is a spare seat. |
| 3 | **Row name** | FRONT, MIDDLE or BACK. Each row is one intercom group. |

#### How to assign the replay operators

1. Decide which operator has which cameras.
2. Type each name at RPL1 to RPL4.
3. Type the playout operators at PLY1 to PLY4.
4. Read the names to the director.

**Result:** The director can call each operator by the name and the number.

#### How to use a spare seat for a fifth operator

1. Open the S773.
2. Find REPLAY BACK and a seat with no title.
3. Type RPL5 and REPLAY OPERATOR 5.
4. Come back here and type the name.

**Result:** The back row has a seat RPL5.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The seat order looks wrong: 3 comes before 1. | The seats are counted from the middle outward. | Read the mnemonic above the seat. |
| A name is gone. | The row was removed on the S773, or the site data of the browser was cleared. | Type the name again. |

### S755 Acquisitions Room

#### What it is for

The S755 shows who takes in the signals: four ingest seats, two remote feeds, two satellite feeds, a producer and an engineer. Use it to know who answers for a feed that is missing. The timing desk for races has the same model number, but is another module.

#### How it works

The front row has ING1 to ING4. The middle row has the feeds FED1, FED2, SAT1 and SAT2: type the person or the place at the other end. The back row has the producer APRD and the engineer AENG. The seats are names for the crew and the intercom. They do not switch a feed.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Seats** | Takes a name, 20 characters at most. The grey text is the title, such as SATELLITE FEED 1. |
| 2 | **Mnemonic** | The short name of the seat, four characters at most. The intercom uses the same one. ---- is a spare seat. |
| 3 | **Row name** | FRONT, MIDDLE or BACK. Each row is one intercom group. |

#### How to prepare the room for a remote

1. Type the ingest operators at ING1 to ING4.
2. Type the name of the remote truck at FED1.
3. Type the satellite operator at SAT1.
4. Type the engineer at AENG.

**Result:** Each feed has a person or a place that you can call.

#### How to find the person for a feed that is lost

1. Read which feed is lost.
2. Find its seat in the middle row.
3. Call the seat on the intercom by its mnemonic.

**Result:** You speak to the person who can bring the feed back.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A name does not change the feed. | The seat is only a label. | Pick the feed in the ROUTER or at the receiver. |
| You see other rows than these. | The crew was edited on the S773. | Push BUILT-IN ROWS on the S773 if you want the standard rows. |

### S756 Cinema Monitor

#### What it is for

The S756 keeps the monitor level of the cinema speakers for each venue, as a number in decibels. It also names the programme that is on. The judges desk has the same model number, but is another module.

#### How it works

The face shows the name of the sport on the air, or of the picked game when none is on the air. The level belongs to the venue on the S750 and is kept in this browser. In this version the level is only a number on the face: it does not change a sound output. The picture is a sign, not a video signal.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **PROGRAMME** | Shows the sport on the air, or NO GAME. |
| 2 | **Speakers** | Show the layout: L, C, R, LS, RS and SUB. They are signs, not keys. |
| 3 | **−** | Takes 1 dB off, down to −40 dB. |
| 4 | **Level** | Shows the level. 0 dB is the reference. |
| 5 | **+** | Adds 1 dB, up to +12 dB. |
| 6 | **0** | Goes back to 0 dB. |

#### How to write down the monitor level of a venue

1. Set the level at the real monitor controller of the room.
2. Pick the venue on the S750.
3. Push − or + here until the same number shows.
4. Push 0 when the room is at reference.

**Result:** The number comes back each time you pick this venue.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| You push +, but the speakers do not get louder. | The level here has no connection to a sound output. | Use the monitor controls in MONITORING, then CINEMA. |
| The level is different from yesterday. | Another venue is picked. | Pick your venue on the S750. |

### S763 Sports Scoreboard

#### What it is for

The S763 is the scoreboard of one game. It has six different faces, and a face for quizzes and for talk shows: the sport decides which one you see. Use it to check what the desk did before the audience sees it.

#### How it works

The board draws the game that the desk of the same bucket keeps. It has no keys. A clock on the board moves four times a second. The Audio Tap sends the clock, the scores and the period of the game. They go out as SMPTE ST 2110-40 (ancillary data on the network). In OBS (Open Broadcaster Software), the source Ward-Beck Score draws that game.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Clock** | On the board of a sport with a clock. Shows minutes and seconds. |
| 2 | **SHOT** | On the board of a sport with a shot clock, such as basketball. Shows the seconds of the shot clock. |
| 3 | **Team names and scores** | On the boards of team sports, rally sports and bouts. Show the two sides and their points, 199 at most. |
| 4 | **Period** | On all boards; a race shows the lap. Shows the period, quarter, half, set, round, end or segment. |
| 5 | **◀ and ▶** | On the board of a clock sport. The lit arrow points to the side with the ball. |
| 6 | **FOULS and T.O.** | On the board of a clock sport. Show the team fouls and the time-outs that are left. |
| 7 | **Penalty lines** | On the board of a sport with penalties, below the score. Show the player and the time that is left, two lines for each side. |
| 8 | **SERVE and sets** | On the board of a rally sport. Show who serves, and the sets or games that each side won. |
| 9 | **WARNINGS** | On the board of a bout. Show the warnings of each corner. |
| 10 | **Race time and laps** | On the board of a race. Show the flag, the time to the thousandth, the last three laps and the time penalty. |
| 11 | **J1 to J5 and FINAL** | On the board of a judged sport. Show the five marks and the result. The two marks that do not count are dim. Three lamps show the lights of the judges. |
| 12 | **Card** | On the board of curling, golf and other end sports. Shows the points of each end with the total, or the strokes of each hole with the score to par. H marks the side with the hammer. |
| 13 | **Podiums** | On the board of a quiz. Show the points of each contestant, who buzzed first and the three cue lamps. |
| 14 | **Names** | On the board of a talk show. Show who is on the set. |

#### How to check the board before a game

1. Open the game in the SHOWS menu.
2. Read the two team names and correct them on the S760.
3. Give one point on the desk and take it off again.
4. Start and stop the clock, then reset it.

**Result:** The board follows each key of the desk.

#### How to show the score in OBS

1. Start the Ward-Beck Audio Tap.
2. Keep this page open.
3. Add the source Ward-Beck Score in OBS.
4. Pick the game in its list.

**Result:** OBS draws the clock, the period and the two scores.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The board does not change. | The desk that you use is in the bucket of another game. | Read the name at the foot of the board and of the desk. |
| The game goes away in OBS after half a minute. | The page with the game is closed. The Audio Tap removes a game that it does not hear for 30 seconds. | Open the page again and keep it open. |
| The scores of a tennis match are 1, 2, 3 and not 15, 30, 40. | The board counts points. | Say the tennis score aloud, or put it in your own graphic. |

#### Good to know

- This board is not the M752S. The M752S has its own desks in the TIMER bucket.

### S751 Penalties

#### What it is for

The S751 keeps the penalties of a game: hockey, lacrosse, water polo, field hockey, rugby sevens and other sports with timed penalties. It has one column for each side.

#### How it works

A push on a time starts a penalty. It goes to the player picked on the sheet, or to the side when nobody is picked. The time runs only while the game clock runs. At 0:00 the penalty goes off and the player goes to the bench. The scoreboard shows the first two penalties of each side.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Penalty times** | Start a penalty of the time on the key, for the side of the column. The times are those of the sport. |
| 2 | **Running penalties** | In the column of the side, while a penalty runs. Show the number of the player and the time left. NONE shows when the side has no penalty. |
| 3 | **CLR** | Takes all penalties of that side off, and puts the players on the bench. PGM LOCK guards it. |

#### How to give a player a penalty

1. Push STOP on the S752 at the whistle.
2. Push PICK for the player on the S760 or the S761.
3. Push the time in the column of the side.
4. Push START at the restart of the game.

**Result:** The number and the time show in the column and on the scoreboard, and the time runs.

#### How to take the penalties of a side off

1. Push PGM LOCK on the S750 until it shows OFF.
2. Push CLR in the column of the side.
3. Push PGM LOCK again.

**Result:** The column shows NONE.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The time of a penalty does not run. | The game clock is stopped. | Push START on the S752. |
| A penalty has no number, only a dash. | No player was picked before the push. | Push CLR, pick the player, and push the time again. |
| CLR shakes and does nothing. | PGM LOCK on the S750 is on. | Push PGM LOCK on the S750 to OFF, push CLR, then lock again. |

### S752 Game Desk

#### What it is for

The S752 is the desk of the scorekeeper for sports with a game clock: hockey, basketball, football, soccer, handball, water polo, rugby and others. It runs the clock, the scores, the period, the possession, the fouls and the time-outs.

#### How it works

The keys follow the sport. Hockey has +1, basketball +1, +2 and +3, football also +6, rugby +5, +2 and +3. A score goes to the team. It also goes to the player that you picked on the S760 or the S761, when COLLECTION is on. The penalties beside the desk run with this clock. With the Audio Tap, the score also goes out as a data stream.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **START** | Runs the game clock; the penalties and the shot clock run with it. The key shows STOP while it runs. |
| 2 | **RESET** | Stops the clock and sets it to the time on the key. For the first half of soccer that is 0:00, for the second 45:00. PGM LOCK guards it. |
| 3 | **Time box** | Holds the time for SET, as minutes and seconds. A number with no colon is seconds. |
| 4 | **SET** | Stops the clock and puts the typed time on it. |
| 5 | **+1, +2 …** | Add the points to the side of the row. The pick of the player goes off after it. |
| 6 | **−1** | Takes one point off that side. |
| 7 | **Period −** | Goes back one. The clock does not change. |
| 8 | **Period +** | Goes to the next one. When the sport has a clock, it stops and goes to the start of that period. For soccer that is 45:00. |
| 9 | **HORN** | Sounds the horn for 1.1 seconds, here and in the sound flow of the game. |
| 10 | **SHOT** | Only in a sport with a shot clock: basketball 24 and 14, water polo 30 and 20, football 40 and 25. Sets the shot clock or the play clock to the seconds on the key. |
| 11 | **POSS ◀▶** | Gives the ball to the other side. |
| 12 | **FOUL H** | Adds one team foul to home, and to the picked player when COLLECTION is on. No key takes a foul off. |
| 13 | **FOUL V** | Does the same for the visitor. |
| 14 | **T.O. H** | Takes one time-out from home and stops the clock. Each side starts with three. |
| 15 | **T.O. V** | Does the same for the visitor. |

#### How to score a goal in hockey

1. Push STOP when the referee points at the net.
2. Wait for the number of the scorer.
3. Push PICK for that player on the S760 or the S761.
4. Push +1 in the row of the team.
5. Push START at the face-off.

**Result:** The board has the goal, and the player has it on the strip when COLLECTION is on.

#### How to run the shot clock in basketball

1. Push START at the tip-off.
2. Push SHOT 24 when a team gets the ball.
3. Push POSS ◀▶ when the ball goes to the other side.
4. Push SHOT 14 after a rebound in attack.
5. Push +2, +3 or +1 for the basket.

**Result:** The board shows the seconds for the attack and the arrow of the team that has the ball.

#### How to put a hockey player in the penalty box

1. Push STOP at the whistle.
2. Push PICK for the player.
3. Push 2:00 on the penalties module, in the column of the team.
4. Push START at the face-off.

**Result:** The player is in the BOX on the S760, and the time runs with the clock.

#### How to go to the next period

1. Wait until the clock stops at 0:00.
2. Push + in the period row.
3. Check the new period and the full clock on the board.
4. Push START at the face-off or the kick-off.

**Result:** The new period starts with the full time.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A key shakes and does nothing. | PGM LOCK on the S750 is on, and the key shows LOCK. | Push PGM LOCK on the S750 to OFF, push the key, then lock again. |
| The clock of a soccer match that was made earlier starts at 45:00. | The match was made before the soccer clock started at 0:00. | Push RESET in the first half. The clock goes to 0:00. |
| The shot clock is at 0, but nothing sounds. | The shot clock has no horn of its own. | Push HORN when the attack is too late. |
| A goal went to no player. | No player was picked, or COLLECTION is off. | Push COLLECTION on the S750 to ON. Pick the player before the points. |

#### Good to know

- The Audio Tap sounds the horn in the sound flow when a clock that runs down gets to 0:00. This page does not.
- The fouls stay when the period changes.

### S753 Rally Desk

#### What it is for

The S753 is the desk beside the umpire for sports that count points and sets: tennis, volleyball, badminton, ping pong, squash and pelota. Baseball, softball and cricket use it also, for runs and innings.

#### How it works

There is no clock. Each point goes to a side, and to the picked player when COLLECTION is on. The key SET TO closes a set: it adds one set to the winner, puts the two scores at 0 and goes to the next set. The runs of baseball, softball and cricket stay. The word on the key follows the sport: SET, GAME or INNING. With the Audio Tap, the score also goes out as a data stream.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **+1** | Adds a point to the side of the row. Cricket has also +2, +3, +4 and +6. |
| 2 | **−1** | Takes a point off. |
| 3 | **Set − and +** | Change the number of the set. They do not change the points. |
| 4 | **HORN** | Sounds the horn, for a time-out or a change of ends. |
| 5 | **SERVE ◀▶** | Gives the serve to the other side. The board marks it. |
| 6 | **SET TO** | Two keys, one for each side. The set goes to that side, the points go to 0 and the next set starts. With INNING TO or INNINGS TO the runs stay. |
| 7 | **FAULT, LET, OUT, CHALLENGE** | Write the call of the umpire in the event log. They change no points. |

#### How to keep the score of a volleyball set

1. Push SERVE ◀▶ until the board marks the team that serves first.
2. Push +1 for the team that wins the rally.
3. Push SERVE ◀▶ when the other team gets the serve.
4. Push SET TO for the winner at the end of the set.

**Result:** The board shows the sets won, two scores of 0 and the next set.

#### How to keep a tennis game

1. Push +1 for each point, and say 15, 30, 40 as the umpire does.
2. Write the games on your own sheet.
3. Push SET TO for the player who wins the set.
4. Push SERVE ◀▶ after each game.

**Result:** The board shows the sets and who serves.

#### How to keep the runs of a baseball game

1. Push +1 for the team at bat for each run.
2. Push BALL, STRIKE and OUT+1 on the S758 to write them in the log.
3. Push INNING TO for the team that won the inning.
4. Push + in the INNING row in its place when no team won it.

**Result:** The runs of the two teams stay, and the board shows the next inning.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The count of sets or innings is right, but the number of the next one is not. | SET TO or INNING TO also goes to the next one, and + was pushed after it. | Push − in the row of the set or the inning. |
| The set went to the wrong side. | The other SET TO key was pushed. No key takes a set off. | Correct the points and the set number. Tell the graphics operator the correct count of sets. |
| The serve is with the wrong side. | A point does not move the serve. | Push SERVE ◀▶ each time that the umpire gives it to the other side. |

#### Good to know

- The Control Room of the crew has the same model number, but it is another module.

### S754 Bout Desk

#### What it is for

The S754 is the desk at the ringside or the mat: boxing, judo, karate, taekwondo, wrestling and fencing. The operator runs the round clock, gives points to a corner and counts the warnings.

#### How it works

Each sport has its own rounds and points. Boxing has 12 rounds of 3:00. Judo has one bout of 4:00, with +1 and +10. Taekwondo has rounds of 2:00, with +1 to +5. Wrestling has two periods, with +1, +2, +4 and +5. REST 60 uses the round clock for the pause. With the Audio Tap, the score also goes out as a data stream.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **START** | Runs the round. It shows STOP while the clock runs. |
| 2 | **RESET** | Stops the clock and gives it the full round. PGM LOCK guards it. |
| 3 | **Time box and SET** | Put a typed time on the clock and stop it. |
| 4 | **+1, +2 …** | Give points to the corner of the row. |
| 5 | **−1** | Takes one point off that corner. |
| 6 | **Round − and +** | Change the round. + also gives the full time on the clock. |
| 7 | **HORN** | Sounds the end of the round. |
| 8 | **WARN** | Two keys, one for each corner. Each push adds one warning. It gives no points to the other corner. |
| 9 | **INJURY 1:30 and BLOOD 5:00** | Write a medical stop in the event log. They do not stop the round, and no screen shows their time. |
| 10 | **REST 60** | Stops the round and puts 1:00 on the clock for the pause. |

#### How to run a boxing round

1. Push START at the bell.
2. Push WARN for the corner when the referee gives a warning.
3. Push HORN when the clock is at 0:00.
4. Push REST 60, then START.
5. Push + before the next round.

**Result:** The board shows the next round and 3:00.

#### How to give points in judo

1. Push STOP when the referee calls matte.
2. Push +10 for ippon or +1 for waza-ari, in the row WHITE or BLUE.
3. Push WARN for a shido.
4. Push START when the bout goes on.

**Result:** The board shows the score and the warnings of the two judoka.

#### How to stop a bout for an injury

1. Push STOP.
2. Push INJURY 1:30.
3. Take the time with a stopwatch.
4. Push START when the referee lets the bout go on.

**Result:** The round goes on from the time where it stopped. The log has the medical stop.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A key shakes and does nothing. | PGM LOCK on the S750 is on, and the key shows LOCK. | Push PGM LOCK on the S750 to OFF, push the key, then lock again. |
| The round goes on during an injury. | INJURY and BLOOD do not stop the round clock. | Push STOP first. |
| The log says END OF ROUND after the pause. | The pause uses the round clock. | Push + for the next round. The clock then has the full time. |

#### Good to know

- The Replay Room of the crew has the same model number, but it is another module.

### S755 Timing Gate

#### What it is for

The S755 is the desk of the timekeeper and of race control: athletics, swimming, rowing, cycling, skiing, bobsleigh and motorsport. It takes the race time to the thousandth of a second, the laps, the time penalties and the flags.

#### How it works

There is one race clock. LAP / SPLIT writes the time of that moment and the board shows the last three. The desk does not hear a gate or a transponder: a person pushes each key. A lap goes to the entrant that you picked on the S760 when COLLECTION is on. Each flag changes the colour of the board and goes into the log.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **START** | Runs the race clock. It shows STOP while the clock runs. |
| 2 | **RESET** | Stops the clock and sets it back. It does not take the laps off. PGM LOCK guards it. |
| 3 | **Time box and SET** | Put a typed time on the clock and stop it. |
| 4 | **ARM GATE** | Marks that the start is ready. The key then shows GATE ARMED. It does not start the clock. |
| 5 | **LAP / SPLIT** | Takes the time now. When the clock stands still, it also starts it. |
| 6 | **FALSE START** | Writes a false start in the log. It does not stop the clock. |
| 7 | **+2 s, +5 s, +10 s** | Add a time penalty. The board shows the sum. The race time does not change. |
| 8 | **GREEN, YELLOW, SAFETY CAR, RED, CHEQUERED** | Show the flag of race control on the board. The lit key is the flag now. PGM LOCK guards RED. |

#### How to time a swimming race

1. Push ARM GATE when the swimmers are on the blocks.
2. Push START at the start signal.
3. Push LAP / SPLIT when the first swimmer touches the wall.
4. Push STOP at the last touch.
5. Read the times on the board.

**Result:** The board shows the race time and the last three splits.

#### How to run race control for a car race

1. Push GREEN, then START at the start.
2. Push PICK for the leader on the S760.
3. Push LAP / SPLIT each time that the leader crosses the line.
4. Push YELLOW or SAFETY CAR when race control says so.
5. Push CHEQUERED for the last lap.

**Result:** The board has the colour of the flag and counts the laps.

#### How to stop a race with the red flag

1. Push PGM LOCK on the S750 until it shows OFF.
2. Push RED.
3. Push STOP.
4. Push PGM LOCK again.

**Result:** The board is red, and the race time stands still.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A key shakes and does nothing. | PGM LOCK on the S750 is on, and the key shows LOCK. | Push PGM LOCK on the S750 to OFF, push the key, then lock again. |
| The first lap is almost 0. | LAP / SPLIT was the first key and it started the clock. | Push START at the start, and LAP / SPLIT only at the line. |
| Old laps are still on the board after RESET. | RESET changes only the clock. | Push RST 0 on the S758, with PGM LOCK off. It takes the laps and the penalty off. |
| Nothing starts when a car goes through the gate. | No gate is connected to this desk. | Push START by hand. |

#### Good to know

- The Acquisitions Room of the crew has the same model number, but it is another module.

### S756 Judges

#### What it is for

The S756 takes the marks of five judges and makes the result: diving, gymnastics, figure skating, ski jumping, surfing and drifting. The three lights are for weightlifting, where the judges say good lift or no lift.

#### How it works

The desk drops the highest and the lowest mark. It takes the average of the other three and multiplies it by the difficulty DD. The key COMMIT shows that result. A push gives it to the athlete that you picked on the S760. COLLECTION on the S750 must be on to add it to the person and to the log. The marks stay in the boxes until you type new ones.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **START, RESET, time box and SET** | Only in a sport with a routine clock, such as figure skating 4:00. Run and set the clock of the routine. |
| 2 | **J1 to J5** | Take the marks, from 0 to 10 in steps of 0.1. They start at 0. |
| 3 | **DD** | Takes the difficulty, from 0.1 to 9. It starts at 1.0. |
| 4 | **COMMIT** | Shows the result and gives it to the picked athlete. A best result so far is a new leader in the log. |
| 5 | **J1 to J3 WHITE or RED** | The lights of three judges. A push changes the colour: WHITE is good, RED is no. |
| 6 | **Routine − and +** | Change the number of the routine, the dive or the run. + also resets a clock. |
| 7 | **HORN** | Sounds the horn. |

#### How to score a dive

1. Type the difficulty of the dive in DD.
2. Push PICK for the diver on the S760.
3. Type the five marks when the judges show them.
4. Read FINAL on the board and compare it with the referee.
5. Push COMMIT.

**Result:** The diver has the result. The two marks that do not count are dim on the board.

#### How to show the decision for a lift

1. Watch the lights of the three judges.
2. Push J1, J2 and J3 until each shows the correct colour.
3. Read the three lamps on the board.

**Result:** Two or three white lights are a good lift. The log says GOOD LIFT or NO LIFT.

#### How to go to the next athlete

1. Push PICK for the next athlete. The first one goes off.
2. Type the new DD.
3. Push + when all athletes finished this round.

**Result:** The next result goes to the correct person.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A key shakes and does nothing. | PGM LOCK on the S750 is on, and the key shows LOCK. | Push PGM LOCK on the S750 to OFF, push the key, then lock again. |
| COMMIT does not add to the athlete. | No athlete was picked, or COLLECTION is off. | Push COLLECTION on the S750 to ON, push PICK, then COMMIT again. |
| The result has marks of the athlete before. | The boxes keep the old marks. | Type all five marks before you push COMMIT. |
| An athlete has a result two times. | COMMIT was pushed two times, and each push adds. | Push COMMIT one time only. Correct the total in your own list. |

#### Good to know

- The Cinema Monitor has the same model number, but it is another module.

### S757 End Card

#### What it is for

The S757 keeps the card of sports that have ends, hoops or holes: curling, golf, archery, croquet and roque. In curling it also shows who has the hammer, the last stone of the end.

#### How it works

In curling, one push gives the points of the end to one side. The other side gets 0, the hammer goes to the side that did not score, and the card goes to the next end. In golf, the keys write the strokes of the picked golfer on this hole, counted from par. The card does not go to the next hole by itself. The clock is 38:00 for curling and 0:40 for golf.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **HAMMER ◀▶** | Not in golf, in the first row. Gives the hammer to the other side. |
| 2 | **BLANK END** | Not in golf, in the first row. Writes 0 for the two sides and goes to the next end. The hammer stays. |
| 3 | **UNDO END** | Not in golf, in the first row. Takes the last end written off the card with its points, also the extra end. The hammer does not go back. PGM LOCK guards it. |
| 4 | **+1 to +8** | Not in golf, one row for each side. Give the points of this end to the side of the row. Archery has +10, +9, +8, +7, +6, +5 and +1. Croquet and roque have only +1. |
| 5 | **PREV HOLE and NEXT HOLE** | In golf, in the first row. Change the hole. NEXT HOLE also puts the clock at 0:40. |
| 6 | **EAGLE, BIRDIE, PAR, BOGEY, DOUBLE** | In golf, in the second row. Write the strokes: two under par, one under, par, one over, two over. |
| 7 | **START, RESET, time box and SET** | In a sport with a clock, in the last row. Run and set the clock. |

#### How to keep the card of a curling game

1. Push HAMMER ◀▶ until the card shows H beside the correct team.
2. Wait until the two skips agree on the points of the end.
3. Push the points in the row of the team that scored.
4. Push BLANK END when nobody scored.

**Result:** The card shows the end, the total and the new hammer.

#### How to correct a curling end

1. Push PGM LOCK on the S750 until it shows OFF.
2. Push UNDO END.
3. Push the correct points.
4. Read the hammer and correct it with HAMMER ◀▶.
5. Push PGM LOCK again.

**Result:** The end has the correct points and the total is right.

#### How to keep a golf group

1. Push PICK for the golfer on the S760.
2. Push BIRDIE, PAR or BOGEY when the ball is in the hole.
3. Do this for each golfer of the group.
4. Push NEXT HOLE.

**Result:** The card has the strokes of the hole and TO PAR for each golfer.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A key shakes and does nothing. | PGM LOCK on the S750 is on, and the key shows LOCK. | Push PGM LOCK on the S750 to OFF, push the key, then lock again. |
| The strokes went to the first golfer. | Nobody was picked. Then the desk takes the first golfer. | Go to the hole, pick the correct golfer and push the key again. |
| The result is three over par, but there is no key for it. | The keys go from two under to two over par. | Write DOUBLE and keep the correct score on your own card. |

#### Good to know

- The last column of the curling card, EE, is the extra end.
- The Productions module of the crew has the same model number, but it is another module.

### S758 8-Key Bank

#### What it is for

The S758 gives each sport its own eight keys, with the words that its officials use. Use it to write calls in the event log, and for the few keys that the desk does not have, such as CLR and RST.

#### How it works

Some keys do the work of the desk: points, period, shot clock, possession, serve, laps and horn. All other keys only write their name in the log and can start a trigger of the S770. The log keeps them when COLLECTION on the S750 is on. A key with LOCK is refused while PGM LOCK is on.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Eight keys** | The keys of this sport. Each push goes to the log and to the triggers. |
| 2 | **LOCK keys** | In most sports; basketball and the talk shows have none. The keys that cannot be undone, such as CLR PEN, RST 0 and RED FLAG. |
| 3 | **Point keys** | In sports that have them, such as handball, badminton and fencing. GOAL H, GOAL V, PT H+1, PT A+1, HIT L and HIT R give one point to that side. |
| 4 | **ROCK H and ROCK A** | In curling. Write a stone of that side in the log. They give no points: the points of an end are on the S757. |
| 5 | **Period keys** | In sports that have them. PER +1, SET +1, GAME +1, RND +1, QTR +1, HALF +1 and END +1 go to the next one. Only HALF +1 of soccer also sets the clock, to 45:00. |
| 6 | **SHOT keys** | In basketball, water polo, lacrosse and three by three. SHOT 24, SHOT 14, SHOT 30, SHOT 20 and SHOT 12 set the shot clock. |
| 7 | **LAP keys** | In races. Each key with LAP in its name writes a lap at the time now. |
| 8 | **CLR and RST keys** | In most sports, with LOCK. Put the clock back to its start and take the laps and the time penalty off. The scores stay, but CLR SCORES of a quiz sets the points to 0. CLR PEN takes all penalties off. |
| 9 | **HORN and BELL** | In hockey, surfing, track cycling, equestrian and polo. Sound the horn for 0.6 seconds. |

#### How to log the shots of a hockey game

1. Push COLLECTION on the S750 to ON.
2. Push PICK for the player who shoots.
3. Push SHOTS.
4. Read the event log on the S750.

**Result:** The log has a line SHOTS with the time and the clock.

#### How to clear a race for the next heat

1. Push STOP on the desk.
2. Push PGM LOCK on the S750 until it shows OFF.
3. Push RST 0.
4. Push PGM LOCK again.

**Result:** The clock is at its start, and the laps and the penalty are gone.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A key shakes and does nothing. | PGM LOCK on the S750 is on, and the key shows LOCK. | Push PGM LOCK on the S750 to OFF, push the key, then lock again. |
| PEN H or PEN V in hockey does not start a penalty. | These two keys only write in the log. | Pick the player and push the time on the penalties module. |
| GOAL OFF does not take a goal off. | The key only writes in the log. | Push −1 on the S752. |
| The key leaves no line in the log. | COLLECTION is off. | Push COLLECTION on the S750. |

### S760 Team Sheet

#### What it is for

The S760 is the list of people in the game: players, contestants, guests and officials. Fill it in before the game. The scores, the penalties and the graphics take the names from here.

#### How it works

The list has the form of the sport. Hockey has 20 players a side with ON ICE, BENCH and BOX. A race has one list with the team or the country. PICK marks one person, and the next score or penalty is for that person. Each person has the number of a microphone channel. The S761 makes one strip for each person who is not out. The list is kept in this browser.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Side name** | The name of the team, 20 characters at most. The board shows it. |
| 2 | **PICK** | Marks the person for the next score or penalty. A second push takes the mark off. |
| 3 | **Number** | The number on the shirt, three digits at most. |
| 4 | **NAME** | The name, 24 characters at most. It changes to capitals. |
| 5 | **TEAM / COUNTRY** | Only in a list with no two teams, such as a race or a quiz. The team, the country or the organization. |
| 6 | **Role** | A list with the roles of the sport, such as PLAYER, GOALIE, CAPTAIN and COACH. |
| 7 | **Place** | Shows where the person is. Each push goes to the next one: in play, waiting, out. |
| 8 | **MIC** | The microphone channel of the person in this event. |
| 9 | **+ PERSON** | Adds a person to the side, with the next microphone channel. |
| 10 | **OFFICIALS** | The referees, judges or producers. They have a name and a microphone, but no place. |

#### How to fill in the sheet of a team

1. Type the name of the team at the top.
2. Type the number and the name of each player.
3. Pick GOALIE, CAPTAIN or COACH where it is necessary.
4. Check that the six players who start show ON ICE.
5. Do the same for the other side and for the referees.

**Result:** The board has the team names. The strips have the players.

#### How to change a player during the game

1. Push the place of the player who leaves until it shows BENCH.
2. Push the place of the player who comes in until it shows ON ICE.

**Result:** The strips show the new place of each player.

#### How to give a goal to a player

1. Push PICK for the scorer.
2. Push +1 on the desk, in the row of the same team.

**Result:** The goal is on the board, and on the player when COLLECTION is on. The mark goes off.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A goal is on the board, but not on the player. | The player is on the other side, or COLLECTION is off. | Pick the player of the team that scored. Push COLLECTION on the S750 to ON. |
| A player has no strip on the S761. | The place of the player is the last one, out. | Push the place until it shows waiting or in play. |
| There is no key to remove a person. | The sheet only adds people. | Push the place to out and empty the name. |

#### Good to know

- The microphone number is a plan for the audio desk. This module does not open a channel.

### S761 Player Strips

#### What it is for

The S761 has one strip for each person of the game, as on a mixing desk: microphone number, tape with the name, and score. Use it to score with one push when you know the player.

#### How it works

The strips come from the S760. A person with the last place, out, has no strip, except while the person has a penalty. The key with the name of the first tally gives the first score of the sport to that player and the team. In hockey this is one goal. The score line on the strip builds up only while COLLECTION on the S750 is on.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **MIC** | The microphone channel of the person. |
| 2 | **Tape** | The number and the name from the S760. |
| 3 | **Score line** | The tallies of the person with the first letters of each, such as G 2 A 1. A dash shows that there are none. |
| 4 | **Place** | Where the person is, such as ON ICE, BENCH or BOX. Officials show their role. |
| 5 | **Score key** | Has the name of the first tally, such as GOALS or POINTS. A push scores for this player. |
| 6 | **PICK** | Marks the person for the next key on a desk, such as +3 or a penalty. |

#### How to score with one push

1. Push COLLECTION on the S750 to ON before the game.
2. Find the strip of the scorer.
3. Push the score key.
4. Read the board.

**Result:** The team has the point and the strip shows it.

#### How to give a penalty to a player

1. Push PICK on the strip.
2. Push the time on the penalties module, in the column of the same team.
3. Look at the strip: it shows BOX in hockey.

**Result:** The penalty has the number of the player and runs with the clock.

#### How to give three points in basketball

1. Push PICK on the strip of the shooter.
2. Push +3 on the S752 in the row of the team.

**Result:** The strip adds three to POINTS.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The score line shows a dash after a goal. | COLLECTION is off. The board counts, but the person does not. | Push COLLECTION on the S750 to ON. Goals from before do not come back. |
| The strip shows PLAYER 7 and no name. | The name is empty on the S760. | Type the name there. |
| A push on the score key was wrong. | The point is for the team and for the player. | Push −1 on the desk. The strip keeps its count. |

#### Good to know

- The strips do not change the level of a microphone. The faders are in the console.

### S770 Triggers

#### What it is for

The S770 connects an event of the game, such as a goal, to a graphic. Prepare a line for each event before the game, and arm the ones that you want.

#### How it works

Each line has an event, an OBS (Open Broadcaster Software) scene, a graphic, a time and a state. When the event comes and the state is ARMED, the line fires: FIRED counts up and the S771 shows the graphic. In this version nothing sends the scene to OBS. The scene is a note for the operator who switches.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **PROPOSE** | Fills in a scene, a graphic and a time for each event of the sport. It sets each line to PROPOSED. Armed lines stay as they are. |
| 2 | **ARM PROPOSED** | Arms all lines that show PROPOSED. |
| 3 | **Collection line** | Says if PROPOSE also uses the events in the log. |
| 4 | **EVENT** | The event of the game, such as GOAL, PENALTY or PERIOD-END. |
| 5 | **OBS SCENE** | The name of the scene for this event. |
| 6 | **GRAPHIC** | The words above the name on the S771. |
| 7 | **SECONDS** | How long the graphic is valid, from 0 to 120. It starts at 8. |
| 8 | **STATE** | Each push goes to the next state: OFF, PROPOSED, ARMED. Only ARMED fires. |
| 9 | **FIRED** | Counts how many times the line fired. |

#### How to prepare a graphic for a goal

1. Push PROPOSE.
2. Find the line GOAL.
3. Type GOAL in GRAPHIC and 8 in SECONDS.
4. Push STATE until it shows ARMED.

**Result:** The next goal adds one to FIRED and shows the graphic on the S771.

#### How to test the lines before the game

1. Push ARM PROPOSED.
2. Push +1 on the desk, then −1.
3. Read FIRED on the line of the score.
4. Read the graphic on the S771.

**Result:** FIRED shows 1 and the picture has the lower third.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The event comes, but FIRED does not count. | The state is OFF or PROPOSED. | Push STATE until it shows ARMED. |
| OBS stays on the same scene. | No program sends the scene to OBS in this version. | Switch the scene by hand in OBS when FIRED counts. |
| A line such as POWER-PLAY never fires. | No key of the desk makes that event. | Leave it OFF and switch by hand. |

#### Good to know

- COLLECTION does not have to be on to fire a line. It only gives PROPOSE more events.

### S771 Video Writer

#### What it is for

The S771 shows the graphic of the game: a small score line, and a lower third when a trigger fires. Use it to see the words and the names before you make them in your graphics program.

#### How it works

The score line comes from the game: the two sides with their scores, and the clock or the period. A quiz shows the points of each podium. The lower third comes from the last line that fired on the S770. The face names a video flow, MXL (Media eXchange Layer), 1920 × 1080. In this version the picture is a preview: the Audio Tap does not write the flow.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Score line** | Shows the names, the scores and the clock. |
| 2 | **Lower third** | Only after a trigger fired, in the lower part of the picture. Shows the words of the trigger and the person of the event. |
| 3 | **FLOW** | The name that the flow will have: the venue and the sport. |

#### How to check the name of a scorer

1. Arm the line GOAL on the S770.
2. Push PICK for a player on the S760.
3. Push +1 on the S752 for the same team.
4. Read the lower third.

**Result:** The picture shows the graphic and the number and name of the player.

#### How to get the score into OBS today

1. Start the Ward-Beck Audio Tap and keep this page open.
2. Add the source Ward-Beck Score in OBS (Open Broadcaster Software).
3. Pick this game in the list of the source.

**Result:** OBS shows the clock, the period and the scores.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The flow is not in the list of OBS. | The Audio Tap does not write this flow yet. | Use the source Ward-Beck Score. |
| There is no lower third. | No armed line fired, or its time is over. | Arm the line on the S770 and make the event again. |
| The clock in the picture stands still. | The picture draws again when a key changes the game, not each second. | Read the running clock on the S763. |

### S772 Show Desk

#### What it is for

The S772 is the desk of the floor director or the producer for a show with no score: talk show, call-in show, interview, entertainment show and comedy show. It times the segments and counts them.

#### How it works

The clock counts down the segment: 8:00 for most shows, 12:00 for INTERVIEW and 5:00 for COMEDY SHOW. The count is a SEGMENT, a PART or a SET. The board S763 shows the clock and the people who are on the set. Those names come from the S760. At 0:00 the clock stops.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **START** | Runs the segment clock. It shows STOP while it runs. |
| 2 | **RESET** | Stops the clock and gives it the full segment. PGM LOCK guards it. |
| 3 | **Time box and SET** | Put another length on the clock, for a short or a long segment. |
| 4 | **Segment −** | Goes back one segment. |
| 5 | **Segment +** | Goes to the next segment, stops the clock and gives it the full length. |
| 6 | **HORN** | Sounds the horn. Do not use it while a microphone is open on the set. |

#### How to run a talk show with three segments

1. Type the host and the guests on the S760.
2. Push START when the first segment starts.
3. Give the floor a sign at 1:00.
4. Push + in the break.
5. Push START when the show is back.

**Result:** The board shows the segment and the time that is left.

#### How to bring the next guest on the set

1. Push the place of the guest on the S760 until it shows ON SET.
2. Push the place of the guest who leaves until it shows GONE.
3. Push GUEST IN on the S758.

**Result:** The board has the name of the new guest, and the log has the time when COLLECTION is on.

#### How to give an interview more time

1. Push STOP.
2. Type the new time that is left.
3. Push SET, then START.

**Result:** The clock goes on from the new time.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A key shakes and does nothing. | PGM LOCK on the S750 is on, and the key shows LOCK. | Push PGM LOCK on the S750 to OFF, push the key, then lock again. |
| The board shows NOBODY NAMED ON THE SHEET YET. | No person on the S760 has a name and is on the set. | Type a name and set the place to ON SET. |
| The break starts and the clock has the old time. | The segment did not change. | Push + for the next segment. |

### S759 Quiz Desk

#### What it is for

The S759 is the desk of the quiz operator, beside the host. It opens a question, opens the buzzers, shows who was first and gives or takes the points. There are eight podiums.

#### How it works

A push on a clue column S762 opens a clue and sets the clock. ARM opens the buzzers and starts the clock. The first podium that buzzes stops the clock and closes the buzzers for the others. CORRECT adds the value of the clue and closes it. WRONG takes the value off and locks that podium for this clue. At 0:00 the buzzers close and the buzzer sounds. The points count also when COLLECTION is off.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Question and ANSWER** | At the top, when a clue is open. Show the open clue. You can type a new question or answer. |
| 2 | **REVEAL (A)** | Shows the answer on the desk, or hides it. |
| 3 | **CORRECT (Y)** | Gives the value to the podium that buzzed and closes the clue. |
| 4 | **WRONG (N)** | Takes the value off and locks the podium. The others can buzz after the next ARM. |
| 5 | **SKIP / CLOSE** | Closes the clue as played, with no points. |
| 6 | **ARM (SPACE)** | Opens the buzzers and runs the clock. It then shows BUZZERS OPEN, and a second push closes them. |
| 7 | **RESET / LOCK (R)** | Closes the buzzers and gives the clock the full round. |
| 8 | **BUZZER (B)** | Sounds the buzzer for 0.8 seconds. |
| 9 | **+10 S** | Adds ten seconds to the clock. |
| 10 | **PENALTY** | ON: a wrong answer costs its value. OFF: it costs nothing. It starts at ON. |
| 11 | **ROUND** | Seven keys set the length of the clock, from 5 seconds to 2 minutes. GAME SHOW starts at 60 seconds, QUIZ BOWL at 10. |
| 12 | **YEL and RED** | The seconds left when the yellow and the red cue lamp come on. GAME SHOW starts at 15 and 5. |
| 13 | **BUZZ IN 1 to 8** | The buzzers of the podiums. Keys 1 to 8 of the computer keyboard do the same. |
| 14 | **CLEAR LOCKOUT** | Lets all podiums buzz again on this clue. |
| 15 | **Round − and +** | Change the number of the round. + also sets the clock. |
| 16 | **HORN** | Sounds the horn. |

#### How to play one question

1. Push a value on an S762.
2. Wait until the host has read the question.
3. Push ARM.
4. Wait for the first buzz and read the name on the board.
5. Push CORRECT or WRONG when the host decides.

**Result:** The podium has the points and the value on the S762 is dark.

#### How to give the others a chance after a wrong answer

1. Push WRONG.
2. Push ARM again.
3. Wait for the next buzz.
4. Push CORRECT or WRONG.

**Result:** The clock goes on from where it stopped. The first podium stays locked.

#### How to set the length of the answer time

1. Push 30 S at ROUND.
2. Type 10 in YEL and 5 in RED.
3. Push RESET / LOCK.

**Result:** The clock shows 0:30. The lamps change at 10 and at 5 seconds.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A push on a podium does nothing. | The buzzers are closed, another podium was first, or this podium is locked. | Push ARM. Push CLEAR LOCKOUT if the podium must play again. |
| CORRECT does nothing. | Nobody has buzzed. | Push the number of the podium at BUZZ IN first. |
| The letters of the keyboard do not work. | The cursor is in a text box. | Push on an empty part of the page, then use the keyboard. |

#### Good to know

- To set all points to 0, push CLR SCORES on the S758, with PGM LOCK off.
- The scores are for the podiums, not for two teams.

### S762 Clue Column

#### What it is for

The S762 is one category of the clue board of a quiz. The board has five of these modules. The operator writes the clues before the show and opens them when a contestant picks a value.

#### How it works

The five values go up from the top: 100 to 500 in GAME SHOW and 10 to 50 in QUIZ BOWL. A push opens the clue on the S759, frees all podiums and gives the clock the full round. After CORRECT or SKIP the value goes dark. The board starts with sample questions that you can type over on the S759.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Category** | The name of the category, 18 characters at most. |
| 2 | **Values** | Five keys. A push opens the clue. The open one is lit, and a played one is dark. A push on a dark key plays it again. |

#### How to write the clues before the show

1. Type the name of the category at the top.
2. Push the first value.
3. Type the question and the answer on the S759.
4. Go on with the next value.

**Result:** The five clues of the column are ready. The keys keep their values.

#### How to open a clue in the show

1. Listen to the category and the value of the contestant.
2. Push that value.
3. Check the question on the S759.
4. Push ARM on the S759 when the host has read it.

**Result:** The clue is open and the buzzers are ready.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The value is dark, but nobody played it. | SKIP / CLOSE on the S759 closed it as played. | Push the dark key. It opens and has its value again. |
| The wrong clue is open. | Another value was pushed. | Push the correct value. The first one stays as not played. |
| The name of the category is too long. | The box takes 18 characters. | Use a shorter name. |
<!-- /made:manual -->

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
