"use client";

import { useState } from "react";
import { m, useReducedMotion } from "motion/react";
import { ArrowUpRightIcon } from "@/components/Icons";
import { ButtonLink } from "@/components/ui/Button";
import { HAVIHA_EASE } from "@/components/ui/MotionPrimitives";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusBadge, type SemanticStatus } from "@/components/ui/StatusPill";
import { DEMO_READINESS } from "@/lib/demo-data";
import type { CoreDocumentId } from "@/lib/types";

interface DocChartCluster {
  id: CoreDocumentId;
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

const DOC_CLUSTERS: DocChartCluster[] = [
  {
    id: "aadhaar",
    shortLabel: "Aadhaar",
    title: "Aadhaar Card",
    heights: [42, 54, 48, 62, 58, 46, 52],
    trendY: 54,
    tooltipValue: "Mismatch",
    status: "warning",
    badgeLabel: "Mismatch",
    caption: "Name differs from SSC Memo",
    isIssue: true,
  },
  {
    id: "ssc_memo",
    shortLabel: "SSC",
    title: "SSC Marks Memo",
    heights: [64, 78, 72, 86, 94, 82, 76],
    trendY: 82,
    tooltipValue: "100%",
    status: "success",
    badgeLabel: "Verified",
    caption: "Baseline identity record",
    isIssue: false,
  },
  {
    id: "income_certificate",
    shortLabel: "Income",
    title: "Income Certificate",
    heights: [60, 72, 80, 76, 88, 74, 68],
    trendY: 78,
    tooltipValue: "100%",
    status: "success",
    badgeLabel: "Verified",
    caption: "Reference fields detected",
    isIssue: false,
  },
  {
    id: "caste_certificate",
    shortLabel: "Caste",
    title: "Caste Certificate",
    heights: [58, 68, 74, 82, 86, 78, 70],
    trendY: 76,
    tooltipValue: "100%",
    status: "success",
    badgeLabel: "Verified",
    caption: "Category & parent fields match",
    isIssue: false,
  },
  {
    id: "bank_passbook",
    shortLabel: "Bank",
    title: "Bank Passbook",
    heights: [62, 74, 82, 76, 90, 80, 72],
    trendY: 80,
    tooltipValue: "100%",
    status: "success",
    badgeLabel: "Verified",
    caption: "IFSC & account holder present",
    isIssue: false,
  },
  {
    id: "fee_receipt",
    shortLabel: "Fee",
    title: "College Fee Receipt",
    heights: [24, 30, 26, 34, 28, 22, 26],
    trendY: 28,
    tooltipValue: "Missing",
    status: "warning",
    badgeLabel: "Missing",
    caption: "Fee receipt not uploaded",
    isIssue: true,
  },
];

const VIEW_OPTIONS = [
  { id: "all", label: "All Docs" },
  { id: "blockers", label: "Needs Action" },
] as const;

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
  const [selectedId, setSelectedId] = useState<CoreDocumentId>("aadhaar");
  const [filterMode, setFilterMode] = useState<"all" | "blockers">("all");
  const prefersReduced = useReducedMotion();

  const visibleClusters =
    filterMode === "blockers"
      ? DOC_CLUSTERS.filter((c) => c.isIssue)
      : DOC_CLUSTERS;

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

  return (
    <section
      aria-labelledby="doc-health-chart-heading"
      className="overview-glass-card p-4 sm:p-5 min-h-[300px] flex flex-col justify-between h-full"
    >
      {/* Card Header (Section 2.3 & 5 Slot A) */}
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
              if (next === "blockers" && !activeCluster.isIssue) {
                setSelectedId("aadhaar");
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

      {/* Centered Metric (24/32 500) */}
      <div className="text-center mt-1 mb-2">
        <p className="text-[24px]/[32px] font-medium tracking-[-0.01em] text-[#111111] tabular-nums">
          {DEMO_READINESS.score}
          <span className="text-[#6B716E]"> / 100</span>
        </p>
      </div>

      {/* Finvero Bar + Smooth Mint Line Overlay Plot (220px desktop / 200px mobile) */}
      <div className="relative mt-2 pt-16 sm:pt-14">
        {/* Tooltip Card (Section 5 Slot A) */}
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
              key={activeCluster.id}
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
              <p className="text-[11px]/[14px] text-[#6B716E] mt-0.5">
                {activeCluster.caption}
              </p>
            </m.div>
          </div>
        </div>

        <div className="flex items-end gap-3">
          {/* Y-Axis Labels (no gridlines) */}
          <div className="hidden sm:flex flex-col justify-between h-[200px] sm:h-[220px] text-[12px]/[16px] text-[#6B716E] tabular-nums select-none pb-6">
            <span>100%</span>
            <span>75%</span>
            <span>50%</span>
            <span>25%</span>
          </div>

          <div className="flex-1 relative">
            {/* Smoothed Mint Trend Line Overlay */}
            <svg
              viewBox="0 0 600 180"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[176px] sm:h-[196px] w-full z-10"
            >
              <m.path
                key={`trend-${filterMode}`}
                d={trendPath}
                fill="none"
                stroke="#5EEA8F"
                strokeWidth="2.5"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0.2 }}
                whileInView={{ pathLength: 1, opacity: 1 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : { duration: 0.8, delay: 0.1, ease: HAVIHA_EASE }
                }
                style={{
                  filter: "drop-shadow(0 4px 8px rgba(94, 234, 143, 0.35))",
                }}
              />
            </svg>

            {/* Bar Clusters (5 bars on <640px, 7 bars on sm+ to prevent 390px overflow) */}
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
                        whileInView={{ scaleY: 1 }}
                        viewport={{ once: true, amount: 0.15 }}
                        transition={
                          prefersReduced
                            ? { duration: 0 }
                            : {
                                duration: 0.42,
                                delay: Math.min(
                                  0.24,
                                  clusterIdx * 0.035 + idx * 0.01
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

            {/* X-Axis Labels */}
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
