import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUserOrNull, requireAdmin, requireUser } from "./lib/auth";
import { roleValidator } from "./schema";

function getBootstrapAdminEmails(): Set<string> {
  const raw = process.env.ADMIN_BOOTSTRAP_EMAILS ?? "";
  return new Set(
    raw
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

/**
 * Ensures the authenticated Clerk user has a matching record in Convex.
 * Never trusts client-provided role claims: new users default to "user",
 * unless their verified email is explicitly listed in ADMIN_BOOTSTRAP_EMAILS.
 */
export const syncCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new ConvexError({
        code: "UNAUTHORIZED",
        message: "You must be signed in.",
      });
    }

    const email = (identity.email ?? "").trim().toLowerCase();
    const fullName = [identity.givenName, identity.familyName]
      .filter(Boolean)
      .join(" ")
      .trim();
    const displayName =
      (identity.name ?? "").trim() ||
      fullName ||
      email.split("@")[0] ||
      "Neighbor";

    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
      .unique();

    const now = Date.now();
    const bootstrapAdmins = getBootstrapAdminEmails();
    const isBootstrapAdmin =
      email.length > 0 &&
      identity.emailVerified === true &&
      bootstrapAdmins.has(email);

    if (existing) {
      const nextRole = isBootstrapAdmin ? "admin" : existing.role;
      await ctx.db.patch(existing._id, {
        email: email || existing.email,
        name: displayName || existing.name,
        role: nextRole,
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("users", {
      clerkId: identity.subject,
      email,
      name: displayName || "Neighbor",
      role: isBootstrapAdmin ? "admin" : "user",
      trustedLender: false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUserOrNull(ctx);
    if (!user) return null;
    return {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      trustedLender: user.trustedLender,
    };
  },
});

export const listUsersForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("users").collect();
    const tools = await ctx.db.query("tools").collect();

    const listingCountByOwner = new Map<string, number>();
    for (const tool of tools) {
      const key = tool.ownerId;
      listingCountByOwner.set(key, (listingCountByOwner.get(key) ?? 0) + 1);
    }

    return users
      .map((u) => ({
        _id: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
        trustedLender: u.trustedLender,
        listingCount: listingCountByOwner.get(u._id) ?? 0,
        createdAt: u.createdAt,
      }))
      .sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const setTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    trustedLender: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const target = await ctx.db.get(args.userId);
    if (!target) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "User not found.",
      });
    }
    await ctx.db.patch(args.userId, {
      trustedLender: args.trustedLender,
      updatedAt: Date.now(),
    });
    return { ok: true, trustedLender: args.trustedLender };
  },
});

export const setUserRole = mutation({
  args: {
    userId: v.id("users"),
    role: roleValidator,
  },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    if (admin._id === args.userId && args.role !== "admin") {
      throw new ConvexError({
        code: "INVALID_OPERATION",
        message: "You cannot remove your own admin role.",
      });
    }
    const target = await ctx.db.get(args.userId);
    if (!target) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "User not found.",
      });
    }
    await ctx.db.patch(args.userId, {
      role: args.role,
      updatedAt: Date.now(),
    });
    return { ok: true, role: args.role };
  },
});

export const checkIsAuthenticated = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    return { ok: true, role: user.role };
  },
});
