"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ClockIcon,
  DocumentIcon,
} from "@/components/Icons";
import {
  DEMO_AGENT_ACTIVITY,
  DEMO_APPLICATIONS,
  DEMO_CRITICAL_ISSUES,
} from "@/lib/demo-data";

type FeedFilter = "all" | "blockers" | "applications" | "agent";

interface ActivityRow {
  id: string;
  category: "blockers" | "applications" | "agent";
  title: string;
  subtitle: string;
  pillLabel?: string;
  pillClass?: string;
  rightText: string;
  rightTone?: "red" | "neutral";
  href: string;
  icon: "alert" | "clock" | "check" | "doc";
}

const UNIFIED_ROWS: ActivityRow[] = [
  ...DEMO_CRITICAL_ISSUES.slice(0, 2).map((issue) => ({
    id: issue.id,
    category: "blockers" as const,
    title: issue.title,
    subtitle: issue.deterministicFinding,
    pillLabel: issue.severity === "critical" ? "Needs fix" : "Pending",
    pillClass: "bg-[#faf2ec] text-[#b85a2c]",
    rightText: "Action needed",
    rightTone: "red" as const,
    href: issue.actionHref,
    icon: "alert" as const,
  })),
  ...DEMO_APPLICATIONS.slice(0, 2).map((app) => ({
    id: app.id,
    category: "applications" as const,
    title: app.schemeName,
    subtitle: app.currentOwner,
    pillLabel: app.stage === "Rescue Needed" ? "Hold" : "In progress",
    pillClass:
      app.stage === "Rescue Needed"
        ? "bg-[#faf2ec] text-[#b85a2c]"
        : "bg-[#eef4fc] text-[#2563eb]",
    rightText: `Stage ${app.stageIndex + 1}/5`,
    rightTone: "neutral" as const,
    href: app.href,
    icon: "clock" as const,
  })),
  ...DEMO_AGENT_ACTIVITY.slice(0, 2).map((act) => ({
    id: act.id,
    category: "agent" as const,
    title: act.title,
    subtitle: act.detail,
    pillLabel: act.verb === "Checked" ? "Completed" : undefined,
    pillClass: "bg-[#eef7f1] text-[#1f7a4c]",
    rightText: "Inspect",
    rightTone: "neutral" as const,
    href: "/documents",
    icon: act.verb === "Checked" ? ("check" as const) : ("doc" as const),
  })),
];

function RowIcon({ type }: { type: ActivityRow["icon"] }) {
  if (type === "alert") {
    return <AlertTriangleIcon className="h-4 w-4 text-[#c8372d]" />;
  }
  if (type === "clock") {
    return <ClockIcon className="h-4 w-4 text-[#2563eb]" />;
  }
  if (type === "check") {
    return <CheckCircleIcon className="h-4 w-4 text-[#1f7a4c]" />;
  }
  return <DocumentIcon className="h-4 w-4 text-[#52555d]" />;
}

export function CriticalAndActivityCard() {
  const [filter, setFilter] = useState<FeedFilter>("all");

  const visibleRows =
    filter === "all"
      ? UNIFIED_ROWS
      : UNIFIED_ROWS.filter((row) => row.category === filter);

  return (
    <section
      aria-labelledby="activity-card-heading"
      className="ref-card p-6 sm:p-7 flex flex-col justify-between h-full"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h2
            id="activity-card-heading"
            className="font-text text-[16px] font-normal text-[#26282e]"
          >
            Critical Issues &amp; Activity
          </h2>

          <div className="flex items-center gap-3">
            <div className="inline-flex rounded-full bg-[#f3f4f6] p-1">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "blockers", label: "Issues" },
                  { id: "applications", label: "Apps" },
                  { id: "agent", label: "Activity" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer ${
                    filter === tab.id
                      ? "bg-white text-[#111214] shadow-2xs"
                      : "text-[#52555d] hover:text-[#111214]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Link
              href="/tracker"
              className="text-[12.5px] font-normal text-[#8e9098] hover:text-[#111214] transition-colors shrink-0"
            >
              View All
            </Link>
          </div>
        </div>

        {/* Soft pill-row layout matching reference Recent Transactions */}
        <div className="space-y-2.5">
          {visibleRows.map((row) => (
            <Link
              key={row.id}
              href={row.href}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[18px] bg-[#f8f9fb] hover:bg-[#f2f4f8] px-4 py-3.5 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_1px_4px_rgba(17,18,20,0.05)]">
                  <RowIcon type={row.icon} />
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[#111214] leading-snug">
                    {row.title}
                  </p>
                  <p className="text-[12px] text-[#8e9098] line-clamp-1 mt-0.5">
                    {row.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 pl-13 sm:pl-0 shrink-0">
                {row.pillLabel ? (
                  <span
                    className={`rounded-full px-3 py-1 text-[11.5px] font-medium ${row.pillClass}`}
                  >
                    {row.pillLabel}
                  </span>
                ) : null}
                <span
                  className={`text-[13.5px] font-medium whitespace-nowrap ${
                    row.rightTone === "red"
                      ? "text-[#c8372d]"
                      : "text-[#111214]"
                  }`}
                >
                  {row.rightText}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
