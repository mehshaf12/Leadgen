# Install the Phase 5 update

The application files in LeadGen-Phase5.zip use paths relative to D:\leadgen-saas\leadgen-saas. The migration is a separate operator action. Allow a maintenance window for the switch between workers.

## 1. Check the replacement files

Open PowerShell in the project root. Extract into a fresh temporary directory first. Substitute the actual ZIP path below. This preview also works on the checkout where the update was prepared. It accepts already-installed files, checks the original hash before replacing existing files, and stops on collisions with local edits.

```powershell
$zip = 'D:\leadgen-saas\leadgen-saas\LeadGen-Phase5.zip'
$stage = Join-Path $env:TEMP ('leadgen-phase5-' + [guid]::NewGuid())
Expand-Archive -LiteralPath $zip -DestinationPath $stage
$manifest = Get-Content -LiteralPath (Join-Path $stage 'manifest.json') -Raw | ConvertFrom-Json
foreach ($entry in $manifest.files) {
  $incoming = Join-Path $stage $entry.path
  if ((Get-FileHash -LiteralPath $incoming).Hash -ne $entry.after) { throw "Package mismatch at $incoming" }
  if (Test-Path -LiteralPath $entry.path) {
    $current = (Get-FileHash -LiteralPath $entry.path).Hash
    if ($current -ne $entry.before -and $current -ne $entry.after) { throw "Local change at $($entry.path)" }
  } elseif ($entry.before) { throw "Missing baseline file at $($entry.path)" }
}
if (Test-Path -LiteralPath manifest.json) {
  if ((Get-FileHash -LiteralPath manifest.json).Hash -ne (Get-FileHash -LiteralPath (Join-Path $stage manifest.json)).Hash) { throw 'Back up and review the existing manifest.json first.' }
}
```

Resolve any reported difference before proceeding. Back up the project and record which manifest paths already exist. Copy the verified entries and manifest, or extract the verified ZIP directly into the project root.

```powershell
foreach ($entry in $manifest.files) {
  $target = Join-Path (Get-Location) $entry.path
  [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target)) | Out-Null
  Copy-Item -LiteralPath (Join-Path $stage $entry.path) -Destination $target -Force
}
Copy-Item -LiteralPath (Join-Path $stage manifest.json) -Destination manifest.json -Force
```

## 2. Run the local release gate

Use the project's locked dependencies. On a clean checkout run `npm ci`. Set the bin directory of an installed PostgreSQL distribution containing initdb, postgres and pg_ctl. The gate creates password-protected disposable loopback clusters. It substitutes a dummy connection for validation/build and uses mocked or disabled paid providers.

```powershell
$env:PHASE5_PG_BIN = 'C:\Program Files\PostgreSQL\17\bin'
node scripts/phase5-gate.cjs
if ($LASTEXITCODE -ne 0) { throw 'Phase 5 gate failed' }
```

For the smaller isolated suite, generate Prisma Client and run `node --test tests/*.test.cjs` without PHASE5_PG_BIN. It uses embedded PGlite for the lifecycle scenario. The full gate exercises separate PostgreSQL connections.

## 3. Rehearse and apply the migration

1. Rehearse with a restorable database clone. Review the SQL in prisma/migrations/20261203000000_durable_scrapes/migration.sql. Check migration history with `npx --no-install prisma migrate status`. Resolve any previously failed migration or unexpected pending migration before continuing.
2. Pause new manual and chat scrape admissions across all instances. Let old workers finish. Stop all old application instances and scheduled writers. Take a database snapshot and confirm its restore procedure before changing the target database. Capture a matching application backup.
3. Run these read-only preflight queries on the intended target. Active legacy rows need operator reconciliation using provider history, business records and quota history. A legacy RUNNING row alone cannot establish how much was reserved. Keep traffic paused if the evidence is incomplete. Also reconcile any independently known historical counter discrepancies.
   
   ```sql
   SELECT id, status, "organizationId", "requestedCount", "startedAt"
   FROM "ScrapeJob" WHERE status IN ('PENDING','RUNNING');
   SELECT id FROM "ScrapeJob" WHERE "requestedCount" NOT BETWEEN 1 AND 10;
   SELECT id FROM "Organization" WHERE "leadsGenerated" < 0 OR "leadLimit" < 0;
   ```

4. With an explicitly verified target connection and a backup, run `npx --no-install prisma migrate deploy`. The migration locks job and organization writes, refuses active legacy jobs and validates the counters in one transaction. It preserves historical rows. If the guard rejects the migration, reconcile the data and review Prisma's failed migration record before marking that rolled-back attempt resolved and retrying. Avoid schema push or database reset.
5. Generate the matching client with `npx --no-install prisma generate`, build with `npm run build`, and bring up the new release while admissions remain paused. Test health, session access and scheduler authentication. Reopen admissions after the scheduler has successfully invoked recovery. Use a foundation that supports Node.js route handlers and their configured execution timeouts.

## 4. Schedule recovery and monitor it

Create a random CRON_SECRET of at least 32 characters in the application secret store. Give the scheduler the same value through its secret store. Call these HTTPS endpoints using GET with the Authorization header set to `Bearer <secret>`. Keep the token out of URLs, logs and source control. A missing or incorrect credential receives 404. Overlapping recovery invocations are safe.

| Endpoint | Frequency | Expected result |
| --- | --- | --- |
| /api/cron/reconcile-scrapes | Every minute | 200 with the number of due jobs selected, up to four. Selection can overlap another worker. |
| /api/cron/security-maintenance | Daily | 200 with aggregate retention counts. |
| /api/health | Every minute | 200 when the queue database is reachable and no active job is more than five minutes overdue. Otherwise 503. |

Use a scheduler that supports one-minute intervals and a request timeout of at least 120 seconds. Alert on missed invocations, repeated non-200 responses, sustained overdue work, and the redacted ambiguous-start log event. The health endpoint measures queue readiness. Monitor scheduler delivery independently even during idle periods. Run the daily retention task only against the intended environment, as it deletes expired history according to the existing retention windows.

The worker records start intent before the provider POST and immediately persists a returned run ID. Recovery polls an existing run. After a two-minute lease expires, a start intent without an ID closes the job as failed and releases its lead reservation. An operator can correlate the job's intent time and search information with the provider console before advising the user to start a new search. The original paid-operation rate slot stays consumed. Known runs with persistent read failures age out after 24 hours. Set provider-account spend alerts according to your plan.

## Rollback

Before the migration, restore replaced files from the application backup and remove only new manifest entries. After the migration, pause admissions and stop all new workers and schedules first. The new reservation constraint requires the Phase 5 writer. Keep the matching application and database together.

If traffic has remained paused since the snapshot, restore the verified pre-migration snapshot and matching application release, regenerate the old Prisma client and rebuild. If any traffic has written data since the snapshot, preserve a current backup and reconcile those writes and paid runs before switching. Prefer a forward fix that retains those records. A blind database restore can lose leads, quota changes and provider-run evidence. Validate authentication, usage totals, completed jobs and migration history before reopening traffic.
