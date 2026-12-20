// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The plugin of the UP/DOWN TIMER for the Tap host: the route /api/timer, the two devices, the parameters and the
//! signal path of the two flows.
//!
//! Why a separate file: the connection to the host is one job, apart from the timer (lib.rs). The host calls `plug`.

use wbs_plugin::reply::loads_obj;
use wbs_plugin::{json_reply, Plugin, RouteResult};

/// The timer's plugin. Why: the host finds the routes, the devices and the start through the `Plugin` trait.
struct TimerPlugin;

impl Plugin for TimerPlugin {
    wbs_plugin::endpoints!();
    fn name(&self) -> &'static str {
        "timer"
    }
    fn devices(&self) -> Vec<wbs_plugin::Device> {
        crate::devices()
    }
    fn start(&self) {
        // Wait 3 s, so that the MXL engine starts first.
        wbs_plugin::spawn_named("timer-start", || {
            std::thread::sleep(std::time::Duration::from_secs(3));
            crate::start();
        });
    }
    fn get(&self, path: &str, _query: &str) -> Option<RouteResult> {
        (path == "/api/timer").then(|| Ok(json_reply(&crate::status())))
    }
    fn post(&self, path: &str, body: &str) -> Option<RouteResult> {
        (path == "/api/timer").then(|| loads_obj(body).and_then(|d| crate::post(&d)).map(|v| json_reply(&v)))
    }
}

/// Registers the plugin, the signal path and the parameters with the host.
///
/// Why: the Tap calls this once at the start. Without it, /api/timer and the two flows do not exist.
pub fn plug() {
    wbs_plugin::register(&TimerPlugin);
    wbs_plugin::path::provide(hop);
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
    let i = crate::FLOWS.iter().position(|f| *f == flow)?;
    // The timer makes the signal itself, so it is an origin (the signal map, XTM #25).
    Some(wbs_plugin::path::Hop::new().origin(format!("generator: {}", crate::LABELS[i])).step(format!(
        "{}: the UP/DOWN TIMER's count as SMPTE 12M linear timecode at its own frame rate, mono 48 kHz",
        crate::LABELS[i]
    )))
}

/// Gives the RUN parameter of each channel: timer/a/running, timer/b/running.
///
/// Why: IS-07, IS-12, the API card and LOGIC start and stop the timers through these parameters.
pub fn params() -> Vec<wbs_plugin::params::Param> {
    use wbs_plugin::params::Param;
    (0..2)
        .map(|i| {
            let id = crate::engine::CHAN_IDS[i];
            Param::boolean("timer", format!("timer/{}/running", id.to_lowercase()), format!("TIMER {id} · RUN"))
                .read("/api/timer", format!("/chans/{i}/running"))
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
        let d = super::TimerPlugin.devices();
        let ids: Vec<&str> = d.iter().map(|d| d.id.as_str()).collect();
        assert_eq!(ids, ["timer-a", "timer-b"]);
        assert_eq!(d[0].writes, ["wbs-ltc-timer-a"]);
    }

    /// Checks the normals of the inputs: A local, B UTC; SHIFT 2 swaps them.
    #[test]
    fn inputs_are_normalled_a_local_b_utc() {
        let mut t = crate::engine::Timer::default();
        assert!(!t.input_utc(0) && t.input_utc(1));
        t.utc = true;
        assert!(t.input_utc(0) && !t.input_utc(1));
        assert!(super::hop(crate::PAIR_FLOW).is_some());
    }

    /// Checks that each parameter's read pointer finds a value in GET.
    #[test]
    fn every_parameter_reads_a_value() {
        let st = crate::status();
        for p in super::params() {
            let (_, ptr) = p.get.as_ref().unwrap();
            assert!(st.pointer(ptr).is_some(), "{} reads nothing at {ptr}", p.path);
        }
    }
}

/// The M752U up / down timers, as they declare themselves (plugin/src/shape.rs): A, B and the pair as timecode.
///
/// Why: each application that makes MXL flows declares its name, model and domain (the SDP contract).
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
        for f in crate::FLOWS.iter().chain([&crate::PAIR_FLOW]) {
            let a = wbs_plugin::shape::app_of(f).expect("a timer's flow");
            assert_eq!((a.name, a.domain), ("TIMER", wbs_plugin::shape::Domain::Timing), "{f}");
        }
    }
}
