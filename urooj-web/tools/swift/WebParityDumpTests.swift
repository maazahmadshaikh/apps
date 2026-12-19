import XCTest
@testable import PrayerCore

/// Web port parity: computes every case in URO_CASES and writes the results to URO_OUT.
final class WebParityDumpTests: XCTestCase {
    struct Place: Decodable { let name: String; let latitude: Double; let longitude: Double; let timeZoneID: String; let dates: [String] }
    struct SettingCase: Decodable { let label: String; let value: PrayerSettings }
    struct Cases: Decodable { let places: [Place]; let settings: [SettingCase]; let instants: [Int]; let instantSettings: [String] }

    func testDump() throws {
        let env = ProcessInfo.processInfo.environment
        guard let input = env["URO_CASES"], let output = env["URO_OUT"] else { throw XCTSkip("no paths") }
        let cases = try JSONDecoder().decode(Cases.self, from: Data(contentsOf: URL(fileURLWithPath: input)))
        func n(_ d: Date?) -> Any { d.map { $0.timeIntervalSince1970 } ?? NSNull() }
        var rows: [[Any]] = []
        var hijri: [[Any]] = []
        var moments: [[Any]] = []
        for (pi, p) in cases.places.enumerated() {
            let loc = SavedLocation(name: p.name, latitude: p.latitude, longitude: p.longitude, timeZoneID: p.timeZoneID, followsDevice: false)
            var cal = Calendar(identifier: .gregorian); cal.timeZone = loc.timeZone
            for (si, sc) in cases.settings.enumerated() {
                for day in p.dates {
                    let parts = day.split(separator: "-").map { Int($0)! }
                    let noon = cal.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2], hour: 12))!
                    guard let s = PrayerCalculator.schedule(for: noon, location: loc, settings: sc.value) else {
                        rows.append([pi, si, day, NSNull()]); continue
                    }
                    var est: Any = NSNull()
                    switch s.estimate {
                    case .nearestPlace(let lat): est = "place:\(lat)"
                    case .nearestDay(let key): est = "day:\(key)"
                    case nil: break
                    }
                    rows.append([pi, si, day, s.dayKey] + s.times.map { $0.date.timeIntervalSince1970 } + [
                        n(s.sunset), n(s.firstThirdOfTheNight), n(s.middleOfTheNight), n(s.lastThirdOfTheNight), n(s.imsak),
                        n(s.duha), n(s.duhaPreferred), n(s.duhaEnd), n(s.asrPrimeStart), n(s.asrPrimeEnd), n(s.ishaTime),
                        n(s.nextFajr), n(s.solarNoon), est, n(s.referenceDate),
                    ])
                    if si == 0 {
                        let h = HijriCalendar.date(for: noon, timeZone: loc.timeZone, offset: 0)
                        let hm = HijriCalendar.date(for: noon, timeZone: loc.timeZone, offset: -1, maghrib: noon.addingTimeInterval(-60))
                        hijri.append([pi, day, h.day, h.month, h.year, hm.day, hm.month, hm.year])
                    }
                }
            }
            for label in cases.instantSettings {
                guard let sc = cases.settings.first(where: { $0.label == label }) else { continue }
                for t in cases.instants {
                    let now = Date(timeIntervalSince1970: TimeInterval(t))
                    let m = PrayerCalculator.moment(at: now, location: loc, settings: sc.value)
                    let up = PrayerCalculator.upcoming(after: now, count: 7, location: loc, settings: sc.value)
                    moments.append([pi, label, t,
                                    m.map { [$0.current.kind.rawValue, $0.current.date.timeIntervalSince1970, $0.next.kind.rawValue, $0.next.date.timeIntervalSince1970, $0.nextPrayer.kind.rawValue, $0.nextPrayer.date.timeIntervalSince1970] as [Any] } ?? NSNull(),
                                    up.map { [$0.kind.rawValue, $0.date.timeIntervalSince1970, $0.dayKey] as [Any] }])
                }
            }
        }
        let qibla = cases.places.map { p -> [Any] in
            let loc = SavedLocation(name: p.name, latitude: p.latitude, longitude: p.longitude, timeZoneID: p.timeZoneID, followsDevice: false)
            return [QiblaCalculator.bearing(from: loc), QiblaCalculator.rhumbLineBearing(latitude: p.latitude, longitude: p.longitude), QiblaCalculator.distanceKm(from: loc)]
        }
        let out: [String: Any] = ["rows": rows, "hijri": hijri, "moments": moments, "qibla": qibla]
        try JSONSerialization.data(withJSONObject: out).write(to: URL(fileURLWithPath: output))
    }
}
