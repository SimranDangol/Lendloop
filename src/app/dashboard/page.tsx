"use client";

import { useState } from "react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import {
  AlertTriangle,
  Check,
  Edit3,
  PackagePlus,
  RotateCcw,
  Shield,
  ShieldCheck,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { Navbar } from "@/components/Navbar";
import { AutomationTimeline } from "@/components/AutomationTimeline";
import {
  ToolFormModal,
  type ToolFormValues,
} from "@/components/ToolFormModal";
import { BorrowRequestModal } from "@/components/BorrowRequestModal";
import {
  LOAN_STATUS_META,
  TOOL_CATEGORIES,
  formatDate,
  getCategoryLabel,
  getConditionLabel,
  isLoanOverdue,
  type ToolCategory,
} from "@/lib/constants";

type TabKey = "browse" | "my_listings" | "my_requests" | "incoming" | "admin";

export default function DashboardPage() {
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");
  const [activeTab, setActiveTab] = useState<TabKey>("browse");
  const [categoryFilter, setCategoryFilter] = useState<ToolCategory | "all">(
    "all"
  );
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [toolModal, setToolModal] = useState<{
    open: boolean;
    mode: "create" | "edit";
    toolId?: Id<"tools">;
    initialValues?: ToolFormValues;
  }>({ open: false, mode: "create" });

  const [borrowModal, setBorrowModal] = useState<{
    open: boolean;
    toolId?: Id<"tools">;
    toolName: string;
  }>({ open: false, toolName: "" });

  const tools = useQuery(
    api.tools.listAll,
    isAuthenticated && me
      ? categoryFilter === "all"
        ? {}
        : { category: categoryFilter }
      : "skip"
  );
  const myListings = useQuery(
    api.tools.listMine,
    isAuthenticated && me ? {} : "skip"
  );
  const myRequests = useQuery(
    api.loans.myRequests,
    isAuthenticated && me ? {} : "skip"
  );
  const incomingRequests = useQuery(
    api.loans.incomingRequests,
    isAuthenticated && me ? {} : "skip"
  );
  const adminLoans = useQuery(
    api.loans.listAllForAdmin,
    isAuthenticated && me?.role === "admin" ? {} : "skip"
  );
  const adminUsers = useQuery(
    api.users.listUsersForAdmin,
    isAuthenticated && me?.role === "admin" ? {} : "skip"
  );

  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);
  const removeTool = useMutation(api.tools.remove);
  const requestBorrow = useMutation(api.loans.requestBorrow);
  const decideRequest = useMutation(api.loans.decideRequest);
  const markReturned = useMutation(api.loans.markReturned);
  const setTrustedLender = useMutation(api.users.setTrustedLender);

  function showSuccess(text: string) {
    setBanner({ type: "success", text });
    setTimeout(() => setBanner(null), 4000);
  }

  function showError(err: unknown, fallback: string) {
    const message = err instanceof Error ? err.message : fallback;
    setBanner({ type: "error", text: message });
  }

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: "browse", label: "Browse tools", count: tools?.length },
    { key: "my_listings", label: "My listings", count: myListings?.length },
    { key: "my_requests", label: "My requests", count: myRequests?.length },
    {
      key: "incoming",
      label: "Incoming requests",
      count: incomingRequests?.filter((r) => r.status === "pending").length,
    },
  ];
  if (me?.role === "admin") {
    tabs.push({ key: "admin", label: "Admin" });
  }

  return (
    <div className="min-h-screen bg-[#F7F5F0]">
      <Navbar role={me?.role} trustedLender={me?.trustedLender} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#171717]">
              {me ? `Welcome, ${me.name.split(" ")[0]}` : "Loading profile..."}
            </h1>
            <p className="mt-1 text-sm text-[#5C5B57]">
              Borrow what you need. Lend what you don&apos;t.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setToolModal({ open: true, mode: "create" })}
            disabled={!me}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1D5C43] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#174A36] disabled:opacity-50"
          >
            <PackagePlus className="h-4 w-4" />
            List a tool
          </button>
        </div>

        {banner && (
          <div
            className={`mt-5 flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
              banner.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <nav className="mt-7 flex gap-1 overflow-x-auto border-b border-[#E2DFD8] pb-px">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? "border-[#1D5C43] text-[#171717]"
                    : "border-transparent text-[#5C5B57] hover:text-[#171717]"
                }`}
              >
                {tab.key === "admin" && <Shield className="h-3.5 w-3.5" />}
                {tab.label}
                {typeof tab.count === "number" && tab.count > 0 && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                      active
                        ? "bg-[#1D5C43]/10 text-[#1D5C43]"
                        : "bg-[#EAE7E0] text-[#5C5B57]"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <section className="mt-6">
          {/* BROWSE TOOLS */}
          {activeTab === "browse" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCategoryFilter("all")}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                    categoryFilter === "all"
                      ? "border-[#171717] bg-[#171717] text-white"
                      : "border-[#E2DFD8] bg-white text-[#5C5B57] hover:border-[#CBC7BE] hover:text-[#171717]"
                  }`}
                >
                  All categories
                </button>
                {TOOL_CATEGORIES.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setCategoryFilter(c.value)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                      categoryFilter === c.value
                        ? "border-[#171717] bg-[#171717] text-white"
                        : "border-[#E2DFD8] bg-white text-[#5C5B57] hover:border-[#CBC7BE] hover:text-[#171717]"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {!tools ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white"
                    />
                  ))}
                </div>
              ) : tools.length === 0 ? (
                <EmptyState
                  title="No tools match this filter"
                  description="Try another category or list the first tool yourself."
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {tools.map((tool) => (
                    <article
                      key={tool._id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {getCategoryLabel(tool.category)}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                              tool.isAvailable
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-amber-200 bg-amber-50 text-amber-800"
                            }`}
                          >
                            {tool.isAvailable ? "Available" : "On loan"}
                          </span>
                        </div>

                        <h3 className="mt-3 text-base font-semibold text-slate-900">
                          {tool.name}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                          {tool.description}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>Condition: {getConditionLabel(tool.condition)}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            {tool.isMine ? "Listed by you" : tool.ownerName}
                            {tool.ownerTrustedLender && (
                              <ShieldCheck
                                className="h-3.5 w-3.5 text-emerald-600"
                                aria-label="Trusted Lender"
                              />
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="mt-5 flex items-center gap-2 pt-3 border-t border-slate-100">
                        {tool.isMine ? (
                          <button
                            type="button"
                            onClick={() =>
                              setToolModal({
                                open: true,
                                mode: "edit",
                                toolId: tool._id,
                                initialValues: {
                                  name: tool.name,
                                  category: tool.category,
                                  condition: tool.condition,
                                  description: tool.description,
                                },
                              })
                            }
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit listing
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!tool.isAvailable}
                            onClick={() =>
                              setBorrowModal({
                                open: true,
                                toolId: tool._id,
                                toolName: tool.name,
                              })
                            }
                            className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                          >
                            {tool.isAvailable
                              ? "Request to borrow"
                              : "Currently borrowed"}
                          </button>
                        )}

                        {me?.role === "admin" && !tool.isMine && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await removeTool({ toolId: tool._id });
                                showSuccess("Listing removed by admin.");
                              } catch (err) {
                                showError(err, "Failed to remove listing.");
                              }
                            }}
                            title="Admin: Remove listing"
                            className="rounded-lg border border-rose-200 p-2 text-rose-600 transition hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* MY LISTINGS */}
          {activeTab === "my_listings" && (
            <div className="space-y-4">
              {!myListings ? (
                <LoadingBox />
              ) : myListings.length === 0 ? (
                <EmptyState
                  title="You haven't listed any tools yet"
                  description="Share a tool sitting in your garage so neighbors can borrow it."
                />
              ) : (
                myListings.map((tool) => (
                  <article
                    key={tool._id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-slate-900">
                          {tool.name}
                        </h3>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {getCategoryLabel(tool.category)}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            tool.isAvailable
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-amber-200 bg-amber-50 text-amber-800"
                          }`}
                        >
                          {tool.isAvailable ? "Available" : "On loan"}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        {tool.description}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Condition: {getConditionLabel(tool.condition)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setToolModal({
                            open: true,
                            mode: "edit",
                            toolId: tool._id,
                            initialValues: {
                              name: tool.name,
                              category: tool.category,
                              condition: tool.condition,
                              description: tool.description,
                            },
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await removeTool({ toolId: tool._id });
                            showSuccess("Tool listing deleted.");
                          } catch (err) {
                            showError(err, "Could not delete listing.");
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {/* MY REQUESTS */}
          {activeTab === "my_requests" && (
            <div className="space-y-4">
              {!myRequests ? (
                <LoadingBox />
              ) : myRequests.length === 0 ? (
                <EmptyState
                  title="No borrow requests yet"
                  description="Browse available tools and send your first borrow request."
                />
              ) : (
                myRequests.map((loan) => {
                  const statusMeta = LOAN_STATUS_META[loan.status];
                  const overdue = isLoanOverdue(loan.status, loan.endDate);
                  return (
                    <article
                      key={loan._id}
                      className="rounded-2xl border border-slate-200 bg-white p-5"
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-slate-900">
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
                          <p className="mt-1 text-xs text-slate-500">
                            Lender: {loan.ownerName} ·{" "}
                            {formatDate(loan.startDate)} →{" "}
                            {formatDate(loan.endDate)}
                          </p>
                          {loan.note && (
                            <p className="mt-2 text-sm text-slate-600">
                              &ldquo;{loan.note}&rdquo;
                            </p>
                          )}
                        </div>

                        {loan.status === "approved" && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await markReturned({ loanId: loan._id });
                                showSuccess("Loan marked as returned.");
                              } catch (err) {
                                showError(err, "Could not mark loan returned.");
                              }
                            }}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Mark returned
                          </button>
                        )}
                      </div>

                      <AutomationTimeline logs={loan.recentAutomation} />
                    </article>
                  );
                })
              )}
            </div>
          )}

          {/* INCOMING REQUESTS */}
          {activeTab === "incoming" && (
            <div className="space-y-4">
              {!incomingRequests ? (
                <LoadingBox />
              ) : incomingRequests.length === 0 ? (
                <EmptyState
                  title="No incoming requests"
                  description="Requests from neighbors asking to borrow your tools will appear here."
                />
              ) : (
                incomingRequests.map((loan) => {
                  const statusMeta = LOAN_STATUS_META[loan.status];
                  const overdue = isLoanOverdue(loan.status, loan.endDate);
                  return (
                    <article
                      key={loan._id}
                      className="rounded-2xl border border-slate-200 bg-white p-5"
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-slate-900">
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
                          <p className="mt-1 text-xs text-slate-500">
                            Requested by{" "}
                            <span className="font-medium text-slate-700">
                              {loan.borrowerName}
                            </span>{" "}
                            · {formatDate(loan.startDate)} →{" "}
                            {formatDate(loan.endDate)}
                          </p>
                          {loan.note && (
                            <p className="mt-2 text-sm text-slate-600">
                              &ldquo;{loan.note}&rdquo;
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {loan.status === "pending" && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await decideRequest({
                                      loanId: loan._id,
                                      decision: "approved",
                                    });
                                    showSuccess("Request approved.");
                                  } catch (err) {
                                    showError(err, "Could not approve request.");
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-700"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await decideRequest({
                                      loanId: loan._id,
                                      decision: "declined",
                                    });
                                    showSuccess("Request declined.");
                                  } catch (err) {
                                    showError(err, "Could not decline request.");
                                  }
                                }}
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
                              onClick={async () => {
                                try {
                                  await markReturned({ loanId: loan._id });
                                  showSuccess("Loan marked as returned.");
                                } catch (err) {
                                  showError(err, "Could not mark returned.");
                                }
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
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
                })
              )}
            </div>
          )}

          {/* ADMIN PANEL */}
          {activeTab === "admin" && me?.role === "admin" && (
            <div className="space-y-8">
              <div>
                <h2 className="mb-3 text-base font-semibold text-slate-900">
                  Manage Trusted Lenders
                </h2>
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <tr>
                        <th className="px-4 py-3">User</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Listings</th>
                        <th className="px-4 py-3 text-right">Trusted Lender</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(adminUsers ?? []).map((u) => (
                        <tr key={u._id}>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">
                              {u.name}
                            </p>
                            <p className="text-xs text-slate-500">{u.email}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                              {u.role}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {u.listingCount}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await setTrustedLender({
                                    userId: u._id,
                                    trustedLender: !u.trustedLender,
                                  });
                                  showSuccess(
                                    !u.trustedLender
                                      ? `${u.name} marked as Trusted Lender.`
                                      : `Removed Trusted Lender badge from ${u.name}.`
                                  );
                                } catch (err) {
                                  showError(err, "Could not update user.");
                                }
                              }}
                              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition ${
                                u.trustedLender
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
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
                <h2 className="mb-3 text-base font-semibold text-slate-900">
                  All Loans ({adminLoans?.length ?? 0})
                </h2>
                <div className="space-y-3">
                  {(adminLoans ?? []).map((loan) => {
                    const statusMeta = LOAN_STATUS_META[loan.status];
                    const overdue = isLoanOverdue(loan.status, loan.endDate);
                    return (
                      <article
                        key={loan._id}
                        className="rounded-2xl border border-slate-200 bg-white p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900">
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
                            <p className="mt-1 text-xs text-slate-500">
                              {loan.ownerName} → {loan.borrowerName} ·{" "}
                              {formatDate(loan.startDate)} →{" "}
                              {formatDate(loan.endDate)}
                            </p>
                          </div>

                          {loan.status === "approved" && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await markReturned({ loanId: loan._id });
                                  showSuccess("Loan marked returned.");
                                } catch (err) {
                                  showError(err, "Could not mark returned.");
                                }
                              }}
                              className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
          )}
        </section>
      </main>

      <ToolFormModal
        open={toolModal.open}
        mode={toolModal.mode}
        initialValues={toolModal.initialValues}
        onClose={() => setToolModal({ open: false, mode: "create" })}
        onSubmit={async (values) => {
          if (toolModal.mode === "edit" && toolModal.toolId) {
            await updateTool({ toolId: toolModal.toolId, ...values });
            showSuccess("Tool listing updated.");
          } else {
            await createTool(values);
            showSuccess("Tool listing published.");
          }
        }}
      />

      <BorrowRequestModal
        open={borrowModal.open}
        toolName={borrowModal.toolName}
        onClose={() => setBorrowModal({ open: false, toolName: "" })}
        onSubmit={async (values) => {
          if (!borrowModal.toolId) return;
          await requestBorrow({ toolId: borrowModal.toolId, ...values });
          showSuccess("Borrow request sent! Owner notification queued.");
        }}
      />
    </div>
  );
}

function LoadingBox() {
  return (
    <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <Wrench className="mx-auto mb-3 h-6 w-6 text-slate-400" />
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  );
}
