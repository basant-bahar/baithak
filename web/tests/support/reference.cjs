const { formatInTimeZone, fromZonedTime } = require("date-fns-tz");
const zone = "America/Los_Angeles";
const localDate = date => formatInTimeZone(date, zone, "yyyy-MM-dd");
const localTime = value => fromZonedTime(value, zone);
const override = process.env.TEST_DATE;
const reference = override ? localTime(override + "T12:00:00") : new Date();
if (override && (!Number.isFinite(+reference) || localDate(reference) !== override)) {
  throw new Error("TEST_DATE must be a valid YYYY-MM-DD date");
}
// Playwright config runs before the worker processes and test server start.
process.env.BAITHAK_TEST_NOW ??= reference.toISOString();
const now = new Date(process.env.BAITHAK_TEST_NOW);
const year = Number(localDate(now).slice(0, 4));
module.exports = { now, year, localTime, localDate };
