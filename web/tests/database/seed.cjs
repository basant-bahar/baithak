const { year, now, localDate, localTime } = require("../support/reference.cjs");
const artists = require("../data/artists.json");
const venues = require("../data/venues.json");
const programs = require("../data/concerts.json");
const members = require("../data/memberships.json");
const leads = artists.filter(a => a.instrument !== "Tabla");
const tabla = artists.filter(a => a.instrument === "Tabla");
const firstYear = year - 10;
const hour = 3600000;

function offsetDate(days) {
  const date = new Date(localDate(now));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
const memberships = members.map(m => ({
  ...m, expiry: offsetDate(m.expiryDays), payment: offsetDate(m.paymentDays),
}));

// Schedule the second occurrence of the requested weekday, in organization time.
function season(y) {
  const count = Math.max(8 + y % 3, y === year ? 9 : 8);
  return programs.slice(0, count).map((program, i) => {
    const first = new Date(Date.UTC(y, program.month - 1, 1));
    const weekday = { Friday: 5, Saturday: 6, Sunday: 0 }[program.day];
    first.setUTCDate(8 + (weekday - first.getUTCDay() + 7) % 7);
    let date = first.toISOString().slice(0, 10) + "T" + program.time;
    const winter = y === year - 2 && i === 0;
    // Straddle the local year boundary without adding extra performances.
    if (y === year - 3 && i === count - 1) date = y + "-12-31T23:59";
    if (winter) date = y + "-01-01T00:01";
    const start = +localTime(date);
    const n = y * 13 + i;
    return {
      id: "00000000-0000-4000-8000-" + String(n).padStart(12, "0"),
      title: winter ? "Winter Recital" : program.title + " " + y,
      year: y, start, end: start + (date.endsWith("23:59") ? 60000 : 3 * hour),
      publish: !(y === year && i === 4),
      lead: winter ? artists[0] : leads[n % leads.length],
      accompanist: tabla[n % tabla.length],
      venue: winter ? venues[0] : venues[n % venues.length],
    };
  });
}
const concerts = Array.from({ length: 12 }, (_, i) => season(firstYear + i)).flat();
const [winterRecital] = concerts.filter(c => c.title === "Winter Recital");
module.exports = { concerts, firstYear, year, now, winterRecital, memberships, offsetDate };
