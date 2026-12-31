# Friend Group Wrapped

Use Node.js 20.19+ or 22.12+ and PostgreSQL 16. The client and Express API share an origin. All app links use URL fragments so private invitation identifiers stay out of page previews.

## Local development

1. Run `npm ci`. Copy `.env.example` to `.env` for a fresh checkout. Choose a local alphanumeric database password and use it in both database settings. Set a separate random `CRON_SECRET`.
2. Run `docker compose -p friend-wrapped up -d` and `npm run migrate`. The local PostgreSQL service binds to 127.0.0.1 on port 5447.
3. Run `npm run dev` and open http://127.0.0.1:5173/. Use the port in the environment if you’ve set `PORT`. Open an invitation in separate browser profiles for different voters. Keep the host browser’s site data for manual reveal.
4. Use **See a Sample Wrapped** for a quick preview. For local testing, choose a time a few minutes ahead or submit a ballot for every roster slot in a test group. The original `npm run dev:reveal` clock simulation only targets the legacy event cutoff. Vercel runs the API directly with real time.

Edit the 15 defaults in [src/questions.js](src/questions.js). Each entry includes the question, award title, caption, and illustration ID. The API snapshots the questions on creation. Changing a prompt in the creation form gives it the generic award treatment.

## College competition

Run the additive schema migration on the target database before releasing the new API. Existing groups keep a null college. College IDs in [src/colleges.js](src/colleges.js) are permanent. Preserve the canonical names when extending the alias list. Review new names in `college_suggestions` before adding them to the directory.

The public table at `/leaderboard` counts completed roster slots through December 31, 2026 at 6 PM IST. A submission that skips all questions still completes the ballot. Scores survive group deletion. The private leaderboard uses revealed vote totals. The smallest positive vote difference decides the Dark Horse award.

## Story sharing and local analytics

Apply the additive schema before deploying the API. Restart the separate local Wrapped Admin server to load its updated report. Sharing counts start at migration. The dashboard uses retained groups for participation ratios and displays a dash for unavailable denominators.

An invitation, tagged college link or Story QR starts an anonymous referral visit lasting up to 24 hours in the tab. Conversion counts visits with at least one new group. Further creations count toward referred groups. The daily cleanup removes visit tokens older than 48 hours. A returning browser has an existing visitor ID when a fresh tab session begins. Analytics events are best effort. The browser can report a native handoff or a file download request. Publication and delivery are unknown.

The QR in `public/story-qr.png` links to `https://whogotvoted.vercel.app/?via=story`. The personal count excludes skipped questions and stays in browser storage. Voters without a saved count can share group progress.

## Returning for results

The original `/#/g/<uuid>` works indefinitely for legacy groups. The browser discovers existing `host:` and `member:` entries and adds per-group `wrapped:` metadata. A group ID reconstructs the link. The homepage sends only IDs and selected roster slots in batches to `POST /api/history`. Removing a homepage entry hides it and preserves the independent host key, ballot state and voting record. When storage is blocked, selections last only for the current page. Keep the original link private, including in calendars and chats.

Legacy groups have a null reveal mode. Those created before December 31, 2026 at 12:30 UTC unlock at that instant. Later legacy groups keep manual host reveal. Neither is subject to age-based deletion.

New groups default to `revealMode: "all_voted"`. The final distinct roster submission unlocks the group in the voting transaction, including ballots with skipped questions. With `revealMode: "scheduled"`, supply a future `revealAt` as a UTC ISO string ending in Z. The API checks server time even if nobody is online at the deadline. Clients display the instant locally. Waiting rooms recheck at the deadline and on resume. Each .ics uses a stable group UID. Calendar apps control alerts. New all-voted groups expire 30 days after creation. New scheduled groups expire 30 days after the selected instant.

### Upgrading an existing database

1. Verify a backup and pause the old cleanup job before rollout. Its original handler deletes legacy groups after 30 days.
2. Review and run [db/reveal-settings.sql](db/reveal-settings.sql) on the existing database. Both columns must be nullable with no defaults. The main schema includes the fields for fresh installs.
3. Release the updated API and client together. Verify a published link read-only, check both new modes on an isolated preview and resume cleanup only on the updated API.
4. To roll back the controls, keep the compatible reader, voting guard and cleanup code deployed. Revert the creation UI and, if necessary, pause new group creation. Keep the columns and data intact. Restoring the original API could hide published results, permit early manual unlocks and resume legacy deletion.

Apply `db/schema.sql` before deploying. Return metrics start at migration. The local ADMIN report counts unique browser/group pairs and separate personal views including reopens. The estimated return rate divides distinct completed roster entries whose profile was opened by all completed entries in retained revealed groups. Name selection is unverified. Group-specific deduplication records expire with groups, and hashed returning browser identifiers expire after 30 days. Only counters persist. Reminder clicks and initiated downloads do not confirm a save or delivery.

After building, run `npm run test:browser -- --returns` or append `--webkit` for the focused return tests. The suite injects a simulated server clock into the loopback test app, uses disposable PostgreSQL schemas and never changes the production clock.

## Check a release

- Run `npm test` against the local database. Tests create and drop a unique schema. Use a local database role that can create schemas.
- Run `npm run build`, then `npx playwright install chromium webkit`. Run `npm run test:browser` and `npm run test:browser -- --webkit` sequentially. The tests serve the built files with an isolated database schema and clock. Screenshots and downloaded PNGs go to `qa/`.
- Check the shared link on physical phones after creating a preview deployment. Verify native file sharing, downloads in embedded browsers, link previews, exact host access, and the scheduled cleanup job.

## Deploy with Neon and Vercel

1. Create a Neon PostgreSQL database. Apply [db/schema.sql](db/schema.sql) to the target branch once using the SQL editor or run `npm run migrate` with the target connection string. Use a separate database branch for preview environments.
2. Import this directory as a Vite project on Vercel. The build runs `npm run build` and outputs `dist`. The serverless Express entry point is [api/index.js](api/index.js). Keep the API rewrite and daily cleanup schedule from [vercel.json](vercel.json).
3. Set server-only `DATABASE_URL` to the pooled Neon URL with TLS and `CRON_SECRET` to a long random secret. For branded social previews, set `PUBLIC_ORIGIN` to the final HTTPS origin before building. Use the appropriate database for each environment. Keep credentials out of client variables and source control.
4. Verify a preview against its own database before publishing. Confirm the counters increase from real activity, a second browser can join, and attempts to reveal a scheduled group fail. After publication, check the first authenticated production cron run at 01:15 UTC. Only expired groups with a configured reveal mode are removed. A self-hosted deployment needs a daily authenticated GET to `/api/cleanup` with the bearer secret.

The live count estimates active browser IDs seen in 90 seconds. Separate devices can count twice. Platform totals survive group deletion. Confirm the selected database backup retention and hosting costs before launch. No signup is required. Anyone holding the shared link can select an unused name.
