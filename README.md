# Dispatch — Email Job Scheduler

A production-shaped slice of an email dispatch system: schedule emails via API,
persist them, queue them with BullMQ (no cron, anywhere), send via Ethereal
SMTP, and watch them move from *scheduled → sent* on a dashboard.

## Stack

| Layer      | Choice                                            |
|------------|----------------------------------------------------|
| Backend    | Express + TypeScript                               |
| Queue      | BullMQ (Redis-backed delayed jobs)                  |
| Database   | PostgreSQL via Prisma                               |
| SMTP       | Ethereal Email (nodemailer)                         |
| Frontend   | React + Vite + TypeScript + Tailwind CSS            |
| Auth       | Real Google OAuth 2.0 (authorization-code flow)     |
| Infra      | Docker Compose for Redis + Postgres                 |

## Project layout

```
email-scheduler/
  docker-compose.yml        # Redis + Postgres
  backend/
    prisma/schema.prisma    # Batch + EmailJob models
    src/
      index.ts              # Express API process
      workers/emailWorker.ts# separate BullMQ worker process
      queue/                # queue, connection, rate limiter
      mail/mailer.ts        # Ethereal transport
      routes/, controllers/ # HTTP layer
      middleware/auth.ts    # session JWT guard
  frontend/
    src/
      pages/Login.tsx, Dashboard.tsx
      components/Header, ComposeModal, EmailTable, EmptyState
      context/AuthContext.tsx
      api/client.ts
```

The **API server** and the **worker** are two separate processes on purpose —
that's how you'd actually run this in production (scale workers independently,
restart the API without dropping in-flight sends).

## Running it locally

### 1. Infra

```bash
docker compose up -d
```

### 2. Backend

```bash
cd backend
cp .env.example .env      # fill in GOOGLE_CLIENT_ID/SECRET (see below)
npm install
npm run prisma:migrate    # creates the Batch/EmailJob tables
npm run dev                # API on :4000

# in a second terminal
npm run worker             # BullMQ worker process
```

Ethereal credentials are optional — if you leave `ETHEREAL_USER`/`ETHEREAL_PASS`
blank, the mailer mints a fresh disposable Ethereal test inbox on first boot
and logs nothing sensitive (Ethereal never delivers real mail; every "send"
gets a preview link, which the dashboard surfaces next to each sent row).

### 3. Google OAuth setup

1. Go to the [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth client ID** (type: Web application).
3. Authorized redirect URI: `http://localhost:4000/api/auth/google/callback`
4. Authorized JavaScript origin: `http://localhost:5173`
5. Drop the client ID/secret into `backend/.env`.

### 4. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev                # http://localhost:5173
```

Open `http://localhost:5173`, sign in with Google, and you're on the dashboard.

## How the hard requirements are met

**No cron, anywhere.** Every send is a BullMQ *delayed job* (`queue.add(data, { delay })`).
BullMQ stores delayed jobs in a Redis sorted set keyed by their due timestamp;
a `Worker` blocks on that set rather than polling on a fixed interval, so
there's no crontab, no `node-cron`, and no polling loop in this codebase.

**Survives restarts, no duplicate/re-sent emails.**
- Redis is the source of truth for *when* a job fires, and Redis is configured
  with AOF persistence (`docker-compose.yml`), so delayed jobs survive a
  Redis restart, not just an API restart.
- Every job is added with `jobId: emailJob.id` (see `queue/emailQueue.ts`).
  BullMQ treats `add()` with a jobId that already exists as a no-op, so
  re-running the scheduling code (crash-and-retry, duplicate HTTP request)
  can never create a second job for the same recipient row.
- The worker also checks the Postgres row's status before sending
  (`emailWorker.ts`): if it's already `SENT`, the job is a no-op. This covers
  the edge case where a send succeeded but the process died before BullMQ
  recorded the job as complete.

**Worker concurrency.** `Worker(..., { concurrency: WORKER_CONCURRENCY })` —
configurable via env, defaults to 5. Each job only touches its own DB row, so
parallel execution is safe by construction (no shared mutable state between
jobs other than the Redis-backed rate limiter, which is atomic — see below).

**Minimum delay between sends.** Enforced with BullMQ's built-in queue
limiter: `limiter: { max: 1, duration: DEFAULT_MIN_DELAY_MS }` on the worker.
This is a *global* floor across all workers/senders (documented trade-off in
`emailWorker.ts`) — the simplest way to guarantee "provider throttling" style
pacing without a second Redis structure. If you need a genuinely per-sender
delay instead of a global one, swap it for a Redis key
`lastSent:{senderEmail}` checked the same way the hourly counter is (see
`rateLimiter.ts` for the pattern).

**Emails-per-hour rate limit, safe across processes.** `queue/rateLimiter.ts`
keeps one Redis key per `(senderEmail, hour-window)`, incremented atomically
with `INCR`. Multiple worker processes hitting it concurrently never
double-count, because the increment itself is the check. The limit is
configurable per batch (set in the Compose form) and defaults to
`DEFAULT_MAX_EMAILS_PER_HOUR` from env — never hardcoded.

When a sender is over their hourly cap, the job **is not dropped or failed**:
the worker catches a `RateLimitedError`, marks the row `RATE_LIMITED`, and
calls `job.changeDelay()` to push it to the start of the next hour window,
preserving its place in the queue rather than requeuing from scratch. This
doesn't consume one of the job's retry `attempts`, so it's indistinguishable
from a normal delayed job to BullMQ's retry/backoff machinery.

**Idempotency, restated.** Combination of (a) BullMQ jobId = DB row id, and
(b) a DB status check before sending. Two independent guards because BullMQ
guarantees "don't queue twice," while the DB check guarantees "don't send
twice" even if a job is somehow processed more than once (e.g. a `Worker`
crash mid-job before it acks).

## Design notes

- **Batches vs rows.** One "Compose" submission creates a `Batch` row plus
  one `EmailJob` row per recipient. Batches carry the shared config (subject,
  sender, hourly limit); individual rows carry per-recipient status so the
  dashboard can show partial progress within a batch.
- **Staggering.** Recipients in a batch are given `scheduledFor = startTime + i * delayMs`
  up front, so the "Scheduled emails" table shows a sensible order immediately.
  The worker's rate limiter is the actual enforcement point at send time —
  the stagger is a good-faith initial schedule, not a guarantee.
- **CSV parsing** (`utils/csvParser.ts`) accepts either a raw list of
  addresses (one per line) or a multi-column CSV (e.g. `name,email`) and
  extracts anything that looks like a valid address, deduped.

## What's out of scope / next steps

- Per-sender SMTP credentials (currently all sends share one Ethereal
  transporter; `mail/mailer.ts` is structured so a per-`senderEmail`
  transporter cache is a small addition).
- A sliding/rolling hourly window instead of fixed clock-hour buckets
  (trade-off explained in `rateLimiter.ts`).
- Horizontal scaling docs for running N worker containers (the code already
  supports it — BullMQ + the Redis-backed rate limiter are safe for that —
  this just isn't wired into `docker-compose.yml` yet).
