"use client";

import { useSyncExternalStore } from "react";
import { UserButton } from "@clerk/nextjs";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";

const emptySubscribe = () => () => {};

interface NavbarProps {
  role?: "user" | "admin";
  trustedLender?: boolean;
}

export function Navbar({ role, trustedLender }: NavbarProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  return (
    <header className="sticky top-0 z-30 border-b border-[#E7E5E0] bg-[#F7F5F0]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/dashboard"
          className="text-[15px] font-semibold tracking-tight text-[#171717]"
        >
          LendLoop<span className="text-[#1D5C43]">.</span>
        </Link>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {trustedLender && (
            <span className="hidden items-center gap-1 rounded-md border border-[#1D5C43]/20 bg-[#1D5C43]/5 px-2.5 py-1 text-xs font-medium text-[#1D5C43] sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5" />
              Trusted Lender
            </span>
          )}
          {role === "admin" && (
            <span className="rounded-md border border-[#D6D3CB] bg-white px-2.5 py-1 text-xs font-medium text-[#5C5B57]">
              Admin
            </span>
          )}
          {mounted ? (
            <UserButton />
          ) : (
            <div className="h-8 w-8 rounded-full bg-[#E7E5E0]" />
          )}
        </div>
      </div>
    </header>
  );
}
