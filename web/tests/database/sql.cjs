const { artistPhoto } = require("../support/artistImages.cjs");
const { concerts, memberships } = require("./seed.cjs");
const artists = require("../data/artists.json");
const venues = require("../data/venues.json");

const quote = value => "'" + String(value).replaceAll("'", "''") + "'";
const stamp = ms => quote(new Date(ms).toISOString().slice(0, -1));
function generateSQL() {
  const statements = [];
  for (const a of artists) {
    statements.push(`INSERT INTO artists (name, instruments, photo_url, publish)
      VALUES (${quote(a.name)}, ARRAY[${quote(a.instrument)}], ${quote(artistPhoto(a.name))}, true);`);
  }
  for (const v of venues) {
    statements.push(`INSERT INTO venues (name, street, city, state, zip, publish)
      VALUES (${quote(v.name)}, ${quote(v.street)}, ${quote(v.city)}, 'CA', ${quote(v.zip)}, true);`);
  }
  for (const c of concerts) {
    statements.push(`INSERT INTO concerts (id, title, description, member_price, non_member_price,
      venue_id, photo_url, start_time, end_time, publish)
      SELECT ${quote(c.id)}, ${quote(c.title)}, 'Evening of ragas', 15, 25, id, '',
        ${stamp(c.start)}, ${stamp(c.end)}, ${c.publish} FROM venues WHERE name = ${quote(c.venue.name)};`);
    for (const a of [c.lead, c.accompanist]) {
      statements.push(`INSERT INTO concert_artists (concert_id, artist_id, is_main, rank, instrument)
        SELECT ${quote(c.id)}, id, ${a === c.lead}, ${a === c.lead ? 1 : 2}, ${quote(a.instrument)}
        FROM artists WHERE name = ${quote(a.name)};`);
    }
  }
  for (const m of memberships) {
    const email = quote(m.first.toLowerCase() + "@example.test");
    statements.push(`INSERT INTO auth_users (first_name, last_name, email)
      VALUES (${quote(m.first)}, ${quote(m.last)}, ${email});
      INSERT INTO memberships (auth_user_id, type, expiry)
      SELECT id, ${quote(m.type)}, ${quote(m.expiry)} FROM auth_users WHERE email = ${email};
      INSERT INTO payments (membership_id, date, note, info_only)
      SELECT id, ${quote(m.payment)}, 'Annual dues', false FROM memberships
      WHERE auth_user_id = (SELECT id FROM auth_users WHERE email = ${email});`);
  }
  statements.push(`INSERT INTO subscriptions (email, "group") VALUES
    ('preview@example.test', 'test'), ('other@example.test', 'all');
    INSERT INTO notifications (subject, message, post_message)
    VALUES ('Season announcement', 'Welcome to **Spring**', 'Doors open at six');`);
  return statements.join("\n");
}
module.exports = { generateSQL };
