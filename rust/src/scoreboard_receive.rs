// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! What the SCOREBOARD receives: each of its parts joins one SMPTE (Society of Motion Picture and Television Engineers) ST 2110-40 stream (its own part's stream, or any
//! other that Discovery heard) and keeps the last record that came on it.
//!
//! Why: the SCOREBOARD module draws only what it receives, so each part travels on its own (user, 2026-12-20: "so the
//! graphical elements travel independently"). A part whose stream stops goes dark after two seconds.

use serde_json::{json, Map, Value};
use socket2::{Domain, Protocol, SockAddr, Socket, Type};
use std::net::{Ipv4Addr, SocketAddrV4, UdpSocket};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};
use wbs_anc_wire::st2110_40;
use wbs_plugin::services;

use crate::scoreboard::{decode_record, lock_game, Record, PARTS, RECORD_DID, RECORD_SDID};
use crate::scoreboard_send::{destination, stream_key};

/// How long a part shows its last record after its stream stops, in seconds. Why: a lost stream must not freeze the board.
const FRESH_SECONDS: f64 = 2.0;

/// What one part heard last: the record, who sent it, the stream it took and when.
#[derive(Default, Clone)]
struct Heard {
    record: Record,
    from: String,
    source: String,
    at: Option<Instant>,
    error: String,
}

/// What each part heard. Why: the receive thread writes it, GET /api/scoreboard reads it.
fn heard() -> &'static Mutex<Vec<Heard>> {
    static HEARD: OnceLock<Mutex<Vec<Heard>>> = OnceLock::new();
    HEARD.get_or_init(|| Mutex::new(vec![Heard::default(); PARTS.len()]))
}

/// Increases each time a part takes another stream. Why: the receive thread joins again when it changes.
static JOIN_GENERATION: AtomicU64 = AtomicU64::new(0);

/// Asks the receive thread to join again. Why: a POST gave a part another stream.
pub(crate) fn join_again() {
    JOIN_GENERATION.fetch_add(1, Ordering::Relaxed);
}

/// Gives the ST 2110-40 streams that Discovery heard (an SDP (Session Description Protocol) with smpte291), as {id, name}.
///
/// Why: the SOURCE pick of each part on the face lists them (its own stream first).
pub(crate) fn sources_json() -> Value {
    let sources: Vec<Value> = services::discovery()
        .sources()
        .into_iter()
        .filter(|source| source["sdp"].as_str().is_some_and(|description| description.to_ascii_lowercase().contains("smpte291")))
        .map(|source| json!({"id": source["id"], "name": source["name"]}))
        .collect();
    Value::Array(sources)
}

/// Gives the (group, port) of a stream by its Discovery key: a part's own stream from scoreboard_send, any other from
/// the first m= line of its SDP.
fn stream_destination(index: usize, source: &str) -> Option<(Ipv4Addr, u16)> {
    if source.is_empty() || source == stream_key(index) {
        return Some(destination(index));
    }
    if let Some(own) = (0..PARTS.len()).find(|other| stream_key(*other) == source) {
        return Some(destination(own));
    }
    let description = services::discovery().sources().into_iter().find(|candidate| candidate["id"] == source)?["sdp"].as_str()?.to_string();
    let mut port = None;
    let mut group = None;
    for line in description.lines().map(str::trim) {
        if let Some(media) = line.strip_prefix("m=") {
            port = port.or_else(|| media.split_whitespace().nth(1).and_then(|text| text.parse().ok()));
        } else if let Some(connection) = line.strip_prefix("c=IN IP4 ") {
            if group.is_none() || port.is_some() {
                group = connection.split('/').next().and_then(|text| text.trim().parse().ok());
            }
        }
    }
    Some((group?, port?))
}

/// Opens a socket that receives one stream: bound to its group (to its port only on Windows, or in a dry run, where
/// the parts are sent to this machine), joined on each interface, never blocking.
fn receive_socket(group: Ipv4Addr, port: u16) -> std::io::Result<UdpSocket> {
    let socket = Socket::new(Domain::IPV4, Type::DGRAM, Some(Protocol::UDP))?;
    socket.set_reuse_address(true)?;
    wbs_sys::reuse_port(&socket);
    let bind = if cfg!(windows) || wbs_common::dry_run() { Ipv4Addr::UNSPECIFIED } else { group };
    socket.bind(&SockAddr::from(SocketAddrV4::new(bind, port)))?;
    if group.is_multicast() && !wbs_common::dry_run() {
        let joined = wbs_sys::interfaces()
            .into_iter()
            .filter(|(interface_index, _)| wbs_net::join_multicast_version_4(&socket, &group, socket2::InterfaceIndexOrAddress::Index(*interface_index)).is_ok())
            .count();
        if joined == 0 {
            wbs_net::join_multicast_version_4(&socket, &group, socket2::InterfaceIndexOrAddress::Address(Ipv4Addr::UNSPECIFIED))?;
        }
    }
    socket.set_nonblocking(true)?;
    Ok(socket.into())
}

/// Receives every part's stream while the Tap runs.
///
/// Why: this thread is the SCOREBOARD's receiver; it joins again when a part takes another stream.
pub(crate) fn receive_loop() {
    let mut sockets: Vec<Option<UdpSocket>> = (0..PARTS.len()).map(|_| None).collect();
    let mut joined_generation = u64::MAX;
    let mut buffer = vec![0u8; 2048];
    loop {
        let generation = JOIN_GENERATION.load(Ordering::Relaxed);
        if generation != joined_generation {
            joined_generation = generation;
            let sources = lock_game().sources.clone();
            for index in 0..PARTS.len() {
                let source = sources[index].clone();
                let opened = stream_destination(index, &source)
                    .ok_or_else(|| format!("no stream {source}"))
                    .and_then(|(group, port)| receive_socket(group, port).map_err(|socket_error| format!("join {group}:{port}: {socket_error}")));
                let mut heard_now = heard().lock().unwrap_or_else(|poisoned| poisoned.into_inner());
                heard_now[index].source = if source.is_empty() { stream_key(index) } else { source };
                match opened {
                    Ok(socket) => {
                        heard_now[index].error.clear();
                        sockets[index] = Some(socket);
                    }
                    Err(problem) => {
                        heard_now[index].error = problem;
                        sockets[index] = None;
                    }
                }
            }
        }
        let mut quiet = true;
        for (index, socket) in sockets.iter().enumerate() {
            let Some(socket) = socket else { continue };
            while let Ok((length, from)) = socket.recv_from(&mut buffer) {
                quiet = false;
                if let Some(record) = read_datagram(&buffer[..length]) {
                    let mut heard_now = heard().lock().unwrap_or_else(|poisoned| poisoned.into_inner());
                    heard_now[index].record = record;
                    heard_now[index].from = from.ip().to_string();
                    heard_now[index].at = Some(Instant::now());
                }
            }
        }
        if quiet {
            std::thread::sleep(Duration::from_millis(20));
        }
    }
}

/// Reads one datagram: the RTP (Real-time Transport Protocol) header, then the first ANC (Ancillary data) packet that carries a scoreboard record.
fn read_datagram(datagram: &[u8]) -> Option<Record> {
    let (_marker, _payload_type, _sequence, _timestamp, _synchronisation_source, rtp_payload) = st2110_40::parse_rtp(datagram)?;
    let payload = st2110_40::parse_payload(rtp_payload)?;
    payload.packets.iter().filter(|decoded| decoded.packet.did == RECORD_DID && decoded.packet.sdid == RECORD_SDID).find_map(|decoded| decode_record(&decoded.packet.udw))
}

/// Gives what each part heard, for GET /api/scoreboard: {id: {value, player, on, from, source, age_seconds, fresh, error}}.
pub(crate) fn heard_json() -> Value {
    let heard_now = heard().lock().unwrap_or_else(|poisoned| poisoned.into_inner()).clone();
    let mut parts = Map::new();
    for (index, part) in PARTS.iter().enumerate() {
        let entry = &heard_now[index];
        let age = entry.at.map(|at| at.elapsed().as_secs_f64());
        let fresh = age.is_some_and(|seconds| seconds < FRESH_SECONDS);
        parts.insert(
            part.id.to_string(),
            json!({"value": if fresh { entry.record.value.clone() } else { String::new() },
                   "player": if fresh { entry.record.player.clone() } else { String::new() },
                   "on": fresh && entry.record.on, "fresh": fresh, "from": entry.from, "source": entry.source,
                   "age_seconds": age, "error": entry.error}),
        );
    }
    Value::Object(parts)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::scoreboard::encode_record;
    use wbs_anc_wire::st2110_40::AncPacket;

    #[test]
    fn a_sent_datagram_is_read_back() {
        let record = Record { part: "clock".into(), value: "12:34".into(), player: String::new(), on: true };
        let packet = AncPacket { colour_difference: false, line: 13, horizontal_offset: 0, stream: None, did: RECORD_DID, sdid: RECORD_SDID, udw: encode_record(&record) };
        let mut datagram = st2110_40::rtp_header(true, 100, 7, 90_000, 1).to_vec();
        datagram.extend_from_slice(&st2110_40::payload(0, 0, &[packet]));
        assert_eq!(read_datagram(&datagram), Some(record));
    }
}
