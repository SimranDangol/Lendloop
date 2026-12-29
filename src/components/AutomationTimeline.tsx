"use client";

import { formatDistanceToNow } from "date-fns";
import { Activity, AlertCircle, CheckCircle2, Clock } from "lucide-react";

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
    <div className="mt-3 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3">
      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        <Activity className="h-3.5 w-3.5" />
        Recent automation activity
      </div>
      <ul className="space-y-1.5">
        {logs.slice(0, 3).map((log) => {
          const timeAgo = formatDistanceToNow(new Date(log.createdAt), {
            addSuffix: true,
          });
          const icon =
            log.status === "sent" ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : log.status === "failed" ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
            ) : (
              <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            );

          return (
            <li
              key={log._id}
              className="flex items-start justify-between gap-3 text-xs text-slate-600"
            >
              <span className="flex items-center gap-1.5">
                {icon}
                <span>
                  <span className="font-medium text-slate-800">
                    {log.summary}
                  </span>{" "}
                  <span className="text-slate-400">({log.channel})</span>
                </span>
              </span>
              <span className="shrink-0 text-[11px] text-slate-400">
                {timeAgo}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
