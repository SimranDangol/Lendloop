import { v } from "convex/values";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import { signHmacSha256 } from "./lib/crypto";

const MAX_ATTEMPTS = 3;
const BASE_RETRY_DELAY_MS = 10_000;
const WEBHOOK_TIMEOUT_MS = 10_000;

/**
 * Fetches the minimal fields required for an n8n notification webhook.
 * Data minimization: only sends names, recipient email, tool name, and dates.
 */
export const getEventPayloadInternal = internalQuery({
  args: {
    loanId: v.id("loans"),
    eventType: v.union(
      v.literal("request_created"),
      v.literal("request_approved"),
      v.literal("request_declined"),
      v.literal("loan_returned")
    ),
    idempotencyKey: v.string(),
  },
  handler: async (ctx, args) => {
    const loan = await ctx.db.get(args.loanId);
    if (!loan) return null;

    const [tool, owner, borrower] = await Promise.all([
      ctx.db.get(loan.toolId),
      ctx.db.get(loan.ownerId),
      ctx.db.get(loan.borrowerId),
    ]);

    const notifyOwner =
      args.eventType === "request_created" || args.eventType === "loan_returned";
    const recipient = notifyOwner ? owner : borrower;
    const actor = notifyOwner ? borrower : owner;

    return {
      eventType: args.eventType,
      idempotencyKey: args.idempotencyKey,
      loanId: loan._id,
      toolName: tool?.name ?? "Tool",
      startDate: loan.startDate,
      endDate: loan.endDate,
      status: loan.status,
      recipientName: recipient?.name ?? "Neighbor",
      recipientEmail: recipient?.email ?? "",
      actorName: actor?.name ?? "Neighbor",
    };
  },
});

export const recordDeliveryResultInternal = internalMutation({
  args: {
    loanId: v.id("loans"),
    eventType: v.union(
      v.literal("request_created"),
      v.literal("request_approved"),
      v.literal("request_declined"),
      v.literal("loan_returned")
    ),
    idempotencyKey: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("delivered"),
      v.literal("failed")
    ),
    attempts: v.number(),
    lastStatusCode: v.optional(v.number()),
    lastError: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("webhookDeliveries")
      .withIndex("by_idempotencyKey", (q) =>
        q.eq("idempotencyKey", args.idempotencyKey)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        status: args.status,
        attempts: args.attempts,
        lastStatusCode: args.lastStatusCode,
        lastError: args.lastError,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("webhookDeliveries", {
        eventType: args.eventType,
        idempotencyKey: args.idempotencyKey,
        loanId: args.loanId,
        status: args.status,
        attempts: args.attempts,
        lastStatusCode: args.lastStatusCode,
        lastError: args.lastError,
        createdAt: now,
        updatedAt: now,
      });
    }

    const existingLog = await ctx.db
      .query("automationLogs")
      .withIndex("by_idempotencyKey", (q) =>
        q.eq("idempotencyKey", args.idempotencyKey)
      )
      .first();

    if (existingLog) {
      const logStatus =
        args.status === "delivered"
          ? "sent"
          : args.status === "failed"
            ? "failed"
            : "queued";
      const summary =
        args.status === "delivered"
          ? "Notification dispatched to n8n"
          : args.status === "failed"
            ? `Webhook delivery failed after ${args.attempts} attempt(s)`
            : `Webhook retry scheduled (attempt ${args.attempts}/${MAX_ATTEMPTS})`;

      await ctx.db.patch(existingLog._id, {
        status: logStatus,
        summary,
        errorMessage: args.lastError,
      });
    }
  },
});

export const dispatchLoanEvent = internalAction({
  args: {
    loanId: v.id("loans"),
    eventType: v.union(
      v.literal("request_created"),
      v.literal("request_approved"),
      v.literal("request_declined"),
      v.literal("loan_returned")
    ),
    idempotencyKey: v.string(),
    attempt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const attempt = args.attempt ?? 1;
    const webhookUrl = process.env.N8N_WEBHOOK_URL;
    const webhookSecret = process.env.N8N_WEBHOOK_SECRET;

    if (!webhookUrl || !webhookSecret) {
      await ctx.runMutation(internal.webhooks.recordDeliveryResultInternal, {
        loanId: args.loanId,
        eventType: args.eventType,
        idempotencyKey: args.idempotencyKey,
        status: "failed",
        attempts: attempt,
        lastError: "N8N_WEBHOOK_URL or N8N_WEBHOOK_SECRET is not configured.",
      });
      return;
    }

    const payload = await ctx.runQuery(
      internal.webhooks.getEventPayloadInternal,
      {
        loanId: args.loanId,
        eventType: args.eventType,
        idempotencyKey: args.idempotencyKey,
      }
    );

    if (!payload) return;

    const body = JSON.stringify({
      ...payload,
      sentAt: new Date().toISOString(),
    });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = await signHmacSha256(webhookSecret, timestamp, body);

    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-LendLoop-Event": args.eventType,
          "X-LendLoop-Timestamp": timestamp,
          "X-LendLoop-Signature": signature,
          "X-LendLoop-Idempotency-Key": args.idempotencyKey,
        },
        body,
        signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
      });

      if (response.ok) {
        await ctx.runMutation(internal.webhooks.recordDeliveryResultInternal, {
          loanId: args.loanId,
          eventType: args.eventType,
          idempotencyKey: args.idempotencyKey,
          status: "delivered",
          attempts: attempt,
          lastStatusCode: response.status,
        });
        return;
      }

      throw new Error(`HTTP ${response.status}: ${await response.text()}`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unknown webhook error";

      if (attempt < MAX_ATTEMPTS) {
        await ctx.runMutation(internal.webhooks.recordDeliveryResultInternal, {
          loanId: args.loanId,
          eventType: args.eventType,
          idempotencyKey: args.idempotencyKey,
          status: "pending",
          attempts: attempt,
          lastError: message,
        });

        await ctx.scheduler.runAfter(
          BASE_RETRY_DELAY_MS * attempt,
          internal.webhooks.dispatchLoanEvent,
          {
            loanId: args.loanId,
            eventType: args.eventType,
            idempotencyKey: args.idempotencyKey,
            attempt: attempt + 1,
          }
        );
      } else {
        await ctx.runMutation(internal.webhooks.recordDeliveryResultInternal, {
          loanId: args.loanId,
          eventType: args.eventType,
          idempotencyKey: args.idempotencyKey,
          status: "failed",
          attempts: attempt,
          lastError: message,
        });
      }
    }
  },
});
