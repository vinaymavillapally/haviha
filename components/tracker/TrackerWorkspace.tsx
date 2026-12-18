"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRightIcon, ClockIcon, SearchIcon } from "@/components/Icons";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { StatusPill, type PillTone } from "@/components/ui/StatusPill";
import { DEMO_APPLICATIONS } from "@/lib/demo-data";
import type { ApplicationStage } from "@/lib/types";

const STAGE_STEPS = [
  "Draft",
  "Docs Verified",
  "Submitted",
  "Verification",
  "Outcome / Rescue",
] as const;

const FILTER_STAGES = [
  "All",
  "Rescue Needed",
  "Verification Pending",
  "Submitted",
] as const;

const STAGE_TONE: Record<ApplicationStage, PillTone> = {
  Draft: "neutral",
  "Docs Verified": "emerald",
  Submitted: "cobalt",
  "Verification Pending": "amber",
  "Rescue Needed": "coral",
};

export function TrackerWorkspace() {
  const [stageFilter, setStageFilter] = useState<string>("All");
  const [query, setQuery] = useState<string>("");

  const visibleApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DEMO_APPLICATIONS.filter((app) => {
      if (stageFilter !== "All" && app.stage !== stageFilter) return false;
      if (
        q &&
        !app.schemeName.toLowerCase().includes(q) &&
        !app.portalContext.toLowerCase().includes(q) &&
        !app.currentOwner.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [stageFilter, query]);

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-8 space-y-7">
      <SectionHeader
        eyebrow="Application Stage & Verification Monitoring"
        title="Application Tracker"
        description="Track current demonstration applications across stages, pending institutional verifications, and action blockers."
        rightSlot={
          <StatusPill tone="amber">
            Synthetic Tracker Entries · Verify on Official Portals
          </StatusPill>
        }
      />

      {/* Filter & Search Bar */}
      <div className="editorial-card p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_STAGES.map((stage) => (
            <button
              key={stage}
              type="button"
              onClick={() => setStageFilter(stage)}
              className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium border transition-colors cursor-pointer ${
                stageFilter === stage
                  ? "bg-[#121316] text-white border-[#121316]"
                  : "bg-[#f6f6f4] text-[#5c5e64] border-[#e6e4de] hover:border-[#121316]"
              }`}
            >
              {stage}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <SearchIcon className="h-4 w-4 text-[#8b8d93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter scheme or verifier..."
            aria-label="Filter tracked applications"
            className="w-full rounded-full border border-[#e0ddd5] bg-[#f6f6f4] pl-9 pr-4 py-1.5 text-[13px] text-[#121316] placeholder:text-[#8b8d93] focus:border-[#121316] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Application Cards */}
      {visibleApps.length === 0 ? (
        <div className="editorial-card p-8 text-center space-y-2">
          <p className="text-[15px] font-semibold text-[#121316]">
            No demonstration applications match this filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setStageFilter("All");
              setQuery("");
            }}
            className="inline-flex rounded-full bg-[#121316] text-white px-4 py-1.5 text-[12.5px] font-medium cursor-pointer"
          >
            Show All Applications
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleApps.map((app) => (
            <article
              key={app.id}
              className="editorial-card p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <StatusPill tone={STAGE_TONE[app.stage]}>
                      {app.stage}
                    </StatusPill>
                    <span className="text-[11.5px] text-[#66686e]">
                      {app.portalContext}
                    </span>
                  </div>
                  <h2 className="text-[18px] font-semibold text-[#121316]">
                    {app.schemeName}
                  </h2>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href="/documents"
                    className="rounded-full border border-[#d5d2ca] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#121316] hover:border-[#121316]"
                  >
                    Health Report
                  </Link>
                  <Link
                    href={app.href}
                    className="inline-flex items-center gap-1 rounded-full bg-[#121316] text-white px-4 py-1.5 text-[12px] font-semibold hover:bg-[#c84b20]"
                  >
                    {app.stage === "Rescue Needed"
                      ? "Open Rescue Assistant"
                      : app.hasBlocker
                        ? "Fix Blocker"
                        : "Review Docs"}
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              {/* 5-Stage Visual Stepper */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {STAGE_STEPS.map((step, idx) => {
                  const completed = idx < app.stageIndex;
                  const current = idx === app.stageIndex;
                  const barClass =
                    current && app.stage === "Rescue Needed"
                      ? "bg-[#b91c1c]"
                      : current && app.stage === "Verification Pending"
                        ? "bg-[#c84b20]"
                        : completed || current
                          ? "bg-[#121316]"
                          : "bg-[#eae8e1]";

                  return (
                    <div
                      key={step}
                      className={`rounded-xl border p-2.5 ${
                        current
                          ? "border-[#121316] bg-[#faf9f7]"
                          : "border-[#efede8] bg-white"
                      }`}
                    >
                      <div className={`h-1.5 w-full rounded-full mb-2 ${barClass}`} />
                      <p
                        className={`text-[12px] ${
                          current
                            ? "font-semibold text-[#121316]"
                            : completed
                              ? "font-medium text-[#5c5e64]"
                              : "text-[#8b8d93]"
                        }`}
                      >
                        {idx + 1}. {step}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[#f0efeb] text-[12.5px]">
                <div className="flex flex-wrap items-center gap-4 text-[#5c5e64]">
                  <span className="inline-flex items-center gap-1.5">
                    <ClockIcon className="h-3.5 w-3.5 text-[#8b8d93]" />
                    <strong className="text-[#121316]">Pending with:</strong>{" "}
                    {app.currentOwner}
                  </span>
                  <span>{app.statusNote}</span>
                </div>
                <span className="text-[11.5px] text-[#8b8d93] shrink-0">
                  {app.demoWindowLabel}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
