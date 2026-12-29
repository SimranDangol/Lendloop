import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type QueryCtx,
} from "./_generated/server";
import {
  datesOverlap,
  isValidIsoDate,
  requireAdmin,
  requireUser,
  sanitizeText,
} from "./lib/auth";

async function hydrateLoans(ctx: QueryCtx, loans: Doc<"loans">[]) {
  const toolIds = Array.from(new Set(loans.map((l) => l.toolId)));
  const userIds = Array.from(
    new Set(loans.flatMap((l) => [l.ownerId, l.borrowerId]))
  );

  const [tools, users, logsByLoan] = await Promise.all([
    Promise.all(toolIds.map((id) => ctx.db.get(id))),
    Promise.all(userIds.map((id) => ctx.db.get(id))),
    Promise.all(
      loans.map((loan) =>
        ctx.db
          .query("automationLogs")
          .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
          .order("desc")
          .take(5)
      )
    ),
  ]);

  const toolMap = new Map(tools.filter(Boolean).map((t) => [t!._id, t!]));
  const userMap = new Map(users.filter(Boolean).map((u) => [u!._id, u!]));

  return loans.map((loan, idx) => {
    const tool = toolMap.get(loan.toolId);
    const owner = userMap.get(loan.ownerId);
    const borrower = userMap.get(loan.borrowerId);
    const logs = logsByLoan[idx] ?? [];

    return {
      _id: loan._id,
      toolId: loan.toolId,
      toolName: tool?.name ?? "Removed tool",
      toolCategory: tool?.category ?? "other",
      ownerName: owner?.name ?? "Neighbor",
      ownerTrustedLender: owner?.trustedLender ?? false,
      borrowerName: borrower?.name ?? "Neighbor",
      startDate: loan.startDate,
      endDate: loan.endDate,
      status: loan.status,
      note: loan.note,
      lastReminderAt: loan.lastReminderAt,
      createdAt: loan.createdAt,
      updatedAt: loan.updatedAt,
      recentAutomation: logs.map((log) => ({
        _id: log._id,
        eventType: log.eventType,
        channel: log.channel,
        summary: log.summary,
        status: log.status,
        createdAt: log.createdAt,
      })),
    };
  });
}

export const requestBorrow = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const borrower = await requireUser(ctx);

    if (!isValidIsoDate(args.startDate) || !isValidIsoDate(args.endDate)) {
      throw new ConvexError({
        code: "VALIDATION_ERROR",
        message: "Dates must use valid YYYY-MM-DD format.",
      });
    }

    if (args.endDate < args.startDate) {
      throw new ConvexError({
        code: "VALIDATION_ERROR",
        message: "Return date cannot be earlier than start date.",
      });
    }

    const today = new Date().toISOString().slice(0, 10);
    if (args.startDate < today) {
      throw new ConvexError({
        code: "VALIDATION_ERROR",
        message: "Start date cannot be in the past.",
      });
    }

    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Tool listing not found.",
      });
    }

    if (tool.ownerId === borrower._id) {
      throw new ConvexError({
        code: "INVALID_OPERATION",
        message: "You cannot request to borrow your own tool.",
      });
    }

    const existingLoans = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", args.toolId))
      .collect();

    const conflicts = existingLoans.some(
      (loan) =>
        loan.status === "approved" &&
        datesOverlap(args.startDate, args.endDate, loan.startDate, loan.endDate)
    );

    if (conflicts) {
      throw new ConvexError({
        code: "DATE_CONFLICT",
        message: "This tool is already loaned out during the selected dates.",
      });
    }

    const now = Date.now();
    const cleanedNote =
      args.note && args.note.trim().length > 0
        ? sanitizeText(args.note, 250)
        : undefined;

    const loanId = await ctx.db.insert("loans", {
      toolId: tool._id,
      ownerId: tool.ownerId,
      borrowerId: borrower._id,
      startDate: args.startDate,
      endDate: args.endDate,
      status: "pending",
      note: cleanedNote,
      createdAt: now,
      updatedAt: now,
    });

    const idempotencyKey = `loan:${loanId}:request_created`;
    await ctx.db.insert("automationLogs", {
      loanId,
      eventType: "request_created",
      channel: "n8n_webhook",
      summary: "Notification queued for tool owner",
      idempotencyKey,
      status: "queued",
      createdAt: now,
    });

    await ctx.scheduler.runAfter(0, internal.webhooks.dispatchLoanEvent, {
      loanId,
      eventType: "request_created",
      idempotencyKey,
    });

    return loanId;
  },
});

export const decideRequest = mutation({
  args: {
    loanId: v.id("loans"),
    decision: v.union(v.literal("approved"), v.literal("declined")),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Borrow request not found.",
      });
    }

    if (loan.ownerId !== user._id) {
      throw new ConvexError({
        code: "FORBIDDEN",
        message: "Only the tool owner can approve or decline this request.",
      });
    }

    if (loan.status !== "pending") {
      throw new ConvexError({
        code: "INVALID_STATE",
        message: `Cannot ${args.decision} a request that is already ${loan.status}.`,
      });
    }

    const now = Date.now();
    if (args.decision === "approved") {
      const siblingLoans = await ctx.db
        .query("loans")
        .withIndex("by_tool", (q) => q.eq("toolId", loan.toolId))
        .collect();

      const hasOverlap = siblingLoans.some(
        (other) =>
          other._id !== loan._id &&
          other.status === "approved" &&
          datesOverlap(loan.startDate, loan.endDate, other.startDate, other.endDate)
      );

      if (hasOverlap) {
        throw new ConvexError({
          code: "DATE_CONFLICT",
          message: "Another approved loan overlaps these dates.",
        });
      }

      const tool = await ctx.db.get(loan.toolId);
      if (!tool) {
        throw new ConvexError({
          code: "NOT_FOUND",
          message: "Tool listing no longer exists.",
        });
      }
      await ctx.db.patch(tool._id, { isAvailable: false, updatedAt: now });
    }

    await ctx.db.patch(loan._id, {
      status: args.decision,
      updatedAt: now,
    });

    const eventType =
      args.decision === "approved" ? "request_approved" : "request_declined";
    const idempotencyKey = `loan:${loan._id}:${eventType}`;

    await ctx.db.insert("automationLogs", {
      loanId: loan._id,
      eventType,
      channel: "n8n_webhook",
      summary:
        args.decision === "approved"
          ? "Approval notification queued for borrower"
          : "Decline notification queued for borrower",
      idempotencyKey,
      status: "queued",
      createdAt: now,
    });

    await ctx.scheduler.runAfter(0, internal.webhooks.dispatchLoanEvent, {
      loanId: loan._id,
      eventType,
      idempotencyKey,
    });

    return { ok: true, status: args.decision };
  },
});

export const markReturned = mutation({
  args: {
    loanId: v.id("loans"),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Loan not found.",
      });
    }

    const canMark =
      user.role === "admin" ||
      loan.ownerId === user._id ||
      loan.borrowerId === user._id;

    if (!canMark) {
      throw new ConvexError({
        code: "FORBIDDEN",
        message: "Only the lender, borrower, or an admin can mark this loan returned.",
      });
    }

    if (loan.status !== "approved") {
      throw new ConvexError({
        code: "INVALID_STATE",
        message: "Only active (approved) loans can be marked as returned.",
      });
    }

    const now = Date.now();
    await ctx.db.patch(loan._id, {
      status: "returned",
      updatedAt: now,
    });

    const tool = await ctx.db.get(loan.toolId);
    if (tool) {
      const otherActive = await ctx.db
        .query("loans")
        .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
        .collect();

      const stillLoanedOut = otherActive.some(
        (l) => l._id !== loan._id && l.status === "approved"
      );

      if (!stillLoanedOut) {
        await ctx.db.patch(tool._id, { isAvailable: true, updatedAt: now });
      }
    }

    const idempotencyKey = `loan:${loan._id}:loan_returned`;
    await ctx.db.insert("automationLogs", {
      loanId: loan._id,
      eventType: "loan_returned",
      channel: "n8n_webhook",
      summary: "Return confirmation queued",
      idempotencyKey,
      status: "queued",
      createdAt: now,
    });

    await ctx.scheduler.runAfter(0, internal.webhooks.dispatchLoanEvent, {
      loanId: loan._id,
      eventType: "loan_returned",
      idempotencyKey,
    });

    return { ok: true, status: "returned" };
  },
});

export const myRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .collect();
    loans.sort((a, b) => b.createdAt - a.createdAt);
    return await hydrateLoans(ctx, loans);
  },
});

export const incomingRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();
    loans.sort((a, b) => b.createdAt - a.createdAt);
    return await hydrateLoans(ctx, loans);
  },
});

export const listAllForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const loans = await ctx.db.query("loans").collect();
    loans.sort((a, b) => b.createdAt - a.createdAt);
    return await hydrateLoans(ctx, loans);
  },
});

/**
 * Internal query used by the signed HTTP endpoint for n8n's daily overdue workflow.
 * Only returns the minimal fields needed to send a reminder.
 */
export const getOverdueLoansInternal = internalQuery({
  args: {
    asOfDate: v.string(),
  },
  handler: async (ctx, args) => {
    const active = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();

    const overdue = active.filter((loan) => loan.endDate < args.asOfDate);

    const results = await Promise.all(
      overdue.map(async (loan) => {
        const [tool, borrower] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.borrowerId),
        ]);
        const dueDate = new Date(`${loan.endDate}T00:00:00Z`);
        const today = new Date(`${args.asOfDate}T00:00:00Z`);
        const daysOverdue = Math.max(
          1,
          Math.floor((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24))
        );

        const idempotencyKey = `reminder:${loan._id}:${args.asOfDate}`;
        return {
          loanId: loan._id,
          toolName: tool?.name ?? "Borrowed tool",
          borrowerName: borrower?.name ?? "Neighbor",
          borrowerEmail: borrower?.email ?? "",
          dueDate: loan.endDate,
          daysOverdue,
          idempotencyKey,
          alreadySentToday: loan.lastReminderKey === idempotencyKey,
        };
      })
    );

    return results.filter((r) => !r.alreadySentToday);
  },
});

/**
 * Idempotent internal mutation called by n8n after sending an overdue reminder.
 * Retrying with the same idempotencyKey safely returns deduplicated: true.
 */
export const recordReminderInternal = internalMutation({
  args: {
    loanId: v.id("loans"),
    idempotencyKey: v.string(),
    channel: v.string(),
    summary: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed"), v.literal("skipped")),
    errorMessage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existingLog = await ctx.db
      .query("automationLogs")
      .withIndex("by_idempotencyKey", (q) =>
        q.eq("idempotencyKey", args.idempotencyKey)
      )
      .first();

    if (existingLog && existingLog.status === "sent") {
      return { ok: true, deduplicated: true, logId: existingLog._id };
    }

    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Loan not found for reminder write-back.",
      });
    }

    const now = Date.now();
    let logId = existingLog?._id;
    if (existingLog) {
      await ctx.db.patch(existingLog._id, {
        channel: args.channel,
        summary: args.summary,
        status: args.status,
        errorMessage: args.errorMessage,
        createdAt: now,
      });
    } else {
      logId = await ctx.db.insert("automationLogs", {
        loanId: args.loanId,
        eventType: "overdue_reminder",
        channel: args.channel,
        summary: args.summary,
        idempotencyKey: args.idempotencyKey,
        status: args.status,
        errorMessage: args.errorMessage,
        createdAt: now,
      });
    }

    if (args.status === "sent") {
      await ctx.db.patch(args.loanId, {
        lastReminderAt: now,
        lastReminderKey: args.idempotencyKey,
        updatedAt: now,
      });
    }

    return { ok: true, deduplicated: false, logId };
  },
});
