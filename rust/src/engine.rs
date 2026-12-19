// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The dual UP/DOWN TIMER as a state machine: two channels, A and B. Each channel has its own keypad (user,
//! 2026-12-12, after the SPOG timer, LikeDotAudio/APK.softapp.SPOG src/editors/timer).
//!
//! Why a separate file: the state machine is one job. It has no I/O and no clock of its own. Each call gets `k`, the
//! sample (48 kHz) at which it occurs. Thus the count is correct to the sample, and the tests set the time. lib.rs
//! (the API), ltc.rs (the LTC thread) and store.rs (the settings) use it.
//!
//! A count is a whole number of samples (never a formatted string): the value `v` at the sample `at`.
//! - Running: the count moves from there (up, or down to zero).
//! - Stopped: the count stays.
//! - A down count that gets to zero does one of these: it takes the next FOLLOW count (if there is one in the queue),
//!   it goes back to the INPUT time (if RTN-IN is armed), or it goes into OVERTIME and counts up again (past the target).
//!
//! The keys, as on the panel (push SHIFT first for the small legend above a key):
//!
//! ```text
//!   SEC/FRM  (GPI)       HH:MM:SS ⇄ MM:SS.FF
//!   UP/DN                the direction
//!   INPUT    (RTN-IN)    the input timecode (time of day) shown and sent / back to it when a down count ends
//!   CLEAR    (CLR ALL)   the last digit typed / everything: the screen dashes
//!   0 … 9                typed from the right (calculator style); with SHIFT the settings (0 frame rate, 1
//!                        brightness, 2 UTC / local, 3 12 / 24 hour, 4 swap A ⇄ B, 9 leading zeros)
//!   PRESET               then a digit (SHIFT digit: 10-19): stores what was typed, or recalls
//!   +  (INC)  −  (DEC)   add / subtract (START/STOP is =) / one second (one frame at MM:SS.FF)
//!   START/STOP (FOLLOW)  runs / stops (typed: takes it and runs) / queues this count after the one running
//! ```

use std::collections::VecDeque;

/// The sample rate of the counts, in Hz. Why: each count is in samples, so that it is correct to the sample.
pub const SR: u64 = 48_000;
/// The samples in one day. Why: a count and the time of day wrap at 24 h.
pub const DAY: u64 = 86_400 * SR;
/// The number of preset slots (0-9, and 10-19 with SHIFT). Why: PRESET then a digit selects one slot.
pub const PRESETS: usize = 20;

/// The direction of a count. Why: UP/DN changes it, and a down count stops or laps at zero.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Dir {
    Up,
    Down,
}
/// The format of the screen. Why: SEC/FRM changes it, and it sets the step of INC / DEC and of a typed entry.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Fmt {
    /// HH:MM:SS. The smallest step is one second.
    Hms,
    /// MM:SS.FF. The smallest step is one frame.
    Msf,
}
/// The operation of the calculator. Why: + and − keep it until START/STOP (=) gives the result.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Op {
    Add,
    Sub,
}
/// What the next digit does after PRESET. Why: PRESET stores a typed entry, else it recalls a slot.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum PresetMode {
    Store,
    Recall,
}

impl Dir {
    /// Gives "up" or "down". Why: the API and timer.json use these names.
    pub fn name(self) -> &'static str {
        if self == Dir::Up { "up" } else { "down" }
    }
}
impl Fmt {
    /// Gives "hms" or "msf". Why: the API and timer.json use these names.
    pub fn name(self) -> &'static str {
        if self == Fmt::Hms { "hms" } else { "msf" }
    }
}

/// One channel of the timer (A or B): its count, its keypad state and its status line.
///
/// Why: the two channels are independent, each with its own keypad.
#[derive(Clone, Debug)]
pub struct Chan {
    /// The count, in samples, at the sample `at`.
    pub v: u64,
    /// The sample at which the count was `v`.
    pub at: u64,
    pub dir: Dir,
    pub fmt: Fmt,
    pub running: bool,
    /// CLR ALL: the screen shows dashes until the next entry or recall.
    pub blank: bool,
    /// FOLLOW: the counts in the queue after this count (samples).
    pub follow: VecDeque<u64>,
    /// INPUT: the screen shows the input timecode instead of the count.
    pub show_input: bool,
    /// RTN-IN: go back to the input when a down count ends.
    pub rtn_input: bool,
    /// A down count went past zero and now counts up.
    pub overtime: bool,
    /// The digits typed, max. 6 (empty when nothing is typed).
    pub entry: String,
    pub preset: Option<PresetMode>,
    /// The operation and the first value of the calculator.
    pub calc: Option<(Op, u64)>,
    pub shift: bool,
    /// What the last key did, for the small line over the screen.
    pub status: String,
}

/// A stopped down count at zero, HH:MM:SS, status READY. Why: each channel starts so.
impl Default for Chan {
    fn default() -> Self {
        Chan {
            v: 0, at: 0, dir: Dir::Down, fmt: Fmt::Hms, running: false, blank: false, follow: VecDeque::new(), show_input: false,
            rtn_input: false, overtime: false, entry: String::new(), preset: None, calc: None, shift: false, status: "READY".into(),
        }
    }
}

impl Chan {
    /// True while digits are typed. Why: the screen and the keys act on the entry, not on the count, while it is true.
    pub fn entering(&self) -> bool {
        !self.entry.is_empty()
    }

    /// Gives the count at the sample `k` (call `settle` first).
    ///
    /// Why: the screen, the LTC and the API need the count at any sample. Overtime stops at 23:59:59.
    pub fn count(&self, k: u64) -> u64 {
        if !self.running {
            return self.v;
        }
        let e = k.saturating_sub(self.at);
        if self.overtime {
            (self.v + e).min(DAY - 1)
        } else if self.dir == Dir::Up {
            (self.v + e) % DAY
        } else {
            self.v.saturating_sub(e)
        }
    }

    /// Handles a down count that went past zero before `k`: the next FOLLOW count, back to INPUT, or OVERTIME. Each
    /// starts at the sample where the count got to zero.
    ///
    /// Why: the count must change at the correct sample, also when no call came at that sample. It returns what
    /// occurred, for the log.
    pub fn settle(&mut self, k: u64) -> Option<&'static str> {
        let mut what = None;
        while self.running && self.dir == Dir::Down && !self.overtime && k.saturating_sub(self.at) > self.v {
            let zero = self.at + self.v;
            if let Some(n) = self.follow.pop_front() {
                self.v = n;
                self.at = zero;
                what = Some("follow");
            } else if self.rtn_input {
                self.running = false;
                self.v = 0;
                self.show_input = true;
                self.at = zero;
                self.status = "INPUT".into();
                return Some("input");
            } else {
                self.overtime = true;
                self.v = 0;
                self.at = zero;
                self.status = "OVER".into();
                return Some("over");
            }
        }
        what
    }

    /// Makes the count at `k` the new start. Why: a key then changes the count from that sample.
    fn rebase(&mut self, k: u64) {
        self.settle(k);
        self.v = self.count(k);
        self.at = k;
    }
}

/// The dual timer: the two channels, the presets and the shared settings.
///
/// Why: the presets, the frame rate and the display settings are shared by A and B (SHIFT 4 swaps the channels).
#[derive(Clone, Debug)]
pub struct Timer {
    pub ch: [Chan; 2],
    /// The stored counts and their directions (None: an empty slot).
    pub presets: [Option<(u64, Dir)>; PRESETS],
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

/// Two default channels, no presets, 30 fps, local time, leading zeros, 24 hour, brightness 12. Why: the start state.
impl Default for Timer {
    fn default() -> Self {
        Timer { ch: [Chan::default(), Chan::default()], presets: [None; PRESETS], fps: 30, utc: false, lead_zero: true, hour12: false, bright: 12, log: Vec::new() }
    }
}

/// Gives the index of the channel "A" / "a" (0) or "B" / "b" (1). Why: the API names the channels by letter.
pub fn chan_index(id: &str) -> Option<usize> {
    match id {
        "A" | "a" => Some(0),
        "B" | "b" => Some(1),
        _ => None,
    }
}
/// The names of the channels. Why: the API, the log and the parameters name them A and B.
pub const CHAN_IDS: [&str; 2] = ["A", "B"];

/// Gives the length of one frame, in samples. Why: the frame is the step of MM:SS.FF and of the LTC.
pub fn flen(fps: u64) -> u64 {
    SR / fps
}

/// Gives the count of the typed digits. The digits fill HH MM SS (or MM SS FF) from the right, and an overflow
/// carries: "100" and "60" are both one minute, "13000" is 1:30:00.
///
/// Why: the keypad types as a calculator does, from the right.
pub fn parse_entry(digits: &str, fmt: Fmt, fps: u64) -> u64 {
    let d: String = digits.chars().filter(char::is_ascii_digit).collect();
    if d.is_empty() {
        return 0;
    }
    let d = if d.len() > 6 { &d[d.len() - 6..] } else { &d[..] };
    let p = format!("{d:0>6}");
    let n = |i: usize| p[i..i + 2].parse::<u64>().unwrap_or(0);
    let (a, b, c) = (n(0), n(2), n(4));
    match fmt {
        Fmt::Hms => ((a * 3600 + b * 60 + c) * SR) % DAY,
        Fmt::Msf => ((a * 60 + b) * SR + c * flen(fps)) % DAY,
    }
}

/// Gives the six digits of a count, HH:MM:SS or MM:SS.FF. With `blank_lead`, the leading zeros are spaces.
///
/// Why: the screen, the status line and the API show the count in this form. web/timer.ts `formatCount` is the same.
pub fn format(v: u64, fmt: Fmt, fps: u64, blank_lead: bool) -> String {
    let w = v % DAY;
    let frames = w / flen(fps);
    let (f, sec) = (frames % fps, frames / fps);
    let out = match fmt {
        Fmt::Hms => format!("{:02}:{:02}:{:02}", (sec / 3600) % 100, (sec / 60) % 60, sec % 60),
        Fmt::Msf => format!("{:02}:{:02}.{:02}", (sec / 60) % 100, sec % 60, f),
    };
    if !blank_lead {
        return out;
    }
    let b = out.as_bytes();
    let mut i = 0;
    while i < b.len() - 1 && matches!(b[i], b'0' | b':' | b'.') {
        i += 1;
    }
    format!("{}{}", " ".repeat(i), &out[i..])
}

/// Gives `x` modulo one day. Why: the calculator, INC / DEC and BACKTIME can go below zero or past 24 h.
fn wrap(x: i128) -> u64 {
    x.rem_euclid(DAY as i128) as u64
}

impl Timer {
    /// True when channel `i`'s input is UTC: B by its normal, A when SHIFT 2 swapped them. Why: each input is
    /// normalled to its own time (A local, B UTC).
    pub fn input_utc(&self, i: usize) -> bool {
        (i == 1) != self.utc
    }

    /// Sets the status line of channel `i`. Why: the face shows what the last key did.
    fn say(&mut self, i: usize, s: impl Into<String>) {
        self.ch[i].status = s.into();
    }
    /// Sets the status line of both channels. Why: a shared setting (SHIFT digit) changes both.
    fn say_all(&mut self, s: &str) {
        self.ch[0].status = s.into();
        self.ch[1].status = s.into();
    }

    /// Gives what channel `i` shows at `k`: dashes, the input time (`tod`, samples of the day), or the count. A down
    /// count has a "-" before it.
    ///
    /// Why: the API sends this text to the face, so that the face shows what the Tap counts.
    pub fn display(&self, i: usize, k: u64, tod: u64) -> String {
        let c = &self.ch[i];
        if c.blank && !c.entering() {
            return "--:--:--".into();
        }
        let down = c.running && c.dir == Dir::Down && !c.overtime && !c.show_input;
        let v = if c.show_input { tod } else if c.entering() { parse_entry(&c.entry, c.fmt, self.fps) } else { c.count(k) };
        // A down count shows a frame from its start to its end: 10 at the start, and 00 only when it is 00.
        let fl = flen(self.fps);
        let v = if down { v.div_ceil(fl) * fl } else { v };
        let s = format(v, c.fmt, self.fps, !self.lead_zero);
        if down { format!("-{s}") } else { s }
    }

    /// Gives the seconds left on a running down count (None for other counts).
    ///
    /// Why: the face blinks the colons at 10 s and 5 s left.
    pub fn remaining_s(&self, i: usize, k: u64) -> Option<f64> {
        let c = &self.ch[i];
        (c.running && c.dir == Dir::Down && !c.overtime && !c.blank && !c.show_input).then(|| c.count(k) as f64 / SR as f64)
    }

    /// Brings each channel up to `k`. A down count past zero changes at the sample where it got to zero.
    ///
    /// Why: each call into the engine first brings the counts up to date. The events go into `log`.
    pub fn settle(&mut self, k: u64) {
        for i in 0..2 {
            if let Some(w) = self.ch[i].settle(k) {
                let id = CHAN_IDS[i];
                self.log.push(match w {
                    "follow" => format!("{id}: the next FOLLOW count"),
                    "input" => format!("{id}: back to INPUT"),
                    _ => format!("{id}: reached 00:00:00, counting OVER"),
                });
            }
        }
    }

    /// Does one key of the keypad of channel `i`, pushed at `k`. `tod` is the INPUT time at `k`.
    ///
    /// Why: the face and the RUN parameter send the keys here. Errors: an unknown key name.
    pub fn key(&mut self, i: usize, key: &str, k: u64, tod: u64) -> Result<(), String> {
        self.ch[0].rebase(k);
        self.ch[1].rebase(k);
        if let Some(n) = key.parse::<u64>().ok().filter(|n| *n <= 9) {
            self.digit(i, n, k, tod);
            return Ok(());
        }
        let shift = self.ch[i].shift;
        if key != "shift" {
            self.ch[i].shift = false;
        }
        match (key, shift) {
            ("secfrm", false) => {
                let c = &mut self.ch[i];
                c.fmt = if c.fmt == Fmt::Hms { Fmt::Msf } else { Fmt::Hms };
                let s = if c.fmt == Fmt::Hms { "HH:MM:SS" } else { "MM:SS.FF" };
                self.say(i, s);
            }
            ("secfrm", true) => self.say(i, "GPI: NONE WIRED"),
            ("updn", _) => {
                let c = &mut self.ch[i];
                c.dir = if c.dir == Dir::Up { Dir::Down } else { Dir::Up };
                let s = format!("DIR {}", c.dir.name().to_uppercase());
                self.say(i, s);
            }
            ("input", false) => {
                let c = &mut self.ch[i];
                c.show_input = !c.show_input;
                let s = if c.show_input { "INPUT SHOWN" } else { "INPUT OFF" };
                self.say(i, s);
            }
            ("input", true) => {
                let c = &mut self.ch[i];
                c.rtn_input = !c.rtn_input;
                let s = if c.rtn_input { "RTN-IN ARMED" } else { "RTN-IN OFF" };
                self.say(i, s);
            }
            ("clear", false) => {
                let fps = self.fps;
                let c = &mut self.ch[i];
                if c.entry.pop().is_none() {
                    c.calc = None;
                } else if !c.entering() {
                    c.v = 0;
                } else {
                    c.v = parse_entry(&c.entry, c.fmt, fps);
                }
                self.say(i, "CLEAR");
            }
            ("clear", true) => {
                let c = &mut self.ch[i];
                *c = Chan { dir: c.dir, fmt: c.fmt, rtn_input: c.rtn_input, blank: true, at: k, ..Chan::default() };
                self.say(i, "CLR ALL");
            }
            ("preset", _) => {
                let c = &mut self.ch[i];
                c.preset = if c.preset.is_some() { None } else if c.entering() { Some(PresetMode::Store) } else { Some(PresetMode::Recall) };
                let s = match c.preset {
                    Some(PresetMode::Store) => "STORE: 0-9",
                    Some(PresetMode::Recall) => "RECALL: 0-9",
                    None => "READY",
                };
                self.say(i, s);
            }
            ("plus" | "minus", false) => {
                let op = if key == "plus" { Op::Add } else { Op::Sub };
                let fps = self.fps;
                let c = &mut self.ch[i];
                let a = if c.entering() { parse_entry(&c.entry, c.fmt, fps) } else { c.v };
                c.calc = Some((op, a));
                c.entry.clear();
                self.say(i, if op == Op::Add { "CALC +" } else { "CALC −" });
            }
            ("plus" | "minus", true) => {
                let step = if self.ch[i].fmt == Fmt::Hms { SR } else { flen(self.fps) } as i128;
                let c = &mut self.ch[i];
                c.v = wrap(c.v as i128 + if key == "plus" { step } else { -step });
                c.blank = false;
                self.say(i, if key == "plus" { "INC" } else { "DEC" });
            }
            ("shift", _) => {
                let c = &mut self.ch[i];
                c.shift = !c.shift;
                let s = if c.shift { "SHIFT" } else { "READY" };
                self.say(i, s);
            }
            ("startstop", false) => self.start_stop(i),
            ("startstop", true) => self.follow(i),
            ("run", _) | ("stop", _) => {
                // The two values of the parameter (IS-07, LOGIC): run or stop. A typed entry is not taken.
                self.ch[i].running = key == "run";
                self.say(i, if key == "run" { "RUN" } else { "PAUSE" });
            }
            ("backtime", _) => self.backtime(i, tod),
            _ => return Err(format!("key: {key} is not 0-9 | secfrm | updn | input | clear | preset | plus | minus | shift | startstop")),
        }
        Ok(())
    }

    /// Makes the typed entry the count. Why: START, FOLLOW and STORE use what was typed.
    fn commit(&mut self, i: usize) {
        let fps = self.fps;
        let c = &mut self.ch[i];
        if c.entering() {
            c.v = parse_entry(&c.entry, c.fmt, fps);
            c.blank = false;
            c.overtime = false;
        }
        c.entry.clear();
    }

    /// START/STOP: gives the result of the calculator (=), or takes the entry and runs, or runs / stops.
    ///
    /// Why: one key does three jobs, as on the SPOG panel.
    fn start_stop(&mut self, i: usize) {
        let fps = self.fps;
        let c = &mut self.ch[i];
        if let Some((op, a)) = c.calc.take() {
            // "=": the result.
            let b = if c.entering() { parse_entry(&c.entry, c.fmt, fps) } else { c.v };
            c.v = wrap(a as i128 + if op == Op::Add { b as i128 } else { -(b as i128) });
            c.blank = false;
            c.entry.clear();
            let s = format!("= {}", format(c.v, c.fmt, fps, false));
            return self.say(i, s);
        }
        if c.entering() {
            self.commit(i);
            self.ch[i].running = true;
            return self.say(i, "START");
        }
        c.running = !c.running;
        c.blank = false;
        let s = if c.running { "RUN" } else { "PAUSE" };
        self.say(i, s);
    }

    /// FOLLOW: puts this count in the queue, and runs both channels.
    ///
    /// Why: a down count can go on to the next count with no gap.
    fn follow(&mut self, i: usize) {
        self.commit(i);
        let v = self.ch[i].v;
        self.ch[i].follow.push_back(v);
        self.ch[0].running = true;
        self.ch[1].running = true;
        let n = self.ch[i].follow.len();
        self.say(i, format!("FOLLOW ({n})"));
    }

    /// BACKTIME: the typed (or shown) value is an end time. The channel counts down to it from the input time.
    ///
    /// Why: the operator sets the time of day at which a segment must end.
    fn backtime(&mut self, i: usize, tod: u64) {
        let fps = self.fps;
        let c = &mut self.ch[i];
        let end = if c.entering() { parse_entry(&c.entry, c.fmt, fps) } else { c.v };
        c.v = wrap(end as i128 - tod as i128);
        c.dir = Dir::Down;
        c.blank = false;
        c.running = true;
        c.show_input = false;
        c.overtime = false;
        c.entry.clear();
        self.say(i, "BACKTIME");
    }

    /// Does a digit key: a preset slot after PRESET, a setting after SHIFT, else one more digit of the entry.
    ///
    /// Why: the digits have three jobs on the keypad.
    fn digit(&mut self, i: usize, n: u64, k: u64, tod: u64) {
        let _ = (k, tod);
        if let Some(mode) = self.ch[i].preset {
            let slot = n as usize + if self.ch[i].shift { 10 } else { 0 };
            self.ch[i].shift = false;
            self.ch[i].preset = None;
            match mode {
                PresetMode::Store => {
                    self.commit(i);
                    self.presets[slot] = Some((self.ch[i].v, self.ch[i].dir));
                    self.say(i, format!("STORED P{slot}"));
                }
                PresetMode::Recall => match self.presets[slot] {
                    Some((v, d)) => {
                        let c = &mut self.ch[i];
                        c.v = v;
                        c.dir = d;
                        c.blank = false;
                        c.overtime = false;
                        self.say(i, format!("RECALL P{slot}"));
                    }
                    None => self.say(i, format!("P{slot} EMPTY")),
                },
            }
            return;
        }
        if self.ch[i].shift {
            self.ch[i].shift = false;
            return self.special(i, n);
        }
        let fps = self.fps;
        let c = &mut self.ch[i];
        c.entry.push(char::from(b'0' + n as u8));
        if c.entry.len() > 6 {
            c.entry.remove(0);
        }
        c.blank = false;
        c.overtime = false;
        c.v = parse_entry(&c.entry, c.fmt, fps);
        let s = format!("ENTRY {}", format(c.v, c.fmt, fps, false));
        self.say(i, s);
    }

    /// SHIFT + a digit: changes a setting (0 frame rate, 1 brightness, 2 UTC, 3 12 h, 4 swap, 9 leading zeros).
    ///
    /// Why: the panel has no other keys for the settings.
    fn special(&mut self, i: usize, n: u64) {
        match n {
            0 => {
                self.fps = match self.fps { 24 => 25, 25 => 30, _ => 24 };
                let s = format!("FPS {}", self.fps);
                self.say_all(&s);
            }
            1 => {
                self.bright = if self.bright == 0 { 14 } else { self.bright - 1 };
                let s = format!("BRIGHT {}/15", self.bright + 1);
                self.say_all(&s);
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
                self.ch.swap(0, 1);
                self.say_all("SWAP A⇄B");
            }
            9 => {
                self.lead_zero = !self.lead_zero;
                self.say_all(if self.lead_zero { "LEAD-ZERO ON" } else { "LEAD-ZERO BLANK" });
            }
            _ => self.say(i, format!("SHIFT-{n} UNUSED")),
        }
    }

    /// Gives what the LTC of channel `i` carries at the sample `k`: the generator's day sample, and the number of
    /// samples for which it stays in step (to the end of the frame).
    ///
    /// Why: the LTC thread writes the code frame by frame. The input time runs on. A count up runs forward. A down
    /// count gives each frame in turn, and writes each word forward. A stopped count gives the same frame again and
    /// again.
    pub fn ltc_at(&self, i: usize, k: u64, tod: u64) -> (u64, u64) {
        let fl = flen(self.fps);
        let c = &self.ch[i];
        if c.show_input {
            return (tod, fl - tod % fl);
        }
        let (frame, p) = if !c.running || c.blank {
            let v = if c.blank { 0 } else { c.v };
            (v / fl, k.saturating_sub(c.at) % fl)
        } else {
            let n = c.count(k);
            // Down: the frame that ends at the next whole frame of the count, written forward.
            if c.dir == Dir::Down && !c.overtime { let f = n.div_ceil(fl); (f, f * fl - n) } else { (n / fl, n % fl) }
        };
        (frame * fl + p, fl - p)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The sample of each key push in the tests.
    const T: u64 = 1_000_000;

    /// Pushes the keys in `keys` (separated by spaces) on channel `i` at the sample T.
    fn typed(t: &mut Timer, i: usize, keys: &str) {
        for k in keys.split(' ') {
            t.key(i, k, T, 0).unwrap();
        }
    }

    /// Checks the entry from the right and the format.
    #[test]
    fn entry_fills_from_the_right() {
        assert_eq!(parse_entry("100", Fmt::Hms, 30), 60 * SR);
        assert_eq!(parse_entry("60", Fmt::Hms, 30), 60 * SR);
        assert_eq!(parse_entry("13000", Fmt::Hms, 30), 5400 * SR);
        assert_eq!(parse_entry("10015", Fmt::Msf, 25), 60 * SR + 15 * 1920);
        assert_eq!(format(5400 * SR, Fmt::Hms, 30, false), "01:30:00");
        assert_eq!(format(60 * SR + 15 * 1920, Fmt::Msf, 25, false), "01:00.15");
        assert_eq!(format(65 * SR, Fmt::Hms, 30, true), "    1:05");
    }

    /// Checks a down count and the overtime after zero.
    #[test]
    fn counts_down_then_over() {
        let mut t = Timer::default();
        typed(&mut t, 0, "1 0 startstop");
        assert!(t.ch[0].running);
        assert_eq!(t.display(0, T, 0), "-00:00:10");
        assert_eq!(t.display(0, T + 4 * SR, 0), "-00:00:06");
        t.settle(T + 12 * SR);
        assert!(t.ch[0].overtime, "past zero: over");
        assert_eq!(t.display(0, T + 12 * SR, 0), "00:00:02");
    }

    /// Checks FOLLOW and RTN-IN.
    #[test]
    fn follow_and_return_to_input() {
        let mut t = Timer::default();
        typed(&mut t, 0, "5 shift startstop");
        typed(&mut t, 0, "3 startstop");
        // 3 s runs, then the 5 s from the queue.
        t.settle(T + 4 * SR);
        assert!(!t.ch[0].overtime);
        assert_eq!(t.ch[0].count(T + 4 * SR), 4 * SR);
        let mut r = Timer::default();
        typed(&mut r, 1, "shift input 2 startstop");
        r.settle(T + 3 * SR);
        assert!(r.ch[1].show_input && !r.ch[1].running);
    }

    /// Checks the calculator, the presets, INC and CLR ALL.
    #[test]
    fn calculator_presets_and_nudge() {
        let mut t = Timer::default();
        typed(&mut t, 0, "1 0 0 plus 3 0 startstop");
        assert_eq!(t.ch[0].v, 90 * SR, "1:00 + 30 = 1:30");
        assert!(!t.ch[0].running, "= does not start");
        typed(&mut t, 0, "4 5 preset 7");
        assert_eq!(t.presets[7], Some((45 * SR, Dir::Down)));
        typed(&mut t, 1, "preset 7");
        assert_eq!(t.ch[1].v, 45 * SR);
        typed(&mut t, 1, "shift plus");
        assert_eq!(t.ch[1].v, 46 * SR);
        typed(&mut t, 1, "shift clear");
        assert_eq!(t.display(1, T, 0), "--:--:--");
    }

    /// Checks that the LTC frames go backwards on a down count, and that each word is written forward.
    #[test]
    fn ltc_frames_run_backwards_on_a_down_count() {
        let mut t = Timer::default();
        typed(&mut t, 0, "2 startstop");
        let fl = flen(30);
        let (d0, n0) = t.ltc_at(0, T, 0);
        assert_eq!((d0 / fl, n0), (60, fl), "2 s at 30 fps: 00:00:02:00 first, all of it");
        let (d1, _) = t.ltc_at(0, T + fl, 0);
        assert_eq!(d1 / fl, 59, "a frame later: 00:00:01:29");
        let (d2, n2) = t.ltc_at(0, T + fl + 100, 0);
        assert_eq!((d2 % fl, n2), (100, fl - 100), "inside the frame: its word written forward");
        let (h, n) = Timer::default().ltc_at(0, 5, 0);
        assert_eq!((h, n), (5, fl - 5), "stopped at zero: frame 0 over and over");
        typed(&mut t, 0, "updn");
        let (u, _) = t.ltc_at(0, T + SR, 0);
        assert_eq!(u / fl, 90, "turned up at 2 s: a second later 3 s");
    }

    /// Checks SHIFT 4 (swap) and SHIFT 0 (frame rate).
    #[test]
    fn swap_and_frame_rate() {
        let mut t = Timer::default();
        typed(&mut t, 0, "9");
        typed(&mut t, 1, "shift 4");
        assert_eq!(t.ch[1].v, 9 * SR);
        typed(&mut t, 0, "shift 0");
        assert_eq!(t.fps, 24);
    }
}
