"use client";

import { useState } from "react";
import { X } from "lucide-react";
import {
  TOOL_CATEGORIES,
  TOOL_CONDITIONS,
  type ToolCategory,
  type ToolCondition,
} from "@/lib/constants";

export interface ToolFormValues {
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
}

interface ToolFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  initialValues?: ToolFormValues;
  onClose: () => void;
  onSubmit: (values: ToolFormValues) => Promise<void>;
}

const DEFAULT_VALUES: ToolFormValues = {
  name: "",
  category: "power_tools",
  condition: "good",
  description: "",
};

export function ToolFormModal({
  open,
  mode,
  initialValues,
  onClose,
  onSubmit,
}: ToolFormModalProps) {
  if (!open) return null;

  const formKey = `${mode}:${initialValues?.name ?? ""}:${initialValues?.category ?? ""}:${initialValues?.condition ?? ""}`;

  return (
    <ToolFormModalContent
      key={formKey}
      mode={mode}
      initialValues={initialValues}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

function ToolFormModalContent({
  mode,
  initialValues,
  onClose,
  onSubmit,
}: Omit<ToolFormModalProps, "open">) {
  const [values, setValues] = useState<ToolFormValues>(
    initialValues ?? DEFAULT_VALUES
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!values.name.trim()) {
      setError("Please enter a tool name.");
      return;
    }
    if (!values.description.trim()) {
      setError("Please add a short description.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        ...values,
        name: values.name.trim(),
        description: values.description.trim(),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save tool listing."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {mode === "create" ? "List a tool" : "Edit tool listing"}
          </h2>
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
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Tool name
            </label>
            <input
              type="text"
              maxLength={80}
              value={values.name}
              onChange={(e) => setValues({ ...values, name: e.target.value })}
              placeholder="e.g. Cordless Impact Driver"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                value={values.category}
                onChange={(e) =>
                  setValues({
                    ...values,
                    category: e.target.value as ToolCategory,
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              >
                {TOOL_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Condition
              </label>
              <select
                value={values.condition}
                onChange={(e) =>
                  setValues({
                    ...values,
                    condition: e.target.value as ToolCondition,
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              >
                {TOOL_CONDITIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Short description
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={values.description}
              onChange={(e) =>
                setValues({ ...values, description: e.target.value })
              }
              placeholder="Include accessories, battery status, or pickup notes."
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
              {submitting
                ? "Saving..."
                : mode === "create"
                  ? "Publish tool"
                  : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
