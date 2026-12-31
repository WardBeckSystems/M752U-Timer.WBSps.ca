// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The SCOREBOARD's transmissions: each part of the game (scoreboard.rs PARTS) sent on its own as SMPTE (Society of Motion Picture and Television Engineers) ST 2110-40
//! ancillary data, RTP (Real-time Transport Protocol) payload type 100 on a 90 kHz clock, ten frames a second, each
//! frame one ANC (ancillary data) packet with the part's record (DID (Data Identifier) 50 / SDID (Secondary Data Identifier) 03). Each stream has its own multicast
//! group and port and its own SDP (Session Description Protocol), which Discovery announces over SAP (Session
//! Announcement Protocol).
//!
//! Why each part apart: the user asked for it (user, 2026-12-20: "each component should be a transmission", "so the
//! graphical elements travel independently"): a graphics machine, the OBS (Open Broadcaster Software) bridge or
//! another scoreboard can take the game clock alone, or one team's score.

use serde_json::{json, Value};
use std::net::{Ipv4Addr, SocketAddrV4, UdpSocket};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use wbs_anc_wire::st2110_40::{self, AncPacket};
use wbs_plugin::services;

use crate::scoreboard::{encode_record, lock_game, Record, PARTS, RECORD_DID, RECORD_SDID};

/// The frames each second of each stream. Why: a game clock that shows seconds needs no more; it is light on the network.
pub(crate) const FRAMES_PER_SECOND: u64 = 10;
/// The RTP payload type (as the M5040G's). Why: receivers find it in the SDP's rtpmap.
const PAYLOAD_TYPE: u8 = 100;
/// The port of the first part's stream; the n-th part sends on this port + n. Why: each stream has a port of its own,
/// so that a receiver bound to one port hears only that part.
const FIRST_PORT: u16 = 5041;
/// Who owns the announcements in Discovery. Why: put_owned replaces all of this owner's streams at once.
const OWNER: &str = "scoreboard";
/// The ANC line of a part's packet. Why: the M5040G uses 9 to 12; the scoreboard the next line.
const LINE: u16 = 13;

/// What went wrong with the last send ("" = nothing). Why: the face shows it on the SCOREBOARD.
static ERROR: Mutex<String> = Mutex::new(String::new());
/// True while the streams go out (the install profile allows transmitters). Why: the face lights SENDING.
static SENDING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

/// Gives the last send error. Why: GET /api/scoreboard.
pub(crate) fn error() -> String {
    ERROR.lock().map(|error| error.clone()).unwrap_or_default()
}
/// Tells if the streams go out. Why: GET /api/scoreboard.
pub(crate) fn sending() -> bool {
    SENDING.load(std::sync::atomic::Ordering::Relaxed)
}

/// Gives the multicast group and port of part `index`: 239.41.<the host's last octet>.(index + 1), port 5041 + index.
///
/// Why: each part is its own stream; the host's octet keeps two Taps' scoreboards apart (as the M5040G's 239.40.x.1).
pub(crate) fn destination(index: usize) -> (Ipv4Addr, u16) {
    let host_octet = wbs_net::host_ip_version_4().octets()[3];
    (Ipv4Addr::new(239, 41, host_octet, index as u8 + 1), FIRST_PORT + index as u16)
}

/// Gives the Discovery key of part `index`'s stream. Why: the SCOREBOARD's part takes this stream by default.
pub(crate) fn stream_key(index: usize) -> String {
    format!("scoreboard-{}", PARTS[index].id)
}

/// Gives the SDP of part `index`: smpte291/90000, its DID_SDID, ten frames a second.
///
/// Why: Discovery announces it over SAP, so that receivers on the network can find and join the part.
pub(crate) fn part_sdp(index: usize) -> String {
    let host = wbs_net::host_ip_version_4();
    let (group, port) = destination(index);
    let host_name = match wbs_sdp::host_name() {
        name if name.is_empty() => "WBS".to_string(),
        name => name.to_uppercase(),
    };
    let session = wbs_sdp::fnv(&format!("{group}{port}"));
    let reference_clock = wbs_net::reference_clock(services::aoip().ptp_leader());
    format!(
        "v=0\r\no=- {session} 1 IN IP4 {host}\r\ns={host_name} SCOREBOARD {name}\r\n\
         i=Ward-Beck M752S scoreboard: the {name} alone, as SMPTE ST 2110-40 ancillary data (DID 50 SDID 03 record)\r\n\
         c=IN IP4 {group}/32\r\nt=0 0\r\na=clock-domain:PTPv2 0\r\nm=video {port} RTP/AVP {PAYLOAD_TYPE}\r\nc=IN IP4 {group}/32\r\n\
         a=source-filter: incl IN IP4 {group} {host}\r\na=rtpmap:{PAYLOAD_TYPE} smpte291/90000\r\n\
         a=fmtp:{PAYLOAD_TYPE} DID_SDID={{0x50,0x03}};exactframerate={FRAMES_PER_SECOND}\r\n\
         a=ts-refclk:{reference_clock}\r\na=mediaclk:direct=0\r\n",
        name = PARTS[index].name,
    )
}

/// Announces every part's stream to Discovery, or none while the install profile allows no transmitter.
///
/// Why: the start and the send thread (once a minute, and when the profile changes) keep the announcements current.
pub(crate) fn announce() {
    let allowed = wbs_common::profile::refuse_transmit().is_none();
    let outputs: Vec<Value> = if allowed {
        (0..PARTS.len())
            .map(|index| json!({"id": stream_key(index), "name": format!("SCOREBOARD {}", PARTS[index].name), "from": "",
                                 "src": "M752S", "sdp": part_sdp(index), "sap": true, "ravenna": false, "nmos": false}))
            .collect()
    } else {
        Vec::new()
    };
    services::discovery().put_owned(OWNER, outputs);
}

/// Sends every part, ten frames a second, while the Tap runs.
///
/// Why: this thread is the scoreboard's transmitter. It also keeps the game clock running (Game::tick).
pub(crate) fn send_loop() {
    let mut socket: Option<UdpSocket> = None;
    let mut sequence = vec![0u16; PARTS.len()];
    let synchronisation_sources: Vec<u32> = (0..PARTS.len()).map(|index| wbs_sdp::fnv(&format!("{}-{}", stream_key(index), wbs_net::host_ip_version_4()))).collect();
    let mut last_announce: Option<(Instant, bool)> = None;
    let mut frame: u64 = 0;
    let start = Instant::now();
    loop {
        frame += 1;
        let next = start + Duration::from_millis(frame * 1000 / FRAMES_PER_SECOND);
        std::thread::sleep(next.saturating_duration_since(Instant::now()));
        let now = Instant::now();
        let allowed = wbs_common::profile::refuse_transmit().is_none();
        if last_announce.is_none_or(|(when, was_allowed)| was_allowed != allowed || when.elapsed() > Duration::from_secs(60)) {
            announce();
            last_announce = Some((now, allowed));
        }
        let records: Vec<Record> = {
            let mut game = lock_game();
            game.tick(now);
            (0..PARTS.len())
                .map(|index| {
                    let (value, player, on) = game.part_value(index, now);
                    Record { part: PARTS[index].id.to_string(), value, player, on }
                })
                .collect()
        };
        SENDING.store(allowed, std::sync::atomic::Ordering::Relaxed);
        if !allowed {
            socket = None;
            continue;
        }
        if socket.is_none() {
            match wbs_anc_wire::out_socket() {
                Ok(opened) => socket = Some(opened),
                Err(socket_error) => {
                    set_error(format!("socket: {socket_error}"));
                    continue;
                }
            }
        }
        let Some(out) = socket.as_ref() else { continue };
        let timestamp = ((wbs_common::current_tai_nanoseconds() as u128 * 90_000 / 1_000_000_000) & 0xFFFF_FFFF) as u32;
        let mut failure = String::new();
        for (index, record) in records.iter().enumerate() {
            let packet = AncPacket { colour_difference: false, line: LINE, horizontal_offset: 0, stream: None, did: RECORD_DID, sdid: RECORD_SDID, udw: encode_record(record) };
            let mut datagram = st2110_40::rtp_header(true, PAYLOAD_TYPE, sequence[index], timestamp, synchronisation_sources[index]).to_vec();
            datagram.extend_from_slice(&st2110_40::payload(0, 0, &[packet]));
            sequence[index] = sequence[index].wrapping_add(1);
            let (group, port) = destination(index);
            // a dry run sends nothing to the network: each part to this machine, on its own port
            let target = if wbs_common::dry_run() { Ipv4Addr::LOCALHOST } else { group };
            if let Err(send_error) = out.send_to(&datagram, SocketAddrV4::new(target, port)) {
                failure = format!("send to {target}:{port}: {send_error}");
            }
        }
        set_error(failure);
    }
}

/// Keeps the last send error. Why: error() gives it to the face.
fn set_error(text: String) {
    if let Ok(mut error) = ERROR.lock() {
        *error = text;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_part_has_its_own_stream() {
        let destinations: std::collections::HashSet<_> = (0..PARTS.len()).map(destination).collect();
        assert_eq!(destinations.len(), PARTS.len());
        let description = part_sdp(0);
        assert!(description.contains("smpte291/90000"));
        assert!(description.contains("DID_SDID={0x50,0x03}"));
        assert!(description.contains("SCOREBOARD GAME CLOCK"));
    }
}
