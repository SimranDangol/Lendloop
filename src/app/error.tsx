"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[LendLoop] Unhandled route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F5F0] px-4 text-center">
      <div className="w-full max-w-md rounded-2xl border border-[#E2DFD8] bg-white p-8">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#5C5B57]">
          Something went wrong
        </p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-[#171717]">
          We couldn&apos;t load this page
        </h1>
        <p className="mt-2 text-sm text-[#5C5B57]">
          {error.message || "An unexpected error occurred. Please try again."}
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-[#1D5C43] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#174A36]"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-lg border border-[#D6D3CB] px-4 py-2 text-sm font-medium text-[#171717] transition hover:bg-[#FAF9F6]"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
