"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRightIcon } from "@/components/Icons";
import { DEMO_READINESS } from "@/lib/demo-data";
import type { CoreDocumentId } from "@/lib/types";

interface PulseCluster {
  id: CoreDocumentId;
  shortLabel: string;
  title: string;
  heights: number[];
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
    popoverValue: "Name check",
    popoverBadge: "Review",
    popoverDetail: "Differs from SSC Memo",
    isIssue: true,
  },
  {
    id: "ssc_memo",
    shortLabel: "SSC",
    title: "SSC Marks Memo",
    heights: [64, 78, 72, 86, 94, 82, 76, 70, 68],
    popoverValue: "100%",
    popoverBadge: "Aligned",
    popoverDetail: "Baseline academic identity record",
    isIssue: false,
  },
  {
    id: "income_certificate",
    shortLabel: "Income",
    title: "Income Certificate",
    heights: [60, 72, 80, 76, 88, 74, 68, 72, 66],
    popoverValue: "100%",
    popoverBadge: "Aligned",
    popoverDetail: "Reference fields present",
    isIssue: false,
  },
  {
    id: "caste_certificate",
    shortLabel: "Caste",
    title: "Caste Certificate",
    heights: [58, 68, 74, 82, 86, 78, 70, 64, 60],
    popoverValue: "100%",
    popoverBadge: "Aligned",
    popoverDetail: "Category & parent fields match",
    isIssue: false,
  },
  {
    id: "bank_passbook",
    shortLabel: "Bank",
    title: "Bank Passbook",
    heights: [62, 74, 82, 76, 90, 80, 72, 66, 64],
    popoverValue: "100%",
    popoverBadge: "Aligned",
    popoverDetail: "IFSC & account holder present",
    isIssue: false,
  },
  {
    id: "fee_receipt",
    shortLabel: "Fee",
    title: "College Fee Receipt",
    heights: [24, 30, 26, 34, 28, 22, 26, 24, 20],
    popoverValue: "Not uploaded",
    popoverBadge: "Pending",
    popoverDetail: "Fee receipt required for review",
    isIssue: true,
  },
];

export function DocumentHealthChartCard() {
  const [selectedId, setSelectedId] = useState<CoreDocumentId>("aadhaar");
  const [filterMode, setFilterMode] = useState<"all" | "blockers">("all");

  const activeCluster =
    DOC_PULSE_CLUSTERS.find((c) => c.id === selectedId) ??
    DOC_PULSE_CLUSTERS[0];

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
      className="ref-card p-6 sm:p-7 flex flex-col justify-between h-full"
    >
      {/* Header matching reference Overview card */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="doc-health-chart-heading"
            className="font-text text-[15px] font-normal text-[#26282e]"
          >
            Document &amp; Application Health
          </h2>
          <div className="mt-1.5 flex items-baseline font-display text-[34px] sm:text-[38px] font-medium tracking-[-0.03em] leading-none tabular-nums">
            <span className="text-[#111214]">{DEMO_READINESS.score}</span>
            <span className="text-[#9a9ca3]">/100</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full bg-[#f3f4f6] p-1">
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className={`rounded-full px-3.5 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                filterMode === "all"
                  ? "bg-white text-[#111214] shadow-2xs"
                  : "text-[#52555d] hover:text-[#111214]"
              }`}
            >
              All Docs
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterMode("blockers");
                if (!activeCluster.isIssue) setSelectedId("aadhaar");
              }}
              className={`rounded-full px-3.5 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                filterMode === "blockers"
                  ? "bg-white text-[#111214] shadow-2xs"
                  : "text-[#52555d] hover:text-[#111214]"
              }`}
            >
              Needs Action
            </button>
          </div>

          <Link
            href={`/documents?doc=${activeCluster.id}`}
            aria-label="Inspect selected document"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f3f4f6] text-[#52555d] hover:text-[#111214] transition-colors"
          >
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Hairline Vertical Pulse Chart */}
      <div className="relative mt-6 pt-16 pb-2">
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 sm:left-[var(--pop-left)] z-10 transition-all duration-200 pointer-events-none max-w-[calc(100%-8px)]"
          style={
            {
              "--pop-left": `${Math.min(78, Math.max(22, popoverLeftPercent))}%`,
            } as React.CSSProperties
          }
        >
          <div className="relative rounded-[14px] bg-[#0e0f12] text-white px-4 py-2.5 shadow-[0_14px_30px_-8px_rgba(17,18,20,0.34)] whitespace-nowrap">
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
          <div className="hidden sm:flex flex-col justify-between h-[136px] text-[11px] text-[#8e9098] tabular-nums pr-1 select-none">
            <span>100%</span>
            <span>75%</span>
            <span>50%</span>
            <span>25%</span>
          </div>

          <div className="flex-1">
            <div className="flex items-end justify-between gap-2 sm:gap-3 h-[136px] pb-1">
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
                                : "bg-[#e3e5ea] group-hover:bg-[#93c5fd]"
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

            <div className="mt-2.5 flex items-center justify-between gap-2">
              {visibleClusters.map((cluster) => {
                const isSelected = cluster.id === activeCluster.id;
                return (
                  <button
                    key={cluster.id}
                    type="button"
                    onClick={() => setSelectedId(cluster.id)}
                    className={`flex-1 text-center text-[11.5px] truncate cursor-pointer transition-colors ${
                      isSelected
                        ? "font-medium text-[#111214]"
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

      {/* Quiet single-line footer */}
      <div className="mt-5 pt-4 border-t border-black/[0.045] flex items-center justify-between gap-3 text-[12.5px]">
        <span className="text-[#8e9098] truncate">
          <span className="font-medium text-[#111214]">
            {activeCluster.title}
          </span>{" "}
          · {activeCluster.popoverDetail}
        </span>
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
