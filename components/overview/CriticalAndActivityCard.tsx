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
  pillLabel: string;
  pillClass: string;
  metaLabel: string;
  actionLabel: string;
  href: string;
  icon: "alert" | "clock" | "check" | "doc";
}

const UNIFIED_ROWS: ActivityRow[] = [
  ...DEMO_CRITICAL_ISSUES.slice(0, 2).map((issue) => ({
    id: issue.id,
    category: "blockers" as const,
    title: issue.title,
    subtitle: `${issue.sourceLabel} · ${issue.deterministicFinding}`,
    pillLabel: issue.severity === "critical" ? "Critical" : "Hold",
    pillClass:
      issue.severity === "critical"
        ? "bg-[#fef2f2] text-[#d93829]"
        : "bg-[#fff4eb] text-[#b45309]",
    metaLabel: issue.slashTag,
    actionLabel: issue.actionLabel,
    href: issue.actionHref,
    icon: "alert" as const,
  })),
  ...DEMO_APPLICATIONS.slice(0, 2).map((app) => ({
    id: app.id,
    category: "applications" as const,
    title: app.schemeName,
    subtitle: app.currentOwner,
    pillLabel: app.stage,
    pillClass:
      app.stage === "Rescue Needed"
        ? "bg-[#fef2f2] text-[#d93829]"
        : app.stage === "Verification Pending"
          ? "bg-[#fff4eb] text-[#b45309]"
          : "bg-[#eff6ff] text-[#2563eb]",
    metaLabel: `Stage ${app.stageIndex + 1}/5`,
    actionLabel: app.stage === "Rescue Needed" ? "Rescue" : "Inspect",
    href: app.href,
    icon: "clock" as const,
  })),
  ...DEMO_AGENT_ACTIVITY.slice(0, 2).map((act) => ({
    id: act.id,
    category: "agent" as const,
    title: act.title,
    subtitle: `${act.timestampLabel} · ${act.layerTag}`,
    pillLabel: act.verb,
    pillClass:
      act.verb === "Detected"
        ? "bg-[#fef2f2] text-[#d93829]"
        : "bg-[#ecfdf3] text-[#15803d]",
    metaLabel: act.slashTag ?? "Demo Check",
    actionLabel: "Details",
    href: "/documents",
    icon: act.verb === "Checked" ? ("check" as const) : ("doc" as const),
  })),
];

function RowIcon({ type }: { type: ActivityRow["icon"] }) {
  if (type === "alert") {
    return <AlertTriangleIcon className="h-4 w-4 text-[#d93829]" />;
  }
  if (type === "clock") {
    return <ClockIcon className="h-4 w-4 text-[#2563eb]" />;
  }
  if (type === "check") {
    return <CheckCircleIcon className="h-4 w-4 text-[#15803d]" />;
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
      className="ref-card p-5 sm:p-6 flex flex-col justify-between h-full"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2
            id="activity-card-heading"
            className="font-display text-[17px] font-medium text-[#111214]"
          >
            Critical Issues &amp; Activity
          </h2>

          <div className="flex items-center gap-3">
            <div className="inline-flex rounded-full bg-[#f2f3f5] p-0.5 border border-black/[0.04]">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "blockers", label: "Blockers" },
                  { id: "applications", label: "Apps" },
                  { id: "agent", label: "Agent Log" },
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
              className="text-[12.5px] font-medium text-[#8e9098] hover:text-[#111214] transition-colors shrink-0"
            >
              View All
            </Link>
          </div>
        </div>

        {/* Reference-style borderless rows */}
        <div className="divide-y divide-black/[0.05]">
          {visibleRows.map((row) => (
            <div
              key={row.id}
              className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f4f5f7] border border-black/[0.05]">
                  <RowIcon type={row.icon} />
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-medium text-[#111214] leading-snug">
                    {row.title}
                  </p>
                  <p className="text-[11.5px] text-[#8e9098] line-clamp-1">
                    {row.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 pl-13 sm:pl-0 shrink-0">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${row.pillClass}`}
                >
                  {row.pillLabel}
                </span>
                <span className="hidden md:inline font-mono text-[11px] text-[#8e9098]">
                  {row.metaLabel}
                </span>
                <Link
                  href={row.href}
                  className="text-[12.5px] font-medium text-[#2563eb] hover:text-[#102b55] whitespace-nowrap"
                >
                  {row.actionLabel} →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-4 pt-3 border-t border-black/[0.05] text-[11.5px] text-[#8e9098]">
        Synthetic demonstration trace · Rule validations are separated from AI
        guidance.
      </p>
    </section>
  );
}
