# LeadGen SaaS — B2B Lead Generation & Data Enrichment Platform

A full-stack B2B lead generation platform: Next.js App Router frontend, Prisma/PostgreSQL backend, Auth.js credentials login, and a mock scraping engine that simulates enrichment jobs.

## Stack

- **Frontend:** Next.js 16 (App Router), TypeScript, Tailwind CSS v4, shadcn/ui (hand-installed components)
- **Data table:** TanStack Table v8 with IntersectionObserver-based infinite scroll
- **Backend:** Next.js API routes, background-promise job processing (see note below on BullMQ)
- **Database:** PostgreSQL via Prisma ORM
- **Auth:** Auth.js (NextAuth v5) — Credentials provider, Prisma Adapter, bcrypt password hashing

## Required first step: generate the Prisma Client

This project was built in a sandboxed environment whose network allowlist doesn't include `binaries.prisma.sh`, so the Prisma Client could not be generated there. You must run this locally before anything else will type-check or run:

```bash
npm install
npx prisma generate
```

Once that succeeds, the Prisma-related TypeScript errors you'd otherwise see (in `lib/prisma.ts`, `app/api/*` routes referencing `PrismaClient`/`Prisma` namespace) disappear immediately — they aren't code bugs, just the natural state before generation.

## Setup

1. Install dependencies
   ```bash
   npm install
   ```

2. Set up PostgreSQL (local or hosted: Supabase, Neon, Railway, etc.) and update `.env`:
   ```
   DATABASE_URL="postgresql://user:password@localhost:5432/leadgen_saas?schema=public"
   AUTH_SECRET="generate with: openssl rand -base64 32"
   NEXTAUTH_URL="http://localhost:3000"
   ```

3. Generate the Prisma Client and run migrations
   ```bash
   npx prisma generate
   npx prisma migrate dev --name init
   ```

4. Run the dev server
   ```bash
   npm run dev
   ```

5. Visit `http://localhost:3000` — you'll be redirected to `/register` to create your first account (this also creates your `Organization` automatically).

## How the mock scraping engine works

`POST /api/scrape` accepts `{ location, keyword }`, creates a `ScrapeJob` row (`status: PENDING`), then fires `runMockScrapeJob()` without awaiting it — a fire-and-forget background-promise pattern, per the brief's "BullMQ or standard background promises if Redis is unavailable" instruction.

`runMockScrapeJob` (in `lib/mock-scraper.ts`):
1. Sets the job to `RUNNING`
2. Sleeps ~10 seconds to simulate scraping latency
3. Generates 5 synthetic `Business` records (with one `EnrichedContact` each) using local name/address generators — no real external API is called
4. Persists everything in a single `$transaction`, then marks the job `COMPLETED`

The frontend (`NewScrapeForm`) polls `GET /api/scrape/:jobId` every 1.5s until the job completes, then tells the dashboard to refresh the lead table.

### Swapping in real BullMQ later

The fire-and-forget call site is isolated in `app/api/scrape/route.ts` (search for `void runMockScrapeJob(job.id)`). To move to a real queue:
1. Stand up Redis and a BullMQ `Queue` + `Worker`.
2. Replace that line with `await scrapeQueue.add("scrape", { jobId: job.id })`.
3. Move the body of `runMockScrapeJob` into the BullMQ worker's processor function.

### Serverless deployment note

Fire-and-forget promises that outlive the HTTP response can be killed by serverless platforms (e.g. Vercel) once the response is sent. This works fine with `next start` / a long-running Node process. If you deploy to a serverless target, move to a real queue rather than relying on the background promise.

## Project structure

```
app/
  api/
    auth/
      [...nextauth]/route.ts   # Auth.js route handler
      register/route.ts        # Signup: creates User + Organization
    businesses/route.ts        # Paginated, filterable lead list
    scrape/
      route.ts                 # POST — kicks off a mock scrape job
      [jobId]/route.ts         # GET — poll job status
  dashboard/
    layout.tsx                 # Auth-guarded shell + header
    page.tsx                   # Composes the three zones
    components/
      filter-sidebar.tsx       # Zone 1 — rating slider, niche toggles
      business-table.tsx       # Zone 2 — TanStack Table, infinite scroll
      business-drawer.tsx      # Zone 3 — Sheet/drawer with lead detail
      new-scrape-form.tsx      # Triggers + polls a scrape job
  login/page.tsx
  register/page.tsx
auth.ts                        # Auth.js v5 config
proxy.ts                       # Route protection (Next.js 16's proxy convention)
lib/
  prisma.ts                    # Prisma Client singleton
  mock-scraper.ts              # The mock scraping engine
  types.ts                     # Shared frontend DTOs
  utils.ts                     # shadcn's cn() helper
prisma/schema.prisma           # Full data model
components/ui/                 # Hand-installed shadcn/ui primitives
```

## Notes on choices made while building

- shadcn/ui components were hand-written, not pulled via the CLI — `ui.shadcn.com` wasn't reachable from the build sandbox. The output is code-identical to what the CLI generates.
- `middleware.ts` -> `proxy.ts`: Next.js 16 deprecated the `middleware` file convention in favor of `proxy` (nodejs runtime only, no Edge). This project uses the new convention.
- Auth.js v5 (`next-auth@beta`) was used since the brief referenced "NextAuth.js (Auth.js)" — v5's API (`auth()`, `handlers`, `signIn`/`signOut` from a central `auth.ts`) differs from v4; this is intentional, not a mismatch.
- JWT session strategy is required for the Credentials provider under Auth.js v5 (no DB-backed session row is created for credentials logins).
