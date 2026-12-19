# M752U-Timer.WBSps.ca: the M752U UP/DOWN TIMER

<!-- made:top -->
| Module | What it does | Live module | Archive document | Core code |
|---|---|---|---|---|
| **M752U-A Up/Down Timer** | COUNTS UP OR DOWN, SENT AS TIMECODE | [#timer](https://xtm.wbsps.ca/#timer) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [wbs-timer](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/rust/src) |
| **M752U-B Up/Down Timer** | COUNTS UP OR DOWN, SENT AS TIMECODE | [#timer](https://xtm.wbsps.ca/#timer) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [wbs-timer](https://github.com/WardBeckSystems/M752U-Timer.WBSps.ca/tree/main/rust/src) |
<!-- /made:top -->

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
Open the XTM at [#timer](https://xtm.wbsps.ca/#timer). The [Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap) must run on the same computer.

**M752U-A Up/Down Timer and M752U-B Up/Down Timer**

1. PUSH UP/DN to count up or down.
2. PUSH the numbers to type a time.
3. PUSH START/STOP to run it.
4. PUSH START/STOP again to stop it.
5. WATCH the count. It goes out as LTC.
<!-- /made:use -->

In the XTM, open TIMING → TIMER. Type the time from the right, as on a calculator: 3 0 is 30 seconds, 1 3 0 0 is 13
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
{"chan":"A","set":"00:10:00"}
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

The reply to a `POST` is the `GET` reply. The Tap keeps the presets and the settings in `timer.json` beside its log.
The parameters `timer/a/running` and `timer/b/running` give RUN to IS-07, IS-12, the API card and LOGIC.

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
| `fn parse(d: &Map<String, Value>) -> Result<TimerPost, String>` (`body`) | Reads a POST /api/timer body, whole, before anything changes. |
| `fn plug()` | Registers the plugin, the signal path and the parameters with the host. |
| `struct OrNull<T>(pub Option<T>)` (`types`) | A value that the reply always sends, as null when there is none. |
| `enum ChanId` (`types`) | The name of a channel. |
| `enum Dir` (`types`) | The way a channel counts. |
| `enum Fmt` (`types`) | The format of the screen: HH:MM:SS or MM:SS.FF. |
| `enum Preset` (`types`) | What the next digit does after PRESET. |
| `enum Calc` (`types`) | The operation of the calculator. |
| `struct TimerChan` (`types`) | One channel (A or B) of the timer. |
| `struct PresetSlot` (`types`) | One stored count. |
| `struct TimerState` (`types`) | The GET /api/timer reply: the shared settings, the presets and the two channels. |
| `const SAMPLE_RATE: u32 = 48_000` | The sample rate of the two LTC flows, in Hz. |
| `const FLOWS: [&str; 2] = ["wbs-ltc-timer-a", "wbs-ltc-timer-b"]` | The MXL flow ids of channels A and B. |
| `const LABELS: [&str; 2] = ["M752U-A TIMER", "M752U-B TIMER"]` | The labels of the two flows. |
| `fn status() -> Value` | Gives the state of the two timers for GET /api/timer. |
| `fn post(d: &Map<String, Value>) -> Result<Value, String>` | Applies POST /api/timer: a key, RUN / STOP, the frame rate, UTC or the leading zeros. |
| `fn start()` | Starts the clock thread (the local offset, each 1 s) and the LTC thread. |
| `fn devices() -> Vec<wbs_plugin::Device>` | Gives the two timers as the plugin's devices (GET /api/plugins). |

### Face

| Export | File | What it is |
|---|---|---|
| `class TimerView` | [web/index.ts](web/index.ts) | The view of the TIMER bucket. |
| `const fresh` | [web/timer.ts](web/timer.ts) | Gives the state with no Tap. |
| `formatCount(s, fmt, fps, blankLead)` | [web/timer.ts](web/timer.ts) | Gives the six digits of `s` seconds at the timer's frame rate (the same as engine.rs `format`). |
| `const timer` | [web/timer.ts](web/timer.ts) | The one client of the face. |

`data-*` handles (the code looks for them): `data-rack-align`, `data-udt-chan`, `data-udt-count`, `data-udt-key`.

`data-*` marks (the face writes them; the XTM's shell or CSS reads them): `data-rack-units`, `data-udt`.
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
    for (chan, flow) in status()["chans"].as_array().unwrap().iter().zip(FLOWS) {
        assert_eq!(chan["flow_id"], flow);
        println!("{}: {} sent as {} on {flow}", chan["label"], chan["display"], chan["tc"]);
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
  mountLazy(timerStageEl, () => import('../Timer.WBSps.ca/web'), (m, el) => new m.TimerView(el).build());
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
