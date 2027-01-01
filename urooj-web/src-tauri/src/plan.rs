//! The prayer times the page has worked out for the coming weeks, and which of them are due. The page does all the
//! calculating (src/desktop.ts), so the times are the same as everywhere else in Urooj; this only watches the clock.

use serde::Deserialize;
use std::collections::HashMap;

/// An alert is still worth showing this long after its time (a laptop waking from sleep shouldn't ring for Fajr at noon).
pub const LATE_LIMIT: f64 = 10.0 * 60.0;
/// A prayer time that moves by more than this after its alert (a change of school or method) gets another alert.
const MOVED: f64 = 10.0 * 60.0;

#[derive(Clone, Debug, Deserialize)]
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

#[derive(Clone, Debug, Default, Deserialize)]
pub struct Labels {
    pub open: String,
    pub quit: String,
}

#[derive(Clone, Debug, Default, Deserialize)]
pub struct Plan {
    pub entries: Vec<Entry>,
    pub alerts: bool,
    pub sound: bool,
    pub labels: Labels,
}

#[derive(Default)]
pub struct Watch {
    pub plan: Plan,
    last: Option<f64>,
    rung: HashMap<String, f64>,
}

impl Watch {
    pub fn next(&self, now: f64) -> Option<&Entry> {
        self.plan.entries.iter().filter(|e| e.at > now).min_by(|a, b| a.at.total_cmp(&b.at))
    }

    /// The alerts to show now: times that arrived since the last look, at most LATE_LIMIT ago, each once.
    pub fn due(&mut self, now: f64) -> Vec<Entry> {
        // The clock may be set back.
        let after = self.last.unwrap_or(now).min(now).max(now - LATE_LIMIT);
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
    fn the_next_prayer() {
        let w = watch(vec![entry("asr", 2000.0), entry("dhuhr", 1000.0)]);
        assert_eq!(w.next(0.0).unwrap().id, "dhuhr");
        assert_eq!(w.next(1000.0).unwrap().id, "asr");
        assert!(w.next(2000.0).is_none());
    }
}
