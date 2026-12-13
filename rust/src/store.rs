// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The settings of the timer in timer.json, beside the Tap log.
//!
//! Why a separate file: the settings file is one job, apart from the API (lib.rs). lib.rs calls `load` once and
//! `save` after each POST.

use crate::engine::{self, Dir, Fmt, Timer, DAY, SR};
use serde_json::{json, Value};

/// Gives the path of timer.json: beside the Tap log. Why: each Tap setting file is in the same folder as the log.
fn save_path() -> std::path::PathBuf {
    wbs_log::log_path().with_file_name("timer.json")
}

/// Reads the presets, the frame rate and the settings from timer.json. The counts start at zero, stopped.
///
/// Why: the presets and the settings must stay after a restart of the Tap. A missing or bad file gives the defaults.
pub(crate) fn load() -> Timer {
    let mut t = Timer::default();
    let Some(v) = std::fs::read_to_string(save_path()).ok().and_then(|s| serde_json::from_str::<Value>(&s).ok()) else { return t };
    if let Some(f) = v["fps"].as_u64().filter(|f| [24, 25, 30].contains(f)) {
        t.fps = f;
    }
    t.utc = v["utc"].as_bool().unwrap_or(false);
    t.lead_zero = v["lead_zero"].as_bool().unwrap_or(true);
    t.hour12 = v["hour12"].as_bool().unwrap_or(false);
    t.bright = v["bright"].as_u64().unwrap_or(12).min(14) as u8;
    for (i, p) in v["presets"].as_array().into_iter().flatten().enumerate().take(engine::PRESETS) {
        if let Some(s) = p["s"].as_f64() {
            t.presets[i] = Some(((s * SR as f64) as u64 % DAY, if p["dir"] == "up" { Dir::Up } else { Dir::Down }));
        }
    }
    for (i, c) in v["chans"].as_array().into_iter().flatten().enumerate().take(2) {
        t.ch[i].dir = if c["dir"] == "up" { Dir::Up } else { Dir::Down };
        t.ch[i].fmt = if c["fmt"] == "msf" { Fmt::Msf } else { Fmt::Hms };
    }
    t
}

/// Writes the presets, the frame rate, the settings and the direction and format of each channel to timer.json.
///
/// Why: `load` reads them back after a restart. The counts are not saved. A write error is ignored.
pub(crate) fn save(t: &Timer) {
    let presets: Vec<Value> = t.presets.iter().map(|p| p.map_or(Value::Null, |(v, d)| json!({"s": v as f64 / SR as f64, "dir": d.name()}))).collect();
    let chans: Vec<Value> = t.ch.iter().map(|c| json!({"dir": c.dir.name(), "fmt": c.fmt.name()})).collect();
    let v = json!({"fps": t.fps, "utc": t.utc, "lead_zero": t.lead_zero, "hour12": t.hour12, "bright": t.bright, "presets": presets, "chans": chans});
    let _ = std::fs::write(save_path(), v.to_string());
}
