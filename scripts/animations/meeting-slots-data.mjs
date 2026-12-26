// The data behind the meetingSlots animation: the same two people on the working day before and the one after the US clock
// change of 8 March 2026 (the UK changes three weeks later).
//   node scripts/animations/meeting-slots-data.mjs
import "temporal-polyfill/global";
import { Interval, IntervalSet } from "@johnhenry/temporals";
import { WorkingHours, meetingSlots } from "@johnhenry/temporals/business";

const NY = "America/New_York", LONDON = "Europe/London";
const hours = new WorkingHours({ windows: [["09:00", "17:00"]] });

function scene(date) {
  const at = (time, timeZone) => Temporal.PlainDate.from(date).toZonedDateTime({ timeZone, plainTime: time });
  const people = [
    { name: "New York", hours, timeZone: NY, busy: IntervalSet.from([new Interval(at("10:00", NY), at("10:30", NY))]) },
    { name: "London", hours, timeZone: LONDON, busy: IntervalSet.from([new Interval(at("15:00", LONDON), at("15:30", LONDON))]) },
  ];
  const within = new Interval(at("00:00", NY), at("23:00", NY));
  return {
    date: Temporal.PlainDate.from(date),
    people: people.map((p) => ({ ...p, work: hours.intervalsBetween(at("00:00", p.timeZone), at("23:00", p.timeZone)) })),
    slots: meetingSlots({ participants: people, within, duration: { minutes: 30 } }),
  };
}

export const before = scene("2026-03-06");
export const after = scene("2026-03-09");

if (import.meta.main) {
  for (const s of [before, after]) {
    console.log(String(s.date), s.people.map((p) => `${p.name}: ${p.work}`));
    for (const { start, end, localStarts } of s.slots) console.log("  ", String(start), String(end), localStarts.map(String));
  }
}
