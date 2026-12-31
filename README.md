# LeadGen — AI-Powered Business Discovery

[Try LeadGen for free](https://tryleadgen.app/) · [How to find businesses without websites](https://tryleadgen.app/find-businesses-without-websites)

**Discover businesses. Find opportunities. Turn data into actionable leads.**

LeadGen is a full-stack, AI-powered B2B lead generation and business discovery platform that combines conversational artificial intelligence, automated data collection, intelligent filtering, and centralized lead management into a unified workspace.

Built for agencies, freelancers, sales teams, and businesses looking to streamline their prospecting workflows.

---

## Free tools for freelancers

You can use both tools without creating an account.

- [Lead tracking spreadsheet for Excel and Google Sheets](https://tryleadgen.app/lead-tracking-spreadsheet) — Download a blank CSV or a worked example. The first 14 columns match a LeadGen export. Use the extra columns to track who owns the next action and when it’s due.
- [Web design outreach templates](https://tryleadgen.app/web-design-outreach-templates) — Choose an email or DM, adapt the wording to a mobile layout issue, a missing booking link or a site you couldn’t find, then copy the draft. Nothing is sent automatically.

For a walkthrough, see [how to find web design clients](https://tryleadgen.app/how-to-find-web-design-clients). It shows how to check a venue’s mobile booking experience before offering a redesign.

## Overview

Traditional lead generation often involves repetitive searches, manual data collection, and scattered spreadsheets.

LeadGen simplifies this process by enabling users to discover businesses, manage prospects, and interact with their lead database through natural language.

The platform combines a conversational AI assistant with a structured scraping engine, persistent job management, and an interactive analytics dashboard.

## Key Features

### Conversational AI Agent

- Natural-language business discovery
- Context-aware conversations and follow-up requests
- Persistent conversation history
- Intelligent intent recognition and tool execution
- Business category and location interpretation
- Explicit approval before initiating scraping operations

### Automated Business Discovery

- Google Maps data collection through Apify
- Location and industry-based searches
- Business contact information, where available
- Website, rating, and review information
- Scraping job status tracking
- Persistent job recovery and quota management

### Lead Management

- Centralized business database
- Advanced search and filtering
- Favorites and saved prospects
- Interactive business details
- CSV data export
- Efficient database pagination

### Analytics Dashboard

- Lead generation statistics
- Usage and allowance tracking
- Recent activity
- Business insights
- Interactive data visualization

### Administration

- User account management
- Platform usage monitoring
- Lead allowance management
- Account access controls

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS, shadcn/ui |
| Animation | Framer Motion, Three.js |
| Backend | Next.js API Routes |
| Database | PostgreSQL, Neon |
| ORM | Prisma |
| Authentication | Auth.js |
| Artificial Intelligence | Google Gemini |
| Data Collection | Apify |
| Testing | Node.js Test Runner |
| Version Control | Git, GitHub |

## System Architecture

```mermaid
flowchart TD
    U[User] --> F[Next.js Application]
    F --> A[Authentication and Authorization]
    A --> B[Backend API Layer]
    B --> C[Conversational AI Agent]
    C --> G[Google Gemini]
    C --> T[Validated Tool Execution]
    T --> D[(PostgreSQL)]
    T --> S[Scrape Approval]
    B --> D
    S --> J[Persistent Job Management]
    J --> P[Apify]
    P --> R[Result Processing]
    R --> D
    D --> L[Lead Management Dashboard]
    M[Scheduled Maintenance] --> J
```

## Security and Reliability

Security and operational reliability are incorporated into the application architecture.

- Organization-scoped data access
- Server-side authentication and authorization
- Database-backed rate limiting
- Scraping approval and quota enforcement
- Persistent job state management
- Worker concurrency protection
- Scraping recovery and reconciliation
- Input validation
- CSV injection protection
- Performance instrumentation
- Scheduled maintenance endpoints
- Application health checks

External AI and scraping operations are subject to provider availability, usage limits, and applicable costs.

## Project Structure

```text
Leadgen/
├── app/
│   ├── api/
│   ├── admin/
│   ├── dashboard/
│   ├── login/
│   └── register/
├── components/
│   ├── auth/
│   ├── chat/
│   ├── marketing/
│   └── ui/
├── lib/
│   ├── chat/
│   ├── scrape/
│   ├── security/
│   └── server/
├── prisma/
│   ├── migrations/
│   └── schema.prisma
├── public/
├── scripts/
├── tests/
└── types/
```

## Getting Started

### Prerequisites

- Node.js and npm
- PostgreSQL database
- Google Gemini API credentials
- Apify account and API credentials

### 1. Clone the repository

```bash
git clone https://github.com/mehshaf12/Leadgen.git
cd Leadgen
```

### 2. Configure environment variables

Create a local `.env` file using `.env.example` as a reference.

Provide your own database connection string, authentication secret, API credentials, and other required configuration.

Never commit real credentials to version control.

### 3. Install dependencies

```bash
npm ci
```

### 4. Initialize the database

For a dedicated development database:

```bash
npx prisma generate
npx prisma migrate deploy
```

Existing databases should be backed up and their migration status checked before applying migrations.

### 5. Start the application

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

## Testing and Verification

Generate application types and verify TypeScript:

```bash
npx next typegen
npx tsc --noEmit
```

Run the automated test suite in PowerShell:

```powershell
$tests = @(Get-ChildItem .\tests -Filter '*.test.cjs' | ForEach-Object FullName)
node --test @tests
```

Create a production build:

```bash
npm run build
```

The project includes regression tests for conversational intelligence, database pagination, security controls, performance instrumentation, and scraping job lifecycle management.

Database integration tests should only be executed against an isolated test database.

## Performance Engineering

LeadGen incorporates several performance-focused architectural decisions:

- Optimized database queries
- Reduced redundant database operations
- Efficient cursor-based pagination
- Deterministic handling of supported AI commands
- Reduced unnecessary AI provider calls
- Optimized scraping configuration
- Database-backed concurrency controls
- Structured performance measurements

Actual response times depend on database connectivity, provider latency, deployment infrastructure, and workload.

## Deployment

The application supports a Node.js production build:

```bash
npm run build
npm run start
```

Production deployment requires secure environment configuration, database migrations, HTTPS, provider credentials, scheduled scraping recovery, and security maintenance.

Additional operational instructions are available in the project documentation.

## Development Status

The core application, conversational AI agent, scraping infrastructure, performance optimizations, and production-readiness improvements have been implemented.

Production deployment and final live-environment verification are the next milestones.

## Responsible Usage

LeadGen is intended for legitimate business research and prospect discovery. Users are responsible for complying with applicable privacy laws, data protection requirements, and third-party service terms.

## Acknowledgements

Built using the technologies and developer ecosystems provided by Next.js, React, Prisma, Neon, Google Gemini, Apify, and the open-source community.

---

**LeadGen — From business discovery to actionable opportunities.**
