// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The LTC writer: the thread that writes the code of each channel into its MXL flow.
//!
//! Why a separate file: the audio thread is one job, apart from the API (lib.rs) and the state machine (engine.rs).
//! lib.rs starts `write_loop` and uses `rate_of` for the timecode label in GET.

use crate::clock::{now_sample, tod};
use crate::engine::SR;
use crate::{lock, log_out, FLOWS, LABELS, SAMPLE_RATE};
use std::sync::Arc;
use std::time::Duration;
use wbs_generators::ltc::{Ltc, RATES};
use wbs_mxl::{engine as mxl_engine, MxlFlow};

/// Gives the LTC rate for a frame rate of 24, 25 or 30 fps (else the fourth rate of `RATES`).
///
/// Why: the generator and the timecode label must use the timer's own frame rate.
pub(crate) fn rate_of(fps: u64) -> wbs_generators::ltc::Rate {
    let key = fps.to_string();
    *RATES.iter().find(|r| r.key == key).unwrap_or(&RATES[3])
}

/// Opens the two flows and writes them up to now each 5 ms, max. one frame in one step.
///
/// Why: the LTC must follow each key at once. A key between two frames takes effect at the next frame. After a stop
/// of more than 1 s, the thread starts again 10 ms before now, so that it does not write old audio.
pub(crate) fn write_loop() {
    let e = mxl_engine();
    let flows: Vec<Arc<MxlFlow>> = (0..2)
        .map(|i| {
            let f = Arc::new(MxlFlow::new(&e.shm_base_dir(), &e.domain_id(), FLOWS[i], LABELS[i], SAMPLE_RATE, 1, SR as usize * 2, 256, "generator"));
            f.ensure_open();
            wbs_mxl::register_flow(f.clone());
            f
        })
        .collect();
    wbs_log::info("timer", "UP/DOWN TIMER A and B sending LTC (wbs-ltc-timer-a, wbs-ltc-timer-b)");
    let mut fps = 0;
    let mut gens: Vec<Ltc> = Vec::new();
    let mut cursor = now_sample();
    let mut buf = vec![0.0f64; SR as usize / 10];
    loop {
        std::thread::sleep(Duration::from_millis(5));
        let now = now_sample();
        if now <= cursor {
            continue;
        }
        if now - cursor > SR {
            cursor = now - SR / 100;
        }
        for (i, f) in flows.iter().enumerate() {
            let mut k = cursor;
            while k < now {
                let (day, n) = {
                    let mut t = lock();
                    if t.fps != fps {
                        fps = t.fps;
                        gens = (0..2).map(|_| Ltc::new(rate_of(fps), SAMPLE_RATE)).collect();
                    }
                    t.settle(k);
                    let input = tod(k, t.utc);
                    t.ltc_at(i, k, input)
                };
                let n = n.min(now - k).min(buf.len() as u64).max(1) as usize;
                gens[i].fill(day, &mut buf[..n]);
                wbs_mxl::write_planar_at(f, k, &[buf[..n].to_vec()]);
                k += n as u64;
            }
        }
        log_out(&mut lock());
        cursor = now;
    }
}
