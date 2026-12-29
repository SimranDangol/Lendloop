"use client";

import { AlertTriangle, Check, RotateCcw, X } from "lucide-react";
import type { Id } from "../../../convex/_generated/dataModel";
import { AutomationTimeline } from "@/components/AutomationTimeline";
import { LOAN_STATUS_META, formatDate, isLoanOverdue } from "@/lib/constants";
import { EmptyState, LoadingBox } from "./DashboardShared";
import type { LoanListItem } from "./types";

interface LoanListTabProps {
  mode: "borrower" | "owner";
  loans: LoanListItem[] | undefined;
  onDecide?: (loanId: Id<"loans">, decision: "approved" | "declined") => void;
  onMarkReturned: (loanId: Id<"loans">) => void;
}

export function LoanListTab({
  mode,
  loans,
  onDecide,
  onMarkReturned,
}: LoanListTabProps) {
  if (!loans) return <LoadingBox />;

  if (loans.length === 0) {
    return (
      <EmptyState
        title={
          mode === "borrower"
            ? "No borrow requests yet"
            : "No incoming requests"
        }
        description={
          mode === "borrower"
            ? "Browse available tools and send your first borrow request."
            : "Requests from neighbors asking to borrow your tools will appear here."
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {loans.map((loan) => {
        const statusMeta = LOAN_STATUS_META[loan.status];
        const overdue = isLoanOverdue(loan.status, loan.endDate);

        return (
          <article
            key={loan._id}
            className="rounded-2xl border border-[#E2DFD8] bg-white p-5"
          >
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-[#171717]">
                    {loan.toolName}
                  </h3>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusMeta.className}`}
                  >
                    {statusMeta.label}
                  </span>
                  {overdue && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700">
                      <AlertTriangle className="h-3 w-3" />
                      Overdue
                    </span>
                  )}
                </div>

                <p className="mt-1 text-xs text-[#5C5B57]">
                  {mode === "borrower" ? (
                    <>Lender: {loan.ownerName}</>
                  ) : (
                    <>
                      Requested by{" "}
                      <span className="font-medium text-[#171717]">
                        {loan.borrowerName}
                      </span>
                    </>
                  )}{" "}
                  · {formatDate(loan.startDate)} → {formatDate(loan.endDate)}
                </p>

                {loan.note && (
                  <p className="mt-2 text-sm text-[#5C5B57]">
                    &ldquo;{loan.note}&rdquo;
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {mode === "owner" && onDecide && loan.status === "pending" && (
                  <>
                    <button
                      type="button"
                      onClick={() => onDecide(loan._id, "approved")}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1D5C43] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#174A36]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => onDecide(loan._id, "declined")}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      Decline
                    </button>
                  </>
                )}

                {loan.status === "approved" && (
                  <button
                    type="button"
                    onClick={() => onMarkReturned(loan._id)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#D6D3CB] px-3 py-1.5 text-xs font-medium text-[#171717] transition hover:bg-[#FAF9F6]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Mark returned
                  </button>
                )}
              </div>
            </div>

            <AutomationTimeline logs={loan.recentAutomation} />
          </article>
        );
      })}
    </div>
  );
}
