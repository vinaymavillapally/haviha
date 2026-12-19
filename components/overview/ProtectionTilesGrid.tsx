"use client";

import Link from "next/link";
import {
  ArrowUpRightIcon,
  CompassIcon,
  DocumentIcon,
  RescueNavIcon,
  WarningStatusIcon,
} from "@/components/Icons";
import { useStudentSession } from "@/components/providers/StudentSessionProvider";
import { StatusIndicator, type SemanticStatus } from "@/components/ui/StatusPill";

export function ProtectionTilesGrid() {
  const { healthReport, eligibility, applications } = useStudentSession();

  const verifiedDocs =
    healthReport?.document_summary.verified_documents.length ?? 0;
  const applicableDocs =
    healthReport?.document_summary.applicable_core_types ?? 6;
  const uploadedDocs =
    healthReport?.document_summary.uploaded_documents.length ?? 0;

  const issuesCount = healthReport?.issues.length ?? 0;
  const mismatchCount =
    healthReport?.document_summary.mismatch_documents.length ?? 0;
  const blockingCount =
    healthReport?.issues.filter((item) => item.is_blocking).length ?? 0;

  const eligibleCount = eligibility?.eligible_alternatives.length ?? 0;
  const reviewCount = eligibility?.review_alternatives.length ?? 0;

  const tiles: {
    title: string;
    caption: string;
    href: string;
    value: string;
    status: SemanticStatus;
    statusLabel: string;
    icon: typeof DocumentIcon;
  }[] = [
    {
      title: "Core Documents",
      caption: "Vault readiness",
      href: "/documents",
      value: healthReport ? `${verifiedDocs} / ${applicableDocs}` : "—",
      status:
        healthReport && verifiedDocs === applicableDocs ? "success" : "warning",
      statusLabel: healthReport ? `${uploadedDocs} uploaded` : "Loading",
      icon: DocumentIcon,
    },
    {
      title: "Critical Issues",
      caption: "Docs & holds",
      href: "/documents",
      value: healthReport ? `${issuesCount} active` : "—",
      status:
        mismatchCount > 0
          ? "danger"
          : blockingCount > 0
            ? "warning"
            : "success",
      statusLabel:
        mismatchCount > 0
          ? `${mismatchCount} mismatch`
          : blockingCount > 0
            ? "Needs fix"
            : healthReport
              ? "Clear"
              : "Loading",
      icon: WarningStatusIcon,
    },
    {
      title: "Matched Schemes",
      caption: "Eligibility check",
      href: "/eligibility",
      value: eligibility ? `${eligibleCount}` : "—",
      status: eligibleCount > 0 ? "success" : reviewCount > 0 ? "info" : "neutral",
      statusLabel: eligibility
        ? eligibleCount > 0
          ? "Eligible"
          : `${reviewCount} review`
        : "Loading",
      icon: CompassIcon,
    },
    {
      title: "Tracked & Rescue",
      caption: "Apps & letters",
      href: applications.length > 0 ? "/tracker" : "/rescue",
      value: `${applications.length} tracked`,
      status: blockingCount > 0 ? "info" : "success",
      statusLabel:
        blockingCount > 0 ? `${blockingCount} action` : "Ready",
      icon: RescueNavIcon,
    },
  ];

  return (
    <section
      aria-label="Scholarship protection metrics"
      className="flex flex-col h-full"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
          Protection Summary
        </h2>
        <Link
          href="/documents"
          className="inline-flex items-center h-8 px-2 rounded-full text-[13px]/[18px] font-medium text-[#454B48] hover:text-[#111111] hover:bg-white/60 transition-colors"
        >
          View More
        </Link>
      </div>

      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-4 flex-1">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.title}
              href={tile.href}
              className="group overview-solid-tile finvero-card-interactive p-4 min-h-[112px] sm:min-h-[120px] flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-[#111111]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-0 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111] transition-colors group-hover:bg-[#E3FAEA]">
                    <Icon size={18} />
                  </span>
                  <div className="sm:ml-2.5 min-w-0">
                    <p className="text-[13px]/[18px] sm:text-[14px]/[20px] font-medium text-[#111111]">
                      {tile.title}
                    </p>
                    <p className="text-[11px]/[14px] text-[#6B716E] mt-0.5">
                      {tile.caption}
                    </p>
                  </div>
                </div>

                <span
                  aria-hidden="true"
                  className="overview-tile-arrow flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111] transition-transform duration-150 group-hover:translate-x-[1px] group-hover:-translate-y-[1px]"
                >
                  <ArrowUpRightIcon size={16} />
                </span>
              </div>

              <div className="mt-auto pt-3 sm:pt-4 flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[20px]/[26px] sm:text-[22px]/[28px] font-medium text-[#111111] tabular-nums">
                  {tile.value}
                </span>
                <StatusIndicator
                  status={tile.status}
                  label={tile.statusLabel}
                  showIcon={false}
                />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
