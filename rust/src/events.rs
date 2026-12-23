// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck Systems Ltd).
//! The timers' events: each timer channel publishes what it does as IS-07 (Networked Media Open Specifications, Interoperability 07) tallies.
//!
//! Why: the user, 2026-12-22: "these need to be subscribers to tally events. all counters and timers should generate an event in each and
//! every format". A cue light, a LOGIC program or any NMOS (Networked Media Open Specifications) controller subscribes to a path and reacts. This module is the IS-07 format.
//! (The count itself already goes out as LTC (Linear Timecode) in ltc.rs, and the speaker timer posts its own, from the face.)
//!
//! For each channel (A, B), under `timer/<a|b>/`:
//! - `running`: the count is running (true / false)
//! - `up`: the direction is up (true) or down (false)
//! - `warning`: a down count has ten seconds or less to go
//! - `zero`: a down count is at zero (the moment it gets there, for as long as the count is at zero or in overtime)
//! - `overtime`: a down count went past zero and now counts up
//! - `seconds`: the count in whole seconds (a number; changes each second while running)
//!
//! Each value goes to the tally store only when it changes (`wbs_tally::set` writes nothing for an unchanged value).

use serde_json::json;
use std::time::Duration;

use crate::{engine, lock, now_sample, SAMPLES_PER_SECOND};

/// The group name of the tallies in the face's lists. Why: the pick list of a cue light groups them by it.
const GROUP: &str = "TIMER";
/// The seconds left at which a down count is in warning.
const WARNING_SECONDS: f64 = 10.0;

/// Publishes the tallies of both channels once. Why: `event_loop` calls it each 100 milliseconds.
pub fn publish() {
    let sample = now_sample();
    let channel_states: Vec<(char, bool, bool, bool, u64)> = {
        let mut timer = lock();
        timer.settle(sample);
        (0..2).map(|channel_index| {
            let channel = &timer.channels[channel_index];
            (if channel_index == 0 { 'a' } else { 'b' }, channel.running, channel.direction == engine::Direction::Up, channel.overtime, channel.count(sample))
        }).collect()
    };
    for (letter, running, up, overtime, count) in channel_states {
        let seconds = count / SAMPLES_PER_SECOND;
        let left = count as f64 / SAMPLES_PER_SECOND as f64;
        let warning = running && !up && !overtime && left <= WARNING_SECONDS && left > 0.0;
        let zero = !up && (overtime || (running && count == 0));
        let name = letter.to_ascii_uppercase();
        let set = |leaf: &str, label: &str, value: serde_json::Value| {
            wbs_tally::set(&format!("timer/{letter}/{leaf}"), &format!("TIMER {name} · {label}"), GROUP, value, "timer");
        };
        set("running", "RUNNING", json!(running));
        set("up", "COUNTING UP", json!(up));
        set("warning", "WARNING (10 S)", json!(warning));
        set("zero", "AT ZERO", json!(zero));
        set("overtime", "OVERTIME", json!(overtime));
        set("seconds", "SECONDS", json!(seconds));
    }
}

/// The thread's loop: publishes ten times a second. Why: a tally must follow the count within a tenth of a second.
pub fn event_loop() {
    loop {
        publish();
        std::thread::sleep(Duration::from_millis(100));
    }
}
