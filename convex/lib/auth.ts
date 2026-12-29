import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

type DbCtx = QueryCtx | MutationCtx;

export async function getCurrentUserOrNull(
  ctx: DbCtx
): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;

  return await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
    .unique();
}

export async function requireUser(ctx: DbCtx): Promise<Doc<"users">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new ConvexError({
      code: "UNAUTHORIZED",
      message: "You must be signed in to perform this action.",
    });
  }

  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
    .unique();

  if (!user) {
    throw new ConvexError({
      code: "USER_NOT_SYNCED",
      message: "Account profile is not initialized yet. Please refresh and try again.",
    });
  }

  return user;
}

export async function requireAdmin(ctx: DbCtx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role !== "admin") {
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "Administrator permissions are required for this action.",
    });
  }
  return user;
}

export function assertOwnerOrAdmin(
  user: Doc<"users">,
  ownerId: Id<"users">,
  action = "modify this resource"
): void {
  if (user.role === "admin" || user._id === ownerId) return;
  throw new ConvexError({
    code: "FORBIDDEN",
    message: `You do not have permission to ${action}.`,
  });
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function datesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return startA <= endB && startB <= endA;
}

export function sanitizeText(input: string, maxLength: number): string {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    throw new ConvexError({
      code: "VALIDATION_ERROR",
      message: "Required field cannot be empty.",
    });
  }
  if (trimmed.length > maxLength) {
    throw new ConvexError({
      code: "VALIDATION_ERROR",
      message: `Text must be ${maxLength} characters or fewer.`,
    });
  }
  return trimmed;
}
