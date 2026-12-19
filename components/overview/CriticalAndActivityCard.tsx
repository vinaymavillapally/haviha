"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import { ArrowUpRightIcon } from "@/components/Icons";
import { useStudentSession } from "@/components/providers/StudentSessionProvider";
import { HAVIHA_EASE } from "@/components/ui/MotionPrimitives";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusIndicator, type SemanticStatus } from "@/components/ui/StatusPill";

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

const FILTER_OPTIONS = [
  { id: "all", label: "All" },
  { id: "blockers", label: "Issues" },
  { id: "applications", label: "Apps" },
  { id: "agent", label: "Docs" },
] as const;

export function CriticalAndActivityCard() {
  const { healthReport, applications, documents, dataLoading, initializing } =
    useStudentSession();
  const [filter, setFilter] = useState<FeedFilter>("all");
  const prefersReduced = useReducedMotion();

  const unifiedRows = useMemo<TableRowItem[]>(() => {
    const issueRows: TableRowItem[] = (healthReport?.issues ?? [])
      .slice(0, 3)
      .map((issue, idx) => ({
        id: `issue-${issue.code}-${idx}`,
        category: "blockers",
        title: issue.affected_document ?? "Document Check",
        subtitle: issue.message,
        chipLabel: "Health Issue",
        status:
          issue.severity === "critical"
            ? "danger"
            : issue.is_blocking
              ? "warning"
              : "info",
        statusLabel:
          issue.severity === "critical"
            ? "Mismatch"
            : issue.is_blocking
              ? "Action needed"
              : "Advisory",
        meta: issue.is_blocking ? "Blocking" : "Optional",
        href: "/documents",
      }));

    const appRows: TableRowItem[] = applications.slice(0, 3).map((app) => ({
      id: `app-${app.id}`,
      category: "applications",
      title: app.scholarship.name,
      subtitle: `${app.application_reference} · ${app.progress.delay_indicator.elapsed_days_in_current_stage}d in stage`,
      chipLabel: "Application",
      status:
        app.status === "Rejected"
          ? "danger"
          : app.status === "Approved" || app.status === "Disbursed"
            ? "success"
            : "info",
      statusLabel: app.status,
      meta: `${app.progress.completed_stages.length}/${app.progress.pipeline_stages.length} done`,
      href: "/tracker",
    }));

    const docRows: TableRowItem[] = documents.slice(0, 3).map((doc) => ({
      id: `doc-${doc.id}`,
      category: "agent",
      title: `${doc.document_type} (${doc.file_name})`,
      subtitle: doc.verification_notes ?? doc.analysis_error ?? "Uploaded to vault",
      chipLabel: "Document",
      status:
        doc.verification_status === "Verified"
          ? "success"
          : doc.verification_status === "Mismatch"
            ? "danger"
            : "warning",
      statusLabel: doc.verification_status,
      meta: doc.verified_at ? "Checked" : "Pending",
      href: "/documents",
    }));

    return [...issueRows, ...appRows, ...docRows];
  }, [healthReport, applications, documents]);

  const visibleRows = useMemo(() => {
    return (
      filter === "all"
        ? unifiedRows
        : unifiedRows.filter((row) => row.category === filter)
    ).slice(0, 5);
  }, [unifiedRows, filter]);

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

        {initializing || (dataLoading && visibleRows.length === 0) ? (
          <div className="py-10 text-center text-[13px]/[18px] text-[#6B716E]">
            Loading live issues, documents, and tracked applications...
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-[14px]/[20px] font-medium text-[#111111]">
              No items in this view yet.
            </p>
            <p className="text-[13px]/[18px] text-[#6B716E]">
              Upload documents or add an application in Tracker to monitor live
              progress here.
            </p>
          </div>
        ) : (
          <>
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
          </>
        )}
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
