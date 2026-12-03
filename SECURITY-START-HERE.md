# LeadGen security patch — installation and limitations

Source: `sim2.0.zip` (November 30, 2026). Patches prepared December 1, 2026.

**These files were changed offline. They have NOT been tested against your live Neon, Google, Gemini, or Apify accounts.**
This package is **not a production security certification**. Do not publish the project until the release blockers at the end are resolved.

## Changes included

- Google OAuth automatic email account linking disabled. Email lookups normalized for case collisions. Fresh disabled-user checks; admin email has no built-in fallback.
- New password registrations disabled by default because no verified-email delivery/confirmation system exists in the supplied source. Existing password sign-in is preserved, subject to database-backed throttling. Sign-up UI shows Google signup only. **This is an intentional product behavior change.** To restore password signup, first implement secure email verification, rate limits and account recovery.
- Favorites GET and POST validate that the requested business belongs to the current authenticated organization. A user cannot favorite a foreign business ID and later retrieve its details.
- Per-user and global shared rate limits on login, scraping, Gemini search, chatbot and actions; new organizations capped at 5 Google registrations/day and paid scraping capped at 8 starts/day globally (portfolio budget guard). A new `SecurityRateEvent` table is required.
- Strict origin and JSON size checks on custom mutating API routes (not the built-in Auth.js handlers).
- CSV spreadsheet-formula injection protection, bounded filters, safe external website and image URLs.
- New provider stable place identity `(organizationId, source, sourcePlaceId)` prevents duplicate insertion for *new* Apify results that include a place ID; existing records lack these IDs.
- Security response headers, hidden provider error strings, per-request user status verification, and an authenticated housekeeping endpoint for security event/old-chat retention.
- Security smoke tests and a PowerShell dependency-upgrade helper.

## Installation: Windows / VS Code (use test database first)

1. **BACK UP** your entire current project. Use your Neon `leadgen-chatbot-test` branch or create another test branch, and preserve its connection string privately.
2. Stop Next.js using `Ctrl+C`. Extract this ZIP. **Copy the `app`, `components`, `lib`, `prisma`, `scripts` and `tests` folders and the `auth.ts`, `next.config.ts`, `.env.example` files into your project**; merge folders and replace matching files. Never delete entire project folders.
3. **Do not copy a `.env` file from any ZIP.** Your existing local `.env` remains private and unchanged. Set a personal `ADMIN_EMAIL` in `.env` (necessary to use the admin dashboard after removing the hard-coded admin identity). Do not share its value publicly.
4. Run in the VS Code terminal, one line at a time:

   ```powershell
   npx prisma validate
   npx prisma migrate status
   ```

   Check that the DB hostname corresponds to your *test* branch and `20261201000000_security_rate_events` is pending. Back up your test branch before applying.

5. With the test database selected:

   ```powershell
   npx prisma migrate deploy
   npx prisma generate
   npx tsc --noEmit
   node --test tests/security-hardening.test.cjs
   npm run build
   ```

   Stop if any command errors. In particular, login and paid routes require the new table; **do not test with an unmigrated database**.

6. Start `npm run dev`. Verify Google sign-up/sign-in, legacy password sign-in, favorites, CSV exports, chatbot and scrape proposals. **Do not start a paid scrape until read-only tests pass.**
7. Only after this works, run `.\scripts\upgrade-security-dependencies.ps1` (requires npm registry/internet) to install patched Next.js, regenerate the lockfile and run audit/build. Do **not** rely on `16.2.10` in production. Review `npm audit` output, including transitive dependencies.

## Required test accounts and regressions

- Two users in *different organizations*, A and B, with at least one business in each. As A, submit B's business ID to the favorites route: expect 404; A's favorites GET must never show B's business. A's own favorite should still toggle on/off.
- Google: log in with a **new controlled Google account**. Verify its workspace is created. Verify a pre-existing email/password-only account with the same email is **NOT** linked automatically (shows account-linking error instead of takeover).
- Existing password login still works for your genuine user, but after 8 failed attempts per email in 15 minutes credentials are denied temporarily.
- Browser export: business name `=1+2`, `+cmd`, or `@SUM(1)` should export as literal spreadsheet text, not an executable formula.
- Business with `javascript:...` as its website/image URL must not produce clickable executable links or load unsafe image URLs.
- Cross-origin JSON requests to `/api/favorites`, `/api/scrape`, `/api/chat` must be rejected. Same-origin browser operations must work.
- Race test in a staging DB: simultaneous confirmations must not create two paid jobs; scrape limits remain 1–10 and organization quota remains enforced.
- Test reduced privileges (disabled user, non-admin user, expired session) on every API route, particularly admin endpoints and chat history.
- Test phone/homepage and Google OAuth after the framework update; confirm all API changes still work.

## Newly required/optional settings

- `AUTH_SECRET`: required for both Auth.js and hashed rate identifiers. Rotating it will invalidate sessions.
- `ADMIN_EMAIL`: **must be set explicitly** for admin access; never use a hard-coded address.
- `APP_ORIGIN`: for production, set to exact HTTPS site origin such as `https://leadgen.example.com`; omit it in LAN development if accessing via multiple local IPs.
- `CRON_SECRET`: required for `GET /api/cron/security-maintenance`, with `Authorization: Bearer <secret>`. Schedule the endpoint daily through a trusted platform job. It deletes rate events older than 48h, expired proposals older than 30d and conversations idle over 90d. **Not automatically scheduled** by this ZIP.
- Keep `DATABASE_URL`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `GEMINI_API_KEY`, and `APIFY_API_TOKEN` server-side only. Do not add `NEXT_PUBLIC_` prefixes.

## Mandatory manual security work / release blockers

1. **Rotate every real credential included in the previously uploaded `sim2.0.zip`**: Neon password / URL, Auth.js secret, Google OAuth secret, Gemini API key and Apify token. The ZIP shared credentials in plaintext; a code patch cannot make old values secret again. Review provider access logs if available.
2. **Update the vulnerable Next.js 16.2.10 package**. This ZIP intentionally does not include a manually fabricated `package-lock.json` because registry access was unavailable. Run the upgrade script and re-test; do not deploy with old pinned dependencies.
3. **Redesign the in-process scraper worker before public deployment.** `lib/scrape/start-scrape.ts` still launches `void runMockScrapeJob()` in the request process. This is not durable on serverless hosting. Use Apify asynchronous `actor.start()`, persist run IDs, reconcile completed/failed runs via authenticated webhooks or scheduled polling, handle reservations exactly once, and test process interruption. Do not treat global rate limits as a substitute for a durable queue. Configure an Apify platform spend ceiling.
4. **Add real email verification before restoring password sign-up.** Until then new accounts use verified Google only. Existing legacy password accounts need ownership review / a controlled migration strategy.
5. **Run complete typecheck, a production build, npm audit, authorization negative tests, and a controlled OWASP ZAP scan of staging.** This package only passed offline syntax/unit/static checks. No live penetration test, database migration or API call was performed here.
6. **Review backups, storage permissions, hosting IAM, provider logs, HTTPS/TLS, incident recovery and data retention notice.** These cannot be verified from the ZIP alone.

## What passed in the offline patch workspace

- 75 TypeScript/TSX source files parsed/transpiled with no syntax errors.
- 9 focused Node tests passed (`tests/security-hardening.test.cjs`).
- Source-level review confirmed that no original `.env` is included in the distributed patch.

Not yet executed: `npx tsc --noEmit`, `npm run build`, `npx prisma validate` / deploy against a real database, Auth.js E2E, Apify E2E, npm registry audit or staging pen-test.
