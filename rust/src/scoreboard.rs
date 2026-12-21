// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The arena SCOREBOARD of the TIMER rack: its state, its API (Application Programming Interface) and the record that each of its parts travels in.
//!
//! Why: the user asked for it (user, 2026-12-20: "to the Timers, I would like to add a score board", "the score board
//! and each component should be a transmission", "so the graphical elements travel independently", "the score board
//! and the score board controller are actually modules", "the controllers is several modules"). The Tap holds the
//! game: the game clock, the two scores, the period, two penalties for each team and the horn. Each of these parts is
//! sent on its own as SMPTE (Society of Motion Picture and Television Engineers) ST 2110-40 ancillary data (scoreboard_send.rs), with its own SDP (Session Description
//! Protocol) announced over SAP (Session Announcement Protocol). The SCOREBOARD module draws only what it receives
//! (scoreboard_receive.rs): each of its parts can take any stream on the network, and a part with no stream is dark.
//!
//! The parts (their ids, which are also the end of each stream's Discovery key, scoreboard-<id>):
//!
//!   clock               GAME CLOCK          minutes:seconds; it runs down, and sounds the horn at 0:00
//!   home, visitor       HOME, VISITOR       the score, 0 to 199
//!   period              PERIOD              1 to 9
//!   home-penalty-1 …    PENALTY             the player's number and minutes:seconds; it runs only while the game clock runs
//!   horn                HORN                ON while it sounds
//!
//! API:
//! - GET  /api/scoreboard: {parts: [{id, name, value, player, on, group, port}], game: {…}, heard: {id: {value,
//!   player, on, from, source, age_seconds}}, sources: [{id, name}]}
//! - POST /api/scoreboard: {"clock": "start" | "stop" | "toggle" | "reset"}, {"clock_set": "20:00"},
//!   {"score": "home" | "visitor", "add": 1}, {"period": 1} | {"period_add": 1}, {"horn": 1.1} (seconds),
//!   {"penalty": "home-penalty-1", "player": "12", "time": "2:00", "on": true} | {"penalty": "…", "clear": true},
//!   {"part": "clock", "source": "<a Discovery key>"} (what the SCOREBOARD's part takes; "" its own stream)

use serde_json::{json, Map, Value};
use std::sync::{Mutex, MutexGuard, OnceLock};
use std::time::Instant;

/// The length of a period when the game clock is reset, in milliseconds (20:00, hockey). Why: RESET sets it.
pub(crate) const PERIOD_LENGTH_MILLISECONDS: u64 = 20 * 60 * 1000;
/// The longest time the game clock or a penalty can be set to (99:59), in milliseconds. Why: the screen has 4 digits.
const LONGEST_MILLISECONDS: u64 = (99 * 60 + 59) * 1000;
/// The highest score (issue 6: some sports score to 199). Why: each score has three digits on the board.
const HIGHEST_SCORE: i64 = 199;
/// How long the horn sounds at the end of the game clock, in seconds.
const END_HORN_SECONDS: f64 = 1.1;

/// One part of the scoreboard: its id and its name on the face and in its SDP.
pub(crate) struct Part {
    pub(crate) id: &'static str,
    pub(crate) name: &'static str,
}

/// The parts, in the order of their streams: the n-th part is sent to group 239.41.<host>.(n + 1), port 5041 + n.
pub(crate) const PARTS: [Part; 9] = [
    Part { id: "clock", name: "GAME CLOCK" },
    Part { id: "home", name: "HOME" },
    Part { id: "visitor", name: "VISITOR" },
    Part { id: "period", name: "PERIOD" },
    Part { id: "home-penalty-1", name: "HOME PENALTY 1" },
    Part { id: "home-penalty-2", name: "HOME PENALTY 2" },
    Part { id: "visitor-penalty-1", name: "VISITOR PENALTY 1" },
    Part { id: "visitor-penalty-2", name: "VISITOR PENALTY 2" },
    Part { id: "horn", name: "HORN" },
];

/// Gives the place of a part in PARTS. Why: the API names the parts by id.
pub(crate) fn part_index(id: &str) -> Option<usize> {
    PARTS.iter().position(|part| part.id == id)
}

/// One penalty: the player's number, the time left and whether it counts (ON).
#[derive(Default, Clone)]
pub(crate) struct Penalty {
    pub(crate) player: String,
    pub(crate) remaining_milliseconds: u64,
    pub(crate) on: bool,
}

/// The game. Why: the API, the send thread and the clock's tick share it through one mutex.
pub(crate) struct Game {
    pub(crate) clock_remaining_milliseconds: u64,
    pub(crate) clock_running: bool,
    /// When the running clock and penalties were last brought up to date.
    last_tick: Option<Instant>,
    pub(crate) home: i64,
    pub(crate) visitor: i64,
    pub(crate) period: i64,
    /// home-penalty-1, home-penalty-2, visitor-penalty-1, visitor-penalty-2.
    pub(crate) penalties: [Penalty; 4],
    horn_until: Option<Instant>,
    /// The stream each part of the SCOREBOARD takes (a Discovery key; "" = the part's own stream).
    pub(crate) sources: [String; 9],
}

impl Default for Game {
    fn default() -> Self {
        Game {
            clock_remaining_milliseconds: PERIOD_LENGTH_MILLISECONDS,
            clock_running: false,
            last_tick: None,
            home: 0,
            visitor: 0,
            period: 1,
            penalties: Default::default(),
            horn_until: None,
            sources: Default::default(),
        }
    }
}

impl Game {
    /// Brings the running game clock and the penalties that are ON up to now. At 0:00 the clock stops and the horn
    /// sounds; a penalty at 0:00 ends (it is cleared).
    ///
    /// Why: the send thread calls it before each frame, and the API before each change, so that each sees the time now.
    pub(crate) fn tick(&mut self, now: Instant) {
        let elapsed = self.last_tick.map_or(0, |last| now.saturating_duration_since(last).as_millis() as u64);
        self.last_tick = Some(now);
        if !self.clock_running || elapsed == 0 {
            return;
        }
        // a penalty counts only the game time that went by, never past the end of the clock
        let game_elapsed = elapsed.min(self.clock_remaining_milliseconds);
        self.clock_remaining_milliseconds -= game_elapsed;
        for penalty in self.penalties.iter_mut().filter(|penalty| penalty.on) {
            penalty.remaining_milliseconds = penalty.remaining_milliseconds.saturating_sub(game_elapsed);
            if penalty.remaining_milliseconds == 0 {
                *penalty = Penalty::default();
            }
        }
        if self.clock_remaining_milliseconds == 0 {
            self.clock_running = false;
            self.sound_horn(END_HORN_SECONDS, now);
        }
    }

    /// Sounds the horn for `seconds`. Why: HORN, and the end of the game clock.
    fn sound_horn(&mut self, seconds: f64, now: Instant) {
        self.horn_until = Some(now + std::time::Duration::from_secs_f64(seconds.clamp(0.1, 10.0)));
    }

    /// Tells if the horn sounds at `now`. Why: the HORN part says ON while it sounds.
    pub(crate) fn horn_on(&self, now: Instant) -> bool {
        self.horn_until.is_some_and(|until| now < until)
    }

    /// Gives what part `index` shows now: (value, player, on). Why: each part's record and GET /api/scoreboard.
    pub(crate) fn part_value(&self, index: usize, now: Instant) -> (String, String, bool) {
        match PARTS[index].id {
            "clock" => (minutes_seconds(self.clock_remaining_milliseconds, true), String::new(), self.clock_running),
            "home" => (format!("{:02}", self.home), String::new(), true),
            "visitor" => (format!("{:02}", self.visitor), String::new(), true),
            "period" => (self.period.to_string(), String::new(), true),
            "horn" => (if self.horn_on(now) { "ON" } else { "OFF" }.into(), String::new(), self.horn_on(now)),
            _ => {
                let penalty = &self.penalties[index - 4];
                if penalty.on {
                    (minutes_seconds(penalty.remaining_milliseconds, false), penalty.player.clone(), true)
                } else {
                    (String::new(), String::new(), false)
                }
            }
        }
    }
}

/// Gives a time as minutes:seconds, two digits of minutes (`two_digit_minutes`) or one, rounded up to the next second (a clock at 0.4 s shows 0:01).
///
/// Why: a game clock shows the second that is still running.
pub(crate) fn minutes_seconds(milliseconds: u64, two_digit_minutes: bool) -> String {
    let seconds = milliseconds.div_ceil(1000);
    if two_digit_minutes {
        format!("{:02}:{:02}", seconds / 60, seconds % 60)
    } else {
        format!("{}:{:02}", seconds / 60, seconds % 60)
    }
}

/// Reads "20:00", "2:00" or plain seconds as milliseconds (at most 99:59). Why: SET and the penalty time are typed.
pub(crate) fn parse_time(text: &str) -> Option<u64> {
    let text = text.trim();
    let seconds = match text.split_once(':') {
        Some((minutes, seconds)) => {
            let minutes: u64 = minutes.trim().parse().ok()?;
            let seconds: u64 = seconds.trim().parse().ok()?;
            (seconds < 60).then_some(minutes * 60 + seconds)?
        }
        None => text.parse().ok()?,
    };
    Some((seconds * 1000).min(LONGEST_MILLISECONDS))
}

/// Gives the one game (made on the first call). Why: the API and the send and receive threads share it.
pub(crate) fn game() -> &'static Mutex<Game> {
    static GAME: OnceLock<Mutex<Game>> = OnceLock::new();
    GAME.get_or_init(|| Mutex::new(Game::default()))
}

/// Locks the game. A poisoned lock still gives the game. Why: a panic in one thread must not stop the scoreboard.
pub(crate) fn lock_game() -> MutexGuard<'static, Game> {
    game().lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// The DID (Data Identifier) and SDID (Secondary Data Identifier) of a scoreboard part's record: user data, after the
/// M5040G's metadata (50 / 01) and the M5040T's chat line (50 / 02).
pub(crate) const RECORD_DID: u8 = 0x50;
/// See RECORD_DID.
pub(crate) const RECORD_SDID: u8 = 0x03;
/// The first byte of a record: its format. Why: a later format can be told apart.
const RECORD_FORMAT: u8 = 1;
/// The tags of the fields of a record.
mod tag {
    /// The part's id (clock, home …).
    pub(super) const PART: u8 = 1;
    /// What it shows (12:34, 07 …).
    pub(super) const VALUE: u8 = 2;
    /// 1 running or ON, 0 not.
    pub(super) const ON: u8 = 3;
    /// A penalty's player number.
    pub(super) const PLAYER: u8 = 4;
}

/// One part as it travels: the part's id, what it shows, the player's number, and whether it runs or is ON.
#[derive(Debug, Clone, PartialEq, Default)]
pub(crate) struct Record {
    pub(crate) part: String,
    pub(crate) value: String,
    pub(crate) player: String,
    pub(crate) on: bool,
}

/// Writes a record as the user data words of one ANC (Ancillary data) packet: the format byte, then fields, each a tag, a length and
/// the value (the same form as the M5040T chat line's record). At most 255 bytes.
pub(crate) fn encode_record(record: &Record) -> Vec<u8> {
    let mut words = vec![RECORD_FORMAT];
    let mut field = |field_tag: u8, value: &[u8]| {
        let value = &value[..value.len().min(60)];
        words.push(field_tag);
        words.push(value.len() as u8);
        words.extend_from_slice(value);
    };
    field(tag::PART, record.part.as_bytes());
    field(tag::VALUE, record.value.as_bytes());
    field(tag::ON, &[u8::from(record.on)]);
    if !record.player.is_empty() {
        field(tag::PLAYER, record.player.as_bytes());
    }
    words
}

/// Reads a record from the user data words of an ANC packet (None: not a scoreboard record). Unknown tags are skipped.
pub(crate) fn decode_record(words: &[u8]) -> Option<Record> {
    let (&format, mut rest) = words.split_first()?;
    if format != RECORD_FORMAT {
        return None;
    }
    let mut record = Record::default();
    while rest.len() >= 2 {
        let (field_tag, length) = (rest[0], rest[1] as usize);
        let value = rest.get(2..2 + length)?;
        let text = || String::from_utf8_lossy(value).into_owned();
        match field_tag {
            tag::PART => record.part = text(),
            tag::VALUE => record.value = text(),
            tag::ON => record.on = value.first() == Some(&1),
            tag::PLAYER => record.player = text(),
            _ => {}
        }
        rest = &rest[2 + length..];
    }
    (!record.part.is_empty()).then_some(record)
}

/// Gives GET /api/scoreboard. Why: the SCOREBOARD, its controllers and the OBS (Open Broadcaster Software) bridge read it.
pub fn status() -> Value {
    let now = Instant::now();
    let (parts, game_json) = {
        let mut game = lock_game();
        game.tick(now);
        let parts: Vec<Value> = PARTS
            .iter()
            .enumerate()
            .map(|(index, part)| {
                let (value, player, on) = game.part_value(index, now);
                let (group, port) = crate::scoreboard_send::destination(index);
                json!({"id": part.id, "name": part.name, "value": value, "player": player, "on": on,
                       "group": group.to_string(), "port": port, "source": game.sources[index]})
            })
            .collect();
        let penalties: Vec<Value> = game
            .penalties
            .iter()
            .enumerate()
            .map(|(index, penalty)| json!({"id": PARTS[index + 4].id, "player": penalty.player, "on": penalty.on,
                                           "time": minutes_seconds(penalty.remaining_milliseconds, false)}))
            .collect();
        let game_json = json!({"clock": minutes_seconds(game.clock_remaining_milliseconds, true),
            "clock_milliseconds": game.clock_remaining_milliseconds, "running": game.clock_running,
            "home": game.home, "visitor": game.visitor, "period": game.period, "horn": game.horn_on(now),
            "penalties": penalties});
        (parts, game_json)
    };
    json!({"parts": parts, "game": game_json, "heard": crate::scoreboard_receive::heard_json(),
           "sources": crate::scoreboard_receive::sources_json(),
           "sending": crate::scoreboard_send::sending(), "error": crate::scoreboard_send::error()})
}

/// Reads one POST /api/scoreboard (the forms are in the head of this file). Gives the status after it.
pub fn post(body: &Map<String, Value>) -> Result<Value, String> {
    let now = Instant::now();
    {
        let mut game = lock_game();
        game.tick(now);
        if let Some(action) = body.get("clock").and_then(Value::as_str) {
            match action {
                "start" => game.clock_running = game.clock_remaining_milliseconds > 0,
                "stop" => game.clock_running = false,
                "toggle" => game.clock_running = !game.clock_running && game.clock_remaining_milliseconds > 0,
                "reset" => {
                    game.clock_running = false;
                    game.clock_remaining_milliseconds = PERIOD_LENGTH_MILLISECONDS;
                }
                other => return Err(format!("clock: {other}? (start, stop, toggle or reset)")),
            }
        }
        if let Some(text) = body.get("clock_set").and_then(Value::as_str) {
            game.clock_remaining_milliseconds = parse_time(text).ok_or_else(|| format!("clock_set: {text}? (MM:SS)"))?;
        }
        if let Some(team) = body.get("score").and_then(Value::as_str) {
            let add = body.get("add").and_then(Value::as_i64).unwrap_or(1);
            let score = match team {
                "home" => &mut game.home,
                "visitor" => &mut game.visitor,
                other => return Err(format!("score: {other}? (home or visitor)")),
            };
            *score = (*score + add).clamp(0, HIGHEST_SCORE);
        }
        if let Some(period) = body.get("period").and_then(Value::as_i64) {
            game.period = period.clamp(0, 9);
        }
        if let Some(add) = body.get("period_add").and_then(Value::as_i64) {
            game.period = (game.period + add).clamp(0, 9);
        }
        if let Some(seconds) = body.get("horn").and_then(Value::as_f64) {
            game.sound_horn(seconds, now);
        }
        if let Some(id) = body.get("penalty").and_then(Value::as_str) {
            let index = part_index(id).filter(|index| (4..8).contains(index)).ok_or_else(|| format!("penalty: {id}?"))?;
            let penalty = &mut game.penalties[index - 4];
            if body.get("clear").and_then(Value::as_bool) == Some(true) {
                *penalty = Penalty::default();
            }
            if let Some(player) = body.get("player").and_then(Value::as_str) {
                penalty.player = player.chars().filter(char::is_ascii_digit).take(2).collect();
            }
            if let Some(text) = body.get("time").and_then(Value::as_str) {
                penalty.remaining_milliseconds = parse_time(text).ok_or_else(|| format!("time: {text}? (M:SS)"))?;
            }
            if let Some(on) = body.get("on").and_then(Value::as_bool) {
                penalty.on = on && penalty.remaining_milliseconds > 0;
            }
        }
        if let Some(id) = body.get("part").and_then(Value::as_str) {
            let index = part_index(id).ok_or_else(|| format!("part: {id}?"))?;
            let source = body.get("source").and_then(Value::as_str).unwrap_or_default();
            game.sources[index] = source.to_string();
            crate::scoreboard_receive::join_again();
        }
    }
    Ok(status())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    #[test]
    fn a_record_travels_and_comes_back() {
        let record = Record { part: "home-penalty-1".into(), value: "1:42".into(), player: "12".into(), on: true };
        assert_eq!(decode_record(&encode_record(&record)), Some(record));
        assert_eq!(decode_record(&[2, 1, 1, b'x']), None, "another format");
    }

    #[test]
    fn the_clock_runs_down_and_sounds_the_horn() {
        let start = Instant::now();
        let mut game = Game { clock_remaining_milliseconds: 1500, clock_running: true, ..Default::default() };
        game.tick(start);
        game.tick(start + Duration::from_millis(1000));
        assert_eq!(game.clock_remaining_milliseconds, 500);
        game.tick(start + Duration::from_millis(3000));
        assert_eq!(game.clock_remaining_milliseconds, 0);
        assert!(!game.clock_running);
        assert!(game.horn_on(start + Duration::from_millis(3500)));
    }

    #[test]
    fn a_penalty_runs_only_with_the_game_clock() {
        let start = Instant::now();
        let mut game = Game::default();
        game.penalties[0] = Penalty { player: "7".into(), remaining_milliseconds: 2000, on: true };
        game.tick(start);
        game.tick(start + Duration::from_secs(5));
        assert_eq!(game.penalties[0].remaining_milliseconds, 2000, "the clock is stopped");
        game.clock_running = true;
        game.tick(start + Duration::from_secs(6));
        assert_eq!(game.penalties[0].remaining_milliseconds, 1000);
        game.tick(start + Duration::from_secs(8));
        assert!(!game.penalties[0].on, "a penalty at 0:00 ends");
    }

    #[test]
    fn times_are_read_and_shown() {
        assert_eq!(parse_time("20:00"), Some(1_200_000));
        assert_eq!(parse_time("2:00"), Some(120_000));
        assert_eq!(parse_time("90"), Some(90_000));
        assert_eq!(parse_time("1:75"), None);
        assert_eq!(minutes_seconds(119_400, false), "2:00");
        assert_eq!(minutes_seconds(65_000, true), "01:05");
    }
}
