"use client";

import { useMemo, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import { ArrowUpRightIcon } from "@/components/Icons";
import { useStudentSession } from "@/components/providers/StudentSessionProvider";
import { ButtonLink } from "@/components/ui/Button";
import { HAVIHA_EASE } from "@/components/ui/MotionPrimitives";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusBadge, type SemanticStatus } from "@/components/ui/StatusPill";
import type {
  BackendDocumentStatus,
  BackendDocumentType,
  DocumentSlotHealth,
} from "@/lib/api/types";

interface DocChartCluster {
  id: string;
  docType: BackendDocumentType;
  shortLabel: string;
  title: string;
  heights: number[];
  trendY: number;
  tooltipValue: string;
  status: SemanticStatus;
  badgeLabel: string;
  caption: string;
  isIssue: boolean;
}

const DOC_META: Record<
  BackendDocumentType,
  { id: string; shortLabel: string; title: string }
> = {
  Aadhaar: { id: "aadhaar", shortLabel: "Aadhaar", title: "Aadhaar Card" },
  "Income certificate": {
    id: "income_certificate",
    shortLabel: "Income",
    title: "Income Certificate",
  },
  "Caste certificate": {
    id: "caste_certificate",
    shortLabel: "Caste",
    title: "Caste Certificate",
  },
  "SSC memo": { id: "ssc_memo", shortLabel: "SSC", title: "SSC Marks Memo" },
  "Bank passbook": {
    id: "bank_passbook",
    shortLabel: "Bank",
    title: "Bank Passbook",
  },
  "Fee receipt": {
    id: "fee_receipt",
    shortLabel: "Fee",
    title: "College Fee Receipt",
  },
};

const VIEW_OPTIONS = [
  { id: "all", label: "All Docs" },
  { id: "blockers", label: "Needs Action" },
] as const;

function buildClusterFromSlot(slot: DocumentSlotHealth): DocChartCluster {
  const meta = DOC_META[slot.document_type];
  const st: BackendDocumentStatus = slot.verification_status;

  if (!slot.uploaded) {
    if (slot.requirement_status === "not_applicable") {
      return {
        ...meta,
        docType: slot.document_type,
        heights: [42, 48, 44, 50, 46, 42, 44],
        trendY: 46,
        tooltipValue: "N/A",
        status: "neutral",
        badgeLabel: "Not Required",
        caption: "Not applicable for student category",
        isIssue: false,
      };
    }
    return {
      ...meta,
      docType: slot.document_type,
      heights: [22, 28, 24, 30, 26, 20, 24],
      trendY: 25,
      tooltipValue: "Missing",
      status: "warning",
      badgeLabel: "Missing",
      caption: slot.summary ?? "Document not uploaded yet",
      isIssue: true,
    };
  }

  if (st === "Verified") {
    return {
      ...meta,
      docType: slot.document_type,
      heights: [64, 78, 74, 88, 94, 84, 76],
      trendY: 84,
      tooltipValue: "100%",
      status: "success",
      badgeLabel: "Verified",
      caption: slot.summary ?? "Required fields consistent",
      isIssue: false,
    };
  }

  if (st === "Mismatch") {
    return {
      ...meta,
      docType: slot.document_type,
      heights: [32, 42, 36, 48, 44, 34, 38],
      trendY: 38,
      tooltipValue: "Mismatch",
      status: "danger",
      badgeLabel: "Mismatch",
      caption: slot.summary ?? "Field inconsistency detected",
      isIssue: true,
    };
  }

  if (st === "Pending") {
    return {
      ...meta,
      docType: slot.document_type,
      heights: [48, 56, 52, 62, 58, 50, 54],
      trendY: 55,
      tooltipValue: "Pending",
      status: "info",
      badgeLabel: "Pending",
      caption: slot.summary ?? "Awaiting automated verification",
      isIssue: true,
    };
  }

  if (st === "Missing information" || st === "Needs action") {
    return {
      ...meta,
      docType: slot.document_type,
      heights: [34, 44, 38, 48, 42, 36, 40],
      trendY: 42,
      tooltipValue: "Incomplete",
      status: "warning",
      badgeLabel: "Missing Info",
      caption: slot.summary ?? "Required fields unreadable or missing",
      isIssue: true,
    };
  }

  return {
    ...meta,
    docType: slot.document_type,
    heights: [54, 64, 60, 72, 68, 58, 62],
    trendY: 66,
    tooltipValue: "Review",
    status: "warning",
    badgeLabel: "Needs Review",
    caption: slot.summary ?? "Manual verification check recommended",
    isIssue: true,
  };
}

function buildSmoothPath(points: { x: number; y: number }[]) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export function DocumentHealthChartCard() {
  const { healthReport, dataLoading, initializing } = useStudentSession();
  const [selectedId, setSelectedId] = useState<string>("aadhaar");
  const [filterMode, setFilterMode] = useState<"all" | "blockers">("all");
  const prefersReduced = useReducedMotion();

  const allClusters = useMemo(() => {
    const slots = healthReport?.document_summary.documents;
    if (!slots || slots.length === 0) {
      return (Object.keys(DOC_META) as BackendDocumentType[]).map((docType) =>
        buildClusterFromSlot({
          document_type: docType,
          requirement_status: "unknown",
          uploaded: false,
          document_id: null,
          file_name: null,
          verification_status: "Missing",
          summary:
            initializing || dataLoading
              ? "Loading document health..."
              : "Not uploaded yet",
          uploaded_at: null,
          verified_at: null,
        })
      );
    }
    return slots.map(buildClusterFromSlot);
  }, [healthReport, initializing, dataLoading]);

  const visibleClusters = useMemo(() => {
    if (filterMode === "blockers") {
      const issues = allClusters.filter((c) => c.isIssue);
      return issues.length > 0 ? issues : allClusters;
    }
    return allClusters;
  }, [allClusters, filterMode]);

  const activeCluster =
    visibleClusters.find((c) => c.id === selectedId) ?? visibleClusters[0];

  const activeIdx = Math.max(
    0,
    visibleClusters.findIndex((c) => c.id === activeCluster.id)
  );
  const tooltipLeft =
    visibleClusters.length <= 1
      ? 50
      : ((activeIdx + 0.5) / visibleClusters.length) * 100;

  const tooltipPositionClass =
    visibleClusters.length > 2 && activeIdx === 0
      ? "sm:inset-x-auto sm:left-0 sm:translate-x-0"
      : visibleClusters.length > 2 && activeIdx === visibleClusters.length - 1
        ? "sm:inset-x-auto sm:left-auto sm:right-0 sm:translate-x-0"
        : "sm:inset-x-auto sm:left-[var(--tip-left)] sm:-translate-x-1/2";

  const trendPoints = visibleClusters.map((c, idx) => ({
    x: ((idx + 0.5) / visibleClusters.length) * 600,
    y: 180 - (c.trendY / 100) * 155,
  }));
  const trendPath = buildSmoothPath(trendPoints);

  const issueCount = allClusters.filter((c) => c.isIssue).length;

  return (
    <section
      aria-labelledby="doc-health-chart-heading"
      className="overview-glass-card p-4 sm:p-5 min-h-[300px] flex flex-col justify-between h-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 min-h-[44px] mb-2">
        <h2
          id="doc-health-chart-heading"
          className="text-[16px]/[24px] font-medium text-[#111111]"
        >
          Document &amp; Application Health
        </h2>

        <div className="flex items-center gap-2">
          <SegmentedControl
            ariaLabel="Document chart filter"
            options={VIEW_OPTIONS}
            value={filterMode}
            onChange={(next) => {
              setFilterMode(next);
              if (next === "blockers" && issueCount > 0) {
                const firstIssue = allClusters.find((c) => c.isIssue);
                if (firstIssue) setSelectedId(firstIssue.id);
              }
            }}
          />
          <ButtonLink
            href={`/documents?doc=${activeCluster.id}`}
            variant="icon"
            ariaLabel="Inspect selected document"
            title="Inspect in Documents & Health"
          >
            <ArrowUpRightIcon size={16} />
          </ButtonLink>
        </div>
      </div>

      {/* Centered Metric */}
      <div className="text-center mt-1 mb-2">
        <p className="text-[24px]/[32px] font-medium tracking-[-0.01em] text-[#111111] tabular-nums">
          {healthReport ? healthReport.health_score : "—"}
          <span className="text-[#6B716E]"> / 100</span>
        </p>
      </div>

      {/* Bar + Smooth Mint Line Overlay Plot */}
      <div className="relative mt-2 pt-[76px] sm:pt-[72px]">
        <div
          className={`absolute top-0 inset-x-0 flex justify-center sm:block z-10 transition-all duration-200 ease-out pointer-events-none px-1 sm:px-0 ${tooltipPositionClass}`}
          style={
            {
              "--tip-left": `${Math.min(76, Math.max(24, tooltipLeft))}%`,
            } as React.CSSProperties
          }
        >
          <div className="overview-glass-pill rounded-[14px] px-3 py-2 sm:py-2.5 max-w-full sm:whitespace-nowrap">
            <m.div
              key={`${activeCluster.id}-${activeCluster.badgeLabel}`}
              initial={{ opacity: 0.4, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { duration: 0.15, ease: HAVIHA_EASE }
              }
            >
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <span className="text-[18px]/[24px] sm:text-[20px]/[28px] font-medium text-[#111111] tabular-nums">
                  {activeCluster.tooltipValue}
                </span>
                <StatusBadge
                  status={activeCluster.status}
                  label={activeCluster.badgeLabel}
                  size="sm"
                />
              </div>
              <p className="text-[11px]/[14px] text-[#6B716E] mt-0.5 max-w-[260px] truncate">
                {activeCluster.caption}
              </p>
            </m.div>
          </div>
        </div>

        <div className="flex items-end gap-3">
          <div className="hidden sm:flex flex-col justify-between h-[200px] sm:h-[220px] text-[12px]/[16px] text-[#6B716E] tabular-nums select-none pb-6">
            <span>100%</span>
            <span>75%</span>
            <span>50%</span>
            <span>25%</span>
          </div>

          <div className="flex-1 relative">
            <svg
              viewBox="0 0 600 180"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[176px] sm:h-[196px] w-full z-10"
            >
              <m.path
                key={`trend-${filterMode}-${visibleClusters.map((c) => c.trendY).join("-")}`}
                d={trendPath}
                fill="none"
                stroke="#5EEA8F"
                strokeWidth="2.5"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0.2 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : { duration: 0.65, ease: HAVIHA_EASE }
                }
                style={{
                  filter: "drop-shadow(0 4px 8px rgba(94, 234, 143, 0.35))",
                }}
              />
            </svg>

            <div className="flex items-end justify-between gap-1.5 sm:gap-3 h-[176px] sm:h-[196px]">
              {visibleClusters.map((cluster, clusterIdx) => {
                const isSelected = cluster.id === activeCluster.id;
                return (
                  <button
                    key={cluster.id}
                    type="button"
                    onClick={() => setSelectedId(cluster.id)}
                    onMouseEnter={() => setSelectedId(cluster.id)}
                    aria-label={`${cluster.title}: ${cluster.tooltipValue}`}
                    className="group flex-1 min-w-0 h-full flex items-end justify-center gap-[2px] sm:gap-[3px] px-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111] rounded-lg"
                  >
                    {cluster.heights.map((height, idx) => (
                      <m.span
                        key={`${filterMode}-${cluster.id}-${idx}`}
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={
                          prefersReduced
                            ? { duration: 0 }
                            : {
                                duration: 0.35,
                                delay: Math.min(
                                  0.2,
                                  clusterIdx * 0.03 + idx * 0.008
                                ),
                                ease: HAVIHA_EASE,
                              }
                        }
                        className={`${
                          idx === 0 || idx === cluster.heights.length - 1
                            ? "hidden sm:block"
                            : "block"
                        } w-[4px] sm:w-[5px] lg:w-[6px] rounded-t-[3px] transition-colors duration-150 ${
                          isSelected
                            ? ""
                            : "bg-[#E6E9E7] group-hover:bg-[#C6CBC8]"
                        }`}
                        style={{
                          height: `${height}%`,
                          transformOrigin: "bottom",
                          background: isSelected
                            ? "linear-gradient(180deg, #12261C 0%, #0A0A0A 100%)"
                            : undefined,
                        }}
                      />
                    ))}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              {visibleClusters.map((cluster) => {
                const isSelected = cluster.id === activeCluster.id;
                return (
                  <button
                    key={cluster.id}
                    type="button"
                    onClick={() => setSelectedId(cluster.id)}
                    className={`flex-1 text-center text-[10.5px] sm:text-[12px]/[16px] whitespace-nowrap cursor-pointer transition-colors ${
                      isSelected
                        ? "font-medium text-[#111111]"
                        : "text-[#6B716E] hover:text-[#111111]"
                    }`}
                  >
                    {cluster.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
