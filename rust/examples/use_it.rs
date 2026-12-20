// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! Checks a key for the timer, as POST /api/timer does, and shows the two counts.
use serde_json::json;
use wbs_timer::{body::parse, status, FLOWS};

fn main() {
    let body = json!({"chan": "B", "key": "startstop"});
    let change = parse(body.as_object().unwrap()).expect("a good change");
    assert_eq!(change.key.as_deref(), Some("startstop"));
    // In the Tap, `wbs_timer::post` pushes the key and `wbs_timer::plug` starts the timers.
    for (channel, flow) in status()["chans"].as_array().unwrap().iter().zip(FLOWS) {
        assert_eq!(channel["flow_id"], flow);
        println!("{}: {} sent as {} on {flow}", channel["label"], channel["display"], channel["tc"]);
    }
}
