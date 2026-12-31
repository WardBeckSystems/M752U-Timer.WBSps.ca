// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The clocks of the timer: the TAI (International Atomic Time) media clock in samples, and the INPUT time of day (UTC (Coordinated Universal Time) or local).
//!
//! Why a separate file: the clock is one job, apart from the API (Application Programming Interface) (lib.rs) and the LTC (Linear Timecode) thread (ltc.rs). Both of
//! those files use it.

use crate::engine::{DAY, SAMPLES_PER_SECOND};
use std::sync::atomic::{AtomicI64, Ordering};
use wbs_mxl::{current_tai_nanoseconds, TAI_OFFSET_SECONDS};

/// The offset of the local zone, in seconds east of UTC.
///
/// Why: the LTC thread must not call the C library on the audio path. A thread outside the audio path (lib.rs
/// `start`) reads the offset each 1 second and keeps it here.
pub(crate) static LOCAL: AtomicI64 = AtomicI64::new(0);

/// Reads the offset of the local zone from the C library, in seconds east of UTC (0 on an error).
///
/// Why: INPUT shows the local time of day when UTC is off (SHIFT 2). Unix and Windows only.
pub(crate) fn local_offset() -> i64 {
    #[cfg(unix)]
    // SAFETY: localtime_r writes only into `tm`
    unsafe {
        let seconds_now = libc::time(std::ptr::null_mut());
        let mut tm: libc::tm = std::mem::zeroed();
        if libc::localtime_r(&seconds_now, &mut tm).is_null() {
            return 0;
        }
        #[allow(clippy::unnecessary_cast)]
        return tm.tm_gmtoff as i64;
    }
    #[cfg(windows)]
    // SAFETY: gmtime_s / mktime read `seconds_now` and write only into `tm`
    unsafe {
        extern "C" {
            fn _mktime64(tm: *mut libc::tm) -> libc::time_t;
        }
        let seconds_now = libc::time(std::ptr::null_mut());
        let mut tm: libc::tm = std::mem::zeroed();
        if libc::gmtime_s(&mut tm, &seconds_now) == 0 {
            tm.tm_isdst = -1;
            let back = _mktime64(&mut tm);
            if back != -1 {
                return (seconds_now - back) as i64;
            }
        }
    }
    #[allow(unreachable_code)]
    0
}

/// Gives the TAI media clock now, in samples (48 kilohertz).
///
/// Why: the engine counts in samples, and the LTC goes into the MXL (Media eXchange Layer) flows at the same sample positions.
pub(crate) fn now_sample() -> u64 {
    (current_tai_nanoseconds() as u128 * SAMPLES_PER_SECOND as u128 / 1_000_000_000) as u64
}

/// Gives the INPUT time at sample `sample`: the time of day (UTC or the local time), in samples since midnight.
///
/// Why: INPUT, RTN-IN and BACKTIME use the time of day. The TAI clock has no leap seconds, so this removes them.
pub(crate) fn time_of_day(sample: u64, utc: bool) -> u64 {
    let shift = if utc { 0 } else { LOCAL.load(Ordering::Relaxed) };
    (sample as i128 - TAI_OFFSET_SECONDS as i128 * SAMPLES_PER_SECOND as i128 + shift as i128 * SAMPLES_PER_SECOND as i128).rem_euclid(DAY as i128) as u64
}
