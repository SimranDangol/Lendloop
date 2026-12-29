"use client";

import { useEffect, useRef, useState } from "react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { PackagePlus, Shield, X } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { Navbar } from "@/components/Navbar";
import {
  ToolFormModal,
  type ToolFormValues,
} from "@/components/ToolFormModal";
import { BorrowRequestModal } from "@/components/BorrowRequestModal";
import { BrowseToolsTab } from "@/components/dashboard/BrowseToolsTab";
import { MyListingsTab } from "@/components/dashboard/MyListingsTab";
import { LoanListTab } from "@/components/dashboard/LoanListTab";
import { AdminTab } from "@/components/dashboard/AdminTab";
import type { AdminUserItem, TabKey } from "@/components/dashboard/types";
import type { ToolCategory } from "@/lib/constants";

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
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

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
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    setBanner({ type: "success", text });
    bannerTimerRef.current = setTimeout(() => setBanner(null), 4000);
  }

  function showError(err: unknown, fallback: string) {
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    const message = err instanceof Error ? err.message : fallback;
    setBanner({ type: "error", text: message });
  }

  async function runAction(
    action: () => Promise<unknown>,
    successText: string,
    errorFallback: string
  ) {
    try {
      await action();
      showSuccess(successText);
    } catch (err) {
      showError(err, errorFallback);
    }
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

  const handleToggleTrusted = (u: AdminUserItem) =>
    void runAction(
      () =>
        setTrustedLender({
          userId: u._id,
          trustedLender: !u.trustedLender,
        }),
      !u.trustedLender
        ? `${u.name} marked as Trusted Lender.`
        : `Removed Trusted Lender badge from ${u.name}.`,
      "Could not update user."
    );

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
            role={banner.type === "error" ? "alert" : "status"}
            className={`mt-5 flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
              banner.type === "success"
                ? "border-[#1D5C43]/25 bg-[#1D5C43]/10 text-[#1D5C43]"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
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
          {activeTab === "browse" && (
            <BrowseToolsTab
              tools={tools}
              categoryFilter={categoryFilter}
              isAdmin={me?.role === "admin"}
              onCategoryChange={setCategoryFilter}
              onEditTool={(toolId, initialValues) =>
                setToolModal({ open: true, mode: "edit", toolId, initialValues })
              }
              onRequestBorrow={(toolId, toolName) =>
                setBorrowModal({ open: true, toolId, toolName })
              }
              onAdminRemove={(toolId) =>
                void runAction(
                  () => removeTool({ toolId }),
                  "Listing removed by admin.",
                  "Failed to remove listing."
                )
              }
            />
          )}

          {activeTab === "my_listings" && (
            <MyListingsTab
              listings={myListings}
              onEdit={(toolId, initialValues) =>
                setToolModal({ open: true, mode: "edit", toolId, initialValues })
              }
              onDelete={(toolId) =>
                void runAction(
                  () => removeTool({ toolId }),
                  "Tool listing deleted.",
                  "Could not delete listing."
                )
              }
            />
          )}

          {activeTab === "my_requests" && (
            <LoanListTab
              mode="borrower"
              loans={myRequests}
              onMarkReturned={(loanId) =>
                void runAction(
                  () => markReturned({ loanId }),
                  "Loan marked as returned.",
                  "Could not mark loan returned."
                )
              }
            />
          )}

          {activeTab === "incoming" && (
            <LoanListTab
              mode="owner"
              loans={incomingRequests}
              onDecide={(loanId, decision) =>
                void runAction(
                  () => decideRequest({ loanId, decision }),
                  decision === "approved"
                    ? "Request approved."
                    : "Request declined.",
                  decision === "approved"
                    ? "Could not approve request."
                    : "Could not decline request."
                )
              }
              onMarkReturned={(loanId) =>
                void runAction(
                  () => markReturned({ loanId }),
                  "Loan marked as returned.",
                  "Could not mark returned."
                )
              }
            />
          )}

          {activeTab === "admin" && me?.role === "admin" && (
            <AdminTab
              users={adminUsers}
              loans={adminLoans}
              onToggleTrusted={handleToggleTrusted}
              onForceReturn={(loanId) =>
                void runAction(
                  () => markReturned({ loanId }),
                  "Loan marked returned.",
                  "Could not mark returned."
                )
              }
            />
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
