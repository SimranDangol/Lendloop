"use client";

import { useSyncExternalStore } from "react";
import { SignInButton, useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { ArrowRight, ArrowUpRight, Wrench } from "lucide-react";
import Link from "next/link";
import { api } from "../../convex/_generated/api";
import { getCategoryLabel } from "@/lib/constants";

function PublicToolsBoard() {
  const tools = useQuery(api.tools.listPublic);

  if (tools === undefined) {
    return (
      <div className="divide-y divide-[#E7E5E0] overflow-hidden rounded-xl border border-[#E7E5E0] bg-white">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="flex items-center justify-between px-4 py-4 sm:px-6"
          >
            <div className="h-4 w-40 animate-pulse rounded bg-stone-200/80" />
            <div className="h-4 w-24 animate-pulse rounded bg-stone-100" />
          </div>
        ))}
      </div>
    );
  }

  if (tools.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#D6D3CB] bg-white/70 px-6 py-12 text-center">
        <Wrench className="mx-auto mb-3 h-6 w-6 text-stone-400" strokeWidth={1.75} />
        <p className="text-sm font-medium text-[#171717]">
          No tools are posted as available right now.
        </p>
        <p className="mt-1 text-xs text-[#5C5B57]">
          Sign in to list the first drill, ladder, or tent for your street.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#E7E5E0] bg-white">
      {/* Table header on sm+ */}
      <div className="hidden grid-cols-[1fr_180px_110px] border-b border-[#E7E5E0] bg-[#FAF9F6] px-6 py-2.5 text-[11px] font-medium uppercase tracking-wider text-[#5C5B57] sm:grid">
        <span>Tool</span>
        <span>Category</span>
        <span className="text-right">Status</span>
      </div>

      <ul className="divide-y divide-[#ECEAE4]">
        {tools.map((tool) => (
          <li
            key={tool._id}
            className="flex flex-col gap-1.5 px-4 py-4 transition-colors hover:bg-[#FAF9F6] sm:grid sm:grid-cols-[1fr_180px_110px] sm:items-center sm:gap-4 sm:px-6"
          >
            <span className="truncate text-sm font-medium text-[#171717]">
              {tool.name}
            </span>
            <span className="text-xs text-[#5C5B57] sm:text-sm">
              {getCategoryLabel(tool.category)}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D5C43] sm:justify-end">
              <span className="h-1.5 w-1.5 rounded-full bg-[#1D5C43]" />
              Available
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const STEPS = [
  {
    num: "01",
    title: "Browse your block",
    desc: "See what neighbors have ready to lend without exposing anyone's personal details.",
  },
  {
    num: "02",
    title: "Request exact dates",
    desc: "Pick pickup and return days. Owners approve or decline right from their dashboard.",
  },
  {
    num: "03",
    title: "Stay on schedule",
    desc: "Automated n8n workflows handle status updates and gentle overdue reminders.",
  },
];

const emptySubscribe = () => () => {};

function CurrentYear() {
  const year = useSyncExternalStore(
    emptySubscribe,
    () => new Date().getFullYear(),
    () => null
  );
  return <span suppressHydrationWarning>{year ?? ""}</span>;
}

export default function LandingPage() {
  const { isSignedIn } = useAuth();
  const hasConvex = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F5F0]">
      {/* Minimal sticky header */}
      <header className="sticky top-0 z-30 border-b border-[#E7E5E0] bg-[#F7F5F0]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="text-[15px] font-semibold tracking-tight text-[#171717]"
          >
            LendLoop<span className="text-[#1D5C43]">.</span>
          </Link>

          {!isSignedIn ? (
            <SignInButton mode="redirect" forceRedirectUrl="/dashboard">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#2B2B29] sm:px-4 sm:text-sm"
              >
                Sign in to lend or borrow
              </button>
            </SignInButton>
          ) : (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D5C43] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#174A36] sm:px-4 sm:text-sm"
            >
              Dashboard
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        {/* Asymmetric editorial hero */}
        <section className="grid gap-10 border-b border-[#E2DFD8] pb-12 lg:grid-cols-[1.25fr_0.9fr] lg:items-end lg:gap-16 lg:pb-16">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#5C5B57]">
              Neighborhood tool board
            </p>
            <h1 className="mt-4 max-w-xl text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-[#171717] sm:text-5xl lg:text-[54px]">
              Borrow what you need. Lend what you don&apos;t.
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-[#5C5B57] sm:text-base">
              A quiet, shared inventory for drills, ladders, garden gear, and
              weekend tools. Owners approve every loan, and reminders happen
              automatically.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {!isSignedIn ? (
                <SignInButton mode="redirect" forceRedirectUrl="/dashboard">
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#1D5C43] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#174A36]"
                  >
                    Sign in to lend or borrow
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </SignInButton>
              ) : (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1D5C43] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#174A36]"
                >
                  Open your dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              <a
                href="#available-tools"
                className="inline-flex items-center rounded-lg border border-[#D6D3CB] bg-transparent px-4 py-2.5 text-sm font-medium text-[#171717] transition hover:bg-white"
              >
                See available tools
              </a>
            </div>
          </div>

          {/* Grounded 3-step ledger instead of fluffy icon cards */}
          <ol className="divide-y divide-[#E2DFD8] border-t border-[#E2DFD8] lg:border-t-0">
            {STEPS.map((step) => (
              <li
                key={step.num}
                className="flex gap-4 py-4 first:lg:pt-0 last:pb-0"
              >
                <span className="mt-0.5 font-mono text-xs text-[#5C5B57]">
                  {step.num}
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[#171717]">
                    {step.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#5C5B57] sm:text-[13px]">
                    {step.desc}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Read-only public board */}
        <section id="available-tools" className="pt-12 lg:pt-14">
          <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-[#171717]">
                Available right now
              </h2>
              <p className="mt-0.5 text-xs text-[#5C5B57] sm:text-sm">
                Read-only preview — owner names and contact details stay hidden
                until you sign in.
              </p>
            </div>
          </div>

          {hasConvex ? (
            <PublicToolsBoard />
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-5 text-sm text-amber-900">
              Convex is not connected yet. Add{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                NEXT_PUBLIC_CONVEX_URL
              </code>{" "}
              to <code className="font-mono text-xs">.env.local</code> and run{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                npx convex dev
              </code>
              .
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-[#E7E5E0] bg-[#F7F5F0]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-[#5C5B57] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>© <CurrentYear /> LendLoop</span>
          <span>Shared neighborhood inventory · Backed by Clerk, Convex &amp; n8n</span>
        </div>
      </footer>
    </div>
  );
}
