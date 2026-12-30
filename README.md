A concert management web application useful for organizations hosting Indian Classical Music concerts. It can also be adapted for any event management usage.

The name Baithak literally means "seat" or "sitting down", which is how the artists perform in Indian Classical Music concerts.

This application uses [Exograph](https://exograph.dev) for backend, [Next.js](https://nextjs.org/) along with [React](https://react.dev/) and [Tailwind](https://tailwindcss.com/) for frontend, and [Clerk](https://clerk.com/) for authentication.

## Prerequisites

- [Exograph](https://exograph.dev/docs/getting-started#install-exograph)
- [PostgreSQL](https://www.postgresql.org/download/) or [Docker](https://www.docker.com/products/docker-desktop). You may also use a managed Postgres service such as [Neon](https://neon.tech/).
- [Node.js](https://nodejs.org/en/download/)

## Getting started

1. Clone this repository
2. Clone https://github.com/basant-bahar/upload-server
3. Create a Clerk project by following their [instructions](https://clerk.com/docs/quickstarts/setup-clerk)

## Launch the backend

### Customize environment variables

Copy `.env.template` file to `.env.local` and follow instrucions in it to customize.

```bash
cp .env.template .env.local
```

### Start the backend server

Open a new terminal window and run the following commands:

```bash
cd api
exo yolo
```

This will run the server in the [yolo mode](https://exograph.dev/docs/cli-reference/development/yolo). This creates a temporary database that lasts while the command is running. Therefore, once you get everything working, you should switch to the [dev mode](https://exograph.dev/docs/cli-reference/development/dev). When running in dev mode, pass `--read-write` flag to `exo dev` command.

## Launch file upload server

Open a new terminal, change to the directory where you cloned the repository, and follow instructions in the [upload-server repository](https://github.com/basant-bahar/upload-server).

## Launch the frontend
Open a new terminal window and run the following commands:

```bash
cd web
npm install
```

### Customize environment variable

Copy `.env.local.template` file to `.env.local` and follow instrucions in it to customize.

```bash
cp .env.local.template .env.local
```

### Run the frontend server:

```bash
NEXT_PUBLIC_API_URL=http://localhost:9876/graphql npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Run the UI tests

The Playwright suite checks every page and exercises common workflows such as creating a concert, submitting an RSVP, and managing mailing list preferences. It builds a temporary copy of the frontend on `127.0.0.1:3199` and uses a test Clerk identity and an in-memory GraphQL API. No live accounts, database, mail service or upload server are required.

From a fresh checkout, use Node.js 24 and the Exograph CLI to prepare the schema and generated client.

```bash
cd web
npm ci
npm run create-schema
npm run generate
npx playwright install chromium --only-shell
npm run test:ui
```

For subsequent runs, use `npm run test:ui` from `web`. Regenerate the schema and client after model changes. To run only the concert workflow tests with installed Google Chrome, use `PLAYWRIGHT_CHANNEL=chrome npm run test:ui -- concerts.spec.ts`.

Playwright saves screenshots and traces for failed tests under `web/test-results/`. The files in `web/tests/ui` cover route rendering, desktop and mobile navigation, signed-out and member access, forms, previews, exports, and the concert refresh regression. Upload tests intercept the request locally and check the resized image and preview.

### GitHub Actions

The **Playwright tests** workflow runs on pull requests and pushes to `main`. Each suite runs on its own Ubuntu runner. No application secrets or shared database are needed. Failed tests upload screenshots and traces for seven days.

To reproduce a specific date, open **Actions → Playwright tests → Run workflow** and enter a date such as `2028-02-29`. Leave the date blank to use the current time.

### Run against temporary PostgreSQL

After the UI test setup, run `npm run test:db` from `web` with Exograph and local PostgreSQL tools on your PATH. Leave ports 3199 and 19877 free. Run both suites sequentially with `npm test` from `web` because they share a frontend port. Shared form and session helpers live in `web/tests/support`.

Playwright builds the temporary frontend once. Each database test, including retries, starts with a fresh `exo yolo` database loaded from a temporary SQL file and an empty email outbox. The fixture in `web/tests/database/fixtures.ts` manages this reset. Import `test` from that fixture in new database specs. To check isolation, run `npm run test:db -- --repeat-each=2`.

The tests in `web/tests/database` exercise admin record creation, search, updates and deletion, member self-service, payments and expiry, public archives and artist pages, concert RSVPs, and subscription and notification workflows. YOLO removes each database before starting the next one and removes the last one at shutdown.

### Test dates and data

By default, each suite captures the current instant at startup. To reproduce a date, run `TEST_DATE=2026-12-31 npm test` from `web`. The override sets the reference time to noon in Los Angeles. The browser and temporary Next.js server use this instant while individual date tests can move both clocks. Authentication tokens use real time.

The database suite reads fictional records from `web/tests/data`. The generator in `web/tests/database/seed.cjs` resolves dates, lineups and venues for ten previous seasons, the current year and next year. Each year has eight to ten concerts. One current-year concert is unpublished. Membership expiry and payment dates use day offsets. The test server writes generated SQL once per suite outside the repository and reuses it for each fresh database.

The server runs in UTC, the organization uses Los Angeles time and the browser uses New York time. Tests select concerts on different weekdays and at different hours to check both special notices. Keep the database suite on one worker because tests share the frontend, clock and API port.

The temporary frontend replaces Clerk with `web/tests/ui/clerk.jsx`. Each browser context starts as an admin unless the test selects a member or signed-out session. The database suite generates a fresh signing key per database and issues a new token on each session request. Exograph checks short-lived admin and member tokens against that key and applies the application's access rules. Signed-out requests carry no token. Tests check both browser redirects and API authorization.

The database suite replaces the email transport in the temporary API copy with a local outbox. It checks generated messages, recipient lists and confirmation links. Live Clerk sign-in, SMTP delivery and remote file storage require separate integration checks. Neither suite needs real credentials.

## Deployment

You can deploy the backend to any of the cloud providers by following instructions in [Exograph documentation](https://exograph.dev/docs/deployment).

You can deploy the frontend as well as the upload server to any of the cloud providers by following instructions in [Next.js documentation](https://nextjs.org/docs/app/building-your-application/deploying).
