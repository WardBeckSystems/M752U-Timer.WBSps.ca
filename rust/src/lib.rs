// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The UP/DOWN TIMER (the XTM's TIMING ▸ TIMER rack; user, 2026-12-12: "a new module … called Up down timer … it
//! shall be generating time code LTC time code as an output of the signal"): two channels, A and B, each a keypad
//! timer (engine.rs), each sending what it shows as SMPTE ST 12-1 LTC into its own mono 48 kHz MXL flow:
//!
//!   wbs-ltc-timer-a   UDT-A TIMER
//!   wbs-ltc-timer-b   UDT-B TIMER
//!
//! The code is the count frame by frame: counting up, it runs forward; counting down, each frame's label one less
//! than the last (every word still written forward, so any reader takes it); stopped, the one frame over and over;
//! at INPUT, the time of day. The frame rate is the timer's own (24, 25 or 30, SHIFT 0). Both flows run while the Tap
//! does, so TC-R can read either.
//!
//! GET  /api/timer   {fps, utc, lead_zero, hour12, bright, presets: [{s, dir} | null], chans: [{id, flow_id, label,
//!                    display, value_s, running, dir, fmt, overtime, blank, entering, show_input, rtn_input, shift,
//!                    preset, calc, follow, status, remaining_s, tc}]}
//! POST /api/timer   {"chan": "A", "key": "7"}   (a key: 0-9 secfrm updn input clear preset plus minus shift
//!                                                startstop backtime run stop)
//!                   {"chan": "A", "run": true}   (RUN / STOP as a parameter)
//!                   {"fps": 25} | {"utc": true} | {"lead_zero": false}

mod engine;
mod plugin;
pub use plugin::plug;

use engine::{chan_index, Dir, Fmt, Timer, CHAN_IDS, DAY, SR};
use serde_json::{json, Map, Value};
use std::sync::atomic::{AtomicBool, AtomicI64, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, OnceLock};
use std::time::Duration;
use wbs_generators::ltc::{Ltc, RATES};
use wbs_mxl::{current_tai_ns, engine as mxl_engine, MxlFlow, TAI_OFFSET_SEC};

pub const SAMPLE_RATE: u32 = 48_000;
pub const FLOWS: [&str; 2] = ["wbs-ltc-timer-a", "wbs-ltc-timer-b"];
pub const LABELS: [&str; 2] = ["UDT-A TIMER", "UDT-B TIMER"];

fn state() -> &'static Mutex<Timer> {
    static S: OnceLock<Mutex<Timer>> = OnceLock::new();
    S.get_or_init(|| Mutex::new(load()))
}
fn lock() -> MutexGuard<'static, Timer> {
    state().lock().unwrap_or_else(|e| e.into_inner())
}

/// The local zone's offset (seconds east of UTC), read once a second off the audio path.
static LOCAL: AtomicI64 = AtomicI64::new(0);
static STARTED: AtomicBool = AtomicBool::new(false);

fn local_offset() -> i64 {
    #[cfg(unix)]
    // SAFETY: localtime_r writes only into `tm`
    unsafe {
        let t = libc::time(std::ptr::null_mut());
        let mut tm: libc::tm = std::mem::zeroed();
        if libc::localtime_r(&t, &mut tm).is_null() {
            return 0;
        }
        #[allow(clippy::unnecessary_cast)]
        return tm.tm_gmtoff as i64;
    }
    #[cfg(windows)]
    // SAFETY: gmtime_s / mktime read `t` and write only into `tm`
    unsafe {
        extern "C" {
            fn _mktime64(tm: *mut libc::tm) -> libc::time_t;
        }
        let t = libc::time(std::ptr::null_mut());
        let mut tm: libc::tm = std::mem::zeroed();
        if libc::gmtime_s(&mut tm, &t) == 0 {
            tm.tm_isdst = -1;
            let back = _mktime64(&mut tm);
            if back != -1 {
                return (t - back) as i64;
            }
        }
    }
    #[allow(unreachable_code)]
    0
}

/// The TAI media clock now, in samples.
fn now_sample() -> u64 {
    (current_tai_ns() as u128 * SR as u128 / 1_000_000_000) as u64
}

/// The INPUT time at sample `k`: the time of day, UTC or this computer's, in samples since midnight.
fn tod(k: u64, utc: bool) -> u64 {
    let shift = if utc { 0 } else { LOCAL.load(Ordering::Relaxed) };
    (k as i128 - TAI_OFFSET_SEC as i128 * SR as i128 + shift as i128 * SR as i128).rem_euclid(DAY as i128) as u64
}

fn save_path() -> std::path::PathBuf {
    wbs_log::log_path().with_file_name("timer.json")
}

/// The presets, the frame rate and the settings from timer.json (the counts start at zero, stopped).
fn load() -> Timer {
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

fn save(t: &Timer) {
    let presets: Vec<Value> = t.presets.iter().map(|p| p.map_or(Value::Null, |(v, d)| json!({"s": v as f64 / SR as f64, "dir": d.name()}))).collect();
    let chans: Vec<Value> = t.ch.iter().map(|c| json!({"dir": c.dir.name(), "fmt": c.fmt.name()})).collect();
    let v = json!({"fps": t.fps, "utc": t.utc, "lead_zero": t.lead_zero, "hour12": t.hour12, "bright": t.bright, "presets": presets, "chans": chans});
    let _ = std::fs::write(save_path(), v.to_string());
}

fn rate_of(fps: u64) -> wbs_generators::ltc::Rate {
    let key = fps.to_string();
    *RATES.iter().find(|r| r.key == key).unwrap_or(&RATES[3])
}

/// GET /api/timer
pub fn status() -> Value {
    let k = now_sample();
    let mut t = lock();
    t.settle(k);
    log_out(&mut t);
    let d = tod(k, t.utc);
    let chans: Vec<Value> = (0..2)
        .map(|i| {
            let c = &t.ch[i];
            let (day, _) = t.ltc_at(i, k, d);
            json!({
                "id": CHAN_IDS[i], "flow_id": FLOWS[i], "label": LABELS[i],
                "display": t.display(i, k, d),
                "value_s": c.count(k) as f64 / SR as f64,
                "running": c.running, "dir": c.dir.name(), "fmt": c.fmt.name(), "overtime": c.overtime, "blank": c.blank,
                "entering": c.entering(), "show_input": c.show_input, "rtn_input": c.rtn_input, "shift": c.shift,
                "preset": c.preset.map(|m| if m == engine::PresetMode::Store { "store" } else { "recall" }),
                "calc": c.calc.map(|(op, _)| if op == engine::Op::Add { "+" } else { "-" }),
                "follow": c.follow.len(), "status": c.status,
                "remaining_s": t.remaining_s(i, k),
                "tc": Ltc::new(rate_of(t.fps), SAMPLE_RATE).label_at(day).to_string(),
            })
        })
        .collect();
    let presets: Vec<Value> = t.presets.iter().map(|p| p.map_or(Value::Null, |(v, d)| json!({"s": v as f64 / SR as f64, "dir": d.name()}))).collect();
    json!({
        "running": STARTED.load(Ordering::Acquire),
        "fps": t.fps, "utc": t.utc, "lead_zero": t.lead_zero, "hour12": t.hour12, "bright": t.bright,
        "input_s": d as f64 / SR as f64,
        "presets": presets, "chans": chans,
    })
}

/// POST /api/timer
pub fn post(d: &Map<String, Value>) -> Result<Value, String> {
    let k = now_sample();
    {
        let mut t = lock();
        t.settle(k);
        if let Some(key) = d.get("key") {
            let key = key.as_str().ok_or("key: a key name")?;
            let id = d.get("chan").and_then(Value::as_str).ok_or("chan: A | B")?;
            let i = chan_index(id).ok_or_else(|| format!("chan: {id} is not A | B"))?;
            let input = tod(k, t.utc);
            t.key(i, key, k, input)?;
            wbs_log::info("timer", &format!("{id} {key}: {}", t.ch[i].status));
        }
        if let Some(v) = d.get("run") {
            let run = v.as_bool().ok_or("run: true | false")?;
            let id = d.get("chan").and_then(Value::as_str).ok_or("chan: A | B")?;
            let i = chan_index(id).ok_or_else(|| format!("chan: {id} is not A | B"))?;
            let input = tod(k, t.utc);
            t.key(i, if run { "run" } else { "stop" }, k, input)?;
        }
        if let Some(f) = d.get("fps") {
            let f = f.as_u64().filter(|f| [24, 25, 30].contains(f)).ok_or("fps: 24 | 25 | 30")?;
            t.fps = f;
        }
        if let Some(v) = d.get("utc") {
            t.utc = v.as_bool().ok_or("utc: true | false")?;
        }
        if let Some(v) = d.get("lead_zero") {
            t.lead_zero = v.as_bool().ok_or("lead_zero: true | false")?;
        }
        save(&t);
    }
    Ok(status())
}

fn log_out(t: &mut Timer) {
    for l in t.log.drain(..) {
        wbs_log::info("timer", &l);
    }
}

pub fn start() {
    if STARTED.swap(true, Ordering::AcqRel) {
        return;
    }
    LOCAL.store(local_offset(), Ordering::Relaxed);
    std::thread::Builder::new().name("timer-clock".into()).spawn(|| loop {
        LOCAL.store(local_offset(), Ordering::Relaxed);
        std::thread::sleep(Duration::from_secs(1));
    }).ok();
    std::thread::Builder::new().name("timer-ltc".into()).spawn(write_loop).ok();
}

/// The two flows, written up to now every few milliseconds, a frame at most in one go (a key between two frames
/// takes effect at the next).
fn write_loop() {
    let e = mxl_engine();
    let flows: Vec<Arc<MxlFlow>> = (0..2)
        .map(|i| {
            let f = Arc::new(MxlFlow::new(&e.shm_base_dir(), &e.domain_id(), FLOWS[i], LABELS[i], SAMPLE_RATE, 1, SR as usize * 2, 256, "generator"));
            f.ensure_open();
            wbs_mxl::register_flow(f.clone());
            f
        })
        .collect();
    wbs_log::info("timer", "UP/DOWN TIMER A and B sending LTC (wbs-ltc-timer-a, wbs-ltc-timer-b)");
    let mut fps = 0;
    let mut gens: Vec<Ltc> = Vec::new();
    let mut cursor = now_sample();
    let mut buf = vec![0.0f64; SR as usize / 10];
    loop {
        std::thread::sleep(Duration::from_millis(5));
        let now = now_sample();
        if now <= cursor {
            continue;
        }
        if now - cursor > SR {
            cursor = now - SR / 100;
        }
        for (i, f) in flows.iter().enumerate() {
            let mut k = cursor;
            while k < now {
                let (day, n) = {
                    let mut t = lock();
                    if t.fps != fps {
                        fps = t.fps;
                        gens = (0..2).map(|_| Ltc::new(rate_of(fps), SAMPLE_RATE)).collect();
                    }
                    t.settle(k);
                    let input = tod(k, t.utc);
                    t.ltc_at(i, k, input)
                };
                let n = n.min(now - k).min(buf.len() as u64).max(1) as usize;
                gens[i].fill(day, &mut buf[..n]);
                wbs_mxl::write_planar_at(f, k, &[buf[..n].to_vec()]);
                k += n as u64;
            }
        }
        log_out(&mut lock());
        cursor = now;
    }
}

/// The two timers as the plugin's devices (GET /api/plugins).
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
    #[test]
    fn status_has_both_channels() {
        let s = super::status();
        assert_eq!(s["chans"].as_array().unwrap().len(), 2);
        assert_eq!(s["chans"][1]["flow_id"], "wbs-ltc-timer-b");
        assert_eq!(s["chans"][0]["tc"].as_str().unwrap().len(), 11);
    }
}
