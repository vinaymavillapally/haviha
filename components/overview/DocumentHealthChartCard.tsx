"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRightIcon } from "@/components/Icons";
import { DEMO_DOCUMENTS, DEMO_READINESS } from "@/lib/demo-data";
import type { CoreDocumentId } from "@/lib/types";

interface PulseCluster {
  id: CoreDocumentId;
  shortLabel: string;
  title: string;
  heights: number[]; // percentages 20..100 for hairline pulse bars
  popoverValue: string;
  popoverBadge: string;
  popoverDetail: string;
  isIssue: boolean;
}

const DOC_PULSE_CLUSTERS: PulseCluster[] = [
  {
    id: "aadhaar",
    shortLabel: "Aadhaar",
    title: "Aadhaar Card",
    heights: [42, 54, 48, 62, 58, 46, 52, 44, 50],
    popoverValue: "Mismatch",
    popoverBadge: "Critical",
    popoverDetail: "Name differs from SSC Memo (Demo)",
    isIssue: true,
  },
  {
    id: "ssc_memo",
    shortLabel: "SSC",
    title: "SSC Marks Memo",
    heights: [64, 78, 72, 86, 94, 82, 76, 70, 68],
    popoverValue: "100%",
    popoverBadge: "↗ Aligned",
    popoverDetail: "Baseline academic identity record",
    isIssue: false,
  },
  {
    id: "income_certificate",
    shortLabel: "Income",
    title: "Income Certificate",
    heights: [60, 72, 80, 76, 88, 74, 68, 72, 66],
    popoverValue: "100%",
    popoverBadge: "↗ Aligned",
    popoverDetail: "MeeSeva reference fields detected",
    isIssue: false,
  },
  {
    id: "caste_certificate",
    shortLabel: "Caste",
    title: "Caste Certificate",
    heights: [58, 68, 74, 82, 86, 78, 70, 64, 60],
    popoverValue: "100%",
    popoverBadge: "↗ Aligned",
    popoverDetail: "Category & parent fields match",
    isIssue: false,
  },
  {
    id: "bank_passbook",
    shortLabel: "Bank",
    title: "Bank Passbook",
    heights: [62, 74, 82, 76, 90, 80, 72, 66, 64],
    popoverValue: "100%",
    popoverBadge: "↗ Aligned",
    popoverDetail: "IFSC & account holder present",
    isIssue: false,
  },
  {
    id: "fee_receipt",
    shortLabel: "Fee",
    title: "College Fee Receipt",
    heights: [24, 30, 26, 34, 28, 22, 26, 24, 20],
    popoverValue: "Missing",
    popoverBadge: "Blocker",
    popoverDetail: "0 files uploaded in vault slot",
    isIssue: true,
  },
];

export function DocumentHealthChartCard() {
  const [selectedId, setSelectedId] = useState<CoreDocumentId>("aadhaar");
  const [filterMode, setFilterMode] = useState<"all" | "blockers">("all");

  const activeClusterIndex = Math.max(
    0,
    DOC_PULSE_CLUSTERS.findIndex((c) => c.id === selectedId)
  );
  const activeCluster = DOC_PULSE_CLUSTERS[activeClusterIndex];

  const visibleClusters =
    filterMode === "blockers"
      ? DOC_PULSE_CLUSTERS.filter((c) => c.isIssue)
      : DOC_PULSE_CLUSTERS;

  const popoverLeftPercent =
    visibleClusters.length <= 1
      ? 50
      : ((Math.max(
          0,
          visibleClusters.findIndex((c) => c.id === activeCluster.id)
        ) +
          0.5) /
          visibleClusters.length) *
        100;

  return (
    <section
      aria-labelledby="doc-health-chart-heading"
      className="ref-card p-5 sm:p-6 flex flex-col justify-between h-full"
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="doc-health-chart-heading"
            className="font-text text-[14px] text-[#52555d]"
          >
            Document &amp; Application Health
          </h2>
          <div className="mt-1 flex items-baseline font-display text-[32px] sm:text-[36px] font-medium tracking-[-0.025em] leading-none tabular-nums">
            <span className="text-[#111214]">{DEMO_READINESS.score}</span>
            <span className="text-[#9a9ca3]">.0 / 100</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full bg-[#f2f3f5] p-0.5 border border-black/[0.05]">
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                filterMode === "all"
                  ? "bg-white text-[#111214] shadow-2xs"
                  : "text-[#52555d] hover:text-[#111214]"
              }`}
            >
              6 Core Docs
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterMode("blockers");
                if (!activeCluster.isIssue) setSelectedId("aadhaar");
              }}
              className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                filterMode === "blockers"
                  ? "bg-white text-[#111214] shadow-2xs"
                  : "text-[#52555d] hover:text-[#111214]"
              }`}
            >
              Blockers (2)
            </button>
          </div>

          <Link
            href={`/documents?doc=${activeCluster.id}`}
            title="Inspect in Documents & Health"
            aria-label="Inspect selected document in Documents & Health"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.08] bg-white text-[#52555d] hover:text-[#111214] hover:border-black/20 transition-colors"
          >
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Hairline Vertical Pulse Chart (Faithful to reference Overview chart) */}
      <div className="relative mt-6 pt-16 pb-2">
        {/* Inverted Black Floating Popover (centered cleanly on mobile, tracks bar cluster on sm+) */}
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 sm:left-[var(--pop-left)] z-10 transition-all duration-200 pointer-events-none max-w-[calc(100%-8px)]"
          style={
            {
              "--pop-left": `${Math.min(78, Math.max(22, popoverLeftPercent))}%`,
            } as React.CSSProperties
          }
        >
          <div className="relative rounded-[14px] bg-[#0e0f12] text-white px-3.5 py-2.5 shadow-[0_14px_30px_-8px_rgba(17,18,20,0.4)] whitespace-nowrap">
            <div className="flex items-center gap-2">
              <span className="font-display text-[17px] font-medium tracking-tight tabular-nums">
                {activeCluster.popoverValue}
              </span>
              <span className="rounded-full bg-white text-[#111214] px-2 py-0.5 text-[10.5px] font-semibold leading-none">
                {activeCluster.popoverBadge}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-white/65">
              {activeCluster.popoverDetail}
            </p>
            <span
              aria-hidden="true"
              className="hidden sm:block absolute left-1/2 -bottom-1.5 h-3 w-3 -translate-x-1/2 rotate-45 bg-[#0e0f12]"
            />
          </div>
        </div>

        <div className="flex items-end gap-3">
          {/* Y-axis scale */}
          <div className="hidden sm:flex flex-col justify-between h-[136px] text-[10.5px] text-[#8e9098] tabular-nums pr-1 select-none">
            <span>100%</span>
            <span>75%</span>
            <span>50%</span>
            <span>25%</span>
          </div>

          {/* Hairline vertical bar clusters */}
          <div className="flex-1">
            <div className="flex items-end justify-between gap-2 sm:gap-3 h-[136px] border-b border-black/[0.06] pb-1">
              {visibleClusters.map((cluster) => {
                const isSelected = cluster.id === activeCluster.id;
                const peakIndex = Math.floor(cluster.heights.length / 2);

                return (
                  <button
                    key={cluster.id}
                    type="button"
                    onClick={() => setSelectedId(cluster.id)}
                    onMouseEnter={() => setSelectedId(cluster.id)}
                    aria-label={`${cluster.title}: ${cluster.popoverValue}`}
                    className="group flex-1 h-full flex items-end justify-between gap-[2px] sm:gap-[3px] px-0.5 cursor-pointer focus:outline-none"
                  >
                    {cluster.heights.map((height, idx) => {
                      const isPeak = isSelected && idx === peakIndex;
                      return (
                        <div
                          key={`${cluster.id}-${idx}`}
                          className="relative flex-1 h-full flex items-end justify-center"
                        >
                          {isPeak ? (
                            <span
                              className="absolute h-1.5 w-1.5 rounded-full bg-[#111214] ring-2 ring-white"
                              style={{ bottom: `calc(${height}% + 2px)` }}
                            />
                          ) : null}
                          <span
                            className={`w-[2px] rounded-t-full transition-colors duration-150 ${
                              isSelected
                                ? "bg-[#111214]"
                                : "bg-[#e1e3e8] group-hover:bg-[#93c5fd]"
                            }`}
                            style={{ height: `${height}%` }}
                          />
                        </div>
                      );
                    })}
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
                    className={`flex-1 text-center text-[11px] truncate cursor-pointer transition-colors ${
                      isSelected
                        ? "font-semibold text-[#111214]"
                        : "text-[#8e9098] hover:text-[#111214]"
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

      {/* Compact 6-Document Status Strip */}
      <div className="mt-4 pt-3.5 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
        <div className="flex flex-wrap items-center gap-1.5">
          {DEMO_DOCUMENTS.map((doc) => {
            const dotColor =
              doc.status === "verified"
                ? "bg-[#15803d]"
                : doc.status === "mismatch"
                  ? "bg-[#d93829]"
                  : "bg-[#d97706]";
            const active = doc.id === activeCluster.id;

            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => setSelectedId(doc.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#111214] text-white border-[#111214]"
                    : "bg-[#f4f5f7] text-[#52555d] border-transparent hover:border-black/15"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                <span>{doc.shortName}</span>
              </button>
            );
          })}
        </div>

        <Link
          href={`/documents?doc=${activeCluster.id}`}
          className="font-medium text-[#2563eb] hover:text-[#102b55] shrink-0"
        >
          Inspect {activeCluster.shortLabel} →
        </Link>
      </div>
    </section>
  );
}
