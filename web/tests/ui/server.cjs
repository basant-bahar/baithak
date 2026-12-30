const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const { execFileSync } = require("node:child_process");
const next = require("next");
const { now } = require("../support/reference.cjs");
const database = process.argv.includes("--database");
let yolo;
let stopYolo;
async function freshDatabase() {
  await stopYolo?.();
  yolo = await require("../database/yolo.cjs").startYolo(root, stop => { stopYolo = stop; });
}

// Keep the fake identity, API endpoint and Next build out of the real application.
const root = fs.mkdtempSync(path.join(os.tmpdir(), "baithak-ui-"));
const dir = path.join(root, "web");
fs.mkdirSync(dir);
process.on("exit", () => fs.rmSync(root, { recursive: true, force: true }));
async function shutdown(code) {
  try {
    await stopYolo?.();
  } finally {
    process.exit(code);
  }
}
for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => shutdown(0));
for (const file of [
  "app", "components", "utils", "graphql", "__generated__", "public", "package.json",
  "persisted-query-manifest.json", "tailwind.config.js", "postcss.config.js", "tsconfig.json",
]) fs.cpSync(file, path.join(dir, file), { recursive: true });
fs.symlinkSync(path.resolve("node_modules"), path.join(dir, "node_modules"), "dir");
fs.copyFileSync("tests/ui/clerk.jsx", path.join(dir, "clerk.jsx"));
fs.copyFileSync("next.config.js", path.join(dir, "next.config.js"));
fs.appendFileSync(path.join(dir, "next.config.js"), `
module.exports.webpack = config => {
  config.resolve.alias["@clerk/clerk-react"] = require.resolve("./clerk.jsx");
  return config;
};
`);

Object.assign(process.env, {
  TZ: "UTC",
  NODE_ENV: "production",
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "test",
  NEXT_PUBLIC_API_URL: "http://127.0.0.1:3199/graphql",
  NEXT_PUBLIC_ORGANIZATION_NAME: "Test Sabha",
  NEXT_PUBLIC_ORGANIZATION_URL: "http://127.0.0.1:3199",
  NEXT_PUBLIC_ORGANIZATION_TIMEZONE: "America/Los_Angeles",
  NEXT_PUBLIC_UPLOAD_PROTOCOL: "http",
  NEXT_PUBLIC_UPLOAD_HOST: "127.0.0.1",
  NEXT_PUBLIC_UPLOAD_PORT: "3199",
  NEXT_PUBLIC_UPLOAD_PATH: "/upload",
});

async function start() {
  await require("../support/artistImages.cjs").writeArtistImages(path.join(dir, "public"));
  if (database) {
    fs.writeFileSync(path.join(root, "seed.sql"), require("../database/sql.cjs").generateSQL());
    await freshDatabase();
    process.env.NEXT_PUBLIC_API_URL = yolo.url;
  }
  execFileSync(process.execPath, [require.resolve("next/dist/bin/next"), "build"], {
    cwd: dir, stdio: "inherit",
  });
  const app = next({ dir, dev: false, hostname: "127.0.0.1", port: 3199 });
  await app.prepare();
  const { timers } = require("node:test").mock;
  timers.enable({ apis: ["Date"], now: +now });
  const handle = app.getRequestHandler();
  const outbox = [];
  let firstTest = true;
  http.createServer(async (req, res) => {
    if (req.url === "/ready") return res.end("ready");
    if (req.url === "/test-session/admin" || req.url === "/test-session/member") {
      const role = req.url.split("/").pop();
      res.setHeader("Cache-Control", "no-store");
      return res.end(database ? await yolo.sign(role) : "test-only");
    }
    if (database && req.url === "/test-reset" && req.method === "POST") {
      try {
        if (!firstTest) await freshDatabase();
        firstTest = false;
        outbox.length = 0;
        return res.end();
      } catch (error) {
        console.error(error);
        res.writeHead(500);
        return res.end("Could not start a fresh test database");
      }
    }
    if (database && req.url === "/test-mail") {
      if (req.method === "POST") {
        let message = "";
        for await (const chunk of req) message += chunk;
        outbox.push(JSON.parse(message));
        return res.end();
      }
      return res.end(JSON.stringify(outbox));
    }
    // Only the single-worker database suite controls the SSR clock.
    if (database && req.url === "/test-clock" && req.method === "POST") {
      timers.reset();
      timers.enable({ apis: ["Date"], now: Number(req.headers["x-test-time"] ?? now) });
      return res.end();
    }
    if (database) return handle(req, res);
    const { query, reset } = require("./fixtures.cjs");
    if (req.url === "/reset" && req.method === "POST") {
      reset(req.headers["x-empty-calendar"] === "true");
      return res.end();
    }
    if (req.url !== "/graphql") return handle(req, res);
    let body = "";
    for await (const chunk of req) body += chunk;
    const result = await query(JSON.parse(body));
    if (result.errors) console.error(result.errors);
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(result));
  }).listen(3199, "127.0.0.1");
}
start().catch(error => { console.error(error); return shutdown(1); });
