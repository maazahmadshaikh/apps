//! The prayer times the page has worked out for the coming weeks, and which of them are due. The page does all the
//! calculating (src/desktop.ts), so the times are the same as everywhere else in Urooj; this only watches the clock.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// An alert is still worth showing this long after its time (a laptop waking from sleep shouldn't ring for Fajr at noon).
pub const LATE_LIMIT: f64 = 10.0 * 60.0;
/// A prayer time that moves by more than this after its alert (a change of school or method) gets another alert.
const MOVED: f64 = 10.0 * 60.0;

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Entry {
    /// "2027-01-08.maghrib": one alert per prayer.
    pub id: String,
    /// Seconds since 1970.
    pub at: f64,
    pub title: String,
    pub body: String,
    /// "Maghrib 4:25 PM", for the tray.
    pub line: String,
}

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
pub struct Labels {
    pub open: String,
    pub quit: String,
}

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
pub struct Plan {
    pub entries: Vec<Entry>,
    pub alerts: bool,
    pub sound: bool,
    pub labels: Labels,
}

/// Saved on this computer, so that alerts work from the first second after a restart, before the page has loaded, and
/// one that already came doesn't come again.
#[derive(Default, Deserialize, Serialize)]
pub struct Watch {
    pub plan: Plan,
    rung: HashMap<String, f64>,
    #[serde(skip)]
    last: Option<f64>,
}

impl Watch {
    /// What was saved, or an empty start if there is nothing usable. A prayer that began up to LATE_LIMIT before Urooj
    /// started still gets its alert.
    pub fn restored(saved: Option<&[u8]>, now: f64) -> Watch {
        match saved.and_then(|s| serde_json::from_slice::<Watch>(s).ok()) {
            Some(watch) => Watch { last: Some(now - LATE_LIMIT), ..watch },
            None => Watch::default(),
        }
    }

    pub fn next(&self, now: f64) -> Option<&Entry> {
        self.plan.entries.iter().filter(|e| e.at > now).min_by(|a, b| a.at.total_cmp(&b.at))
    }

    /// The alerts to show now: times that arrived since the last look, at most LATE_LIMIT ago, each once.
    pub fn due(&mut self, now: f64) -> Vec<Entry> {
        let last = *self.last.get_or_insert(now);
        // Before the first plan nothing can be due: what comes meanwhile rings once the plan is there.
        if self.plan.entries.is_empty() {
            return vec![];
        }
        // The clock may be set back.
        let after = last.min(now).max(now - LATE_LIMIT);
        self.last = Some(now);
        if !self.plan.alerts {
            return vec![];
        }
        let mut due: Vec<Entry> = self.plan.entries.iter().filter(|e| e.at > after && e.at <= now).cloned().collect();
        due.sort_by(|a, b| a.at.total_cmp(&b.at));
        due.retain(|e| match self.rung.get(&e.id) {
            Some(at) => (e.at - at).abs() > MOVED,
            None => true,
        });
        for e in &due {
            self.rung.insert(e.id.clone(), e.at);
        }
        self.rung.retain(|_, at| now - *at < 3.0 * 86400.0);
        due
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn entry(id: &str, at: f64) -> Entry {
        Entry { id: id.into(), at, title: id.into(), body: String::new(), line: id.into() }
    }
    fn watch(entries: Vec<Entry>) -> Watch {
        Watch { plan: Plan { entries, alerts: true, sound: true, ..Plan::default() }, ..Watch::default() }
    }
    fn ids(due: Vec<Entry>) -> Vec<String> {
        due.into_iter().map(|e| e.id).collect()
    }

    #[test]
    fn rings_once_when_the_time_comes() {
        let mut w = watch(vec![entry("dhuhr", 1000.0)]);
        assert!(w.due(990.0).is_empty());
        assert_eq!(ids(w.due(1000.0)), ["dhuhr"]);
        assert!(w.due(1001.0).is_empty());
    }

    #[test]
    fn nothing_rings_for_the_time_before_urooj_started() {
        let mut w = watch(vec![entry("dhuhr", 1000.0)]);
        assert!(w.due(1005.0).is_empty());
        assert!(w.due(1006.0).is_empty());
    }

    #[test]
    fn a_prayer_that_comes_before_the_first_plan_still_rings() {
        let mut w = watch(vec![]);
        assert!(w.due(998.0).is_empty());
        assert!(w.due(1002.0).is_empty());
        w.plan.entries = vec![entry("asr", 990.0), entry("dhuhr", 1000.0)];
        assert_eq!(ids(w.due(1004.0)), ["dhuhr"]);
    }

    #[test]
    fn after_sleep_only_a_recent_prayer_rings() {
        let mut w = watch(vec![entry("fajr", 1000.0), entry("dhuhr", 20_000.0)]);
        w.due(900.0);
        assert_eq!(ids(w.due(20_300.0)), ["dhuhr"]);
    }

    #[test]
    fn a_new_plan_does_not_ring_again_unless_the_time_moved() {
        let mut w = watch(vec![entry("asr", 1000.0)]);
        w.due(900.0);
        assert_eq!(w.due(1000.0).len(), 1);
        w.plan.entries = vec![entry("asr", 1060.0)];
        assert!(w.due(1060.0).is_empty());
        w.plan.entries = vec![entry("asr", 4000.0)];
        assert!(w.due(3999.0).is_empty());
        assert_eq!(w.due(4000.0).len(), 1);
    }

    #[test]
    fn the_clock_set_back_does_not_ring_twice() {
        let mut w = watch(vec![entry("isha", 1000.0)]);
        w.due(900.0);
        assert_eq!(w.due(1000.0).len(), 1);
        assert!(w.due(500.0).is_empty());
        assert!(w.due(1000.0).is_empty());
    }

    #[test]
    fn no_alerts_while_they_are_off_and_none_late_when_turned_on() {
        let mut w = watch(vec![entry("asr", 1000.0)]);
        w.plan.alerts = false;
        w.due(900.0);
        assert!(w.due(1000.0).is_empty());
        w.plan.alerts = true;
        assert!(w.due(1001.0).is_empty());
    }

    #[test]
    fn a_restart_keeps_the_plan_and_rings_only_what_has_not_rung() {
        let mut w = watch(vec![entry("fajr", 100.0), entry("dhuhr", 1000.0), entry("asr", 1100.0)]);
        w.due(900.0);
        assert_eq!(w.due(1000.0).len(), 1);
        let saved = serde_json::to_vec(&w).unwrap();
        assert_eq!(ids(Watch::restored(Some(&saved), 1105.0).due(1105.0)), ["asr"]);
        assert!(Watch::restored(Some(&saved), 1050.0).due(1050.0).is_empty());
        assert!(Watch::restored(Some(b"damaged"), 1105.0).due(1105.0).is_empty());
        assert!(Watch::restored(None, 1105.0).due(1105.0).is_empty());
    }

    #[test]
    fn the_next_prayer() {
        let w = watch(vec![entry("asr", 2000.0), entry("dhuhr", 1000.0)]);
        assert_eq!(w.next(0.0).unwrap().id, "dhuhr");
        assert_eq!(w.next(1000.0).unwrap().id, "asr");
        assert!(w.next(2000.0).is_none());
    }
}
