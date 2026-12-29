import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F5F0] px-4 text-center">
      <div className="w-full max-w-md rounded-2xl border border-[#E2DFD8] bg-white p-8">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#5C5B57]">
          404
        </p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-[#171717]">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-[#5C5B57]">
          The page you&apos;re looking for doesn&apos;t exist or has moved.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="rounded-lg bg-[#1D5C43] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#174A36]"
          >
            Open dashboard
          </Link>
          <Link
            href="/"
            className="rounded-lg border border-[#D6D3CB] px-4 py-2 text-sm font-medium text-[#171717] transition hover:bg-[#FAF9F6]"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
