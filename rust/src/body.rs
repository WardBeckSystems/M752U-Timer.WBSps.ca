// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The typed POST /api/timer body and its parse (XTM.WBSps.ca#22: one typed state schema for the faces and the
//! crates).
//!
//! Why: the face (web/timer.ts `key`) sends this body. Its JSON (JavaScript Object Notation) Schema (`schema/timer-post.schema.json`, written by the
//! test `post_schema_is_current`) gives the face its TypeScript type (XTM (Ward-Beck XTM console) tools/gen-types.mjs → web/api-types.ts), so
//! a key renamed here fails `npx tsc --noEmit` in the XTM.
//!
//! `parse` reads a body as `post` read it before (`chan` "A" / "a" / "B" / "b", switches a JSON true / false), with
//! the same error texts. The test `typed_bodies_parse_back` sends typed bodies through `parse`, so a key of the schema
//! that `parse` does not read fails it.

use crate::engine::channel_index;
use crate::types::ChannelName;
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
    #[serde(rename = "chan")]
    pub channel: Option<ChannelName>,
    /// A key of the keypad: 0-9 secfrm updn input clear preset plus minus shift startstop backtime run stop.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub key: Option<String>,
    /// RUN (true) or STOP (false), as a parameter.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub run: Option<bool>,
    /// The frame rate: 24, 25 or 30.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fps: Option<u64>,
    /// True: the INPUT time is UTC (Coordinated Universal Time).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub utc: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub lead_zero: Option<bool>,
}

/// Reads the switch `key` of `request` (a JSON true / false). Why: the settings are switches.
fn switch(request: &Map<String, Value>, key: &str) -> Result<Option<bool>, String> {
    request.get(key).map(|value| value.as_bool().ok_or(format!("{key}: true | false"))).transpose()
}

/// Reads a POST /api/timer body, whole, before anything changes.
///
/// Why: `post` applies only the typed body, so a bad key leaves the settings as they were. A `key` or `run` needs
/// `chan`.
pub fn parse(request: &Map<String, Value>) -> Result<TimerPost, String> {
    let channel = || -> Result<ChannelName, String> {
        let id = request.get("chan").and_then(Value::as_str).ok_or("chan: A | B")?;
        Ok(if channel_index(id).ok_or_else(|| format!("chan: {id} is not A | B"))? == 0 { ChannelName::A } else { ChannelName::B })
    };
    let mut typed_body = TimerPost::default();
    if let Some(key) = request.get("key") {
        typed_body.key = Some(key.as_str().ok_or("key: a key name")?.to_string());
        typed_body.channel = Some(channel()?);
    }
    if let Some(run) = request.get("run") {
        typed_body.run = Some(run.as_bool().ok_or("run: true | false")?);
        typed_body.channel = Some(channel()?);
    }
    if let Some(frames_per_second) = request.get("fps") {
        typed_body.fps = Some(frames_per_second.as_u64().filter(|frames_per_second| [24, 25, 30].contains(frames_per_second)).ok_or("fps: 24 | 25 | 30")?);
    }
    typed_body.utc = switch(request, "utc")?;
    typed_body.lead_zero = switch(request, "lead_zero")?;
    Ok(typed_body)
}
