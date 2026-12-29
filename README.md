# LendLoop — Neighborhood Tool-Lending Board

*Borrow what you need. Lend what you don't.*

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
| **`user`** | Create, edit, and delete **only their own** listings; request to borrow others' tools; approve/decline requests **only on their own** tools; mark loans returned where they are owner or borrower. |
| **`admin`** | All `user` capabilities plus: remove any listing, view all loans & automation history, and toggle the **Trusted Lender** badge on any user. |

Additional safeguards:
- Client-supplied roles are never trusted; new accounts default to `user` unless their verified email is in `ADMIN_BOOTSTRAP_EMAILS` (Convex env var).
- Date-overlap validation prevents double-booking approved loans.
- Every loan displays its **recent automation activity** (bonus feature), e.g., queued/sent/failed notifications and overdue reminders.

---

## Webhook Security & Reliability

Both directions between **Convex** and **n8n** are signed with **HMAC-SHA256** and a Unix timestamp (`X-LendLoop-Timestamp`, `X-LendLoop-Signature`) with a ±5 minute replay tolerance window and constant-time comparison (`convex/lib/crypto.ts`):

- **Convex → n8n (`convex/webhooks.ts`):**
  - Sends minimal required fields (data minimization).
  - Signs `${timestamp}.${rawBody}` using `N8N_WEBHOOK_SECRET`.
  - Attaches `X-LendLoop-Idempotency-Key`.
  - Retries up to 3 times with backoff and records every attempt in `webhookDeliveries` and `automationLogs`.
- **n8n → Convex (`convex/http.ts`):**
  - `GET /api/overdue-loans` verifies `${timestamp}.GET:/api/overdue-loans` using `N8N_WRITEBACK_SECRET`.
  - `POST /api/reminders/record` verifies `${timestamp}.${rawBody}` using `N8N_WRITEBACK_SECRET`.
  - Write-backs are **idempotent** by `idempotencyKey` (`reminder:${loanId}:${YYYY-MM-DD}`), so retries never create duplicate logs or reminders.
- **No leaked secrets:** Real keys live strictly in `.env.local`, Convex Dashboard env vars, and Docker/n8n env vars — never in code or exported JSONs (`n8n/*.json`).
- **Visible failure handling:** HTTP nodes retry on failure, and `n8n/error-handler.json` catches execution errors so failed runs never fail silently.

---

## Git Branch History

This repo was built incrementally across focused branches:

1. `master` — Next.js + TypeScript + Tailwind scaffold, dependencies, `.env.example`, shared constants.
2. `feat/auth-and-convex-schema` — Clerk proxy, Convex schema, RBAC helpers, HMAC crypto utils, users/tools/loans API, webhook dispatcher.
3. `feat/public-and-core-ui` — Public landing page (name & category only), Clerk auth routes, tabbed dashboard (Browse, My listings, My requests, Incoming, Admin), modals, automation timeline.
4. `feat/n8n-webhooks-and-security` — Signed Convex HTTP endpoints, Docker Compose for n8n, sanitized workflow JSON exports.
5. `docs/production-readme` — Architecture, security model, and local setup guide.

---

## Local Setup

> **Note for reviewers:** This project is designed to run **fully self-contained locally** (Next.js + free Clerk/Convex tiers + self-hosted Docker n8n). It does **not** depend on an expiring n8n Cloud trial — the sanitized workflow exports in `n8n/` work identically on both local Docker n8n and n8n Cloud.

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

### 3. Start local n8n (Docker)

```bash
docker compose up -d
```

Open [http://localhost:5678](http://localhost:5678) and import the three sanitized workflows from `n8n/`:
1. `n8n/error-handler.json` (activate first and assign it as the Error Workflow in the other two)
2. `n8n/request-notification.json`
3. `n8n/overdue-reminders.json`

*(To let Convex Cloud reach local n8n during development, expose port `5678` with a free tunnel such as `cloudflared tunnel --url http://localhost:5678` and set that HTTPS URL as `N8N_WEBHOOK_URL`.)*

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

---

## Trade-offs & Production Next Steps

- **Notification channel:** Workflows currently log mock notifications cleanly so they run with zero paid providers; swapping in Discord, Slack, or Resend takes one node.
- **Full Convex integration tests:** While `pnpm test` covers HMAC crypto, workflow exports, and secret hygiene, a next step would add `convex-test` tests verifying every RBAC rejection path and date-conflict transaction against an in-memory Convex DB.
- **Pagination:** Lists currently fit small neighborhood boards; production scale should add cursor pagination on `tools.listAll` and `loans.listAllForAdmin`.
- **Rate limiting:** Add per-user rate limits on `requestBorrow` and `tools.create` to prevent spam.
