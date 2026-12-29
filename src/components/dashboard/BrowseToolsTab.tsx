"use client";

import { Edit3, ShieldCheck, Trash2 } from "lucide-react";
import type { Id } from "../../../convex/_generated/dataModel";
import type { ToolFormValues } from "@/components/ToolFormModal";
import {
  TOOL_CATEGORIES,
  getCategoryLabel,
  getConditionLabel,
  type ToolCategory,
} from "@/lib/constants";
import { AvailabilityBadge, EmptyState } from "./DashboardShared";
import type { ToolListItem } from "./types";

interface BrowseToolsTabProps {
  tools: ToolListItem[] | undefined;
  categoryFilter: ToolCategory | "all";
  isAdmin: boolean;
  onCategoryChange: (next: ToolCategory | "all") => void;
  onEditTool: (toolId: Id<"tools">, values: ToolFormValues) => void;
  onRequestBorrow: (toolId: Id<"tools">, toolName: string) => void;
  onAdminRemove: (toolId: Id<"tools">) => void;
}

export function BrowseToolsTab({
  tools,
  categoryFilter,
  isAdmin,
  onCategoryChange,
  onEditTool,
  onRequestBorrow,
  onAdminRemove,
}: BrowseToolsTabProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onCategoryChange("all")}
          className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
            categoryFilter === "all"
              ? "border-[#171717] bg-[#171717] text-white"
              : "border-[#E2DFD8] bg-white text-[#5C5B57] hover:border-[#CBC7BE] hover:text-[#171717]"
          }`}
        >
          All categories
        </button>
        {TOOL_CATEGORIES.map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => onCategoryChange(c.value)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
              categoryFilter === c.value
                ? "border-[#171717] bg-[#171717] text-white"
                : "border-[#E2DFD8] bg-white text-[#5C5B57] hover:border-[#CBC7BE] hover:text-[#171717]"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {!tools ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl border border-[#E2DFD8] bg-white"
            />
          ))}
        </div>
      ) : tools.length === 0 ? (
        <EmptyState
          title="No tools match this filter"
          description="Try another category or list the first tool yourself."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => (
            <article
              key={tool._id}
              className="flex flex-col justify-between rounded-2xl border border-[#E2DFD8] bg-white p-5 shadow-2xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-md bg-[#F2F0EA] px-2 py-0.5 text-[11px] font-medium text-[#5C5B57]">
                    {getCategoryLabel(tool.category)}
                  </span>
                  <AvailabilityBadge isAvailable={tool.isAvailable} />
                </div>

                <h3 className="mt-3 text-base font-semibold text-[#171717]">
                  {tool.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-sm text-[#5C5B57]">
                  {tool.description}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#5C5B57]">
                  <span>Condition: {getConditionLabel(tool.condition)}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    {tool.isMine ? "Listed by you" : tool.ownerName}
                    {tool.ownerTrustedLender && (
                      <ShieldCheck
                        className="h-3.5 w-3.5 text-[#1D5C43]"
                        aria-label="Trusted Lender"
                      />
                    )}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-[#ECEAE4] pt-3">
                {tool.isMine ? (
                  <button
                    type="button"
                    onClick={() =>
                      onEditTool(tool._id, {
                        name: tool.name,
                        category: tool.category,
                        condition: tool.condition,
                        description: tool.description,
                      })
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#D6D3CB] px-3 py-2 text-xs font-medium text-[#171717] transition hover:bg-[#FAF9F6]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit listing
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!tool.isAvailable}
                    onClick={() => onRequestBorrow(tool._id, tool.name)}
                    className="flex-1 rounded-lg bg-[#171717] px-3 py-2 text-xs font-medium text-white transition hover:bg-[#2B2B29] disabled:cursor-not-allowed disabled:bg-[#EAE7E0] disabled:text-[#8A8983]"
                  >
                    {tool.isAvailable
                      ? "Request to borrow"
                      : "Currently borrowed"}
                  </button>
                )}

                {isAdmin && !tool.isMine && (
                  <button
                    type="button"
                    onClick={() => onAdminRemove(tool._id)}
                    title="Admin: Remove listing"
                    className="rounded-lg border border-rose-200 p-2 text-rose-600 transition hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
