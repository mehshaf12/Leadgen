# LeadGen — targeted recovery

This is **not** a cumulative replacement ZIP. It restores the Git parent of the failed `Raise LeadGen operational limits` commit, then stages a narrow patch. It checks the parent source hashes, expected changed paths and the patch payload before doing anything. It stops if the source or history differs. It never commits, pushes, changes credentials, runs migrations, resets Git history or calls a provider. The deployment currently active in Vercel must match the printed parent; compare its Git commit on the deployment details page. Optionally pass that commit SHA as the second argument to the installer to enforce the match before any changes.

## Apply (PowerShell)

1. Do not apply any earlier rate-limit or database-fix ZIPs. Keep the currently rolled-back Vercel deployment active. In the repository root, check `git status` and `git log -1 --oneline`. The failed commit must be HEAD, and tracked files must be clean. If either check fails, do not bypass the guard; inspect the output first. Untracked files are not staged by the installer.
2. Extract this ZIP into the project root. It creates only a `leadgen-recovery` folder. Run:

```powershell
node leadgen-recovery/apply.cjs
```

If the exact Vercel rollback SHA is available, use `node leadgen-recovery/apply.cjs <rollback-commit-SHA>` instead (replace the placeholder, don't type the brackets). The installer reverses the failed commit locally with `git revert --no-commit` and stages the five patch files. It prints both SHAs and the final diff paths. If it reports `RECOVERY STOPPED`, do not push. If a revert failed partway through, inspect `git status` before any other operation.

3. Verify:

```powershell
npx tsc --noEmit
node --test tests/scrape-recovery.test.cjs tests/security-hardening.test.cjs tests/production-mobile-chat.test.cjs
npm run build
git diff --cached --stat
```

A larger staged diff relative to the failed HEAD is expected: it undoes that release. Relative to its parent, only the five specified paths may differ. The previously applied authentication and animation behavior is restored to the rolled-back version. If those features first appeared in the failed commit, they are intentionally deferred, not reinstalled by this patch.

4. **Before pushing**, use `npm run dev` and open localhost. Sign in to a test account. Verify the correct database and provider are configured and that the account has lead credits. Run one manual search with a small valid result target (the original manual flow can request up to 10) and check that it completes; also test one AI confirmation with a small count if you have credits. These live tests consume provider usage and may save real leads. Do not run repeated searches if a failure occurs. If it fails, inspect the new safe diagnostics. The test does not use or require a new database migration. Stop the server with Ctrl+C.
5. If the checks and live test pass:

```powershell
git commit -m "Restore stable scraping and raise rate thresholds"
git push origin main
```

Do not run `git add .`. All intended changes are already staged. The untracked `leadgen-recovery` installer folder is not part of the commit; it can be removed after the recovery commit succeeds.

6. Vercel: after the new commit has a Ready deployment, open the project overview > Undo Rollback and select the deployment for `Restore stable scraping and raise rate thresholds`. Do not promote the failed `Raise LeadGen operational limits` build. This re-enables normal production assignment. Test one scrape on tryleadgen.app and inspect logs if needed. If it fails, keep or restore the known earlier deployment; the actual original 503 cause was not proven by logs.

## Changes relative to the working parent

- 6 → 30 searches per workspace per minute; 20 → 100 per workspace per rolling 24 hours; 8 → 300 platform-wide per rolling 24 hours. If the earlier 100-cap patch was present, the final target is still 300.
- Old counter keys, windows, database transaction, 10-lead maximum, two active jobs, 50-lead default allowance and authorization are retained.
- No `SCRAPE_GLOBAL_DAILY_LIMIT` runtime parsing: the old override is intentionally ignored. No new variables required.
- Existing 429 error code retained, with clear scope-specific messages. Safe logging of known Prisma/SQL classifications, not raw error strings or credentials.
- No changes to schema, SQL migrations, worker, provider input, AI parser, UI or auth relative to the selected parent. Other broad limit increases from the failed commit are undone.
- Maximum theoretical requested lead slots across the platform: 3,000/day, not a guarantee of results or an enforced dollar budget. Check Apify spending.

## Verification and limits

30 selected regression tests passed in an isolated reconstruction using simulated database/provider calls. The installer was also tested against recreated Git histories and verifies that the final diff relative to the parent contains only the five patch files. The regression suite models the original SQL reservation constraint; no native PostgreSQL/Neon or live Apify operation was executed here. Full production build and real production compatibility require the checks above. The rollout regression is established by the user's rollback test, but the specific underlying exception remains unconfirmed because the old logging omitted the error. No promise of zero future failures: provider quotas, stale jobs, database availability, and remaining lead credits can still block searches.
