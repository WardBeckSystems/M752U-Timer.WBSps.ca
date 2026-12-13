// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The typed POST /api/timer body and its parse (XTM.WBSps.ca#22: one typed state schema for the faces and the
//! crates).
//!
//! Why: the face (web/timer.ts `key`) sends this body. Its JSON Schema (`schema/timer-post.schema.json`, written by the
//! test `post_schema_is_current`) gives the face its TypeScript type (XTM tools/gen-types.mjs → web/api-types.ts), so
//! a key renamed here fails `npx tsc --noEmit` in the XTM.
//!
//! `parse` reads a body as `post` read it before (`chan` "A" / "a" / "B" / "b", switches a JSON true / false), with
//! the same error texts. The test `typed_bodies_parse_back` sends typed bodies through `parse`, so a key of the schema
//! that `parse` does not read fails it.

use crate::engine::chan_index;
use crate::types::ChanId;
use schemars::JsonSchema;
use serde::Serialize;
use serde_json::{Map, Value};

/// The POST /api/timer body: a key of a channel, RUN / STOP of a channel, and / or a shared setting.
///
/// Why: the face sends each key press; the RUN parameter (IS-07, IS-12, LOGIC) and the settings come here too.
#[derive(Serialize, JsonSchema, Debug, PartialEq, Clone, Default)]
pub struct TimerPost {
    /// The channel of `key` or `run`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chan: Option<ChanId>,
    /// A key of the keypad: 0-9 secfrm updn input clear preset plus minus shift startstop backtime run stop.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub key: Option<String>,
    /// RUN (true) or STOP (false), as a parameter.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub run: Option<bool>,
    /// The frame rate: 24, 25 or 30.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fps: Option<u64>,
    /// True: the INPUT time is UTC.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub utc: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub lead_zero: Option<bool>,
}

/// Reads the switch `k` (a JSON true / false). Why: the settings are switches.
fn switch(d: &Map<String, Value>, k: &str) -> Result<Option<bool>, String> {
    d.get(k).map(|v| v.as_bool().ok_or(format!("{k}: true | false"))).transpose()
}

/// Reads a POST /api/timer body, whole, before anything changes.
///
/// Why: `post` applies only the typed body, so a bad key leaves the settings as they were. A `key` or `run` needs
/// `chan`.
pub fn parse(d: &Map<String, Value>) -> Result<TimerPost, String> {
    let chan = || -> Result<ChanId, String> {
        let id = d.get("chan").and_then(Value::as_str).ok_or("chan: A | B")?;
        Ok(if chan_index(id).ok_or_else(|| format!("chan: {id} is not A | B"))? == 0 { ChanId::A } else { ChanId::B })
    };
    let mut b = TimerPost::default();
    if let Some(key) = d.get("key") {
        b.key = Some(key.as_str().ok_or("key: a key name")?.to_string());
        b.chan = Some(chan()?);
    }
    if let Some(run) = d.get("run") {
        b.run = Some(run.as_bool().ok_or("run: true | false")?);
        b.chan = Some(chan()?);
    }
    if let Some(f) = d.get("fps") {
        b.fps = Some(f.as_u64().filter(|f| [24, 25, 30].contains(f)).ok_or("fps: 24 | 25 | 30")?);
    }
    b.utc = switch(d, "utc")?;
    b.lead_zero = switch(d, "lead_zero")?;
    Ok(b)
}
