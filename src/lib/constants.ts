export const TOOL_CATEGORIES = [
  { value: "power_tools", label: "Power Tools" },
  { value: "garden", label: "Garden" },
  { value: "kitchen", label: "Kitchen" },
  { value: "camping", label: "Camping" },
  { value: "automotive", label: "Automotive" },
  { value: "hand_tools", label: "Hand Tools" },
  { value: "other", label: "Other" },
] as const;

export type ToolCategory = (typeof TOOL_CATEGORIES)[number]["value"];

export const TOOL_CONDITIONS = [
  { value: "new", label: "Like New" },
  { value: "good", label: "Good" },
  { value: "fair", label: "Fair" },
  { value: "well_used", label: "Well Used" },
] as const;

export type ToolCondition = (typeof TOOL_CONDITIONS)[number]["value"];

export const LOAN_STATUS_META = {
  pending: {
    label: "Pending",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  approved: {
    label: "Active Loan",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  declined: {
    label: "Declined",
    className: "bg-rose-50 text-rose-800 border-rose-200",
  },
  returned: {
    label: "Returned",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
} as const;

export type LoanStatus = keyof typeof LOAN_STATUS_META;

export function getCategoryLabel(value: string): string {
  return (
    TOOL_CATEGORIES.find((c) => c.value === value)?.label ??
    value.replaceAll("_", " ")
  );
}

export function getConditionLabel(value: string): string {
  return (
    TOOL_CONDITIONS.find((c) => c.value === value)?.label ??
    value.replaceAll("_", " ")
  );
}

export function formatDate(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function isLoanOverdue(status: string, endDate: string): boolean {
  if (status !== "approved") return false;
  const today = new Date().toISOString().slice(0, 10);
  return endDate < today;
}
