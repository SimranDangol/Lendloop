"use client";

import { Edit3, Trash2 } from "lucide-react";
import type { Id } from "../../../convex/_generated/dataModel";
import type { ToolFormValues } from "@/components/ToolFormModal";
import { getCategoryLabel, getConditionLabel } from "@/lib/constants";
import { AvailabilityBadge, EmptyState, LoadingBox } from "./DashboardShared";
import type { MyToolItem } from "./types";

interface MyListingsTabProps {
  listings: MyToolItem[] | undefined;
  onEdit: (toolId: Id<"tools">, values: ToolFormValues) => void;
  onDelete: (toolId: Id<"tools">) => void;
}

export function MyListingsTab({
  listings,
  onEdit,
  onDelete,
}: MyListingsTabProps) {
  if (!listings) return <LoadingBox />;

  if (listings.length === 0) {
    return (
      <EmptyState
        title="You haven't listed any tools yet"
        description="Share a tool sitting in your garage so neighbors can borrow it."
      />
    );
  }

  return (
    <div className="space-y-4">
      {listings.map((tool) => (
        <article
          key={tool._id}
          className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2DFD8] bg-white p-5 sm:flex-row sm:items-center"
        >
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-[#171717]">
                {tool.name}
              </h3>
              <span className="rounded-md bg-[#F2F0EA] px-2 py-0.5 text-[11px] font-medium text-[#5C5B57]">
                {getCategoryLabel(tool.category)}
              </span>
              <AvailabilityBadge isAvailable={tool.isAvailable} />
            </div>
            <p className="mt-1 text-sm text-[#5C5B57]">{tool.description}</p>
            <p className="mt-1 text-xs text-[#8A8983]">
              Condition: {getConditionLabel(tool.condition)}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onEdit(tool._id, {
                  name: tool.name,
                  category: tool.category,
                  condition: tool.condition,
                  description: tool.description,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D3CB] px-3 py-1.5 text-xs font-medium text-[#171717] transition hover:bg-[#FAF9F6]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(tool._id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
