// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The UP/DOWN TIMER. The XTM (Ward-Beck XTM console) shows it as the TIMING ▸ TIMER rack.
//!
//! Why: the user asked for it (user, 2026-12-12: "a new module … called Up down timer … it shall be generating time
//! code LTC (Linear Timecode) time code as an output of the signal"). The timer has two channels, A and B. Each channel is a keypad
//! timer (engine.rs). Each channel sends what it shows as SMPTE (Society of Motion Picture and Television Engineers) ST 12-1 LTC into its own mono 48 kilohertz MXL (Media eXchange Layer) flow:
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
//! This file holds the shared state, the API (Application Programming Interface), the start and the devices list. Other files:
//! - engine.rs: the state machine of the two channels and their keys.
//! - clock.rs: the TAI (International Atomic Time) media clock and the time of day.
//! - store.rs: the settings in timer.json.
//! - ltc.rs: the thread that writes the LTC into the two MXL flows.
//! - plugin.rs: the plugin that connects the crate to the Tap host.
//! - types.rs, body.rs: the typed GET reply and POST body. Their JSON (JavaScript Object Notation) Schemas in schema/ give the XTM face its types
//!   (XTM.WBSps.ca#22).
//!
//! API:
//! - GET  /api/timer (the wire keys): `{fps, utc, lead_zero, hour12, bright, presets: [{s, dir} | null], chans: [{id,`
//!   `flow_id, label, display, value_s, running, dir, fmt, overtime, blank, entering, show_input, rtn_input, shift,`
//!   `preset, calc, follow, status, remaining_s, tc}]}`
//! - POST /api/timer: {"chan": "A", "key": "7"} (a key: 0-9 secfrm updn input clear preset plus minus shift
//!   startstop backtime run stop)
//! - POST /api/timer: {"chan": "A", "run": true} (RUN / STOP as a parameter)
//! - POST /api/timer: {"fps": 25} | {"utc": true} | {"lead_zero": false}

#[cfg(test)]
mod api_tests;
pub mod body;
mod clock;
mod engine;
mod events;
mod ltc;
mod plugin;
pub mod scoreboard;
mod scoreboard_receive;
mod scoreboard_send;
mod sports_outputs;
mod store;
pub mod types;
pub use plugin::plug;

use clock::{now_sample, time_of_day, LOCAL};
use engine::{Timer, CHANNEL_NAMES, SAMPLES_PER_SECOND};
use serde_json::{json, Map, Value};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, MutexGuard, OnceLock};
use std::time::Duration;
use wbs_generators::ltc::Ltc;

/// The sample rate of the two LTC flows, in hertz. Why: the MXL flows and the LTC generators use this rate.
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
    static STATE: OnceLock<Mutex<Timer>> = OnceLock::new();
    STATE.get_or_init(|| Mutex::new(store::load()))
}
/// Locks the timer state. A poisoned lock still gives the state. Why: a panic in one thread must not stop the timer.
fn lock() -> MutexGuard<'static, Timer> {
    state().lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// True after the first call of `start`. Why: the host can call `start` more than once; the threads must start once.
static STARTED: AtomicBool = AtomicBool::new(false);

/// Gives the state of the two timers for GET /api/timer.
///
/// Why: the XTM face polls it to draw the screens and the lamps. The parameters (IS-07, IS-12, LOGIC) read RUN here.
pub fn status() -> Value {
    let sample = now_sample();
    let mut timer = lock();
    timer.settle(sample);
    log_out(&mut timer);
    serde_json::to_value(reply(&timer, sample, STARTED.load(Ordering::Acquire))).unwrap_or(Value::Null)
}

/// Gives the typed reply of timer `timer` at sample `sample` (types.rs); `running`: the threads run.
///
/// Why: `status` sends it, and the tests compare it with the old JSON at a fixed sample.
fn reply(timer: &Timer, sample: u64, running: bool) -> types::TimerState {
    let direction_of = |engine_direction: engine::Direction| if engine_direction == engine::Direction::Up { types::Direction::Up } else { types::Direction::Down };
    let channels = (0..2)
        .map(|channel_index| {
            let channel = &timer.channels[channel_index];
            let input_time = time_of_day(sample, timer.input_utc(channel_index));
            let (day, _) = timer.ltc_at(channel_index, sample, input_time);
            types::TimerChannel {
                id: if channel_index == 0 { types::ChannelName::A } else { types::ChannelName::B },
                flow_id: FLOWS[channel_index].into(),
                label: LABELS[channel_index].into(),
                display: timer.display(channel_index, sample, input_time),
                value_seconds: channel.count(sample) as f64 / SAMPLES_PER_SECOND as f64,
                running: channel.running,
                direction: direction_of(channel.direction),
                screen_format: if channel.screen_format == engine::ScreenFormat::Hms { types::ScreenFormat::Hms } else { types::ScreenFormat::Msf },
                overtime: channel.overtime,
                blank: channel.blank,
                entering: channel.entering(),
                show_input: channel.show_input,
                return_to_input: channel.return_to_input,
                shift: channel.shift,
                preset: types::OrNull(channel.preset.map(|mode| if mode == engine::PresetMode::Store { types::Preset::Store } else { types::Preset::Recall })),
                calculation: types::OrNull(channel.calculation.map(|(operation, _)| if operation == engine::Operation::Add { types::Calculation::Add } else { types::Calculation::Sub })),
                follow: channel.follow.len(),
                status: channel.status.clone(),
                remaining_seconds: types::OrNull(timer.remaining_seconds(channel_index, sample)),
                timecode: Ltc::new(ltc::rate_of(timer.fps), SAMPLE_RATE).label_at(day).to_string(),
            }
        })
        .collect();
    let presets = timer.presets.iter().map(|preset| preset.map(|(count, preset_direction)| types::PresetSlot { seconds: count as f64 / SAMPLES_PER_SECOND as f64, direction: direction_of(preset_direction) })).collect();
    types::TimerState {
        running,
        fps: timer.fps, utc: timer.utc, lead_zero: timer.lead_zero, hour12: timer.hour12, bright: timer.bright,
        input_seconds: time_of_day(sample, timer.input_utc(0)) as f64 / SAMPLES_PER_SECOND as f64, // input A (each channel shows its own in display)
        presets, channels,
    }
}

/// Applies POST /api/timer: a key, RUN / STOP, the frame rate, UTC (Coordinated Universal Time) or the leading zeros. Then it saves timer.json.
///
/// Why: the face sends each key press here, and the RUN parameter writes here. The reply is the new GET reply, so
/// that the face draws the result at once. `body::parse` reads the whole body first, so a bad setting changes
/// nothing. Errors: a text that names the field that is not correct.
pub fn post(request: &Map<String, Value>) -> Result<Value, String> {
    let typed_body = body::parse(request)?;
    let sample = now_sample();
    {
        let mut timer = lock();
        timer.settle(sample);
        apply(&mut timer, typed_body, sample)?;
        store::save(&timer);
    }
    Ok(status())
}

/// Applies a typed POST body to timer `timer` at sample `sample`. Why: `post` and the tests share it.
fn apply(timer: &mut Timer, typed_body: body::TimerPost, sample: u64) -> Result<(), String> {
    let channel_index = if typed_body.channel == Some(types::ChannelName::B) { 1 } else { 0 };
    let id = CHANNEL_NAMES[channel_index];
    if let Some(key) = typed_body.key {
        let input = time_of_day(sample, timer.input_utc(channel_index));
        timer.key(channel_index, &key, sample, input)?;
        wbs_log::information("timer", &format!("{id} {key}: {}", timer.channels[channel_index].status));
    }
    if let Some(run) = typed_body.run {
        let input = time_of_day(sample, timer.input_utc(channel_index));
        timer.key(channel_index, if run { "run" } else { "stop" }, sample, input)?;
    }
    if let Some(frames_per_second) = typed_body.fps {
        timer.fps = frames_per_second;
    }
    if let Some(switch) = typed_body.utc {
        timer.utc = switch;
    }
    if let Some(switch) = typed_body.lead_zero {
        timer.lead_zero = switch;
    }
    Ok(())
}

/// Writes the engine's queued log lines to the Tap log and empties the queue.
///
/// Why: the engine has no I/O. It queues the events (FOLLOW, INPUT, OVER), and the callers write them.
fn log_out(timer: &mut Timer) {
    for line in timer.log.drain(..) {
        wbs_log::information("timer", &line);
    }
}

/// Starts the clock thread (the local offset, each 1 second) and the LTC thread. A second call does nothing.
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
    // each channel's events as IS-07 tallies (events.rs)
    std::thread::Builder::new().name("timer-events".into()).spawn(events::event_loop).ok();
    // the SCOREBOARD: each part of the game sent as its own ST 2110-40 stream, and what its parts receive
    std::thread::Builder::new().name("scoreboard-send".into()).spawn(scoreboard_send::send_loop).ok();
    std::thread::Builder::new().name("scoreboard-receive".into()).spawn(scoreboard_receive::receive_loop).ok();
    // "Ward-Beck Scores": each game's score stream and sound flow (sports_outputs.rs)
    std::thread::Builder::new().name("sports-send".into()).spawn(sports_outputs::send_loop).ok();
    std::thread::Builder::new().name("sports-sound".into()).spawn(sports_outputs::write_loop).ok();
}

/// Gives the two timers as the plugin's devices (GET /api/plugins).
///
/// Why: the devices list, NMOS (Networked Media Open Specifications) and the signal path show each timer and the flow that it writes.
pub fn devices() -> Vec<wbs_plugin::Device> {
    let timer = lock();
    (0..2)
        .map(|channel_index| wbs_plugin::Device {
            id: format!("timer-{}", CHANNEL_NAMES[channel_index].to_lowercase()),
            label: LABELS[channel_index].into(),
            kind: "ltc-timer".into(),
            on: timer.channels[channel_index].running,
            writes: vec![FLOWS[channel_index].into()],
            endpoints: vec![format!("/api/timer#{}", CHANNEL_NAMES[channel_index])],
            extra: json!({"fps": timer.fps, "dir": timer.channels[channel_index].direction.name(), "fmt": timer.channels[channel_index].screen_format.name()}),
            ..Default::default()
        })
        .collect()
}

#[cfg(test)]
mod tests {
    /// Checks that GET has two channels, the flow id of B, and an 11-character timecode label.
    #[test]
    fn status_has_both_channels() {
        let status = super::status();
        assert_eq!(status["chans"].as_array().unwrap().len(), 2);
        assert_eq!(status["chans"][1]["flow_id"], "wbs-ltc-timer-b");
        assert_eq!(status["chans"][0]["tc"].as_str().unwrap().len(), 11);
    }
}
