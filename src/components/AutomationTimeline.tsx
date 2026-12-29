"use client";

import { formatDistanceToNow } from "date-fns";
import { AlertCircle, CheckCircle2, Clock } from "lucide-react";

export interface AutomationLogItem {
  _id: string;
  eventType: string;
  channel: string;
  summary: string;
  status: "queued" | "sent" | "failed" | "skipped";
  createdAt: number;
}

export function AutomationTimeline({ logs }: { logs: AutomationLogItem[] }) {
  if (logs.length === 0) return null;

  return (
    <div className="mt-4 border-t border-[#ECEAE4] pt-3">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[#5C5B57]">
        Automation activity
      </p>
      <ul className="space-y-1.5">
        {logs.slice(0, 3).map((log) => {
          const timeAgo = formatDistanceToNow(new Date(log.createdAt), {
            addSuffix: true,
          });
          const icon =
            log.status === "sent" ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1D5C43]" />
            ) : log.status === "failed" ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
            ) : (
              <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            );

          return (
            <li
              key={log._id}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs text-[#5C5B57]"
            >
              <span className="inline-flex items-center gap-1.5">
                {icon}
                <span className="text-[#171717]">{log.summary}</span>
                <span className="text-[#8A8983]">· {log.channel}</span>
              </span>
              <span className="text-[11px] text-[#8A8983]">{timeAgo}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
