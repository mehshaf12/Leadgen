# Security remediation status — source audit SEC-01 ... SEC-16

| ID | Status after patch | Notes |
|---|---|---|
| SEC-01 | **Mitigated in code; account migration pending** | Dangerous OAuth auto-linking disabled; new password signups paused until verified email flow. Legacy accounts must be reviewed. |
| SEC-02 | **Fixed in source; negative E2E test pending** | Favorites GET/POST scoping verified against session user + organization. |
| SEC-03 | **Manual P0 action still required** | Prior ZIP contained active secrets; user must rotate credentials and remove all shared copies. |
| SEC-04 | **Manual P1 action still required** | Upgrade script included; Next.js/package-lock unchanged until authenticated npm registry install/test. |
| SEC-05 | **Mitigated in code; provider/WAF test pending** | Google-only new signup, distributed login throttle + global new-account budget; account email verification needed for restoring credentials signup. |
| SEC-06 | **Fixed in source; migration/load test pending** | Shared DB-backed per-user/org/global limits for costly API operations. |
| SEC-07 | **Fixed in source; spreadsheet E2E pending** | Spreadsheet-formula-safe CSV encoding. |
| SEC-08 | **OPEN P1: deployment blocker** | Existing in-process scrape worker is not durable. No risky, untested job-runner redesign applied. |
| SEC-09 | **Fixed in source; UI check pending** | HTTP(S) URLs only for business website/image; re-check on rendering. |
| SEC-10 | **Partly fixed, browser QA pending** | HSTS, framing and sniffing headers, partial compatible CSP; no strict script-src CSP yet. |
| SEC-11 | **Fixed in source; auth regression pending** | No 30-second cache, fail closed on database status failure, fresh admin validation. |
| SEC-12 | **Fixed in source** | Provider failure messages masked in both scrape status response and new scraper failure records. |
| SEC-13 | **Mitigated for new IDs; backfill pending** | Provider place ID uniqueness index; existing leads lack IDs and still may contain duplicates. |
| SEC-14 | **Partly fixed, schedule/policy pending** | Maintenance endpoint with 48h rate-event, 30d expired proposal, 90d idle conversation retention. Needs CRON_SECRET & schedule. |
| SEC-15 | **Fixed in source; cross-origin staging test pending** | Same-origin and JSON checks added to custom write routes. |
| SEC-16 | **Improved in source** | Strict request-size/JSON validation and bounded filters; export remains capped to 5k records and needs capacity monitoring. |

**Do NOT declare the app production-ready until all open release blockers and verification tests pass.**
