// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The dual UP/DOWN TIMER as a state machine: two channels, A and B. Each channel has its own keypad (user,
//! 2026-12-12, after the SPOG (Like.audio SPOG) timer, LikeDotAudio/APK.softapp.SPOG src/editors/timer).
//!
//! Why a separate file: the state machine is one job. It has no I/O and no clock of its own. Each call gets `sample`, the
//! sample (48 kilohertz) at which it occurs. Thus the count is correct to the sample, and the tests set the time. lib.rs
//! (the API (Application Programming Interface)), ltc.rs (the LTC (Linear Timecode) thread) and store.rs (the settings) use it.
//!
//! A count is a whole number of samples (never a formatted string): the value `value` at the sample `at`.
//! - Running: the count moves from there (up, or down to zero).
//! - Stopped: the count stays.
//! - A down count that gets to zero does one of these: it takes the next FOLLOW count (if there is one in the queue),
//!   it goes back to the INPUT time (if RTN-IN is armed), or it goes into OVERTIME and counts up again (past the target).
//!
//! The keys, as on the panel (push SHIFT first for the small legend above a key):
//!
//! ```text
//!   `SEC/FRM`  (`GPI` (General Purpose Interface))       `HH:MM:SS` ⇄ `MM:SS.FF`
//!   UP/DN                the direction
//!   INPUT    (RTN-IN)    the input timecode (time of day) shown and sent / back to it when a down count ends
//!   CLEAR    (CLR ALL)   the last digit typed / everything: the screen dashes
//!   0 … 9                typed from the right (calculator style); with SHIFT the settings (0 frame rate, 1
//!                        brightness, 2 UTC (Coordinated Universal Time) / local, 3 12 / 24 hour, 4 swap A ⇄ B, 9 leading zeros)
//!   PRESET               then a digit (SHIFT digit: 10-19): stores what was typed, or recalls
//!   +  (`INC`)  −  (`DEC`)   add / subtract (START/STOP is =) / one second (one frame at `MM:SS.FF`)
//!   START/STOP (FOLLOW)  runs / stops (typed: takes it and runs) / queues this count after the one running
//! ```

use std::collections::VecDeque;

/// The sample rate of the counts, in hertz. Why: each count is in samples, so that it is correct to the sample.
pub const SAMPLES_PER_SECOND: u64 = 48_000;
/// The samples in one day. Why: a count and the time of day wrap at 24 hours.
pub const DAY: u64 = 86_400 * SAMPLES_PER_SECOND;
/// The number of preset slots (0-9, and 10-19 with SHIFT). Why: PRESET then a digit selects one slot.
pub const PRESETS: usize = 20;

/// The direction of a count. Why: UP/DN changes it, and a down count stops or laps at zero.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Direction {
    Up,
    Down,
}
/// The format of the screen. Why: `SEC/FRM` changes it, and it sets the step of `INC` / `DEC` and of a typed entry.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum ScreenFormat {
    /// `HH:MM:SS`. The smallest step is one second.
    Hms,
    /// `MM:SS.FF`. The smallest step is one frame.
    Msf,
}
/// The operation of the calculator. Why: + and − keep it until START/STOP (=) gives the result.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Operation {
    Add,
    Sub,
}
/// What the next digit does after PRESET. Why: PRESET stores a typed entry, else it recalls a slot.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum PresetMode {
    Store,
    Recall,
}

impl Direction {
    /// Gives "up" or "down". Why: the API and timer.json use these names.
    pub fn name(self) -> &'static str {
        if self == Direction::Up { "up" } else { "down" }
    }
}
impl ScreenFormat {
    /// Gives "hms" or "msf". Why: the API and timer.json use these names.
    pub fn name(self) -> &'static str {
        if self == ScreenFormat::Hms { "hms" } else { "msf" }
    }
}

/// One channel of the timer (A or B): its count, its keypad state and its status line.
///
/// Why: the two channels are independent, each with its own keypad.
#[derive(Clone, Debug)]
pub struct Channel {
    /// The count, in samples, at the sample `at`.
    pub value: u64,
    /// The sample at which the count was `value`.
    pub at: u64,
    pub direction: Direction,
    pub screen_format: ScreenFormat,
    pub running: bool,
    /// CLR ALL: the screen shows dashes until the next entry or recall.
    pub blank: bool,
    /// FOLLOW: the counts in the queue after this count (samples).
    pub follow: VecDeque<u64>,
    /// INPUT: the screen shows the input timecode instead of the count.
    pub show_input: bool,
    /// RTN-IN: go back to the input when a down count ends.
    pub return_to_input: bool,
    /// A down count went past zero and now counts up.
    pub overtime: bool,
    /// The digits typed, at most 6 (empty when nothing is typed).
    pub entry: String,
    pub preset: Option<PresetMode>,
    /// The operation and the first value of the calculator.
    pub calculation: Option<(Operation, u64)>,
    pub shift: bool,
    /// What the last key did, for the small line over the screen.
    pub status: String,
}

/// A stopped down count at zero, `HH:MM:SS`, status READY. Why: each channel starts so.
impl Default for Channel {
    fn default() -> Self {
        Channel {
            value: 0, at: 0, direction: Direction::Down, screen_format: ScreenFormat::Hms, running: false, blank: false, follow: VecDeque::new(), show_input: false,
            return_to_input: false, overtime: false, entry: String::new(), preset: None, calculation: None, shift: false, status: "READY".into(),
        }
    }
}

impl Channel {
    /// True while digits are typed. Why: the screen and the keys act on the entry, not on the count, while it is true.
    pub fn entering(&self) -> bool {
        !self.entry.is_empty()
    }

    /// Gives the count at the sample `sample` (call `settle` first).
    ///
    /// Why: the screen, the LTC and the API need the count at any sample. Overtime stops at 23:59:59.
    pub fn count(&self, sample: u64) -> u64 {
        if !self.running {
            return self.value;
        }
        let elapsed = sample.saturating_sub(self.at);
        if self.overtime {
            (self.value + elapsed).min(DAY - 1)
        } else if self.direction == Direction::Up {
            (self.value + elapsed) % DAY
        } else {
            self.value.saturating_sub(elapsed)
        }
    }

    /// Handles a down count that went past zero before `sample`: the next FOLLOW count, back to INPUT, or OVERTIME. Each
    /// starts at the sample where the count got to zero.
    ///
    /// Why: the count must change at the correct sample, also when no call came at that sample. It returns what
    /// occurred, for the log.
    pub fn settle(&mut self, sample: u64) -> Option<&'static str> {
        let mut what = None;
        while self.running && self.direction == Direction::Down && !self.overtime && sample.saturating_sub(self.at) > self.value {
            let zero = self.at + self.value;
            if let Some(next_count) = self.follow.pop_front() {
                self.value = next_count;
                self.at = zero;
                what = Some("follow");
            } else if self.return_to_input {
                self.running = false;
                self.value = 0;
                self.show_input = true;
                self.at = zero;
                self.status = "INPUT".into();
                return Some("input");
            } else {
                self.overtime = true;
                self.value = 0;
                self.at = zero;
                self.status = "OVER".into();
                return Some("over");
            }
        }
        what
    }

    /// Makes the count at `sample` the new start. Why: a key then changes the count from that sample.
    fn rebase(&mut self, sample: u64) {
        self.settle(sample);
        self.value = self.count(sample);
        self.at = sample;
    }
}

/// The dual timer: the two channels, the presets and the shared settings.
///
/// Why: the presets, the frame rate and the display settings are shared by A and B (SHIFT 4 swaps the channels).
#[derive(Clone, Debug)]
pub struct Timer {
    pub channels: [Channel; 2],
    /// The stored counts and their directions (None: an empty slot).
    pub presets: [Option<(u64, Direction)>; PRESETS],
    /// The frame rate: 24, 25 or 30.
    pub fps: u64,
    /// The inputs are normalled: A to the local time of this computer, B to UTC (user, 2026-12-19: "inputs A and B
    /// normalled to the local time and the UTC time"). True: swapped (A UTC, B local).
    pub utc: bool,
    pub lead_zero: bool,
    pub hour12: bool,
    /// The brightness of the screen: 0 … 14.
    pub bright: u8,
    /// The events for the Tap log. The caller empties it (the engine has no I/O).
    pub log: Vec<String>,
}

/// Two default channels, no presets, 30 frames a second, local time, leading zeros, 24 hour, brightness 12. Why: the start state.
impl Default for Timer {
    fn default() -> Self {
        Timer { channels: [Channel::default(), Channel::default()], presets: [None; PRESETS], fps: 30, utc: false, lead_zero: true, hour12: false, bright: 12, log: Vec::new() }
    }
}

/// Gives the index of the channel "A" / "a" (0) or "B" / "b" (1). Why: the API names the channels by letter.
pub fn channel_index(id: &str) -> Option<usize> {
    match id {
        "A" | "a" => Some(0),
        "B" | "b" => Some(1),
        _ => None,
    }
}
/// The names of the channels. Why: the API, the log and the parameters name them A and B.
pub const CHANNEL_NAMES: [&str; 2] = ["A", "B"];

/// Gives the length of one frame, in samples. Why: the frame is the step of `MM:SS.FF` and of the LTC.
pub fn frame_length(fps: u64) -> u64 {
    SAMPLES_PER_SECOND / fps
}

/// Gives the count of the typed digits. The digits fill `HH MM SS` (or `MM SS FF`) from the right, and an overflow
/// carries: "100" and "60" are both one minute, "13000" is 1:30:00.
///
/// Why: the keypad types as a calculator does, from the right.
pub fn parse_entry(digits: &str, screen_format: ScreenFormat, fps: u64) -> u64 {
    let kept: String = digits.chars().filter(char::is_ascii_digit).collect();
    if kept.is_empty() {
        return 0;
    }
    let kept = if kept.len() > 6 { &kept[kept.len() - 6..] } else { &kept[..] };
    let padded = format!("{kept:0>6}");
    let pair = |position: usize| padded[position..position + 2].parse::<u64>().unwrap_or(0);
    let (first, second, third) = (pair(0), pair(2), pair(4));
    match screen_format {
        ScreenFormat::Hms => ((first * 3600 + second * 60 + third) * SAMPLES_PER_SECOND) % DAY,
        ScreenFormat::Msf => ((first * 60 + second) * SAMPLES_PER_SECOND + third * frame_length(fps)) % DAY,
    }
}

/// Gives the six digits of a count, `HH:MM:SS` or `MM:SS.FF`. With `blank_lead`, the leading zeros are spaces.
///
/// Why: the screen, the status line and the API show the count in this form. web/timer.ts `formatCount` is the same.
pub fn format(count: u64, screen_format: ScreenFormat, fps: u64, blank_lead: bool) -> String {
    let within_day = count % DAY;
    let frames = within_day / frame_length(fps);
    let (frame, seconds) = (frames % fps, frames / fps);
    let out = match screen_format {
        ScreenFormat::Hms => format!("{:02}:{:02}:{:02}", (seconds / 3600) % 100, (seconds / 60) % 60, seconds % 60),
        ScreenFormat::Msf => format!("{:02}:{:02}.{:02}", (seconds / 60) % 100, seconds % 60, frame),
    };
    if !blank_lead {
        return out;
    }
    let bytes = out.as_bytes();
    let mut blank_count = 0;
    while blank_count < bytes.len() - 1 && matches!(bytes[blank_count], b'0' | b':' | b'.') {
        blank_count += 1;
    }
    format!("{}{}", " ".repeat(blank_count), &out[blank_count..])
}

/// Gives `signed_count` modulo one day. Why: the calculator, `INC` / `DEC` and BACKTIME can go below zero or past 24 hours.
fn wrap(signed_count: i128) -> u64 {
    signed_count.rem_euclid(DAY as i128) as u64
}

impl Timer {
    /// True when channel `channel_index`'s input is UTC: B by its normal, A when SHIFT 2 swapped them. Why: each input is
    /// normalled to its own time (A local, B UTC).
    pub fn input_utc(&self, channel_index: usize) -> bool {
        (channel_index == 1) != self.utc
    }

    /// Sets the status line of channel `channel_index`. Why: the face shows what the last key did.
    fn say(&mut self, channel_index: usize, text: impl Into<String>) {
        self.channels[channel_index].status = text.into();
    }
    /// Sets the status line of both channels. Why: a shared setting (SHIFT digit) changes both.
    fn say_all(&mut self, text: &str) {
        self.channels[0].status = text.into();
        self.channels[1].status = text.into();
    }

    /// Gives what channel `channel_index` shows at `sample`: dashes, the input time (`time_of_day`, samples of the day), or the count. A down
    /// count has a "-" before it.
    ///
    /// Why: the API sends this text to the face, so that the face shows what the Tap counts.
    pub fn display(&self, channel_index: usize, sample: u64, time_of_day: u64) -> String {
        let channel = &self.channels[channel_index];
        if channel.blank && !channel.entering() {
            return "--:--:--".into();
        }
        let down = channel.running && channel.direction == Direction::Down && !channel.overtime && !channel.show_input;
        let shown = if channel.show_input { time_of_day } else if channel.entering() { parse_entry(&channel.entry, channel.screen_format, self.fps) } else { channel.count(sample) };
        // A down count shows a frame from its start to its end: 10 at the start, and 00 only when it is 00.
        let frame_samples = frame_length(self.fps);
        let shown = if down { shown.div_ceil(frame_samples) * frame_samples } else { shown };
        let text = format(shown, channel.screen_format, self.fps, !self.lead_zero);
        if down { format!("-{text}") } else { text }
    }

    /// Gives the seconds left on a running down count (None for other counts).
    ///
    /// Why: the face blinks the colons at 10 seconds and 5 seconds left.
    pub fn remaining_seconds(&self, channel_index: usize, sample: u64) -> Option<f64> {
        let channel = &self.channels[channel_index];
        (channel.running && channel.direction == Direction::Down && !channel.overtime && !channel.blank && !channel.show_input).then(|| channel.count(sample) as f64 / SAMPLES_PER_SECOND as f64)
    }

    /// Brings each channel up to `sample`. A down count past zero changes at the sample where it got to zero.
    ///
    /// Why: each call into the engine first brings the counts up to date. The events go into `log`.
    pub fn settle(&mut self, sample: u64) {
        for channel_index in 0..2 {
            if let Some(what) = self.channels[channel_index].settle(sample) {
                let id = CHANNEL_NAMES[channel_index];
                self.log.push(match what {
                    "follow" => format!("{id}: the next FOLLOW count"),
                    "input" => format!("{id}: back to INPUT"),
                    _ => format!("{id}: reached 00:00:00, counting OVER"),
                });
            }
        }
    }

    /// Does one key of the keypad of channel `channel_index`, pushed at `sample`. `time_of_day` is the INPUT time at `sample`.
    ///
    /// Why: the face and the RUN parameter send the keys here. Errors: an unknown key name.
    pub fn key(&mut self, channel_index: usize, key: &str, sample: u64, time_of_day: u64) -> Result<(), String> {
        self.channels[0].rebase(sample);
        self.channels[1].rebase(sample);
        if let Some(digit_value) = key.parse::<u64>().ok().filter(|digit_value| *digit_value <= 9) {
            self.digit(channel_index, digit_value, sample, time_of_day);
            return Ok(());
        }
        let shift = self.channels[channel_index].shift;
        if key != "shift" {
            self.channels[channel_index].shift = false;
        }
        match (key, shift) {
            ("secfrm", false) => {
                let channel = &mut self.channels[channel_index];
                channel.screen_format = if channel.screen_format == ScreenFormat::Hms { ScreenFormat::Msf } else { ScreenFormat::Hms };
                let text = if channel.screen_format == ScreenFormat::Hms { "HH:MM:SS" } else { "MM:SS.FF" };
                self.say(channel_index, text);
            }
            ("secfrm", true) => self.say(channel_index, "GPI: NONE WIRED"),
            ("updn", _) => {
                let channel = &mut self.channels[channel_index];
                channel.direction = if channel.direction == Direction::Up { Direction::Down } else { Direction::Up };
                let text = format!("DIR {}", channel.direction.name().to_uppercase());
                self.say(channel_index, text);
            }
            ("input", false) => {
                let channel = &mut self.channels[channel_index];
                channel.show_input = !channel.show_input;
                let text = if channel.show_input { "INPUT SHOWN" } else { "INPUT OFF" };
                self.say(channel_index, text);
            }
            ("input", true) => {
                let channel = &mut self.channels[channel_index];
                channel.return_to_input = !channel.return_to_input;
                let text = if channel.return_to_input { "RTN-IN ARMED" } else { "RTN-IN OFF" };
                self.say(channel_index, text);
            }
            ("clear", false) => {
                let fps = self.fps;
                let channel = &mut self.channels[channel_index];
                if channel.entry.pop().is_none() {
                    channel.calculation = None;
                } else if !channel.entering() {
                    channel.value = 0;
                } else {
                    channel.value = parse_entry(&channel.entry, channel.screen_format, fps);
                }
                self.say(channel_index, "CLEAR");
            }
            ("clear", true) => {
                let channel = &mut self.channels[channel_index];
                *channel = Channel { direction: channel.direction, screen_format: channel.screen_format, return_to_input: channel.return_to_input, blank: true, at: sample, ..Channel::default() };
                self.say(channel_index, "CLR ALL");
            }
            ("preset", _) => {
                let channel = &mut self.channels[channel_index];
                channel.preset = if channel.preset.is_some() { None } else if channel.entering() { Some(PresetMode::Store) } else { Some(PresetMode::Recall) };
                let text = match channel.preset {
                    Some(PresetMode::Store) => "STORE: 0-9",
                    Some(PresetMode::Recall) => "RECALL: 0-9",
                    None => "READY",
                };
                self.say(channel_index, text);
            }
            ("plus" | "minus", false) => {
                let operation = if key == "plus" { Operation::Add } else { Operation::Sub };
                let fps = self.fps;
                let channel = &mut self.channels[channel_index];
                let first_value = if channel.entering() { parse_entry(&channel.entry, channel.screen_format, fps) } else { channel.value };
                channel.calculation = Some((operation, first_value));
                channel.entry.clear();
                self.say(channel_index, if operation == Operation::Add { "CALC +" } else { "CALC −" });
            }
            ("plus" | "minus", true) => {
                let step = if self.channels[channel_index].screen_format == ScreenFormat::Hms { SAMPLES_PER_SECOND } else { frame_length(self.fps) } as i128;
                let channel = &mut self.channels[channel_index];
                channel.value = wrap(channel.value as i128 + if key == "plus" { step } else { -step });
                channel.blank = false;
                self.say(channel_index, if key == "plus" { "INC" } else { "DEC" });
            }
            ("shift", _) => {
                let channel = &mut self.channels[channel_index];
                channel.shift = !channel.shift;
                let text = if channel.shift { "SHIFT" } else { "READY" };
                self.say(channel_index, text);
            }
            ("startstop", false) => self.start_stop(channel_index),
            ("startstop", true) => self.follow(channel_index),
            ("run", _) | ("stop", _) => {
                // The two values of the parameter (IS-07, LOGIC): run or stop. A typed entry is not taken.
                self.channels[channel_index].running = key == "run";
                self.say(channel_index, if key == "run" { "RUN" } else { "PAUSE" });
            }
            ("backtime", _) => self.backtime(channel_index, time_of_day),
            _ => return Err(format!("key: {key} is not 0-9 | secfrm | updn | input | clear | preset | plus | minus | shift | startstop")),
        }
        Ok(())
    }

    /// Makes the typed entry the count. Why: START, FOLLOW and STORE use what was typed.
    fn commit(&mut self, channel_index: usize) {
        let fps = self.fps;
        let channel = &mut self.channels[channel_index];
        if channel.entering() {
            channel.value = parse_entry(&channel.entry, channel.screen_format, fps);
            channel.blank = false;
            channel.overtime = false;
        }
        channel.entry.clear();
    }

    /// START/STOP: gives the result of the calculator (=), or takes the entry and runs, or runs / stops.
    ///
    /// Why: one key does three jobs, as on the SPOG panel.
    fn start_stop(&mut self, channel_index: usize) {
        let fps = self.fps;
        let channel = &mut self.channels[channel_index];
        if let Some((operation, first_value)) = channel.calculation.take() {
            // "=": the result.
            let second_value = if channel.entering() { parse_entry(&channel.entry, channel.screen_format, fps) } else { channel.value };
            channel.value = wrap(first_value as i128 + if operation == Operation::Add { second_value as i128 } else { -(second_value as i128) });
            channel.blank = false;
            channel.entry.clear();
            let text = format!("= {}", format(channel.value, channel.screen_format, fps, false));
            return self.say(channel_index, text);
        }
        if channel.entering() {
            self.commit(channel_index);
            self.channels[channel_index].running = true;
            return self.say(channel_index, "START");
        }
        channel.running = !channel.running;
        channel.blank = false;
        let text = if channel.running { "RUN" } else { "PAUSE" };
        self.say(channel_index, text);
    }

    /// FOLLOW: puts this count in the queue, and runs both channels.
    ///
    /// Why: a down count can go on to the next count with no gap.
    fn follow(&mut self, channel_index: usize) {
        self.commit(channel_index);
        let count = self.channels[channel_index].value;
        self.channels[channel_index].follow.push_back(count);
        self.channels[0].running = true;
        self.channels[1].running = true;
        let queued = self.channels[channel_index].follow.len();
        self.say(channel_index, format!("FOLLOW ({queued})"));
    }

    /// BACKTIME: the typed (or shown) value is an end time. The channel counts down to it from the input time.
    ///
    /// Why: the operator sets the time of day at which a segment must end.
    fn backtime(&mut self, channel_index: usize, time_of_day: u64) {
        let fps = self.fps;
        let channel = &mut self.channels[channel_index];
        let end = if channel.entering() { parse_entry(&channel.entry, channel.screen_format, fps) } else { channel.value };
        channel.value = wrap(end as i128 - time_of_day as i128);
        channel.direction = Direction::Down;
        channel.blank = false;
        channel.running = true;
        channel.show_input = false;
        channel.overtime = false;
        channel.entry.clear();
        self.say(channel_index, "BACKTIME");
    }

    /// Does a digit key: a preset slot after PRESET, a setting after SHIFT, else one more digit of the entry.
    ///
    /// Why: the digits have three jobs on the keypad.
    fn digit(&mut self, channel_index: usize, digit_value: u64, sample: u64, time_of_day: u64) {
        let _ = (sample, time_of_day);
        if let Some(mode) = self.channels[channel_index].preset {
            let slot = digit_value as usize + if self.channels[channel_index].shift { 10 } else { 0 };
            self.channels[channel_index].shift = false;
            self.channels[channel_index].preset = None;
            match mode {
                PresetMode::Store => {
                    self.commit(channel_index);
                    self.presets[slot] = Some((self.channels[channel_index].value, self.channels[channel_index].direction));
                    self.say(channel_index, format!("STORED P{slot}"));
                }
                PresetMode::Recall => match self.presets[slot] {
                    Some((count, direction)) => {
                        let channel = &mut self.channels[channel_index];
                        channel.value = count;
                        channel.direction = direction;
                        channel.blank = false;
                        channel.overtime = false;
                        self.say(channel_index, format!("RECALL P{slot}"));
                    }
                    None => self.say(channel_index, format!("P{slot} EMPTY")),
                },
            }
            return;
        }
        if self.channels[channel_index].shift {
            self.channels[channel_index].shift = false;
            return self.special(channel_index, digit_value);
        }
        let fps = self.fps;
        let channel = &mut self.channels[channel_index];
        channel.entry.push(char::from(b'0' + digit_value as u8));
        if channel.entry.len() > 6 {
            channel.entry.remove(0);
        }
        channel.blank = false;
        channel.overtime = false;
        channel.value = parse_entry(&channel.entry, channel.screen_format, fps);
        let text = format!("ENTRY {}", format(channel.value, channel.screen_format, fps, false));
        self.say(channel_index, text);
    }

    /// SHIFT + a digit: changes a setting (0 frame rate, 1 brightness, 2 UTC, 3 12 hours, 4 swap, 9 leading zeros).
    ///
    /// Why: the panel has no other keys for the settings.
    fn special(&mut self, channel_index: usize, digit_value: u64) {
        match digit_value {
            0 => {
                self.fps = match self.fps { 24 => 25, 25 => 30, _ => 24 };
                let text = format!("FPS {}", self.fps);
                self.say_all(&text);
            }
            1 => {
                self.bright = if self.bright == 0 { 14 } else { self.bright - 1 };
                let text = format!("BRIGHT {}/15", self.bright + 1);
                self.say_all(&text);
            }
            2 => {
                self.utc = !self.utc;
                self.say_all(if self.utc { "INPUT A UTC B LOCAL" } else { "INPUT A LOCAL B UTC" });
            }
            3 => {
                self.hour12 = !self.hour12;
                self.say_all(if self.hour12 { "12 HOUR" } else { "24 HOUR" });
            }
            4 => {
                self.channels.swap(0, 1);
                self.say_all("SWAP A⇄B");
            }
            9 => {
                self.lead_zero = !self.lead_zero;
                self.say_all(if self.lead_zero { "LEAD-ZERO ON" } else { "LEAD-ZERO BLANK" });
            }
            _ => self.say(channel_index, format!("SHIFT-{digit_value} UNUSED")),
        }
    }

    /// Gives what the LTC of channel `channel_index` carries at the sample `sample`: the generator's day sample, and the number of
    /// samples for which it stays in step (to the end of the frame).
    ///
    /// Why: the LTC thread writes the code frame by frame. The input time runs on. A count up runs forward. A down
    /// count gives each frame in turn, and writes each word forward. A stopped count gives the same frame again and
    /// again.
    pub fn ltc_at(&self, channel_index: usize, sample: u64, time_of_day: u64) -> (u64, u64) {
        let frame_samples = frame_length(self.fps);
        let channel = &self.channels[channel_index];
        if channel.show_input {
            return (time_of_day, frame_samples - time_of_day % frame_samples);
        }
        let (frame, offset) = if !channel.running || channel.blank {
            let count = if channel.blank { 0 } else { channel.value };
            (count / frame_samples, sample.saturating_sub(channel.at) % frame_samples)
        } else {
            let count_now = channel.count(sample);
            // Down: the frame that ends at the next whole frame of the count, written forward.
            if channel.direction == Direction::Down && !channel.overtime { let frame_up = count_now.div_ceil(frame_samples); (frame_up, frame_up * frame_samples - count_now) } else { (count_now / frame_samples, count_now % frame_samples) }
        };
        (frame * frame_samples + offset, frame_samples - offset)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The sample of each key push in the tests.
    const KEY_SAMPLE: u64 = 1_000_000;

    /// Pushes the keys in `keys` (separated by spaces) on channel `channel_index` at the sample `KEY_SAMPLE`.
    fn typed(timer: &mut Timer, channel_index: usize, keys: &str) {
        for key_name in keys.split(' ') {
            timer.key(channel_index, key_name, KEY_SAMPLE, 0).unwrap();
        }
    }

    /// Checks the entry from the right and the format.
    #[test]
    fn entry_fills_from_the_right() {
        assert_eq!(parse_entry("100", ScreenFormat::Hms, 30), 60 * SAMPLES_PER_SECOND);
        assert_eq!(parse_entry("60", ScreenFormat::Hms, 30), 60 * SAMPLES_PER_SECOND);
        assert_eq!(parse_entry("13000", ScreenFormat::Hms, 30), 5400 * SAMPLES_PER_SECOND);
        assert_eq!(parse_entry("10015", ScreenFormat::Msf, 25), 60 * SAMPLES_PER_SECOND + 15 * 1920);
        assert_eq!(format(5400 * SAMPLES_PER_SECOND, ScreenFormat::Hms, 30, false), "01:30:00");
        assert_eq!(format(60 * SAMPLES_PER_SECOND + 15 * 1920, ScreenFormat::Msf, 25, false), "01:00.15");
        assert_eq!(format(65 * SAMPLES_PER_SECOND, ScreenFormat::Hms, 30, true), "    1:05");
    }

    /// Checks a down count and the overtime after zero.
    #[test]
    fn counts_down_then_over() {
        let mut timer = Timer::default();
        typed(&mut timer, 0, "1 0 startstop");
        assert!(timer.channels[0].running);
        assert_eq!(timer.display(0, KEY_SAMPLE, 0), "-00:00:10");
        assert_eq!(timer.display(0, KEY_SAMPLE + 4 * SAMPLES_PER_SECOND, 0), "-00:00:06");
        timer.settle(KEY_SAMPLE + 12 * SAMPLES_PER_SECOND);
        assert!(timer.channels[0].overtime, "past zero: over");
        assert_eq!(timer.display(0, KEY_SAMPLE + 12 * SAMPLES_PER_SECOND, 0), "00:00:02");
    }

    /// Checks FOLLOW and RTN-IN.
    #[test]
    fn follow_and_return_to_input() {
        let mut timer = Timer::default();
        typed(&mut timer, 0, "5 shift startstop");
        typed(&mut timer, 0, "3 startstop");
        // 3 seconds runs, then the 5 seconds from the queue.
        timer.settle(KEY_SAMPLE + 4 * SAMPLES_PER_SECOND);
        assert!(!timer.channels[0].overtime);
        assert_eq!(timer.channels[0].count(KEY_SAMPLE + 4 * SAMPLES_PER_SECOND), 4 * SAMPLES_PER_SECOND);
        let mut other_timer = Timer::default();
        typed(&mut other_timer, 1, "shift input 2 startstop");
        other_timer.settle(KEY_SAMPLE + 3 * SAMPLES_PER_SECOND);
        assert!(other_timer.channels[1].show_input && !other_timer.channels[1].running);
    }

    /// Checks the calculator, the presets, `INC` and CLR ALL.
    #[test]
    fn calculator_presets_and_nudge() {
        let mut timer = Timer::default();
        typed(&mut timer, 0, "1 0 0 plus 3 0 startstop");
        assert_eq!(timer.channels[0].value, 90 * SAMPLES_PER_SECOND, "1:00 + 30 = 1:30");
        assert!(!timer.channels[0].running, "= does not start");
        typed(&mut timer, 0, "4 5 preset 7");
        assert_eq!(timer.presets[7], Some((45 * SAMPLES_PER_SECOND, Direction::Down)));
        typed(&mut timer, 1, "preset 7");
        assert_eq!(timer.channels[1].value, 45 * SAMPLES_PER_SECOND);
        typed(&mut timer, 1, "shift plus");
        assert_eq!(timer.channels[1].value, 46 * SAMPLES_PER_SECOND);
        typed(&mut timer, 1, "shift clear");
        assert_eq!(timer.display(1, KEY_SAMPLE, 0), "--:--:--");
    }

    /// Checks that the LTC frames go backwards on a down count, and that each word is written forward.
    #[test]
    fn ltc_frames_run_backwards_on_a_down_count() {
        let mut timer = Timer::default();
        typed(&mut timer, 0, "2 startstop");
        let frame_samples = frame_length(30);
        let (first_day, first_length) = timer.ltc_at(0, KEY_SAMPLE, 0);
        assert_eq!((first_day / frame_samples, first_length), (60, frame_samples), "2 s at 30 fps: 00:00:02:00 first, all of it");
        let (second_day, _) = timer.ltc_at(0, KEY_SAMPLE + frame_samples, 0);
        assert_eq!(second_day / frame_samples, 59, "a frame later: 00:00:01:29");
        let (third_day, third_length) = timer.ltc_at(0, KEY_SAMPLE + frame_samples + 100, 0);
        assert_eq!((third_day % frame_samples, third_length), (100, frame_samples - 100), "inside the frame: its word written forward");
        let (stopped_day, stopped_length) = Timer::default().ltc_at(0, 5, 0);
        assert_eq!((stopped_day, stopped_length), (5, frame_samples - 5), "stopped at zero: frame 0 over and over");
        typed(&mut timer, 0, "updn");
        let (turned_day, _) = timer.ltc_at(0, KEY_SAMPLE + SAMPLES_PER_SECOND, 0);
        assert_eq!(turned_day / frame_samples, 90, "turned up at 2 s: a second later 3 s");
    }

    /// Checks SHIFT 4 (swap) and SHIFT 0 (frame rate).
    #[test]
    fn swap_and_frame_rate() {
        let mut timer = Timer::default();
        typed(&mut timer, 0, "9");
        typed(&mut timer, 1, "shift 4");
        assert_eq!(timer.channels[1].value, 9 * SAMPLES_PER_SECOND);
        typed(&mut timer, 0, "shift 0");
        assert_eq!(timer.fps, 24);
    }
}
