import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../convex/_generated/api";

export type PublicToolItem = FunctionReturnType<typeof api.tools.listPublic>[number];
export type ToolListItem = FunctionReturnType<typeof api.tools.listAll>[number];
export type MyToolItem = FunctionReturnType<typeof api.tools.listMine>[number];
export type LoanListItem = FunctionReturnType<typeof api.loans.myRequests>[number];
export type AdminUserItem = FunctionReturnType<
  typeof api.users.listUsersForAdmin
>[number];

export type TabKey =
  | "browse"
  | "my_listings"
  | "my_requests"
  | "incoming"
  | "admin";
