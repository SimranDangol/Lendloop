import { httpRouter } from "convex/server";
import { ConvexError } from "convex/values";
import { z } from "zod";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { verifyHmacSha256 } from "./lib/crypto";

const http = httpRouter();

const reminderPayloadSchema = z.object({
  loanId: z.string().min(1),
  idempotencyKey: z.string().min(1).max(200),
  channel: z.string().min(1).max(64),
  summary: z.string().min(1).max(300),
  status: z.enum(["sent", "failed", "skipped"]),
  errorMessage: z.string().max(500).optional(),
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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

    if (!ISO_DATE_RE.test(asOfDate)) {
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

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(rawBody);
    } catch {
      return jsonResponse({ error: "Invalid JSON body." }, 400);
    }

    const parsed = reminderPayloadSchema.safeParse(rawJson);
    if (!parsed.success) {
      return jsonResponse(
        {
          error: "Invalid request payload.",
          details: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        400
      );
    }

    try {
      const result = await ctx.runMutation(
        internal.loans.recordReminderInternal,
        {
          loanId: parsed.data.loanId as Id<"loans">,
          idempotencyKey: parsed.data.idempotencyKey,
          channel: parsed.data.channel,
          summary: parsed.data.summary,
          status: parsed.data.status,
          errorMessage: parsed.data.errorMessage,
        }
      );

      return jsonResponse(result, result.deduplicated ? 200 : 201);
    } catch (err) {
      if (err instanceof ConvexError) {
        const data = err.data as { code?: string; message?: string } | string;
        const code = typeof data === "object" ? data?.code : undefined;
        const message =
          typeof data === "object"
            ? data?.message ?? "Request failed."
            : String(data);
        return jsonResponse({ error: message }, code === "NOT_FOUND" ? 404 : 400);
      }
      return jsonResponse({ error: "Failed to record reminder." }, 400);
    }
  }),
});

export default http;
