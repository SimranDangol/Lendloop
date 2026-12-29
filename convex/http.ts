import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { verifyHmacSha256 } from "./lib/crypto";

const http = httpRouter();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Signed endpoint polled daily by the n8n Overdue Reminders workflow.
 * Signature input: `${timestamp}.GET:/api/overdue-loans`
 */
http.route({
  path: "/api/overdue-loans",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const secret = process.env.N8N_WRITEBACK_SECRET ?? "";
    if (!secret) {
      return jsonResponse(
        { error: "N8N_WRITEBACK_SECRET is not configured on Convex." },
        500
      );
    }

    const timestamp = request.headers.get("X-LendLoop-Timestamp") ?? "";
    const signature = request.headers.get("X-LendLoop-Signature") ?? "";

    const verification = await verifyHmacSha256(
      secret,
      timestamp,
      "GET:/api/overdue-loans",
      signature
    );

    if (!verification.valid) {
      return jsonResponse({ error: verification.reason ?? "Unauthorized" }, 401);
    }

    const url = new URL(request.url);
    const asOfDate =
      url.searchParams.get("asOfDate") ?? new Date().toISOString().slice(0, 10);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(asOfDate)) {
      return jsonResponse({ error: "Invalid asOfDate format (YYYY-MM-DD)." }, 400);
    }

    const loans = await ctx.runQuery(internal.loans.getOverdueLoansInternal, {
      asOfDate,
    });

    return jsonResponse({
      asOfDate,
      count: loans.length,
      loans,
    });
  }),
});

/**
 * Signed, idempotent write-back endpoint called by n8n after sending a reminder.
 * Signature input: `${timestamp}.${rawBody}`
 */
http.route({
  path: "/api/reminders/record",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const secret = process.env.N8N_WRITEBACK_SECRET ?? "";
    if (!secret) {
      return jsonResponse(
        { error: "N8N_WRITEBACK_SECRET is not configured on Convex." },
        500
      );
    }

    const rawBody = await request.text();
    const timestamp = request.headers.get("X-LendLoop-Timestamp") ?? "";
    const signature = request.headers.get("X-LendLoop-Signature") ?? "";

    const verification = await verifyHmacSha256(
      secret,
      timestamp,
      rawBody,
      signature
    );

    if (!verification.valid) {
      return jsonResponse({ error: verification.reason ?? "Unauthorized" }, 401);
    }

    let payload: {
      loanId?: string;
      idempotencyKey?: string;
      channel?: string;
      summary?: string;
      status?: string;
      errorMessage?: string;
    };

    try {
      payload = JSON.parse(rawBody);
    } catch {
      return jsonResponse({ error: "Invalid JSON body." }, 400);
    }

    if (
      !payload.loanId ||
      !payload.idempotencyKey ||
      !payload.channel ||
      !payload.summary ||
      !payload.status
    ) {
      return jsonResponse(
        {
          error:
            "Missing required fields: loanId, idempotencyKey, channel, summary, status.",
        },
        400
      );
    }

    if (!["sent", "failed", "skipped"].includes(payload.status)) {
      return jsonResponse(
        { error: "status must be one of: sent, failed, skipped." },
        400
      );
    }

    const result = await ctx.runMutation(internal.loans.recordReminderInternal, {
      loanId: payload.loanId as Id<"loans">,
      idempotencyKey: payload.idempotencyKey,
      channel: payload.channel,
      summary: payload.summary,
      status: payload.status as "sent" | "failed" | "skipped",
      errorMessage: payload.errorMessage,
    });

    return jsonResponse(result, result.deduplicated ? 200 : 201);
  }),
});

export default http;
