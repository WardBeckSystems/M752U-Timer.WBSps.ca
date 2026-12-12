// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The dual UP/DOWN TIMER as a state machine: two channels, A and B, each its own keypad (user, 2026-12-12, after
//! the SPOG timer, LikeDotAudio/APK.softapp.SPOG src/editors/timer). No I/O and no clock of its own: every call is
//! given `k`, the sample (48 kHz) it happens at, so the count is exact to the sample and the tests set the time.
//!
//! A count is a whole number of samples (never a formatted string): `v` at sample `at`. Running, it moves from there
//! (up, or down to zero); stopped, it stays. A down count reaching zero takes the next FOLLOW count if one is queued,
//! goes back to the INPUT time if RTN-IN is armed, or else laps into OVERTIME and counts up again (over the target).
//!
//! The keys, as on the panel (SHIFT first for the small legend above a key):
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

pub const SR: u64 = 48_000;
pub const DAY: u64 = 86_400 * SR;
pub const PRESETS: usize = 20;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Dir {
    Up,
    Down,
}
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Fmt {
    /// HH:MM:SS, the second the smallest step
    Hms,
    /// MM:SS.FF, the frame the smallest step
    Msf,
}
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Op {
    Add,
    Sub,
}
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum PresetMode {
    Store,
    Recall,
}

impl Dir {
    pub fn name(self) -> &'static str {
        if self == Dir::Up { "up" } else { "down" }
    }
}
impl Fmt {
    pub fn name(self) -> &'static str {
        if self == Fmt::Hms { "hms" } else { "msf" }
    }
}

#[derive(Clone, Debug)]
pub struct Chan {
    /// the count, samples, at sample `at`
    pub v: u64,
    pub at: u64,
    pub dir: Dir,
    pub fmt: Fmt,
    pub running: bool,
    /// CLR ALL: dashes until the next entry or recall
    pub blank: bool,
    /// FOLLOW: counts queued after this one (samples)
    pub follow: VecDeque<u64>,
    /// INPUT: the input timecode instead of the count
    pub show_input: bool,
    /// RTN-IN: back to the input when a down count ends
    pub rtn_input: bool,
    /// a down count passed zero and now counts up
    pub overtime: bool,
    pub entry: String,
    pub preset: Option<PresetMode>,
    pub calc: Option<(Op, u64)>,
    pub shift: bool,
    pub status: String,
}

impl Default for Chan {
    fn default() -> Self {
        Chan {
            v: 0, at: 0, dir: Dir::Down, fmt: Fmt::Hms, running: false, blank: false, follow: VecDeque::new(), show_input: false,
            rtn_input: false, overtime: false, entry: String::new(), preset: None, calc: None, shift: false, status: "READY".into(),
        }
    }
}

impl Chan {
    pub fn entering(&self) -> bool {
        !self.entry.is_empty()
    }

    /// The count at sample `k` (after `settle`).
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

    /// A down count that passed zero before `k`: the next FOLLOW count, back to INPUT, or OVERTIME, from the very
    /// sample it reached zero. Returns what happened (for the log).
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

    /// The count taken at `k` as the new start, so a key changes it from there.
    fn rebase(&mut self, k: u64) {
        self.settle(k);
        self.v = self.count(k);
        self.at = k;
    }
}

#[derive(Clone, Debug)]
pub struct Timer {
    pub ch: [Chan; 2],
    pub presets: [Option<(u64, Dir)>; PRESETS],
    /// 24, 25 or 30
    pub fps: u64,
    /// the INPUT time is UTC (else this computer's local time)
    pub utc: bool,
    pub lead_zero: bool,
    pub hour12: bool,
    /// 0 … 14
    pub bright: u8,
    pub log: Vec<String>,
}

impl Default for Timer {
    fn default() -> Self {
        Timer { ch: [Chan::default(), Chan::default()], presets: [None; PRESETS], fps: 30, utc: false, lead_zero: true, hour12: false, bright: 12, log: Vec::new() }
    }
}

pub fn chan_index(id: &str) -> Option<usize> {
    match id {
        "A" | "a" => Some(0),
        "B" | "b" => Some(1),
        _ => None,
    }
}
pub const CHAN_IDS: [&str; 2] = ["A", "B"];

/// Samples a frame lasts.
pub fn flen(fps: u64) -> u64 {
    SR / fps
}

/// Keypad digits, filled from the right into HH MM SS (or MM SS FF), the overflow carried: "100" and "60" are both a
/// minute, "13000" 1:30:00.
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

/// The six digits of a count, HH:MM:SS or MM:SS.FF (`blank_lead`: the leading zeros as spaces).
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

fn wrap(x: i128) -> u64 {
    x.rem_euclid(DAY as i128) as u64
}

impl Timer {
    fn say(&mut self, i: usize, s: impl Into<String>) {
        self.ch[i].status = s.into();
    }
    fn say_all(&mut self, s: &str) {
        self.ch[0].status = s.into();
        self.ch[1].status = s.into();
    }

    /// What channel `i` shows at `k`: dashes, the input time (`tod`, samples of the day), or the count, with a
    /// leading "-" while it counts down.
    pub fn display(&self, i: usize, k: u64, tod: u64) -> String {
        let c = &self.ch[i];
        if c.blank && !c.entering() {
            return "--:--:--".into();
        }
        let down = c.running && c.dir == Dir::Down && !c.overtime && !c.show_input;
        let v = if c.show_input { tod } else if c.entering() { parse_entry(&c.entry, c.fmt, self.fps) } else { c.count(k) };
        // counting down, a frame shows from its start to its end (10 at the start, never 00 until it is)
        let fl = flen(self.fps);
        let v = if down { v.div_ceil(fl) * fl } else { v };
        let s = format(v, c.fmt, self.fps, !self.lead_zero);
        if down { format!("-{s}") } else { s }
    }

    /// Seconds left on a live down count.
    pub fn remaining_s(&self, i: usize, k: u64) -> Option<f64> {
        let c = &self.ch[i];
        (c.running && c.dir == Dir::Down && !c.overtime && !c.blank && !c.show_input).then(|| c.count(k) as f64 / SR as f64)
    }

    /// Every channel brought up to `k` (a down count past zero handled where it reached it).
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

    /// A key of channel `i`'s keypad, pressed at `k`.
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
                // the parameter's own two values (IS-07, LOGIC): run or stop, nothing typed taken
                self.ch[i].running = key == "run";
                self.say(i, if key == "run" { "RUN" } else { "PAUSE" });
            }
            ("backtime", _) => self.backtime(i, tod),
            _ => return Err(format!("key: {key} is not 0-9 | secfrm | updn | input | clear | preset | plus | minus | shift | startstop")),
        }
        Ok(())
    }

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

    fn start_stop(&mut self, i: usize) {
        let fps = self.fps;
        let c = &mut self.ch[i];
        if let Some((op, a)) = c.calc.take() {
            // "=": the sum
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

    /// FOLLOW: this count queued, both channels run.
    fn follow(&mut self, i: usize) {
        self.commit(i);
        let v = self.ch[i].v;
        self.ch[i].follow.push_back(v);
        self.ch[0].running = true;
        self.ch[1].running = true;
        let n = self.ch[i].follow.len();
        self.say(i, format!("FOLLOW ({n})"));
    }

    /// BACKTIME: what is typed (or shown) is an end time; count down to it from the input time.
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

    /// SHIFT + a digit: the settings.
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
                self.say_all(if self.utc { "INPUT UTC" } else { "INPUT LOCAL" });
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

    /// What channel `i`'s LTC carries at sample `k`, as the generator's day sample, and how many samples on it stays
    /// in step (to the end of the frame): the input time runs on; a count up runs forward; a count down shows each
    /// frame in turn, its word written forward; stopped, the one frame over and over.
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
            // down: the frame that ends at the count's next whole frame, written forward
            if c.dir == Dir::Down && !c.overtime { let f = n.div_ceil(fl); (f, f * fl - n) } else { (n / fl, n % fl) }
        };
        (frame * fl + p, fl - p)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const T: u64 = 1_000_000;

    fn typed(t: &mut Timer, i: usize, keys: &str) {
        for k in keys.split(' ') {
            t.key(i, k, T, 0).unwrap();
        }
    }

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

    #[test]
    fn follow_and_return_to_input() {
        let mut t = Timer::default();
        typed(&mut t, 0, "5 shift startstop");
        typed(&mut t, 0, "3 startstop");
        // 3 s running; then the queued 5 s
        t.settle(T + 4 * SR);
        assert!(!t.ch[0].overtime);
        assert_eq!(t.ch[0].count(T + 4 * SR), 4 * SR);
        let mut r = Timer::default();
        typed(&mut r, 1, "shift input 2 startstop");
        r.settle(T + 3 * SR);
        assert!(r.ch[1].show_input && !r.ch[1].running);
    }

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
