// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! "Ward-Beck Scores": every game of the SPORTS racks as outputs of its own, as soon as it shows up: its score, and
//! the sounds of its score.
//!
//! Why: user, 2026-12-21: "needs all the sports as outputs as it shows up", "Ward-Beck Scores", "the scores and the
//! sounds of the scores are domains", "each sport is a domain", "each place is a domain really".
//!
//! - The score: SMPTE (Society of Motion Picture and Television Engineers) ST 2110-40 ancillary data, one datagram ten
//!   times a second with seven records (clock, home, visitor, period, possession, goal light, end-of-period light; scoreboard.rs encode_record), announced with its
//!   own SDP (Session Description Protocol).
//! - The sound (horn, buzzer, chime): a mono MXL (Media eXchange Layer) flow, silent between the sounds, so that the
//!   router takes it like any other output.
//! - Both declare the domain of the sport's place (plugin/src/shape.rs Domain::Place).
//!
//! The games live in the page (web/sports/game.ts), so the page tells the Tap: POST /api/sports/outputs
//! {"games": [{id, venue, sport, name, ordinal, category, home, visitor, period, clock_milliseconds, running,
//! count_up}]} and {"sound": {id, kind: "horn" | "buzzer" | "chime", seconds, podium}}. GET gives the outputs.

use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::net::{Ipv4Addr, SocketAddrV4};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, Instant};
use wbs_anc_wire::st2110_40::{self, AncPacket};
use wbs_mxl::{engine as mxl_engine, MxlFlow};
use wbs_plugin::services;
use wbs_plugin::shape::{self, App, Domain, Petal, PlaceShape};

use crate::clock::now_sample;
use crate::engine::SAMPLES_PER_SECOND;
use crate::scoreboard::{encode_record, minutes_seconds, Record, RECORD_DID, RECORD_SDID};
use crate::scoreboard_send::FRAMES_PER_SECOND;
use crate::SAMPLE_RATE;

/// The most games with outputs. Why: each has a multicast group and a flow; eight venues rarely run more.
const MOST_GAMES: usize = 64;
/// The most different sound flows while the Tap runs: each one is declared for the life of the Tap. Why: the page has
/// eight venues and about a hundred sports.
const MOST_DECLARED: usize = 1024;
/// The most characters of a text of a game.
const LONGEST_TEXT: usize = 64;
/// The RTP (Real-time Transport Protocol) payload type of a score stream (as the scoreboard's).
const PAYLOAD_TYPE: u8 = 100;
/// The port of the first game's stream; the game in slot n sends on this port + n.
const FIRST_PORT: u16 = 5060;
/// A game not told for this long is gone: its page is closed. Why: an open page tells its games every 5 seconds
/// (web/sports/outputs.ts AGAIN_MILLISECONDS), and nothing else says that a page was closed (Tap #100).
const GAME_LIFE: Duration = Duration::from_secs(30);
/// Who owns the announcements in Discovery.
const OWNER: &str = "sports";
/// The ANC (ancillary data) line of the packets, as the scoreboard's.
const LINE: u16 = 13;

/// One game as the page tells it.
#[derive(Serialize, Deserialize, Clone, PartialEq)]
pub(crate) struct PostedGame {
    id: String,
    venue: String,
    sport: String,
    name: String,
    /// The sport's place in the page's table; it picks the emblem.
    ordinal: usize,
    category: String,
    home: i64,
    visitor: i64,
    period: i64,
    clock_milliseconds: u64,
    running: bool,
    count_up: bool,
    /// The side that has the ball, puck or serve (0 home, 1 visitor; -1 none).
    #[serde(default = "no_side")]
    possession: i64,
    /// The goal light: on for a few seconds after a goal.
    #[serde(default)]
    goal_light: bool,
    /// The end-of-period light: on while the clock stands at zero.
    #[serde(default)]
    period_end_light: bool,
}

fn no_side() -> i64 {
    -1
}

/// One sound asked for.
#[derive(Deserialize)]
struct PostedSound {
    id: String,
    kind: String,
    seconds: f64,
    #[serde(default)]
    podium: u32,
}

impl PostedGame {
    /// Checks the texts: short, and one line each. Why: they go into the SDP (one line for each field), the labels and
    /// the flow id.
    fn check(&self) -> Result<(), String> {
        let texts = [("id", &self.id), ("venue", &self.venue), ("sport", &self.sport), ("name", &self.name), ("category", &self.category)];
        match texts.iter().find(|(_, text)| text.chars().count() > LONGEST_TEXT || text.chars().any(char::is_control)) {
            Some((field, _)) => Err(format!("games: {field}: one line of at most {LONGEST_TEXT} characters")),
            None => Ok(()),
        }
    }
}

/// One game with outputs.
struct Output {
    game: PostedGame,
    /// When the page last told it: the running clock counts from here, and the game is gone GAME_LIFE after it.
    told: Instant,
    slot: usize,
    flow_id: &'static str,
    /// The emblem of the game's place, declared with its flow.
    place: &'static PlaceShape,
    /// True once the horn has sounded for this run of the clock to zero.
    horned: bool,
    /// The samples of the sound still to be written.
    waiting: Vec<f64>,
    sequence: u16,
}

impl Output {
    /// The clock now, in milliseconds: counting from the moment the page told it, while it runs.
    fn clock_milliseconds(&self, now: Instant) -> u64 {
        let elapsed = if self.game.running { now.saturating_duration_since(self.told).as_millis() as u64 } else { 0 };
        if self.game.count_up {
            self.game.clock_milliseconds.saturating_add(elapsed)
        } else {
            self.game.clock_milliseconds.saturating_sub(elapsed)
        }
    }

    fn clock_text(&self, now: Instant) -> String {
        minutes_seconds(self.clock_milliseconds(now), true)
    }

    /// True when a clock counting down has run out: the horn sounds once, from here, with no page open (issue 14).
    fn ran_out(&self, now: Instant) -> bool {
        self.game.running && !self.game.count_up && self.clock_milliseconds(now) == 0
    }

    /// The venue's emoji, the same as on the S750's venue keys (web/sports/faces.ts VENUE_ICONS).
    fn icon(&self) -> &'static str {
        match self.game.venue.as_str() {
            "stage" => "🎭",
            "arena" => "🏒",
            "stadium" => "🏟️",
            "studio" => "🎙️",
            "gathering" => "👥",
            "audience" => "👏",
            "concerthall" => "🎻",
            "openfield" => "🌾",
            _ => "🔊",
        }
    }

    /// The label of the game's sound flow: the venue's emoji first, so that the router's lists show where it sounds
    /// (user, 2026-12-21: "use the emojis in this section to do the audio").
    fn sound_label(&self) -> String {
        format!("{} {} SOUND", self.icon(), self.label())
    }

    fn label(&self) -> String {
        format!("Ward-Beck Scores {} ({})", self.game.name, self.game.venue.to_uppercase())
    }
}

static OUTPUTS: Mutex<Vec<Output>> = Mutex::new(Vec::new());

fn outputs() -> MutexGuard<'static, Vec<Output>> {
    OUTPUTS.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// Lets only letters, digits and hyphens into a flow id. Why: the id is a folder name in shared memory.
fn plain(text: &str) -> String {
    text.chars().filter(|character| character.is_ascii_alphanumeric() || *character == '-').take(32).collect::<String>().to_lowercase()
}

/// Gives the emblem of the sport at `ordinal`: no two sports have the same count of petals and part.
fn place_shape(name: &str, ordinal: usize, category: &str) -> PlaceShape {
    const PETALS: [Petal; 6] = [Petal::Half, Petal::Quarter, Petal::Bar, Petal::Diamond, Petal::Dot, Petal::Wedge];
    let colour = match category {
        "INDOOR" => "#e8432e",
        "FIELDS" => "#2e9e5b",
        "WATER" => "#2f7fd0",
        "STREET" => "#f08a24",
        "MOUNTAIN" => "#9a6ad8",
        "MOTORSPORT" => "#d62c2c",
        "HISTORIC" => "#b5472b",
        _ => "#cfa63c",
    };
    PlaceShape {
        name: Box::leak(name.to_uppercase().into_boxed_str()),
        petal_count: 3 + (ordinal / PETALS.len()).min(60) as u8,
        petal: PETALS[ordinal % PETALS.len()],
        colour,
    }
}

/// Declares the application of one game's sound flow, once for each flow, and gives the flow id and the emblem. None:
/// there are `MOST_DECLARED` flows already.
///
/// Why: the Tap asks for a 'static App; a flow declared once is kept for the life of the Tap.
fn declare(game: &PostedGame) -> Option<(&'static str, &'static PlaceShape)> {
    static DECLARED: Mutex<Vec<(&'static str, &'static PlaceShape)>> = Mutex::new(Vec::new());
    let flow_id = format!("wbs-score-sound-{}-{}-mono", plain(&game.venue), plain(&game.sport));
    let mut declared = DECLARED.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    if let Some(known) = declared.iter().find(|(known, _)| *known == flow_id) {
        return Some(*known);
    }
    if declared.len() >= MOST_DECLARED {
        return None;
    }
    let flow_id: &'static str = Box::leak(flow_id.into_boxed_str());
    let place: &'static PlaceShape = Box::leak(Box::new(place_shape(&game.name, game.ordinal, &game.category)));
    let flows: &'static [&'static str] = Box::leak(Box::new([flow_id]));
    shape::declare(Box::leak(Box::new(App { name: "SCORES", model: "M752S", domain: Domain::Place(place), flows })));
    declared.push((flow_id, place));
    Some((flow_id, place))
}

/// Gives the samples of a sound at 48 kHz: the horn and the buzzer two sawtooth tones, the chime a rising pair.
///
/// Why: the same sounds as the page plays (web/sports/view.ts soundHorn, chime).
fn samples(sound: &PostedSound) -> Vec<f64> {
    let rate = SAMPLE_RATE as f64;
    let chime = sound.kind == "chime";
    let seconds = if chime { 0.58 } else { sound.seconds.clamp(0.1, 10.0) };
    let pitch = 440.0 * 2f64.powf(f64::from(sound.podium.min(8)) * 3.0 / 12.0);
    (0..(seconds * rate) as usize)
        .map(|position| {
            let time = position as f64 / rate;
            let ramp = (time / 0.03).min((seconds - time) / 0.08).clamp(0.0, 1.0);
            let wave = if chime {
                let frequency = if time < 0.09 { pitch } else { pitch * 1.25 };
                (std::f64::consts::TAU * frequency * time).sin()
            } else {
                [146.8, 220.0].iter().map(|frequency| (time * frequency).fract() - 0.5).sum::<f64>()
            };
            wave * ramp * 0.2
        })
        .collect()
}

/// Gives the multicast group and port of the score stream in `slot`: 239.42.<the host's last octet>.(slot + 1).
fn destination(slot: usize) -> (Ipv4Addr, u16) {
    let host_octet = wbs_net::host_ip_version_4().octets()[3];
    (Ipv4Addr::new(239, 42, host_octet, slot as u8 + 1), FIRST_PORT + slot as u16)
}

/// Gives the SDP of one game's score stream, with the domain and shape of its place at the session level.
fn sdp(output: &Output) -> String {
    let host = wbs_net::host_ip_version_4();
    let (group, port) = destination(output.slot);
    let session = wbs_sdp::fnv(&format!("{group}{port}"));
    let reference_clock = wbs_net::reference_clock(services::aoip().ptp_leader());
    let domain = Domain::Place(output.place);
    format!(
        "v=0\r\no=- {session} 1 IN IP4 {host}\r\ns={label}\r\n\
         i={label}: clock, home, visitor, period, possession and the goal and end-of-period lights as SMPTE ST 2110-40 ancillary data (DID 50 SDID 03 records)\r\n\
         c=IN IP4 {group}/32\r\nt=0 0\r\na=x-wbs-app:M752S SCORES\r\na=x-wbs-domain:{name}\r\na=x-wbs-shape:{svg}\r\n\
         a=clock-domain:PTPv2 0\r\nm=video {port} RTP/AVP {PAYLOAD_TYPE}\r\nc=IN IP4 {group}/32\r\n\
         a=source-filter: incl IN IP4 {group} {host}\r\na=rtpmap:{PAYLOAD_TYPE} smpte291/90000\r\n\
         a=fmtp:{PAYLOAD_TYPE} DID_SDID={{0x50,0x03}};exactframerate={FRAMES_PER_SECOND}\r\n\
         a=ts-refclk:{reference_clock}\r\na=mediaclk:direct=0\r\n",
        label = output.label(),
        name = domain.name(),
        svg = domain.svg(),
    )
}

/// Announces every game's score stream to Discovery, or none while the install profile allows no transmitter.
fn announce() {
    let announced: Vec<Value> = if wbs_common::profile::refuse_transmit().is_none() {
        outputs()
            .iter()
            .map(|output| json!({"id": format!("sports-{}", output.game.id), "name": output.label(), "from": "",
                                 "src": "M752S", "sdp": sdp(output), "sap": true, "ravenna": false, "nmos": false}))
            .collect()
    } else {
        Vec::new()
    };
    services::discovery().put_owned(OWNER, announced);
}

/// Gives GET /api/sports/outputs.
pub(crate) fn status() -> Value {
    let now = Instant::now();
    let games: Vec<Value> = outputs()
        .iter()
        .map(|output| {
            let (group, port) = destination(output.slot);
            json!({"id": output.game.id, "name": output.label(), "sport": output.game.name, "venue": output.game.venue,
                   "icon": output.icon(), "clock": output.clock_text(now), "running": output.game.running,
                   "home": output.game.home, "visitor": output.game.visitor, "period": output.game.period,
                   "possession": output.game.possession, "goal_light": output.game.goal_light,
                   "period_end_light": output.game.period_end_light,
                   "group": group.to_string(), "port": port, "sound": output.flow_id})
        })
        .collect();
    json!({"games": games})
}

/// Reads one POST /api/sports/outputs (the forms are in the head of this file).
pub(crate) fn post(body: &Map<String, Value>) -> Result<Value, String> {
    if let Some(games) = body.get("games") {
        let games: Vec<PostedGame> = serde_json::from_value(games.clone()).map_err(|error| format!("games: {error}"))?;
        if games.len() > MOST_GAMES {
            return Err(format!("games: {} (at most {MOST_GAMES})", games.len()));
        }
        games.iter().try_for_each(PostedGame::check)?;
        let changed = take(games);
        if changed {
            announce();
        }
    }
    if let Some(sound) = body.get("sound") {
        let sound: PostedSound = serde_json::from_value(sound.clone()).map_err(|error| format!("sound: {error}"))?;
        let mut all = outputs();
        let output = all.iter_mut().find(|output| output.game.id == sound.id).ok_or_else(|| format!("sound: no game {}", sound.id))?;
        output.waiting = samples(&sound);
    }
    Ok(status())
}

/// Keeps the games told: a new one takes the lowest free slot, a gone one gives its slot back. True when the list of
/// outputs changed.
fn take(games: Vec<PostedGame>) -> bool {
    let now = Instant::now();
    let mut all = outputs();
    let before = all.len();
    all.retain(|output| games.iter().any(|game| game.id == output.game.id));
    let mut changed = all.len() != before;
    for game in games {
        if let Some(output) = all.iter_mut().find(|output| output.game.id == game.id) {
            // a clock set again above zero makes the horn ready for the next time it runs out
            if game.clock_milliseconds > 0 {
                output.horned = false;
            }
            output.game = game;
            output.told = now;
            continue;
        }
        let Some(slot) = (0..MOST_GAMES).find(|slot| all.iter().all(|output| output.slot != *slot)) else { continue };
        let Some((flow_id, place)) = declare(&game) else { continue };
        all.push(Output { game, told: now, slot, flow_id, place, horned: false, waiting: Vec::new(), sequence: 0 });
        changed = true;
    }
    changed
}

/// Removes the games not told since GAME_LIFE before `now`; each gives its slot back, and `write_loop` takes its sound
/// flow away. True when a game was removed: the announcements are then made again, without it.
fn expire(now: Instant) -> bool {
    let mut all = outputs();
    let before = all.len();
    all.retain(|output| now.saturating_duration_since(output.told) < GAME_LIFE);
    all.len() != before
}

/// Sends every game's score, ten times a second, while the Tap runs.
pub(crate) fn send_loop() {
    let mut socket = None;
    let mut last_announce = Instant::now();
    loop {
        std::thread::sleep(Duration::from_millis(1000 / FRAMES_PER_SECOND));
        // also while no transmitter is allowed: the sound flows of a closed page go all the same
        if expire(Instant::now()) || last_announce.elapsed() > Duration::from_secs(60) {
            announce();
            last_announce = Instant::now();
        }
        if wbs_common::profile::refuse_transmit().is_some() {
            socket = None;
            continue;
        }
        if socket.is_none() {
            socket = wbs_anc_wire::out_socket().map_err(|error| wbs_log::information("timer", &format!("Ward-Beck Scores socket: {error}"))).ok();
        }
        let Some(out) = socket.as_ref() else { continue };
        let now = Instant::now();
        let timestamp = ((wbs_common::current_tai_nanoseconds() as u128 * 90_000 / 1_000_000_000) & 0xFFFF_FFFF) as u32;
        for output in outputs().iter_mut() {
            if output.ran_out(now) && !output.horned {
                output.horned = true;
                output.waiting = samples(&PostedSound { id: output.game.id.clone(), kind: "horn".into(), seconds: 1.1, podium: 0 });
            }
            let possession = match output.game.possession {
                0 => "HOME",
                1 => "VISITOR",
                _ => "",
            };
            let values = [
                ("clock", output.clock_text(now), output.game.running),
                ("home", format!("{:02}", output.game.home), true),
                ("visitor", format!("{:02}", output.game.visitor), true),
                ("period", output.game.period.to_string(), true),
                ("possession", possession.to_string(), !possession.is_empty()),
                ("goal-light", if output.game.goal_light { "ON" } else { "OFF" }.into(), output.game.goal_light),
                ("period-end-light", if output.game.period_end_light { "ON" } else { "OFF" }.into(), output.game.period_end_light),
            ];
            let packets: Vec<AncPacket> = values
                .into_iter()
                .map(|(part, value, on)| {
                    let record = Record { part: part.into(), value, player: String::new(), on };
                    AncPacket { colour_difference: false, line: LINE, horizontal_offset: 0, stream: None, did: RECORD_DID, sdid: RECORD_SDID, udw: encode_record(&record) }
                })
                .collect();
            let source = wbs_sdp::fnv(&format!("{}-{}", output.game.id, wbs_net::host_ip_version_4()));
            let mut datagram = st2110_40::rtp_header(true, PAYLOAD_TYPE, output.sequence, timestamp, source).to_vec();
            datagram.extend_from_slice(&st2110_40::payload(0, 0, &packets));
            output.sequence = output.sequence.wrapping_add(1);
            let (group, port) = destination(output.slot);
            // a dry run sends nothing to the network: to this machine only
            let target = if wbs_common::dry_run() { Ipv4Addr::LOCALHOST } else { group };
            if let Err(error) = out.send_to(&datagram, SocketAddrV4::new(target, port)) {
                wbs_log::information("timer", &format!("Ward-Beck Scores send to {target}:{port}: {error}"));
            }
        }
    }
}

/// Writes every game's sound flow up to now each 5 milliseconds: the sound that waits, else silence.
pub(crate) fn write_loop() {
    let engine = mxl_engine();
    let mut flows: Vec<(&'static str, Arc<MxlFlow>)> = Vec::new();
    let mut cursor = now_sample();
    loop {
        std::thread::sleep(Duration::from_millis(5));
        let now = now_sample();
        if now <= cursor {
            continue;
        }
        if now - cursor > SAMPLES_PER_SECOND {
            cursor = now - SAMPLES_PER_SECOND / 100;
        }
        let span = (now - cursor) as usize;
        let wanted: Vec<(&'static str, String, Vec<f64>)> = outputs()
            .iter_mut()
            .map(|output| {
                let count = output.waiting.len().min(span);
                let mut block: Vec<f64> = output.waiting.drain(..count).collect();
                block.resize(span, 0.0);
                (output.flow_id, output.sound_label(), block)
            })
            .collect();
        flows.retain(|(flow_id, _)| {
            let kept = wanted.iter().any(|(wanted_id, _, _)| wanted_id == flow_id);
            if !kept {
                wbs_mxl::unregister_flow(flow_id);
            }
            kept
        });
        for (flow_id, label, block) in wanted {
            let position = flows.iter().position(|(known, _)| *known == flow_id).unwrap_or_else(|| {
                let flow = Arc::new(MxlFlow::new(&engine.shared_memory_base_folder(), &engine.domain_id(), flow_id, &label, SAMPLE_RATE, 1, SAMPLES_PER_SECOND as usize * 2, 256, "generator"));
                flow.ensure_open();
                wbs_mxl::register_flow(flow.clone());
                flows.push((flow_id, flow));
                flows.len() - 1
            });
            wbs_mxl::write_planar_at(&flows[position].1, cursor, &[block]);
        }
        cursor = now;
    }
}

/// Gives each game's sound as a device of the Tap. Why: the devices list and the router show every sport's output.
pub(crate) fn devices() -> Vec<wbs_plugin::Device> {
    outputs()
        .iter()
        .map(|output| wbs_plugin::Device {
            id: format!("scores-{}", output.game.id),
            label: output.sound_label(),
            kind: "score-sound".into(),
            on: true,
            writes: vec![output.flow_id.into()],
            endpoints: vec!["/api/sports/outputs".into()],
            ..Default::default()
        })
        .collect()
}

/// Gives the signal-path step of a score sound flow (None for other flows).
pub(crate) fn hop(flow: &str) -> Option<wbs_plugin::path::Hop> {
    let label = outputs().iter().find(|output| output.flow_id == flow).map(Output::sound_label)?;
    Some(wbs_plugin::path::Hop::new().origin(format!("generator: {label}")).step(format!("{label}: the horn, buzzer and chime of the game, mono 48 kHz")))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn game(id: &str, ordinal: usize) -> PostedGame {
        PostedGame { id: id.into(), venue: "arena".into(), sport: "hockey".into(), name: "HOCKEY".into(), ordinal, category: "INDOOR".into(),
            home: 1, visitor: 2, period: 3, clock_milliseconds: 60_000, running: false, count_up: false, possession: -1, goal_light: false, period_end_light: false }
    }

    #[test]
    fn each_sport_has_an_emblem_of_its_own() {
        let shapes: std::collections::HashSet<_> = (0..100)
            .map(|ordinal| place_shape("sport", ordinal, "INDOOR"))
            .map(|shape| (shape.petal_count, format!("{:?}", shape.petal)))
            .collect();
        assert_eq!(shapes.len(), 100);
    }

    #[test]
    fn a_game_shows_up_as_an_output_in_its_domain_and_goes() {
        let reply = post(json!({"games": [game("arena:hockey", 4)]}).as_object().unwrap()).unwrap();
        assert_eq!(reply["games"][0]["name"], "Ward-Beck Scores HOCKEY (ARENA)");
        assert_eq!(outputs()[0].sound_label(), "🏒 Ward-Beck Scores HOCKEY (ARENA) SOUND");
        let application = shape::app_of("wbs-score-sound-arena-hockey-mono").expect("a declared flow");
        assert_eq!(application.tag().domain, "HOCKEY");
        assert!(sdp(&outputs()[0]).contains("a=x-wbs-domain:HOCKEY"));
        assert!(post(json!({"sound": {"id": "arena:hockey", "kind": "horn", "seconds": 1.0}}).as_object().unwrap()).is_ok());
        assert_eq!(outputs()[0].waiting.len(), SAMPLE_RATE as usize);
        // a clock that runs out sounds the horn by itself, once
        let mut finished = game("arena:hockey", 4);
        finished.clock_milliseconds = 0;
        finished.running = true;
        post(json!({"games": [finished]}).as_object().unwrap()).unwrap();
        assert!(outputs()[0].ran_out(Instant::now()));
        post(json!({"games": []}).as_object().unwrap()).unwrap();
        assert!(outputs().is_empty());
        // a page that stops telling its games: they stay for 29 seconds and are gone after 31 (Tap #100)
        post(json!({"games": [game("arena:hockey", 4)]}).as_object().unwrap()).unwrap();
        let told = outputs()[0].told;
        assert!(!expire(told + Duration::from_secs(29)));
        assert_eq!(outputs().len(), 1);
        assert!(expire(told + Duration::from_secs(31)));
        assert!(outputs().is_empty());
        assert_eq!(status(), json!({"games": []}));
        // a text of two lines would be a second line of the SDP
        let mut two_lines = game("arena:hockey", 4);
        two_lines.name = "HOCKEY\r\nc=IN IP4 239.1.1.1".into();
        assert!(post(json!({"games": [two_lines]}).as_object().unwrap()).is_err());
        assert!(post(json!({"games": [game(&"a".repeat(65), 4)]}).as_object().unwrap()).is_err());
        assert!(outputs().is_empty());
        // each announcement uses the emblem of the first time, and the flows have a limit
        let emblem = declare(&game("arena:hockey", 4)).unwrap().1;
        assert!(std::ptr::eq(emblem, declare(&game("arena:hockey", 4)).unwrap().1));
        let mut one = game("many", 4);
        let declared = (0..MOST_DECLARED + 10).filter(|number| { one.sport = format!("sport-{number}"); declare(&one).is_some() }).count();
        assert!((MOST_DECLARED - 10..MOST_DECLARED).contains(&declared), "{declared}");
        assert!(declare(&game("arena:hockey", 4)).is_some(), "a known one stays");
    }
}
