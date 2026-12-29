import { Wrench } from "lucide-react";

export function LoadingBox() {
  return (
    <div className="h-32 animate-pulse rounded-2xl border border-[#E2DFD8] bg-white" />
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#D6D3CB] bg-white p-10 text-center">
      <Wrench className="mx-auto mb-3 h-6 w-6 text-[#8A8983]" />
      <h3 className="text-sm font-semibold text-[#171717]">{title}</h3>
      <p className="mt-1 text-xs text-[#5C5B57]">{description}</p>
    </div>
  );
}

export function AvailabilityBadge({ isAvailable }: { isAvailable: boolean }) {
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
        isAvailable
          ? "border-[#1D5C43]/25 bg-[#1D5C43]/10 text-[#1D5C43]"
          : "border-amber-200 bg-amber-50 text-amber-800"
      }`}
    >
      {isAvailable ? "Available" : "On loan"}
    </span>
  );
}
