// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The typed GET /api/timer reply (XTM.WBSps.ca#22: one typed state schema for the faces and the crates).
//!
//! Why: the face (web/timer.ts) reads this reply. These structs give its JSON (JavaScript Object Notation) Schema (`schema/timer.schema.json`,
//! written by the test `schema_is_current`), and the XTM (Ward-Beck XTM console) makes the TypeScript types of the face from that file
//! (XTM tools/gen-types.mjs → web/api-types.ts). A field renamed here then fails `npx tsc --noEmit` in the XTM.
//!
//! The JSON is the same as the `json!` reply before: the same keys in the same order (serde_json preserve_order).
//! The test `same_json_as_before` checks it. The enums here are the API (Application Programming Interface) names of the engine's enums (engine.rs keeps
//! no serde).
//!
//! The names of the structs are the names of the TypeScript types.

use schemars::gen::SchemaGenerator;
use schemars::schema::Schema;
use schemars::JsonSchema;
use serde::Serialize;

/// A value that the reply always sends, as null when there is none.
///
/// Why: an `Option` field is optional in the schema (`key?: Inner | null`), but these keys are always there; this
/// keeps them required (`key: Inner | null`). The JSON is the `Option`'s.
#[derive(Serialize, Debug, PartialEq)]
#[serde(transparent)]
pub struct OrNull<Inner>(pub Option<Inner>);

impl<Inner: JsonSchema> JsonSchema for OrNull<Inner> {
    fn schema_name() -> String {
        format!("OrNull_{}", Inner::schema_name())
    }
    fn is_referenceable() -> bool {
        false
    }
    fn json_schema(generator: &mut SchemaGenerator) -> Schema {
        generator.subschema_for::<Option<Inner>>()
    }
}

/// The name of a channel. Why: the API names the channels by letter.
#[derive(Serialize, JsonSchema, Clone, Copy, Debug, PartialEq, Default)]
pub enum ChannelName {
    #[default]
    A,
    B,
}

/// The way a channel counts. Why: the UP/DN key and the presets keep it.
#[derive(Serialize, JsonSchema, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Direction {
    Up,
    Down,
}

/// The format of the screen: `HH:MM:SS` or `MM:SS.FF`. Why: `SEC/FRM` changes it.
#[derive(Serialize, JsonSchema, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum ScreenFormat {
    Hms,
    Msf,
}

/// What the next digit does after PRESET. Why: the face lights STORE or RECALL.
#[derive(Serialize, JsonSchema, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Preset {
    Store,
    Recall,
}

/// The operation of the calculator. Why: the face lights + or −.
#[derive(Serialize, JsonSchema, Clone, Copy, Debug, PartialEq)]
pub enum Calculation {
    #[serde(rename = "+")]
    Add,
    #[serde(rename = "-")]
    Sub,
}

/// One channel (A or B) of the timer. Why: the face draws each module from it.
#[derive(Serialize, JsonSchema)]
pub struct TimerChannel {
    pub id: ChannelName,
    /// The MXL (Media eXchange Layer) flow of the channel's LTC (Linear Timecode) (wbs-ltc-timer-a, -b).
    pub flow_id: String,
    /// The name of the flow (M752U-A TIMER, M752U-B TIMER).
    pub label: String,
    /// What the screen shows now ("-" before a running down count, dashes after CLR ALL).
    pub display: String,
    /// The count now, seconds.
    #[serde(rename = "value_s")]
    pub value_seconds: f64,
    pub running: bool,
    #[serde(rename = "dir")]
    pub direction: Direction,
    #[serde(rename = "fmt")]
    pub screen_format: ScreenFormat,
    /// A down count went past zero and now counts up.
    pub overtime: bool,
    /// CLR ALL: the screen shows dashes until the next entry or recall.
    pub blank: bool,
    /// Digits are being typed.
    pub entering: bool,
    /// INPUT: the screen shows the input time.
    pub show_input: bool,
    /// RTN-IN: back to the input when a down count ends.
    #[serde(rename = "rtn_input")]
    pub return_to_input: bool,
    pub shift: bool,
    /// PRESET was pressed: what the next digit does (null: not pressed).
    pub preset: OrNull<Preset>,
    /// The calculator's operation (null: none).
    #[serde(rename = "calc")]
    pub calculation: OrNull<Calculation>,
    /// FOLLOW: the counts in the queue.
    pub follow: usize,
    /// What the last key did, for the small line over the screen.
    pub status: String,
    /// Seconds left on a running down count (null for other counts).
    #[serde(rename = "remaining_s")]
    pub remaining_seconds: OrNull<f64>,
    /// The LTC label now, `HH:MM:SS:FF`.
    #[serde(rename = "tc")]
    pub timecode: String,
}

/// One stored count. Why: the presets 0 … 9 show their counts.
#[derive(Serialize, JsonSchema)]
pub struct PresetSlot {
    /// The count, seconds.
    #[serde(rename = "s")]
    pub seconds: f64,
    #[serde(rename = "dir")]
    pub direction: Direction,
}

/// The GET /api/timer reply: the shared settings, the presets and the two channels.
///
/// Why: the XTM face polls it to draw the screens and the lamps; each POST answers with it.
#[derive(Serialize, JsonSchema)]
pub struct TimerState {
    /// The threads of the timer run.
    pub running: bool,
    /// The frame rate: 24, 25 or 30.
    pub fps: u64,
    /// True: the INPUT time is UTC (Coordinated Universal Time). False: the local time of the Tap's computer.
    pub utc: bool,
    pub lead_zero: bool,
    pub hour12: bool,
    /// The brightness of the screen: 0 … 14.
    pub bright: u8,
    /// The INPUT time now, seconds of the day.
    #[serde(rename = "input_s")]
    pub input_seconds: f64,
    /// The ten presets (null: an empty slot).
    pub presets: Vec<Option<PresetSlot>>,
    #[serde(rename = "chans")]
    pub channels: Vec<TimerChannel>,
}
