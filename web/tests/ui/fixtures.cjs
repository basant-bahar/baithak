const { artistPhoto } = require("../support/artistImages.cjs");
const { buildSchema, graphql } = require("graphql");
const { operations } = require("../../persisted-query-manifest.json");
const schema = buildSchema(require("node:fs").readFileSync("schema.graphql", "utf8"));
const { year } = require("../support/reference.cjs");
const { id, createdConcertId } = require("./ids.json");
const email = "admin@example.test";
const venue = { id, name: "Lotus Hall", street: "1 Main St", city: "Palo Alto", state: "CA", zip: "94301", publish: true };
const artist = { id, name: "Anita Rao", photoUrl: artistPhoto("Anita Rao"), bio: "Vocalist", instruments: ["Voice"], publish: true };
const authUser = { id, clerkId: "user_admin", firstName: "Anita", lastName: "Rao", email };
const membership = { id, authUser, type: "Individual", expiry: `${year}-12-31`, payments: [] };
authUser.membership = membership;
const subscription = { id, email, group: "General" };
const concert = {
  id, title: "Evening Ragas", description: "A vocal recital", photoUrl: "", publish: true,
  startTime: `${year}-06-15T00:00:00`, endTime: `${year}-06-15T03:00:00`,
  venue, memberPrice: 10, nonMemberPrice: 20, rsvps: [],
  concertArtists: ({ where }) => where?.isMain?.eq === false ? [] :
    [{ id, artist, isMain: true, instrument: "Voice", rank: 1 }],
};
const notification = { id, concert, subject: "Concert news", message: "Join us", postMessage: "Thank you" };
let concerts;
function reset(empty = false) { concerts = empty ? [] : [concert]; }
reset();

const rootValue = {
  artist, artists: [artist], venue, venues: [venue], authUser, authUsers: [authUser],
  authUserByClerkId: authUser, membership, memberships: [membership], payments: [],
  membershipsAgg: { id: { count: 1 } }, subscription, subscriptions: [subscription],
  notification, notifications: [notification], formatNotification: "<p>Join us</p>",
  processRsvp: "OK", initiateSubscribe: "OK", initiateUnsubscribe: "OK",
  advisories: [], rsvps: [], syncAuthUser: () => id,
  concert: ({ id }) => concerts.find(c => c.id === id),
  concerts: () => concerts,
  createConcert({ data }) {
    const created = { ...concert, ...data, venue, concertArtists: concert.concertArtists,
      id: createdConcertId };
    concerts.push(created);
    return created;
  },
};

function query({ extensions, operationName, variables, query }) {
  const source = query || operations.find(op => op.id === extensions?.persistedQuery?.sha256Hash)?.body;
  if (!source) return { errors: [{ message: "Unknown persisted query: " + operationName }] };
  return graphql({ schema, source, rootValue, operationName, variableValues: variables });
}
module.exports = { query, reset };
