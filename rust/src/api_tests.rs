// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The tests of the typed GET /api/timer reply (types.rs) and POST body (body.rs), XTM.WBSps.ca#22.
//!
//! - `same_json_as_before`: the typed reply gives the same JSON (JavaScript Object Notation) as the `json!` reply before it, so the face does not
//!   change.
//! - `schema_is_current`, `post_schema_is_current`: schema/timer.schema.json and timer-post.schema.json are the schemas
//!   of the reply and the body now. A change to types.rs or body.rs fails them until the files are written again:
//!   `WBS_SCHEMA_BLESS=1 cargo test -p wbs-timer schema_is_current`, then commit the files and run
//!   `node tools/gen-types.mjs` in the XTM (Ward-Beck XTM console).
//! - `typed_bodies_parse_back`, `parse_errors_and_whole`: `parse` reads every key of the schema, with the same errors.

use super::*;

/// Gives the reply of timer `timer` at sample `sample` as the `json!` code gave it before types.rs (kept here word for word).
///
/// Why: `same_json_as_before` compares the typed reply with it.
fn json_before(timer: &Timer, sample: u64, running: bool) -> Value {
    let channels: Vec<Value> = (0..2)
        .map(|channel_index| {
            let channel = &timer.channels[channel_index];
            let input_time = time_of_day(sample, timer.input_utc(channel_index));
            let (day, _) = timer.ltc_at(channel_index, sample, input_time);
            json!({
                "id": CHANNEL_NAMES[channel_index], "flow_id": FLOWS[channel_index], "label": LABELS[channel_index],
                "display": timer.display(channel_index, sample, input_time),
                "value_s": channel.count(sample) as f64 / SAMPLES_PER_SECOND as f64,
                "running": channel.running, "dir": channel.direction.name(), "fmt": channel.screen_format.name(), "overtime": channel.overtime, "blank": channel.blank,
                "entering": channel.entering(), "show_input": channel.show_input, "rtn_input": channel.return_to_input, "shift": channel.shift,
                "preset": channel.preset.map(|mode| if mode == engine::PresetMode::Store { "store" } else { "recall" }),
                "calc": channel.calculation.map(|(operation, _)| if operation == engine::Operation::Add { "+" } else { "-" }),
                "follow": channel.follow.len(), "status": channel.status,
                "remaining_s": timer.remaining_seconds(channel_index, sample),
                "tc": Ltc::new(ltc::rate_of(timer.fps), SAMPLE_RATE).label_at(day).to_string(),
            })
        })
        .collect();
    let presets: Vec<Value> = timer.presets.iter().map(|preset| preset.map_or(Value::Null, |(count, preset_direction)| json!({"s": count as f64 / SAMPLES_PER_SECOND as f64, "dir": preset_direction.name()}))).collect();
    json!({
        "running": running,
        "fps": timer.fps, "utc": timer.utc, "lead_zero": timer.lead_zero, "hour12": timer.hour12, "bright": timer.bright,
        "input_s": time_of_day(sample, timer.input_utc(0)) as f64 / SAMPLES_PER_SECOND as f64,
        "presets": presets, "chans": channels,
    })
}

/// Checks that the typed reply is the same JSON text (keys, order, numbers) as before: a new timer, then one with
/// running counts, a preset, PRESET and the calculator.
#[test]
fn same_json_as_before() {
    let sample = 1_000 * SAMPLES_PER_SECOND;
    let text = |timer: &Timer, sample: u64| (serde_json::to_string(&reply(timer, sample, true)).unwrap(), serde_json::to_string(&json_before(timer, sample, true)).unwrap());
    let mut timer = Timer::default();
    let (now, before) = text(&timer, sample);
    assert_eq!(now, before);
    for key in ["1", "0", "startstop"] {
        timer.key(0, key, sample, 0).unwrap();
    }
    for key in ["updn", "5", "preset", "3", "plus"] {
        timer.key(1, key, sample, 0).unwrap();
    }
    timer.fps = 25;
    let (now, before) = text(&timer, sample + SAMPLES_PER_SECOND / 3);
    assert_eq!(now, before);
    assert!(now.contains("\"running\":true"), "{now}");
}

/// Checks that a schema file is `now`, or writes it under `WBS_SCHEMA_BLESS=1`. Why: both schema tests share it.
fn check_schema(file: &str, now: String, test: &str) {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("schema").join(file);
    if std::env::var("WBS_SCHEMA_BLESS").is_ok_and(|value| value == "1") {
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(&path, &now).unwrap();
        return;
    }
    let stored = std::fs::read_to_string(&path).unwrap_or_default();
    assert!(stored == now, "{} is not current: WBS_SCHEMA_BLESS=1 cargo test -p wbs-timer {test}, then node tools/gen-types.mjs in the XTM", path.display());
}

/// Checks that schema/timer.schema.json is the JSON Schema of the reply now.
///
/// Why: the XTM makes the TypeScript types of the face from this file; a change here that is not committed would
/// leave the face on the old types.
#[test]
fn schema_is_current() {
    check_schema("timer.schema.json", serde_json::to_string_pretty(&schemars::schema_for!(types::TimerState)).unwrap() + "\n", "schema_is_current");
}

/// Checks that schema/timer-post.schema.json is the JSON Schema of the POST body now.
///
/// Why: the XTM makes the TypeScript type of the face's `key` from this file.
#[test]
fn post_schema_is_current() {
    // A key not sent is no change, and null is not a value: an Option is its type alone, not [Inner, null].
    let generator = schemars::gen::SchemaSettings::draft07().with(|settings| settings.option_add_null_type = false).into_generator();
    check_schema("timer-post.schema.json", serde_json::to_string_pretty(&generator.into_root_schema_for::<body::TimerPost>()).unwrap() + "\n", "post_schema_is_current");
}

/// Checks that each typed POST body, as JSON, parses back to itself: every key of the schema is read by `parse`.
///
/// Why: `post` applies only what `parse` gives; a key renamed in body.rs but not in `parse` would be dropped.
#[test]
fn typed_bodies_parse_back() {
    use body::TimerPost;
    let bodies = [
        TimerPost { channel: Some(types::ChannelName::B), key: Some("7".into()), run: Some(true), fps: Some(25), utc: Some(true), lead_zero: Some(false) },
        TimerPost { channel: Some(types::ChannelName::A), key: Some("startstop".into()), ..Default::default() },
        TimerPost { fps: Some(24), ..Default::default() },
        TimerPost::default(),
    ];
    for typed_body in bodies {
        let value = serde_json::to_value(&typed_body).unwrap();
        assert_eq!(body::parse(value.as_object().unwrap()).as_ref(), Ok(&typed_body), "{value}");
    }
}

/// Checks the error texts of `parse`, a lower-case channel, and that a body with a bad setting changes nothing.
#[test]
fn parse_errors_and_whole() {
    let parse = |value: Value| body::parse(value.as_object().unwrap());
    assert_eq!(parse(json!({"key": 7, "chan": "A"})), Err("key: a key name".into()));
    assert_eq!(parse(json!({"key": "7"})), Err("chan: A | B".into()));
    assert_eq!(parse(json!({"run": true, "chan": "C"})), Err("chan: C is not A | B".into()));
    assert_eq!(parse(json!({"run": 1, "chan": "A"})), Err("run: true | false".into()));
    assert_eq!(parse(json!({"fps": 29})), Err("fps: 24 | 25 | 30".into()));
    assert_eq!(parse(json!({"utc": "yes"})), Err("utc: true | false".into()));
    assert_eq!(parse(json!({"lead_zero": 0})), Err("lead_zero: true | false".into()));
    assert_eq!(parse(json!({"key": "1", "chan": "b"})).unwrap().channel, Some(types::ChannelName::B));
    // Before, frame rate changed and then the bad lead_zero failed: now the body fails whole.
    assert!(parse(json!({"fps": 25, "lead_zero": 0})).is_err());
    let mut timer = Timer::default();
    apply(&mut timer, parse(json!({"fps": 25, "utc": true, "chan": "B", "key": "updn"})).unwrap(), SAMPLES_PER_SECOND).unwrap();
    assert_eq!((timer.fps, timer.utc, timer.channels[1].direction), (25, true, engine::Direction::Up));
}
