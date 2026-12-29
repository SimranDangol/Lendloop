"use client";

import { ShieldCheck } from "lucide-react";
import type { Id } from "../../../convex/_generated/dataModel";
import { AutomationTimeline } from "@/components/AutomationTimeline";
import { LOAN_STATUS_META, formatDate, isLoanOverdue } from "@/lib/constants";
import type { AdminUserItem, LoanListItem } from "./types";

interface AdminTabProps {
  users: AdminUserItem[] | undefined;
  loans: LoanListItem[] | undefined;
  onToggleTrusted: (user: AdminUserItem) => void;
  onForceReturn: (loanId: Id<"loans">) => void;
}

export function AdminTab({
  users,
  loans,
  onToggleTrusted,
  onForceReturn,
}: AdminTabProps) {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="mb-3 text-base font-semibold text-[#171717]">
          Manage Trusted Lenders
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-[#E2DFD8] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2DFD8] bg-[#FAF9F6] text-xs font-medium text-[#5C5B57]">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Listings</th>
                <th className="px-4 py-3 text-right">Trusted Lender</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE4]">
              {(users ?? []).map((u) => (
                <tr key={u._id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#171717]">{u.name}</p>
                    <p className="text-xs text-[#5C5B57]">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-[#F2F0EA] px-2 py-0.5 text-xs font-medium text-[#5C5B57]">
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#5C5B57]">{u.listingCount}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onToggleTrusted(u)}
                      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition ${
                        u.trustedLender
                          ? "border-[#1D5C43]/25 bg-[#1D5C43]/10 text-[#1D5C43] hover:bg-[#1D5C43]/15"
                          : "border-[#D6D3CB] bg-white text-[#5C5B57] hover:bg-[#FAF9F6]"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {u.trustedLender ? "Trusted" : "Mark trusted"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-base font-semibold text-[#171717]">
          All Loans ({loans?.length ?? 0})
        </h2>
        <div className="space-y-3">
          {(loans ?? []).map((loan) => {
            const statusMeta = LOAN_STATUS_META[loan.status];
            const overdue = isLoanOverdue(loan.status, loan.endDate);
            return (
              <article
                key={loan._id}
                className="rounded-2xl border border-[#E2DFD8] bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#171717]">
                        {loan.toolName}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                      {overdue && (
                        <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                          Overdue
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#5C5B57]">
                      {loan.ownerName} → {loan.borrowerName} ·{" "}
                      {formatDate(loan.startDate)} → {formatDate(loan.endDate)}
                    </p>
                  </div>

                  {loan.status === "approved" && (
                    <button
                      type="button"
                      onClick={() => onForceReturn(loan._id)}
                      className="rounded-lg border border-[#D6D3CB] px-3 py-1 text-xs font-medium text-[#171717] transition hover:bg-[#FAF9F6]"
                    >
                      Force return
                    </button>
                  )}
                </div>
                <AutomationTimeline logs={loan.recentAutomation} />
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
