# Test: TIMER

## Automated test

From a clone of this repository alone: `node test/run.mjs` (it fetches the shell that
[module-interface.json](module-interface.json) names and writes `test/results/`; the guide is "Test a module" in the XTM's
[docs/SDK.md](https://github.com/WardBeckSystems/XTM.WBSps.ca/blob/main/docs/SDK.md#test-a-module)).

Run this command in the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)):

```sh
node tools/module-test.mjs Timer.WBSps.ca
```

The command uses [test/module-test.json](test/module-test.json). It checks these items:

| Check | What it checks |
|---|---|
| Links | The links in the documents |
| `cargo test -p wbs-timer` | The entry from the right. A down count to zero, then overtime. FOLLOW and RTN-IN. The calculator, the presets, INC and CLR ALL. SHIFT 4 (swap) and SHIFT 0 (frame rate). The LTC frames that go backwards on a down count. The two devices, and a value for each parameter. |
| The XTM, headless, on TIMING ▸ TIMER | 2 modules, M752U-A and M752U-B, and their keys |
| `cargo test -p wbs-timer`, scoreboard | A record goes out and comes back. The clock runs down and sounds the horn. A penalty runs only with the game clock. |
| `GET /api/timer` (only when the Tap answers) | The keys `fps`, `chans`, `presets`, `input_s` |

## Test by hand

1. Open TIMING ▸ TIMER. On M752U-A, type 3 0, then push START/STOP. Make sure that the screen counts down from
   `-00:00:29`. Make sure that the first colon blinks at 10 s, and both colons blink at 5 s.
2. Open LTC ▸ TC-R and pick `M752U-A TIMER` (`wbs-ltc-timer-a`). Make sure that it reads the same count, with the frames
   going down and the parity OK.
3. Make sure that M752U-A counts up (overtime) after zero. Push SHIFT INPUT before zero: make sure that it goes back to
   the time of day.
4. Push SHIFT CLEAR: make sure that the screen shows dashes. Push SHIFT 0: make sure that the frame rate steps
   24 → 25 → 30, and that TC-R reads the new rate.
5. On the scoreboard modules, start the game clock. Add one point to HOME. Make sure that the M752S shows the two
   changes. This step is not tested.

Last test by hand: not recorded.

## Test this repository alone

A clone of this repository is enough: the shared crates come from git. On Linux, first install `libasound2-dev libudev-dev pkg-config`.

```sh
cargo test --locked --manifest-path rust/Cargo.toml
node --test test/saved-numbers.test.mjs
```

The second command needs Node 22.18 or later. It checks that a saved sports event cannot put text into the markup
through a numeric field, a race flag or a trigger state.
