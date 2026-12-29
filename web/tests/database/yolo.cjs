const { spawn } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { once } = require("node:events");
const { setTimeout: delay } = require("node:timers/promises");

async function startYolo(dir, onStart) {
  const probe = require("node:net").createServer();
  probe.listen(19877, "127.0.0.1");
  await once(probe, "listening");
  probe.close();
  await once(probe, "close");

  const { SignJWT } = await import("jose");
  const secret = randomBytes(32).toString("hex");
  function sign(role) {
    // Exograph uses wall time, even when the frontend simulates another year.
    const issued = Math.floor((performance.timeOrigin + performance.now()) / 1000);
    return new SignJWT({
      role, email: role + "@example.test", firstName: "Test", lastName: role,
    }).setProtectedHeader({ alg: "HS256" }).setSubject("user_" + role).setIssuedAt(issued)
      .setExpirationTime(issued + 900).sign(Buffer.from(secret));
  }
  const probeToken = await sign("admin");

  // Do not load the developer's API environment, database URL or model-change hooks.
  const cwd = path.join(dir, "api");
  fs.mkdirSync(cwd, { recursive: true });
  for (const folder of ["src", "trusted-documents"]) {
    fs.cpSync(path.resolve("../api", folder), path.join(cwd, folder), { recursive: true });
  }
  // Replace only the transport in the temporary model. Templates, recipient
  // selection and subscription verification still run inside Exograph.
  fs.writeFileSync(path.join(cwd, "src/email/index.ts"), `
    export async function sendEmail(input: unknown) {
      const response = await fetch("http://127.0.0.1:3199/test-mail", {
        method: "POST", body: JSON.stringify(input),
      });
      if (!response.ok) throw new Error("Test outbox unavailable");
      return "ok";
    }
  `);
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith("EXO_") || key.startsWith("PG") || key === "DATABASE_URL") delete env[key];
  }
  Object.assign(env, {
    EXO_JWT_SECRET: secret,
    SUBSCRIPTION_JWT_SECRET: randomBytes(32).toString("hex"),
    HOST_URL: "http://127.0.0.1:3199",
    FILE_SERVER_URL: "http://127.0.0.1:3199/upload",
    CONTACT_EMAIL: "contact@example.test",
    EMAIL_NOTIFICATION_FROM_ADDRESS: "news@example.test",
  });
  // Playwright sends SIGTERM to its whole process group. Let YOLO handle
  // SIGINT separately so it can stop and remove its PostgreSQL cluster.
  const child = spawn("exo", ["yolo", "--port", "19877", "--seed", path.join(dir, "seed.sql")], {
    cwd, env, detached: true, stdio: ["ignore", "pipe", "pipe"],
  });
  const exited = once(child, "exit");
  child.stdout.resume();
  child.stderr.pipe(process.stderr);
  async function stop() {
    if (child.exitCode === null && !child.signalCode) child.kill("SIGINT");
    await exited;
  }
  onStart(stop);
  const url = "http://127.0.0.1:19877/graphql";
  const search = require("../../persisted-query-manifest.json").operations.find(op => op.name === "searchVenues");
  try {
    for (let attempt = 0; attempt < 120; attempt++) {
      await Promise.race([delay(500), exited.then(() => { throw new Error("YOLO stopped during startup"); })]);
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", authorization: "Bearer " + probeToken },
        body: JSON.stringify({ operationName: search.name, variables: { search: "%%" },
          extensions: { persistedQuery: { version: 1, sha256Hash: search.id } } }),
      }).catch(() => null);
      if (!response) continue;
      const result = await response.json();
      if (result.data?.venues?.some(venue => venue.name === "Lotus Hall")) return { url, sign, stop };
      throw new Error("Expected the seeded test venue: " + JSON.stringify(result.errors));
    }
    throw new Error("Timed out waiting for Exograph");
  } catch (error) {
    await stop();
    throw error;
  }
}
module.exports = { startYolo };
