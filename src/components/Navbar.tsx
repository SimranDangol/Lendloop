"use client";

import { UserButton } from "@clerk/nextjs";
import { Repeat2, ShieldCheck } from "lucide-react";
import Link from "next/link";

interface NavbarProps {
  role?: "user" | "admin";
  trustedLender?: boolean;
}

export function Navbar({ role, trustedLender }: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-900"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Repeat2 className="h-4 w-4" />
          </span>
          LendLoop
        </Link>

        <div className="flex items-center gap-3">
          {trustedLender && (
            <span className="hidden items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5" />
              Trusted Lender
            </span>
          )}
          {role === "admin" && (
            <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              Admin
            </span>
          )}
          <UserButton afterSignOutUrl="/" />
        </div>
      </div>
    </header>
  );
}
