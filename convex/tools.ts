import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertOwnerOrAdmin, requireUser, sanitizeText } from "./lib/auth";
import { categoryValidator, conditionValidator } from "./schema";

/**
 * PUBLIC query: intentionally returns ONLY tool name and category.
 * Owner identity, contact details, descriptions, and IDs of users are never exposed.
 */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const available = await ctx.db
      .query("tools")
      .withIndex("by_available", (q) => q.eq("isAvailable", true))
      .collect();

    return available
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((tool) => ({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
      }));
  },
});

/**
 * AUTHENTICATED query: lists all tools with availability and optional category filter.
 * Includes safe owner display name and Trusted Lender badge — never exposes owner email.
 */
export const listAll = query({
  args: {
    category: v.optional(categoryValidator),
  },
  handler: async (ctx, args) => {
    const currentUser = await requireUser(ctx);

    const tools = args.category
      ? await ctx.db
          .query("tools")
          .withIndex("by_category", (q) => q.eq("category", args.category!))
          .collect()
      : await ctx.db.query("tools").collect();

    const ownerIds = Array.from(new Set(tools.map((t) => t.ownerId)));
    const owners = await Promise.all(ownerIds.map((id) => ctx.db.get(id)));
    const ownerMap = new Map(
      owners.filter(Boolean).map((o) => [o!._id, o!])
    );

    return tools
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((tool) => {
        const owner = ownerMap.get(tool.ownerId);
        return {
          _id: tool._id,
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          isAvailable: tool.isAvailable,
          isMine: tool.ownerId === currentUser._id,
          ownerName: owner?.name ?? "Neighbor",
          ownerTrustedLender: owner?.trustedLender ?? false,
          createdAt: tool.createdAt,
        };
      });
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const mine = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();

    return mine.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const now = Date.now();

    return await ctx.db.insert("tools", {
      name: sanitizeText(args.name, 80),
      category: args.category,
      condition: args.condition,
      description: sanitizeText(args.description, 400),
      ownerId: user._id,
      isAvailable: true,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Tool listing not found.",
      });
    }

    if (tool.ownerId !== user._id) {
      throw new ConvexError({
        code: "FORBIDDEN",
        message: "Only the tool owner can edit this tool listing.",
      });
    }

    await ctx.db.patch(args.toolId, {
      name: sanitizeText(args.name, 80),
      category: args.category,
      condition: args.condition,
      description: sanitizeText(args.description, 400),
      updatedAt: Date.now(),
    });

    return { ok: true };
  },
});

export const remove = mutation({
  args: {
    toolId: v.id("tools"),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Tool listing not found.",
      });
    }

    assertOwnerOrAdmin(user, tool.ownerId, "delete this tool listing");

    const relatedLoans = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", args.toolId))
      .collect();

    const hasActiveLoan = relatedLoans.some((l) => l.status === "approved");
    if (hasActiveLoan) {
      throw new ConvexError({
        code: "INVALID_OPERATION",
        message: "Cannot delete a tool while it is actively loaned out.",
      });
    }

    const now = Date.now();
    const pendingLoans = relatedLoans.filter((l) => l.status === "pending");
    await Promise.all(
      pendingLoans.map((loan) =>
        ctx.db.patch(loan._id, {
          status: "declined",
          updatedAt: now,
        })
      )
    );

    await ctx.db.delete(args.toolId);
    return { ok: true, declinedPendingCount: pendingLoans.length };
  },
});
