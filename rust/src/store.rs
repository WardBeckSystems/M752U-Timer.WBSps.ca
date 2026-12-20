// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The settings of the timer in timer.json, beside the Tap log.
//!
//! Why a separate file: the settings file is one job, apart from the API (Application Programming Interface) (lib.rs). lib.rs calls `load` once and
//! `save` after each POST.

use crate::engine::{self, Direction, ScreenFormat, Timer, DAY, SAMPLES_PER_SECOND};
use serde_json::{json, Value};

/// Gives the path of timer.json: beside the Tap log. Why: each Tap setting file is in the same folder as the log.
fn save_path() -> std::path::PathBuf {
    wbs_log::log_path().with_file_name("timer.json")
}

/// Reads the presets, the frame rate and the settings from timer.json. The counts start at zero, stopped.
///
/// Why: the presets and the settings must stay after a restart of the Tap. A missing or bad file gives the defaults.
pub(crate) fn load() -> Timer {
    let mut timer = Timer::default();
    let Some(saved) = std::fs::read_to_string(save_path()).ok().and_then(|text| serde_json::from_str::<Value>(&text).ok()) else { return timer };
    if let Some(frames_per_second) = saved["fps"].as_u64().filter(|frames_per_second| [24, 25, 30].contains(frames_per_second)) {
        timer.fps = frames_per_second;
    }
    timer.utc = saved["utc"].as_bool().unwrap_or(false);
    timer.lead_zero = saved["lead_zero"].as_bool().unwrap_or(true);
    timer.hour12 = saved["hour12"].as_bool().unwrap_or(false);
    timer.bright = saved["bright"].as_u64().unwrap_or(12).min(14) as u8;
    for (preset_index, preset) in saved["presets"].as_array().into_iter().flatten().enumerate().take(engine::PRESETS) {
        if let Some(seconds) = preset["s"].as_f64() {
            timer.presets[preset_index] = Some(((seconds * SAMPLES_PER_SECOND as f64) as u64 % DAY, if preset["dir"] == "up" { Direction::Up } else { Direction::Down }));
        }
    }
    for (channel_index, saved_channel) in saved["chans"].as_array().into_iter().flatten().enumerate().take(2) {
        timer.channels[channel_index].direction = if saved_channel["dir"] == "up" { Direction::Up } else { Direction::Down };
        timer.channels[channel_index].screen_format = if saved_channel["fmt"] == "msf" { ScreenFormat::Msf } else { ScreenFormat::Hms };
    }
    timer
}

/// Writes the presets, the frame rate, the settings and the direction and format of each channel to timer.json.
///
/// Why: `load` reads them back after a restart. The counts are not saved. A write error is ignored.
pub(crate) fn save(timer: &Timer) {
    let presets: Vec<Value> = timer.presets.iter().map(|preset| preset.map_or(Value::Null, |(count, preset_direction)| json!({"s": count as f64 / SAMPLES_PER_SECOND as f64, "dir": preset_direction.name()}))).collect();
    let channels: Vec<Value> = timer.channels.iter().map(|channel| json!({"dir": channel.direction.name(), "fmt": channel.screen_format.name()})).collect();
    let saved = json!({"fps": timer.fps, "utc": timer.utc, "lead_zero": timer.lead_zero, "hour12": timer.hour12, "bright": timer.bright, "presets": presets, "chans": channels});
    let _ = std::fs::write(save_path(), saved.to_string());
}
