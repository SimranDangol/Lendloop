"use client";

import { useState } from "react";
import { X } from "lucide-react";

interface BorrowRequestModalProps {
  open: boolean;
  toolName: string;
  onClose: () => void;
  onSubmit: (values: {
    startDate: string;
    endDate: string;
    note?: string;
  }) => Promise<void>;
}

function getIsoOffset(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function BorrowRequestModal({
  open,
  toolName,
  onClose,
  onSubmit,
}: BorrowRequestModalProps) {
  if (!open) return null;

  return (
    <BorrowRequestModalContent
      key={toolName}
      toolName={toolName}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

function BorrowRequestModalContent({
  toolName,
  onClose,
  onSubmit,
}: Omit<BorrowRequestModalProps, "open">) {
  const [startDate, setStartDate] = useState(() => getIsoOffset(0));
  const [endDate, setEndDate] = useState(() => getIsoOffset(2));
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (endDate < startDate) {
      setError("Return date cannot be earlier than start date.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        startDate,
        endDate,
        note: note.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit borrow request."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Request to borrow
            </h2>
            <p className="text-xs text-slate-500">{toolName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Pickup date
              </label>
              <input
                type="date"
                min={startDate || undefined}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Return date
              </label>
              <input
                type="date"
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Note to owner <span className="text-slate-400">(optional)</span>
            </label>
            <textarea
              rows={2}
              maxLength={250}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Putting up two shelves on Saturday afternoon."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#1D5C43] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#174A36] disabled:opacity-60"
            >
              {submitting ? "Sending..." : "Send request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
