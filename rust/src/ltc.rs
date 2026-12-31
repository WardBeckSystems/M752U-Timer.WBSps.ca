// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The LTC (Linear Timecode) writer: the thread that writes the code of each channel into its MXL (Media eXchange Layer) flow.
//!
//! Why a separate file: the audio thread is one job, apart from the API (Application Programming Interface) (lib.rs) and the state machine (engine.rs).
//! lib.rs starts `write_loop` and uses `rate_of` for the timecode label in GET.

use crate::clock::{now_sample, time_of_day};
use crate::engine::SAMPLES_PER_SECOND;
use crate::{lock, log_out, FLOWS, LABELS, PAIR_FLOW, PAIR_LABEL, SAMPLE_RATE};
use std::sync::Arc;
use std::time::Duration;
use wbs_generators::ltc::{Ltc, RATES};
use wbs_mxl::{engine as mxl_engine, MxlFlow};

/// Gives the LTC rate for a frame rate of 24, 25 or 30 frames a second (else the fourth rate of `RATES`).
///
/// Why: the generator and the timecode label must use the timer's own frame rate.
pub(crate) fn rate_of(fps: u64) -> wbs_generators::ltc::Rate {
    let key = fps.to_string();
    *RATES.iter().find(|rate| rate.key == key).unwrap_or(&RATES[3])
}

/// Opens the three flows and writes them up to now each 5 milliseconds, at most one frame in one step: A and B mono, and the pair
/// (left A, right B) from the same samples, so that a sound card plays both counts at once (user, 2026-12-19: "the
/// left channel should be counter 1 and right = counter 2", "so stereo mono mono").
///
/// Why: the LTC must follow each key at once. A key between two frames takes effect at the next frame. After a stop
/// of more than 1 second, the thread starts again 10 milliseconds before now, so that it does not write old audio.
pub(crate) fn write_loop() {
    let engine = mxl_engine();
    let flows: Vec<Arc<MxlFlow>> = (0..2)
        .map(|channel_index| {
            let flow = Arc::new(MxlFlow::new(&engine.shared_memory_base_folder(), &engine.domain_id(), FLOWS[channel_index], LABELS[channel_index], SAMPLE_RATE, 1, SAMPLES_PER_SECOND as usize * 2, 256, "generator"));
            flow.ensure_open();
            wbs_mxl::register_flow(flow.clone());
            flow
        })
        .collect();
    let pair = Arc::new(MxlFlow::new(&engine.shared_memory_base_folder(), &engine.domain_id(), PAIR_FLOW, PAIR_LABEL, SAMPLE_RATE, 2, SAMPLES_PER_SECOND as usize * 2, 256, "generator"));
    pair.ensure_open();
    wbs_mxl::register_flow(pair.clone());
    wbs_log::information("timer", "UP/DOWN TIMER A and B sending LTC (wbs-ltc-timer-a, wbs-ltc-timer-b, and the pair wbs-ltc-timer-ab)");
    let mut fps = 0;
    let mut generators: Vec<Ltc> = Vec::new();
    let mut cursor = now_sample();
    let mut buffer = vec![0.0f64; SAMPLES_PER_SECOND as usize / 10];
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
        let mut both: [Vec<f64>; 2] = [vec![0.0; span], vec![0.0; span]];
        for (channel_index, flow) in flows.iter().enumerate() {
            let mut sample = cursor;
            while sample < now {
                let (day, run_length) = {
                    let mut timer = lock();
                    if timer.fps != fps {
                        fps = timer.fps;
                        generators = (0..2).map(|_| Ltc::new(rate_of(fps), SAMPLE_RATE)).collect();
                    }
                    timer.settle(sample);
                    let input = time_of_day(sample, timer.input_utc(channel_index));
                    timer.ltc_at(channel_index, sample, input)
                };
                let run_length = run_length.min(now - sample).min(buffer.len() as u64).max(1) as usize;
                generators[channel_index].fill(day, &mut buffer[..run_length]);
                wbs_mxl::write_planar_at(flow, sample, &[buffer[..run_length].to_vec()]);
                let at = (sample - cursor) as usize;
                for (mixed, written) in both[channel_index][at..at + run_length].iter_mut().zip(&buffer[..run_length]) {
                    *mixed = *written;
                }
                sample += run_length as u64;
            }
        }
        wbs_mxl::write_planar_at(&pair, cursor, &[both[0].clone(), both[1].clone()]);
        log_out(&mut lock());
        cursor = now;
    }
}
