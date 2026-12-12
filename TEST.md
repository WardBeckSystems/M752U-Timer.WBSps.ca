# Test: TIMER

## Automated

From the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)):

```sh
node tools/module-test.mjs Timer.WBSps.ca
```

It runs [test/module-test.json](test/module-test.json): links, `cargo test -p wbs-timer` (entry from the right, down
to zero and over, FOLLOW, RTN-IN, the calculator, presets, swap, the LTC frames running backwards on a down count),
the XTM headless on TIMING ▸ TIMER, and `GET /api/timer` when the Tap answers.

## By hand

1. TIMING ▸ TIMER. UDT-A: type 3 0, START/STOP: the screen counts `-00:00:29` … down; at 10 s the first colon blinks,
   at 5 s both.
2. LTC ▸ TC-R: pick `UDT-A TIMER` (`wbs-ltc-timer-a`): it reads the same count, frames falling, parity OK.
3. At zero UDT-A counts on up (overtime). SHIFT INPUT first, and it goes back to the time of day instead.
4. SHIFT CLEAR: dashes. SHIFT 0: the frame rate steps 24 → 25 → 30; TC-R hears the new rate.
