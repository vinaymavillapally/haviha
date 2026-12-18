"use client";

import Link from "next/link";
import { useState } from "react";
import { m, useReducedMotion } from "motion/react";
import { ArrowUpRightIcon } from "@/components/Icons";
import { HAVIHA_EASE } from "@/components/ui/MotionPrimitives";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusIndicator, type SemanticStatus } from "@/components/ui/StatusPill";
import {
  DEMO_AGENT_ACTIVITY,
  DEMO_APPLICATIONS,
  DEMO_CRITICAL_ISSUES,
} from "@/lib/demo-data";

type FeedFilter = "all" | "blockers" | "applications" | "agent";

interface TableRowItem {
  id: string;
  category: "blockers" | "applications" | "agent";
  title: string;
  subtitle: string;
  chipLabel: string;
  status: SemanticStatus;
  statusLabel: string;
  meta: string;
  href: string;
}

const UNIFIED_ROWS: TableRowItem[] = [
  ...DEMO_CRITICAL_ISSUES.slice(0, 2).map((issue) => ({
    id: issue.id,
    category: "blockers" as const,
    title: issue.title,
    subtitle: issue.deterministicFinding,
    chipLabel: "Document",
    status: "warning" as const,
    statusLabel: "Mismatch to fix",
    meta: "Action needed",
    href: issue.actionHref,
  })),
  ...DEMO_APPLICATIONS.slice(0, 2).map((app) => ({
    id: app.id,
    category: "applications" as const,
    title: app.schemeName,
    subtitle: app.currentOwner,
    chipLabel: "Application",
    status:
      app.stage === "Rescue Needed"
        ? ("danger" as const)
        : ("info" as const),
    statusLabel: app.stage,
    meta: `Stage ${app.stageIndex + 1}/5`,
    href: app.href,
  })),
  ...DEMO_AGENT_ACTIVITY.slice(0, 1).map((act) => ({
    id: act.id,
    category: "agent" as const,
    title: act.title,
    subtitle: act.detail,
    chipLabel: "Agent Check",
    status: "success" as const,
    statusLabel: act.verb,
    meta: "Demo Run",
    href: "/documents",
  })),
];

const FILTER_OPTIONS = [
  { id: "all", label: "All" },
  { id: "blockers", label: "Issues" },
  { id: "applications", label: "Apps" },
  { id: "agent", label: "Activity" },
] as const;

export function CriticalAndActivityCard() {
  const [filter, setFilter] = useState<FeedFilter>("all");
  const prefersReduced = useReducedMotion();

  const visibleRows = (
    filter === "all"
      ? UNIFIED_ROWS
      : UNIFIED_ROWS.filter((row) => row.category === filter)
  ).slice(0, 5);

  return (
    <section
      aria-labelledby="activity-card-heading"
      className="overview-glass-card p-4 sm:p-5 flex flex-col justify-between h-full"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 min-h-[44px] mb-4">
          <h2
            id="activity-card-heading"
            className="text-[16px]/[24px] font-medium text-[#111111]"
          >
            Critical Issues &amp; Activity
          </h2>

          <div className="flex items-center gap-2">
            <SegmentedControl
              ariaLabel="Filter issues and activity"
              options={FILTER_OPTIONS}
              value={filter}
              onChange={setFilter}
            />
          </div>
        </div>

        {/* Desktop & Tablet Table (>= 768px; secondary columns appear at lg >= 1024px) */}
        <div className="hidden md:block">
          <div className="h-11 rounded-[14px] bg-[#F5F5F5] px-4 grid grid-cols-[minmax(0,1fr)_140px_48px] lg:grid-cols-[minmax(0,1fr)_116px_138px_100px_48px] items-center text-[13px]/[18px] font-medium text-[#6B716E]">
            <span>Item</span>
            <span className="hidden lg:block">Category</span>
            <span>Status</span>
            <span className="hidden lg:block text-right">Stage / Action</span>
            <span className="sr-only">Open</span>
          </div>

          <m.div
            key={filter}
            initial={{ opacity: 0.4, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: 0.16, ease: HAVIHA_EASE }
            }
            className="mt-1 space-y-1"
          >
            {visibleRows.map((row) => (
              <div
                key={row.id}
                className="min-h-[56px] px-4 py-2 grid grid-cols-[minmax(0,1fr)_140px_48px] lg:grid-cols-[minmax(0,1fr)_116px_138px_100px_48px] items-center rounded-[14px] hover:bg-[rgba(94,234,143,0.08)] transition-colors"
              >
                <div className="min-w-0 pr-3">
                  <p className="text-[14px]/[20px] font-normal text-[#111111] truncate">
                    {row.title}
                  </p>
                  <p className="text-[12px]/[16px] text-[#6B716E] truncate">
                    {row.subtitle}
                  </p>
                </div>

                <div className="hidden lg:block">
                  <span className="inline-flex h-8 items-center rounded-full bg-[#F3F4F3] px-3 text-[12px]/[16px] font-medium text-[#111111]">
                    {row.chipLabel}
                  </span>
                </div>

                <div>
                  <StatusIndicator
                    status={row.status}
                    label={row.statusLabel}
                  />
                </div>

                <div className="hidden lg:block text-right text-[13px]/[18px] text-[#6B716E] tabular-nums">
                  {row.meta}
                </div>

                <div className="flex justify-end">
                  <Link
                    href={row.href}
                    aria-label={`Open ${row.title}`}
                    className="haviha-btn-interactive flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111] hover:bg-[#ECEEEC] focus-visible:outline-2 focus-visible:outline-[#111111]"
                  >
                    <ArrowUpRightIcon size={16} />
                  </Link>
                </div>
              </div>
            ))}
          </m.div>
        </div>

        {/* Mobile List Cards (< 768px) per Section 2.7 */}
        <m.div
          key={`mobile-${filter}`}
          initial={{ opacity: 0.4, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            prefersReduced
              ? { duration: 0 }
              : { duration: 0.16, ease: HAVIHA_EASE }
          }
          className="md:hidden space-y-2"
        >
          {visibleRows.map((row) => (
            <Link
              key={row.id}
              href={row.href}
              className="block rounded-[14px] bg-[#F5F5F5] px-4 py-3.5 space-y-2 min-h-[56px] active:bg-[#ECEEEC] transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-[14px]/[20px] font-medium text-[#111111]">
                  {row.title}
                </p>
                <StatusIndicator
                  status={row.status}
                  label={row.statusLabel}
                  className="shrink-0"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-7 items-center rounded-full bg-white px-3 text-[12px]/[16px] font-medium text-[#111111]">
                  {row.chipLabel}
                </span>
                <span className="text-[12px]/[16px] text-[#6B716E] tabular-nums">
                  {row.meta}
                </span>
              </div>
            </Link>
          ))}
        </m.div>
      </div>

      <div className="mt-3 pt-2 flex justify-end">
        <Link
          href="/tracker"
          className="inline-flex items-center h-8 px-2 rounded-full text-[13px]/[18px] font-medium text-[#111111] hover:bg-[#F5F5F5] transition-colors"
        >
          View all
        </Link>
      </div>
    </section>
  );
}
