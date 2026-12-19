// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The UP/DOWN TIMER. The XTM shows it as the TIMING ▸ TIMER rack.
//!
//! Why: the user asked for it (user, 2026-12-12: "a new module … called Up down timer … it shall be generating time
//! code LTC time code as an output of the signal"). The timer has two channels, A and B. Each channel is a keypad
//! timer (engine.rs). Each channel sends what it shows as SMPTE ST 12-1 LTC into its own mono 48 kHz MXL flow:
//!
//!   wbs-ltc-timer-a   M752U-A TIMER
//!   wbs-ltc-timer-b   M752U-B TIMER
//!   wbs-ltc-timer-ab  M752U-AB TIMERS: stereo, A left, B right
//!
//! The code follows the count, frame by frame:
//! - Count up: the code runs forward.
//! - Count down: the label of each frame is one less than the label of the frame before. Each word is still written
//!   forward, so that each reader can read it.
//! - Stopped: the same frame again and again.
//! - INPUT: the time of day.
//!
//! The frame rate is the timer's own rate (24, 25 or 30, SHIFT 0). Both flows run while the Tap runs, so that TC-R
//! can read each of them.
//!
//! This file holds the shared state, the API, the start and the devices list. Other files:
//! - engine.rs: the state machine of the two channels and their keys.
//! - clock.rs: the TAI media clock and the time of day.
//! - store.rs: the settings in timer.json.
//! - ltc.rs: the thread that writes the LTC into the two MXL flows.
//! - plugin.rs: the plugin that connects the crate to the Tap host.
//! - types.rs, body.rs: the typed GET reply and POST body. Their JSON Schemas in schema/ give the XTM face its types
//!   (XTM.WBSps.ca#22).
//!
//! API:
//! - GET  /api/timer: {fps, utc, lead_zero, hour12, bright, presets: [{s, dir} | null], chans: [{id, flow_id, label,
//!   display, value_s, running, dir, fmt, overtime, blank, entering, show_input, rtn_input, shift, preset, calc,
//!   follow, status, remaining_s, tc}]}
//! - POST /api/timer: {"chan": "A", "key": "7"} (a key: 0-9 secfrm updn input clear preset plus minus shift
//!   startstop backtime run stop)
//! - POST /api/timer: {"chan": "A", "run": true} (RUN / STOP as a parameter)
//! - POST /api/timer: {"fps": 25} | {"utc": true} | {"lead_zero": false}

#[cfg(test)]
mod api_tests;
pub mod body;
mod clock;
mod engine;
mod ltc;
mod plugin;
mod store;
pub mod types;
pub use plugin::plug;

use clock::{now_sample, tod, LOCAL};
use engine::{Timer, CHAN_IDS, SR};
use serde_json::{json, Map, Value};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, MutexGuard, OnceLock};
use std::time::Duration;
use wbs_generators::ltc::Ltc;

/// The sample rate of the two LTC flows, in Hz. Why: the MXL flows and the LTC generators use this rate.
pub const SAMPLE_RATE: u32 = 48_000;
/// The MXL flow ids of channels A and B. Why: TC-R, the router and the signal path find the LTC by these ids.
pub const FLOWS: [&str; 2] = ["wbs-ltc-timer-a", "wbs-ltc-timer-b"];
/// The labels of the two flows. Why: the router and the devices list show these names (as the TCGs name theirs).
pub const LABELS: [&str; 2] = ["M752U-A TIMER", "M752U-B TIMER"];
/// The pair: A left, B right, one stereo flow. Why: LISTEN on the UDT-5701 plays both counts on a sound card (user,
/// 2026-12-19: "a button that allows the user to listen via a sound card to the LTC").
pub const PAIR_FLOW: &str = "wbs-ltc-timer-ab";
/// The label of the pair.
pub const PAIR_LABEL: &str = "M752U-AB TIMERS (L = A, R = B)";

/// Gives the one shared timer state. It loads timer.json on the first call.
///
/// Why: the API, the LTC thread and the devices list must all see the same two channels.
fn state() -> &'static Mutex<Timer> {
    static S: OnceLock<Mutex<Timer>> = OnceLock::new();
    S.get_or_init(|| Mutex::new(store::load()))
}
/// Locks the timer state. A poisoned lock still gives the state. Why: a panic in one thread must not stop the timer.
fn lock() -> MutexGuard<'static, Timer> {
    state().lock().unwrap_or_else(|e| e.into_inner())
}

/// True after the first call of `start`. Why: the host can call `start` more than once; the threads must start once.
static STARTED: AtomicBool = AtomicBool::new(false);

/// Gives the state of the two timers for GET /api/timer.
///
/// Why: the XTM face polls it to draw the screens and the lamps. The parameters (IS-07, IS-12, LOGIC) read RUN here.
pub fn status() -> Value {
    let k = now_sample();
    let mut t = lock();
    t.settle(k);
    log_out(&mut t);
    serde_json::to_value(reply(&t, k, STARTED.load(Ordering::Acquire))).unwrap_or(Value::Null)
}

/// Gives the typed reply of timer `t` at sample `k` (types.rs); `running`: the threads run.
///
/// Why: `status` sends it, and the tests compare it with the old JSON at a fixed sample.
fn reply(t: &Timer, k: u64, running: bool) -> types::TimerState {
    let dir = |d: engine::Dir| if d == engine::Dir::Up { types::Dir::Up } else { types::Dir::Down };
    let chans = (0..2)
        .map(|i| {
            let c = &t.ch[i];
            let d = tod(k, t.input_utc(i));
            let (day, _) = t.ltc_at(i, k, d);
            types::TimerChan {
                id: if i == 0 { types::ChanId::A } else { types::ChanId::B },
                flow_id: FLOWS[i].into(),
                label: LABELS[i].into(),
                display: t.display(i, k, d),
                value_s: c.count(k) as f64 / SR as f64,
                running: c.running,
                dir: dir(c.dir),
                fmt: if c.fmt == engine::Fmt::Hms { types::Fmt::Hms } else { types::Fmt::Msf },
                overtime: c.overtime,
                blank: c.blank,
                entering: c.entering(),
                show_input: c.show_input,
                rtn_input: c.rtn_input,
                shift: c.shift,
                preset: types::OrNull(c.preset.map(|m| if m == engine::PresetMode::Store { types::Preset::Store } else { types::Preset::Recall })),
                calc: types::OrNull(c.calc.map(|(op, _)| if op == engine::Op::Add { types::Calc::Add } else { types::Calc::Sub })),
                follow: c.follow.len(),
                status: c.status.clone(),
                remaining_s: types::OrNull(t.remaining_s(i, k)),
                tc: Ltc::new(ltc::rate_of(t.fps), SAMPLE_RATE).label_at(day).to_string(),
            }
        })
        .collect();
    let presets = t.presets.iter().map(|p| p.map(|(v, d)| types::PresetSlot { s: v as f64 / SR as f64, dir: dir(d) })).collect();
    types::TimerState {
        running,
        fps: t.fps, utc: t.utc, lead_zero: t.lead_zero, hour12: t.hour12, bright: t.bright,
        input_s: tod(k, t.input_utc(0)) as f64 / SR as f64, // input A (each channel shows its own in display)
        presets, chans,
    }
}

/// Applies POST /api/timer: a key, RUN / STOP, the frame rate, UTC or the leading zeros. Then it saves timer.json.
///
/// Why: the face sends each key press here, and the RUN parameter writes here. The reply is the new GET reply, so
/// that the face draws the result at once. `body::parse` reads the whole body first, so a bad setting changes
/// nothing. Errors: a text that names the field that is not correct.
pub fn post(d: &Map<String, Value>) -> Result<Value, String> {
    let b = body::parse(d)?;
    let k = now_sample();
    {
        let mut t = lock();
        t.settle(k);
        apply(&mut t, b, k)?;
        store::save(&t);
    }
    Ok(status())
}

/// Applies a typed POST body to timer `t` at sample `k`. Why: `post` and the tests share it.
fn apply(t: &mut Timer, b: body::TimerPost, k: u64) -> Result<(), String> {
    let i = if b.chan == Some(types::ChanId::B) { 1 } else { 0 };
    let id = CHAN_IDS[i];
    if let Some(key) = b.key {
        let input = tod(k, t.input_utc(i));
        t.key(i, &key, k, input)?;
        wbs_log::info("timer", &format!("{id} {key}: {}", t.ch[i].status));
    }
    if let Some(run) = b.run {
        let input = tod(k, t.input_utc(i));
        t.key(i, if run { "run" } else { "stop" }, k, input)?;
    }
    if let Some(f) = b.fps {
        t.fps = f;
    }
    if let Some(v) = b.utc {
        t.utc = v;
    }
    if let Some(v) = b.lead_zero {
        t.lead_zero = v;
    }
    Ok(())
}

/// Writes the engine's queued log lines to the Tap log and empties the queue.
///
/// Why: the engine has no I/O. It queues the events (FOLLOW, INPUT, OVER), and the callers write them.
fn log_out(t: &mut Timer) {
    for l in t.log.drain(..) {
        wbs_log::info("timer", &l);
    }
}

/// Starts the clock thread (the local offset, each 1 s) and the LTC thread. A second call does nothing.
///
/// Why: both flows must run while the Tap runs, so that TC-R can read them at any time.
pub fn start() {
    if STARTED.swap(true, Ordering::AcqRel) {
        return;
    }
    LOCAL.store(clock::local_offset(), Ordering::Relaxed);
    std::thread::Builder::new().name("timer-clock".into()).spawn(|| loop {
        LOCAL.store(clock::local_offset(), Ordering::Relaxed);
        std::thread::sleep(Duration::from_secs(1));
    }).ok();
    std::thread::Builder::new().name("timer-ltc".into()).spawn(ltc::write_loop).ok();
}

/// Gives the two timers as the plugin's devices (GET /api/plugins).
///
/// Why: the devices list, NMOS and the signal path show each timer and the flow that it writes.
pub fn devices() -> Vec<wbs_plugin::Device> {
    let t = lock();
    (0..2)
        .map(|i| wbs_plugin::Device {
            id: format!("timer-{}", CHAN_IDS[i].to_lowercase()),
            label: LABELS[i].into(),
            kind: "ltc-timer".into(),
            on: t.ch[i].running,
            writes: vec![FLOWS[i].into()],
            endpoints: vec![format!("/api/timer#{}", CHAN_IDS[i])],
            extra: json!({"fps": t.fps, "dir": t.ch[i].dir.name(), "fmt": t.ch[i].fmt.name()}),
            ..Default::default()
        })
        .collect()
}

#[cfg(test)]
mod tests {
    /// Checks that GET has two channels, the flow id of B, and an 11-character timecode label.
    #[test]
    fn status_has_both_channels() {
        let s = super::status();
        assert_eq!(s["chans"].as_array().unwrap().len(), 2);
        assert_eq!(s["chans"][1]["flow_id"], "wbs-ltc-timer-b");
        assert_eq!(s["chans"][0]["tc"].as_str().unwrap().len(), 11);
    }
}
