// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The plugin of the UP/DOWN TIMER for the Tap host: the route /api/timer, the two devices, the parameters and the
//! signal path of the two flows.
//!
//! Why a separate file: the connection to the host is one job, apart from the timer (lib.rs). The host calls `plug`.

use wbs_plugin::reply::loads_object;
use wbs_plugin::{json_reply, Plugin, RouteResult};

/// The timer's plugin. Why: the host finds the routes, the devices and the start through the `Plugin` trait.
struct TimerPlugin;

impl Plugin for TimerPlugin {
    wbs_plugin::endpoints!();
    fn name(&self) -> &'static str {
        "timer"
    }
    fn devices(&self) -> Vec<wbs_plugin::Device> {
        let mut devices = crate::devices();
        devices.extend(crate::sports_outputs::devices());
        devices
    }
    fn start(&self) {
        // Wait 3 seconds, so that the MXL (Media eXchange Layer) engine starts first.
        wbs_plugin::spawn_named("timer-start", || {
            std::thread::sleep(std::time::Duration::from_secs(3));
            crate::start();
        });
    }
    fn get(&self, path: &str, _query: &str) -> Option<RouteResult> {
        match path {
            "/api/timer" => Some(Ok(json_reply(&crate::status()))),
            // the SCOREBOARD (scoreboard.rs): the game, each part's stream and what each part received
            "/api/scoreboard" => Some(Ok(json_reply(&crate::scoreboard::status()))),
            "/api/sports/outputs" => Some(Ok(json_reply(&crate::sports_outputs::status()))),
            _ => None,
        }
    }
    fn post(&self, path: &str, body: &str) -> Option<RouteResult> {
        match path {
            "/api/timer" => Some(loads_object(body).and_then(|request| crate::post(&request)).map(|reply| json_reply(&reply))),
            "/api/scoreboard" => Some(loads_object(body).and_then(|request| crate::scoreboard::post(&request)).map(|reply| json_reply(&reply))),
            "/api/sports/outputs" => Some(loads_object(body).and_then(|request| crate::sports_outputs::post(&request)).map(|reply| json_reply(&reply))),
            _ => None,
        }
    }
}

/// Registers the plugin, the signal path and the parameters with the host.
///
/// Why: the Tap calls this once at the start. Without it, /api/timer and the two flows do not exist.
pub fn plug() {
    wbs_plugin::register(&TimerPlugin);
    wbs_plugin::path::provide(hop);
    wbs_plugin::path::provide(crate::sports_outputs::hop);
    wbs_plugin::shape::declare(&APP);
    wbs_plugin::params::declare(params());
}

/// Gives the signal-path step of a timer flow (None for other flows). Why: the signal path tells what makes the flow.
fn hop(flow: &str) -> Option<wbs_plugin::path::Hop> {
    if flow == crate::PAIR_FLOW {
        return Some(wbs_plugin::path::Hop::new().origin(format!("generator: {}", crate::PAIR_LABEL)).step(
            "M752U-AB: both UP/DOWN TIMERs as SMPTE 12M LTC, A left, B right, stereo 48 kHz (LISTEN on the UDT-5701)",
        ));
    }
    let flow_index = crate::FLOWS.iter().position(|known| *known == flow)?;
    // The timer makes the signal itself, so it is an origin (the signal map, XTM (Ward-Beck XTM console) #25).
    Some(wbs_plugin::path::Hop::new().origin(format!("generator: {}", crate::LABELS[flow_index])).step(format!(
        "{}: the UP/DOWN TIMER's count as SMPTE 12M linear timecode at its own frame rate, mono 48 kHz",
        crate::LABELS[flow_index]
    )))
}

/// Gives the RUN parameter of each channel: timer/a/running, timer/b/running.
///
/// Why: IS-07, IS-12, the API (Application Programming Interface) card and LOGIC start and stop the timers through these parameters.
pub fn params() -> Vec<wbs_plugin::params::Parameter> {
    use wbs_plugin::params::Parameter;
    (0..2)
        .map(|channel_index| {
            let id = crate::engine::CHANNEL_NAMES[channel_index];
            Parameter::boolean("timer", format!("timer/{}/running", id.to_lowercase()), format!("TIMER {id} · RUN"))
                .read("/api/timer", format!("/chans/{channel_index}/running"))
                .write("/api/timer", format!(r#"{{"chan": "{id}", "run": $v}}"#))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use wbs_plugin::Plugin;

    /// Checks the two device ids and the flow of A.
    #[test]
    fn devices_are_the_two_timers() {
        let devices = super::TimerPlugin.devices();
        // the games of the other tests (Ward-Beck Scores) share the process: only the timers count here
        let ids: Vec<&str> = devices.iter().map(|device| device.id.as_str()).filter(|id| id.starts_with("timer-")).collect();
        assert_eq!(ids, ["timer-a", "timer-b"]);
        assert_eq!(devices[0].writes, ["wbs-ltc-timer-a"]);
    }

    /// Checks the normals of the inputs: A local, B UTC (Coordinated Universal Time); SHIFT 2 swaps them.
    #[test]
    fn the_first_input_is_local_time_and_the_second_utc() {
        let mut timer = crate::engine::Timer::default();
        assert!(!timer.input_utc(0) && timer.input_utc(1));
        timer.utc = true;
        assert!(timer.input_utc(0) && !timer.input_utc(1));
        assert!(super::hop(crate::PAIR_FLOW).is_some());
    }

    /// Checks that each parameter's read pointer finds a value in GET.
    #[test]
    fn every_parameter_reads_a_value() {
        let status = crate::status();
        for parameter in super::params() {
            let (_, pointer) = parameter.get.as_ref().unwrap();
            assert!(status.pointer(pointer).is_some(), "{} reads nothing at {pointer}", parameter.path);
        }
    }
}

/// The M752U up / down timers, as they declare themselves (plugin/src/shape.rs): A, B and the pair as timecode.
///
/// Why: each application that makes MXL flows declares its name, model and domain (the SDP (Session Description Protocol) contract).
static APP: wbs_plugin::shape::App = wbs_plugin::shape::App {
    name: "TIMER",
    model: "M752U",
    domain: wbs_plugin::shape::Domain::Timing,
    flows: &["wbs-ltc-timer-"],
};

#[cfg(test)]
mod shape_tests {
    /// Its flows are known by its application.
    #[test]
    fn it_declares_itself() {
        wbs_plugin::shape::declare(&super::APP);
        for flow in crate::FLOWS.iter().chain([&crate::PAIR_FLOW]) {
            let application = wbs_plugin::shape::app_of(flow).expect("a timer's flow");
            assert_eq!((application.name, application.domain), ("TIMER", wbs_plugin::shape::Domain::Timing), "{flow}");
        }
    }
}
