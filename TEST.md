# Test: TIMER

## Automated test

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

Last test by hand: not recorded.
