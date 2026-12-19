// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The tests of the typed GET /api/timer reply (types.rs) and POST body (body.rs), XTM.WBSps.ca#22.
//!
//! - `same_json_as_before`: the typed reply gives the same JSON as the `json!` reply before it, so the face does not
//!   change.
//! - `schema_is_current`, `post_schema_is_current`: schema/timer.schema.json and timer-post.schema.json are the schemas
//!   of the reply and the body now. A change to types.rs or body.rs fails them until the files are written again:
//!   `WBS_SCHEMA_BLESS=1 cargo test -p wbs-timer schema_is_current`, then commit the files and run
//!   `node tools/gen-types.mjs` in the XTM.
//! - `typed_bodies_parse_back`, `parse_errors_and_whole`: `parse` reads every key of the schema, with the same errors.

use super::*;

/// Gives the reply of timer `t` at sample `k` as the `json!` code gave it before types.rs (kept here word for word).
///
/// Why: `same_json_as_before` compares the typed reply with it.
fn json_before(t: &Timer, k: u64, running: bool) -> Value {
    let chans: Vec<Value> = (0..2)
        .map(|i| {
            let c = &t.ch[i];
            let d = tod(k, t.input_utc(i));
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
                "tc": Ltc::new(ltc::rate_of(t.fps), SAMPLE_RATE).label_at(day).to_string(),
            })
        })
        .collect();
    let presets: Vec<Value> = t.presets.iter().map(|p| p.map_or(Value::Null, |(v, d)| json!({"s": v as f64 / SR as f64, "dir": d.name()}))).collect();
    json!({
        "running": running,
        "fps": t.fps, "utc": t.utc, "lead_zero": t.lead_zero, "hour12": t.hour12, "bright": t.bright,
        "input_s": tod(k, t.input_utc(0)) as f64 / SR as f64,
        "presets": presets, "chans": chans,
    })
}

/// Checks that the typed reply is the same JSON text (keys, order, numbers) as before: a new timer, then one with
/// running counts, a preset, PRESET and the calculator.
#[test]
fn same_json_as_before() {
    let k = 1_000 * SR;
    let text = |t: &Timer, k: u64| (serde_json::to_string(&reply(t, k, true)).unwrap(), serde_json::to_string(&json_before(t, k, true)).unwrap());
    let mut t = Timer::default();
    let (now, before) = text(&t, k);
    assert_eq!(now, before);
    for key in ["1", "0", "startstop"] {
        t.key(0, key, k, 0).unwrap();
    }
    for key in ["updn", "5", "preset", "3", "plus"] {
        t.key(1, key, k, 0).unwrap();
    }
    t.fps = 25;
    let (now, before) = text(&t, k + SR / 3);
    assert_eq!(now, before);
    assert!(now.contains("\"running\":true"), "{now}");
}

/// Checks that a schema file is `now`, or writes it under `WBS_SCHEMA_BLESS=1`. Why: both schema tests share it.
fn check_schema(file: &str, now: String, test: &str) {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("schema").join(file);
    if std::env::var("WBS_SCHEMA_BLESS").is_ok_and(|v| v == "1") {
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
    // A key not sent is no change, and null is not a value: an Option is its type alone, not [T, null].
    let gen = schemars::gen::SchemaSettings::draft07().with(|s| s.option_add_null_type = false).into_generator();
    check_schema("timer-post.schema.json", serde_json::to_string_pretty(&gen.into_root_schema_for::<body::TimerPost>()).unwrap() + "\n", "post_schema_is_current");
}

/// Checks that each typed POST body, as JSON, parses back to itself: every key of the schema is read by `parse`.
///
/// Why: `post` applies only what `parse` gives; a key renamed in body.rs but not in `parse` would be dropped.
#[test]
fn typed_bodies_parse_back() {
    use body::TimerPost;
    let bodies = [
        TimerPost { chan: Some(types::ChanId::B), key: Some("7".into()), run: Some(true), fps: Some(25), utc: Some(true), lead_zero: Some(false) },
        TimerPost { chan: Some(types::ChanId::A), key: Some("startstop".into()), ..Default::default() },
        TimerPost { fps: Some(24), ..Default::default() },
        TimerPost::default(),
    ];
    for b in bodies {
        let v = serde_json::to_value(&b).unwrap();
        assert_eq!(body::parse(v.as_object().unwrap()).as_ref(), Ok(&b), "{v}");
    }
}

/// Checks the error texts of `parse`, a lower-case channel, and that a body with a bad setting changes nothing.
#[test]
fn parse_errors_and_whole() {
    let p = |v: Value| body::parse(v.as_object().unwrap());
    assert_eq!(p(json!({"key": 7, "chan": "A"})), Err("key: a key name".into()));
    assert_eq!(p(json!({"key": "7"})), Err("chan: A | B".into()));
    assert_eq!(p(json!({"run": true, "chan": "C"})), Err("chan: C is not A | B".into()));
    assert_eq!(p(json!({"run": 1, "chan": "A"})), Err("run: true | false".into()));
    assert_eq!(p(json!({"fps": 29})), Err("fps: 24 | 25 | 30".into()));
    assert_eq!(p(json!({"utc": "yes"})), Err("utc: true | false".into()));
    assert_eq!(p(json!({"lead_zero": 0})), Err("lead_zero: true | false".into()));
    assert_eq!(p(json!({"key": "1", "chan": "b"})).unwrap().chan, Some(types::ChanId::B));
    // Before, fps changed and then the bad lead_zero failed: now the body fails whole.
    assert!(p(json!({"fps": 25, "lead_zero": 0})).is_err());
    let mut t = Timer::default();
    apply(&mut t, p(json!({"fps": 25, "utc": true, "chan": "B", "key": "updn"})).unwrap(), SR).unwrap();
    assert_eq!((t.fps, t.utc, t.ch[1].dir), (25, true, engine::Dir::Up));
}
