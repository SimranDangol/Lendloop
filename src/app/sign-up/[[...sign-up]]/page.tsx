import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function SignUpPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F7F5F0] px-4 py-12">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#5C5B57] transition hover:text-[#171717]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to LendLoop
      </Link>
      <Suspense
        fallback={
          <div className="h-[460px] w-full max-w-[400px] animate-pulse rounded-xl border border-[#E7E5E0] bg-white" />
        }
      >
        <SignUp fallbackRedirectUrl="/dashboard" />
      </Suspense>
    </main>
  );
}
