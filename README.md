# Timer.WBSps.ca

The **UP/DOWN TIMER** of the Ward-Beck XTM (the footer's TIMING drop-up ▸ TIMER): two keypad timers, **UDT-A** and
**UDT-B**, each sending what it shows as SMPTE ST 12-1 linear timecode on its own mono 48 kHz MXL flow:

| | |
|---|---|
| `wbs-ltc-timer-a` | UDT-A TIMER |
| `wbs-ltc-timer-b` | UDT-B TIMER |

Counting up, the code runs forward; counting down, each frame's label is one less than the last; stopped, the one
frame over and over; at INPUT, the time of day. 24, 25 or 30 fps (SHIFT 0). The LTC rack's TC-R reads either flow.

## The keys

| key | SHIFT |
|---|---|
| SEC/FRM: HH:MM:SS ⇄ MM:SS.FF | GPI (none wired) |
| UP/DN: the direction | |
| INPUT: the input timecode (time of day, local or UTC: SHIFT 2) | RTN-IN: back to it when a down count ends |
| CLEAR: the last digit | CLR ALL: everything, the screen dashes |
| 0 … 9: typed from the right, calculator style | 0 frame rate · 1 brightness · 2 UTC / local · 3 12 / 24 h · 4 swap A ⇄ B · 9 leading zeros |
| PRESET, then a digit: store what was typed, or recall | (SHIFT digit: presets 10-19) |
| + / −: add / subtract (START/STOP is =) | INC / DEC: a second (a frame at MM:SS.FF) |
| START/STOP: run / stop (typed: take it and run) | FOLLOW: queue this count after the one running |

A down count reaching zero takes the next FOLLOW count, goes back to INPUT (RTN-IN), or counts on up as overtime.

## Layout

The face and the engine together, one repo:

| | |
|---|---|
| `web/` | the XTM face (red dot-matrix screen, the INTERCOM modules' black keys), mounted in [XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca) as `Timer.WBSps.ca/` |
| `rust/` | the [Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap) plugin (crate `wbs-timer`, `/api/timer`), mounted in the Tap as `modules/Timer.WBSps.ca/`: the timers run there, counted to the sample, and the LTC is written there |

After the dual timer of the APK SPOG (LikeDotAudio/APK.softapp.SPOG, `src/editors/timer`). Test procedure:
[TEST.md](TEST.md).

Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
