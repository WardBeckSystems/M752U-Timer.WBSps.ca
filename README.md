# Timer.WBSps.ca: the M752U UP/DOWN TIMER

The **UP/DOWN TIMER** has two keypad timers, **M752U-A** and **M752U-B**. Each timer sends what it shows as SMPTE ST 12-1
linear timecode (LTC) on its own mono 48 kHz MXL flow.

- The XTM shows it under the footer's **TIMING** drop-up ▸ **TIMER**.
- The Ward-Beck Audio Tap runs it (`/api/timer`, crate `wbs-timer`).
- The user asked for it (user, 2026-12-12: "in the time code I would a new module (may need to be a new rack) called
  Up down timer … it shall be generating time code LTC time code as an output").
- It follows the dual timer of the APK SPOG (LikeDotAudio/APK.softapp.SPOG, `src/editors/timer`).

| Flow | Label |
|---|---|
| `wbs-ltc-timer-a` | M752U-A TIMER |
| `wbs-ltc-timer-b` | M752U-B TIMER |

The code follows the count:

- Count up: the code runs forward.
- Count down: the label of each frame is one less than the label of the frame before. Each word is written forward.
- Stopped: the same frame again and again.
- INPUT: the time of day.

The frame rate is 24, 25 or 30 fps (SHIFT 0). The TC-R of the LTC bucket reads each flow.

## How to use

In the XTM, open TIMING → TIMER. Type the time from the right, as on a calculator: 3 0 is 30 seconds, 1 3 0 0 is 13
minutes. Pick up or down with UP/DN, then push START/STOP. A new push stops the count, and the next one goes on.

To use the code, pick the flow `wbs-ltc-timer-a` or `wbs-ltc-timer-b` in the router, or read it on the TC-R.

## Controls

Each module has a red dot-matrix screen and 19 keys. The screen shows the count, with a "-" while it counts down. The
first colon blinks at 10 s left, the second at 5 s. A small line above the count shows UP / DN, the frame rate and
what the last key did. Without the Tap, the keys are dim and the line shows `NO TAP`.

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

## API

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

The reply to a `POST` is the `GET` reply. The Tap keeps the presets and the settings in `timer.json` beside its log.
The parameters `timer/a/running` and `timer/b/running` give RUN to IS-07, IS-12, the API card and LOGIC.

## Reuse it

- **In the Tap:** `wbs_timer::plug()` adds the two timers, `/api/timer` and the two flows. The crate needs the Tap's
  workspace (MXL flows, LTC generator, log, plugin contract). See `rust/examples/use_it.rs`.
- **From another program:** call `/api/timer`, or read the LTC from the two MXL flows.
- **As a face:** `TimerView` in `web/index.ts` draws both modules into an element.
- It is not a plugin for an audio program, and not an insert: it takes no sound in.

## Files

| File | Job |
|---|---|
| `rust/src/lib.rs` | The shared state, `GET`/`POST /api/timer`, the start and the devices list |
| `rust/src/engine.rs` | The state machine of the two channels and their keys (no I/O, counted in samples) |
| `rust/src/clock.rs` | The TAI media clock in samples and the INPUT time of day |
| `rust/src/ltc.rs` | The thread that writes the LTC into the two MXL flows |
| `rust/src/store.rs` | The settings in `timer.json` |
| `rust/src/plugin.rs` | The plugin for the Tap host: the route, the devices, the parameters and the signal path |
| `rust/examples/use_it.rs` | A small program that uses the crate |
| `module.json` | The cards of the two modules: their boards, their guide and the checks read them |
| `rust/build.rs` | Writes the plugin's endpoint catalogue |
| `web/index.ts` | The face: the M752U-A and M752U-B modules, their keys and screens |
| `web/timer.ts` | The face's state: the poll of `GET /api/timer`, the key `POST`s and the count between two polls |
| `web/timer.css` | The face's styles |
| `test/module-test.json` | The checks for `tools/module-test.mjs` (see [TEST.md](TEST.md)) |

The XTM mounts `web/` as `Timer.WBSps.ca/` ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)). The
[Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap) mounts `rust/` as
`modules/Timer.WBSps.ca/`.

## Licence

Licensed under the Apache License 2.0 (see LICENSE and NOTICE). © 2016 Tony Kuzub, contributor and maintainer.
