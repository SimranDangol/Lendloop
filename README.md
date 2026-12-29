# LendLoop — Neighborhood Tool-Lending Board

*Borrow what you need. Lend what you don't.*

![LendLoop dashboard showing a returned tool and successful automation activity](screenshots/lendloop-dashboard.png)

LendLoop is a full-stack neighborhood tool-lending application built with **Next.js (App Router)**, **TypeScript**, **Clerk**, **Convex**, and **n8n**. Neighbors list tools, request date-ranged borrows, approve/decline requests, mark returns, and receive automated notifications and daily overdue reminders backed by signed, idempotent webhooks.

---

## Architecture

```mermaid
flowchart LR
    U[Browser] --> NEXT["Next.js App Router + Clerk"]
    NEXT -->|"JWT (convex template)"| CONVEX["Convex Queries / Mutations"]
    CONVEX --> DB[(Convex Database)]
    CONVEX -->|"HMAC-SHA256 POST + Retries"| N8N_REQ["n8n: Request Notification"]
    N8N_DAY["n8n: Daily Overdue Reminders"] -->|"HMAC-SHA256 GET /api/overdue-loans"| HTTP["Convex HTTP Router"]
    N8N_DAY -->|"HMAC-SHA256 POST /api/reminders/record (idempotent)"| HTTP
    HTTP --> DB
    N8N_REQ -.->|On failure| ERR["n8n: Error Handler Workflow"]
    N8N_DAY -.->|On failure| ERR
```

---

## Features & Role-Based Access Control

All RBAC checks are enforced **inside Convex backend functions** (`convex/lib/auth.ts`), never solely in the UI:

| Role | Capabilities |
|---|---|
| **Public (signed out)** | Read-only preview of available tools (`name` and `category` only — no owner PII). |
| **`user`** | Create, edit (**owner only**), and delete **only their own** listings; request to borrow others' tools; approve/decline requests **only on their own** tools; mark loans returned where they are owner or borrower. |
| **`admin`** | All `user` capabilities plus: remove any listing (unless actively loaned out), view all loans & automation history, and toggle the **Trusted Lender** badge on any user. |

Additional safeguards:
- Client-supplied roles are never trusted; new accounts default to `user` unless their **verified** email (`identity.emailVerified === true`) is in `ADMIN_BOOTSTRAP_EMAILS` (Convex env var).
- Date-overlap validation prevents double-booking approved loans; deleting a tool automatically declines its pending requests and is blocked while any approved loan is active (even for admins).
- Every loan displays its **recent automation activity** (bonus feature), e.g., queued/sent/failed notifications and overdue reminders.

---

## Webhook Security & Reliability

Both directions between **Convex** and **n8n** are signed with **HMAC-SHA256** and a Unix timestamp (`X-LendLoop-Timestamp`, `X-LendLoop-Signature`) with a ±5 minute replay tolerance window and constant-time comparison (`convex/lib/crypto.ts`):

- **Convex → n8n (`convex/webhooks.ts`):**
  - Sends minimal required fields (data minimization).
  - Signs `${timestamp}.${rawBody}` using `N8N_WEBHOOK_SECRET`.
  - Attaches `X-LendLoop-Idempotency-Key`.
  - Retries up to 3 times with backoff, applies a 10s request timeout (`AbortSignal.timeout`), and records every attempt in `webhookDeliveries` and `automationLogs`.
- **n8n → Convex (`convex/http.ts`):**
  - `GET /api/overdue-loans` verifies `${timestamp}.GET:/api/overdue-loans` using `N8N_WRITEBACK_SECRET`.
  - `POST /api/reminders/record` verifies `${timestamp}.${rawBody}` using `N8N_WRITEBACK_SECRET` and validates payloads with `zod` before persisting (returning clean `400`/`404` responses on invalid requests).
  - Write-backs are **idempotent** by `idempotencyKey` (`reminder:${loanId}:${YYYY-MM-DD}`): once a reminder is recorded as `sent`, retries return `deduplicated: true`; a prior `failed` or `skipped` record can be safely retried and updated to `sent`.
- **No leaked secrets:** Real keys live strictly in `.env.local`, Convex Dashboard env vars, and Docker/n8n env vars — never in code or exported JSONs (`n8n/*.json`).
- **Visible failure handling:** HTTP nodes retry on failure, and `n8n/error-handler.json` catches execution errors so failed runs never fail silently.

---

## How This Meets the Evaluation Criteria

| Evaluation area | What is implemented | Where to review |
|---|---|---|
| **Code structure and clarity** | The App Router UI (including route-level `error.tsx`/`not-found.tsx` and modular `src/components/dashboard/` tab components) is separated from Convex schema, queries, mutations, authorization helpers, and webhook handlers. Focused tests cover security primitives and workflow-export safeguards. | `src/app/`, `src/components/dashboard/`, `convex/`, `tests/` |
| **Security-minded thinking** | Convex enforces authorization on backend operations; public tool data omits owner details. Webhooks use timestamped HMAC signatures, replay-window checks, minimized payloads, and idempotent reminder writes. Secrets are configured outside source and workflow exports. | [Features & Role-Based Access Control](#features--role-based-access-control), [Webhook Security & Reliability](#webhook-security--reliability), `convex/lib/auth.ts`, `convex/lib/crypto.ts`, `convex/http.ts` |
| **UX and practicality** | The public page provides a read-only tool preview. Signed-in users get category filtering, listing/request views, date-range requests, owner approve/decline actions, return actions, and loan activity timelines. | `src/app/page.tsx`, `src/app/dashboard/page.tsx`, `src/components/AutomationTimeline.tsx` |
| **n8n integration, reliability, and error handling** | The request workflow handles signed Convex events; the daily workflow fetches overdue loans and writes back idempotently; HTTP retries and a separate error workflow make failures visible. Both workflows were smoke-tested against the configured development services. Notifications are logged mock messages, not real email or chat delivery. | `n8n/request-notification.json`, `n8n/overdue-reminders.json`, `n8n/error-handler.json`, `convex/webhooks.ts`, `convex/http.ts` |
| **Documentation and reasoning** | Setup steps, required environment variables, architecture, data-minimization/security choices, test scope, trade-offs, and production next steps are documented below. | [Architecture](#architecture), [Local Setup](#local-setup), [Tests](#tests), [Trade-offs & Production Next Steps](#trade-offs--production-next-steps) |

---

## Deliverables

- **Application source:** this repository; the default branch is `main`.
- **n8n workflow exports:** `n8n/request-notification.json`, `n8n/overdue-reminders.json`, and `n8n/error-handler.json`.
- **Local setup, environment variables, architecture, and security/data-minimization decisions:** the sections above.
- **Production changes:** see [Trade-offs & Production Next Steps](#trade-offs--production-next-steps).

---

## Local Setup

> **Note for reviewers:** The app uses the free Clerk and Convex tiers, and the exported n8n workflows read secrets via `$env` (free on self-hosted n8n) instead of paid-tier `$vars`. The included `docker-compose.yml` passes those env vars through and enables `NODE_FUNCTION_ALLOW_BUILTIN=crypto` and `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`.

### 1. Install dependencies & configure Next.js env

```bash
pnpm install
cp .env.example .env.local
```

Fill in your Clerk keys (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`).

### 2. Start Convex & configure Convex env vars

```bash
npx convex dev
```

In your **Clerk Dashboard**, create a JWT template named `convex` and copy its Issuer URL.

In your **Convex Dashboard → Settings → Environment Variables**, set:

```env
CLERK_JWT_ISSUER_DOMAIN=https://your-instance.clerk.accounts.dev
N8N_WEBHOOK_URL=https://your-public-n8n-url/webhook/lendloop-request-events
N8N_WEBHOOK_SECRET=<32-byte-hex-secret>
N8N_WRITEBACK_SECRET=<separate-32-byte-hex-secret>
ADMIN_BOOTSTRAP_EMAILS=you@example.com
```

`N8N_WEBHOOK_URL` must be the active request workflow's public webhook URL. Keep both HMAC secrets private and use separate values for request verification and write-back verification.

### 3. Start n8n and configure its environment variables

Create a root `.env` file (or export these variables in your shell) before starting self-hosted n8n:

```env
N8N_WEBHOOK_SECRET=<same-32-byte-hex-secret-as-convex>
N8N_WRITEBACK_SECRET=<same-separate-32-byte-hex-secret-as-convex>
CONVEX_SITE_URL=https://<deployment-name>.convex.site
# Optional if exposing local n8n via a public HTTPS tunnel:
N8N_PUBLIC_WEBHOOK_URL=https://your-tunnel-url/
```

`CONVEX_SITE_URL` must be your Convex deployment's `.convex.site` URL (not the `.convex.cloud` client URL). Keep both HMAC secrets private and distinct.

Start self-hosted n8n:

```bash
docker compose up -d
```

If Convex Cloud needs to call your local n8n instance, expose port `5678` through a public HTTPS tunnel and set `N8N_PUBLIC_WEBHOOK_URL` to that tunnel's base URL. Do not use `localhost` as the Convex webhook URL; Convex Cloud cannot reach your machine's loopback address.

Open [http://localhost:5678](http://localhost:5678) and import the three sanitized workflows from `n8n/`:
1. `n8n/error-handler.json` (activate first and assign it as the Error Workflow in the other two)
2. `n8n/request-notification.json`
3. `n8n/overdue-reminders.json`

After importing, configure the request workflow's production webhook URL in Convex as `N8N_WEBHOOK_URL`, then activate the request and overdue workflows.

### 4. Run the web app

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Tests

Run the automated security and workflow checks:

```bash
pnpm test
```

Covers HMAC-SHA256 signing & constant-time verification (valid signature, tampered body, wrong secret, replay window, missing/malformed headers), sanitized n8n workflow export checks (no leaked keys, retries enabled on HTTP nodes), and `.env.example` placeholder hygiene.

These automated checks do not replace full Convex integration tests; RBAC rejection paths and date-conflict transactions are listed as future test work below. The live smoke tests confirmed request notification execution and overdue reminder write-back in the development setup. The workflows log mock notifications and do not send external messages.

---

## Trade-offs & Production Next Steps

- **Notification channel:** Workflows currently log mock notifications cleanly so they run with zero paid providers; swapping in Discord, Slack, or Resend takes one node.
- **Full Convex integration tests:** While `pnpm test` covers HMAC crypto, workflow exports, and secret hygiene, a next step would add `convex-test` tests verifying every RBAC rejection path and date-conflict transaction against an in-memory Convex DB.
- **Pagination:** Lists currently fit small neighborhood boards; production scale should add cursor pagination on `tools.listAll` and `loans.listAllForAdmin`.
- **Rate limiting:** Add per-user rate limits on `requestBorrow` and `tools.create` to prevent spam.
