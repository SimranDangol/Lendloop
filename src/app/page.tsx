"use client";

import { SignedIn, SignedOut, SignInButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { ArrowRight, Repeat2, ShieldCheck, Wrench } from "lucide-react";
import Link from "next/link";
import { api } from "../../convex/_generated/api";
import { getCategoryLabel } from "@/lib/constants";

function PublicToolsList() {
  const tools = useQuery(api.tools.listPublic);

  if (tools === undefined) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
          />
        ))}
      </div>
    );
  }

  if (tools.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <Wrench className="mx-auto mb-3 h-7 w-7 text-slate-400" />
        <p className="text-sm font-medium text-slate-700">
          No tools listed as available right now.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Sign in to be the first neighbor to list a tool.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((tool) => (
        <article
          key={tool._id}
          className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-4 shadow-2xs transition hover:border-emerald-200"
        >
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-slate-900">
              {tool.name}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {getCategoryLabel(tool.category)}
            </p>
          </div>
          <span className="ml-3 shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
            Available
          </span>
        </article>
      ))}
    </div>
  );
}

export default function LandingPage() {
  const hasConvex = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

  return (
    <div className="min-h-screen bg-[#fafaf8]">
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Repeat2 className="h-4 w-4" />
            </span>
            LendLoop
          </div>

          <SignedOut>
            <SignInButton mode="redirect" forceRedirectUrl="/dashboard">
              <button
                type="button"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
              >
                Sign in to lend or borrow
              </button>
            </SignInButton>
          </SignedOut>

          <SignedIn>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700"
            >
              Open dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          </SignedIn>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20">
        <section className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            Neighborhood tool-lending board
          </span>
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Borrow what you need.{" "}
            <span className="text-emerald-700">Lend what you don&apos;t.</span>
          </h1>
          <p className="mt-4 text-base text-slate-600 sm:text-lg">
            Share ladders, drills, camping gear, and kitchen appliances with
            trusted neighbors—backed by automated request updates and gentle
            overdue reminders.
          </p>

          <div className="mt-8 flex justify-center">
            <SignedOut>
              <SignInButton mode="redirect" forceRedirectUrl="/dashboard">
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  Sign in to lend or borrow
                  <ArrowRight className="h-4 w-4" />
                </button>
              </SignInButton>
            </SignedOut>
            <SignedIn>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
              >
                Go to your dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            </SignedIn>
          </div>
        </section>

        <section className="mt-16">
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              Currently available tools
            </h2>
            <p className="text-xs text-slate-500">
              Read-only preview · Owner details hidden until signed in
            </p>
          </div>

          {hasConvex ? (
            <PublicToolsList />
          ) : (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
              Convex is not configured yet. Set{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                NEXT_PUBLIC_CONVEX_URL
              </code>{" "}
              in <code className="font-mono text-xs">.env.local</code> and run{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                npx convex dev
              </code>{" "}
              to load live tools.
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
