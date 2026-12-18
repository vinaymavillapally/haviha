"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRightIcon, SearchIcon } from "@/components/Icons";
import { SubpageHero } from "@/components/ui/SubpageHero";
import { DEMO_AGENT_ACTIVITY, DEMO_APPLICATIONS } from "@/lib/demo-data";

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

  const blockerCount = DEMO_APPLICATIONS.filter((a) => a.hasBlocker).length;

  return (
    <div className="pb-14">
      <SubpageHero
        eyebrow="Application Tracker"
        title="Application Tracker"
        description="Monitor scholarship application stages, institutional verifications, and pending actions."
        rightSlot={
          <div className="rounded-[20px] bg-[#102b55]/35 lg:bg-white/15 backdrop-blur-md border border-white/20 px-6 py-4 text-white">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/70">
              Tracked Applications
            </p>
            <div className="mt-1 flex items-baseline gap-2.5">
              <span className="font-display text-[30px] font-medium tracking-[-0.025em] tabular-nums leading-none">
                {DEMO_APPLICATIONS.length}
                <span className="text-[20px] text-white/50"> active</span>
              </span>
              <span className="text-[12.5px] text-white/80">
                {blockerCount} need action
              </span>
            </div>
          </div>
        }
      />

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Reference-matched White Segmented Filter Bar + Floating Search Pill */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="ref-pill-track inline-flex max-w-full flex-wrap sm:flex-nowrap">
            {FILTER_STAGES.map((stage) => (
              <button
                key={stage}
                type="button"
                onClick={() => setStageFilter(stage)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 sm:px-4 py-1.5 sm:py-2 text-[12px] sm:text-[12.5px] font-medium transition-colors cursor-pointer ${
                  stageFilter === stage
                    ? "bg-[#0b0c0e] text-white"
                    : "text-[#111214] hover:text-[#2563eb]"
                }`}
              >
                {stage}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <SearchIcon className="h-4 w-4 text-[#8e9098] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter scheme or verifier..."
              aria-label="Filter tracked applications"
              className="w-full rounded-full bg-white pl-10 pr-4 py-2.5 text-[13px] text-[#111214] placeholder:text-[#8e9098] shadow-[0_2px_12px_-2px_rgba(17,18,20,0.05)] focus:ring-1 focus:ring-[#2563eb] focus:outline-none"
            />
          </div>
        </div>

        {/* Structured Application Timeline Rows */}
        <section
          aria-label="Tracked applications"
          className="ref-card overflow-hidden"
        >
          {visibleApps.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="font-display text-[17px] font-medium text-[#111214]">
                No applications match this filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStageFilter("All");
                  setQuery("");
                }}
                className="inline-flex rounded-full bg-[#111214] text-white px-5 py-2 text-[13px] font-medium cursor-pointer hover:bg-[#2563eb] transition-colors"
              >
                Show All Applications
              </button>
            </div>
          ) : (
            <div className="divide-y divide-black/[0.045]">
              {visibleApps.map((app) => {
                const isRescue = app.stage === "Rescue Needed";

                return (
                  <article key={app.id} className="p-6 sm:p-7 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div>
                        <p className="inline-flex items-center gap-2 text-[12px]">
                          <span
                            className={`inline-flex items-center gap-1.5 font-medium ${
                              isRescue
                                ? "text-[#c8372d]"
                                : app.stage === "Submitted"
                                  ? "text-[#2563eb]"
                                  : "text-[#52555d]"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isRescue
                                  ? "bg-[#c8372d]"
                                  : app.stage === "Submitted"
                                    ? "bg-[#2563eb]"
                                    : "bg-[#8e9098]"
                              }`}
                            />
                            {app.stage}
                          </span>
                          <span className="text-[#8e9098]">
                            · {app.portalContext}
                          </span>
                        </p>
                        <h2 className="mt-1 font-display text-[19px] font-medium tracking-[-0.015em] text-[#111214] leading-snug">
                          {app.schemeName}
                        </h2>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <Link
                          href="/documents"
                          className="rounded-full bg-[#f4f5f7] px-4 py-2 text-[12.5px] font-medium text-[#111214] hover:bg-[#e8eaef] transition-colors"
                        >
                          Health Report
                        </Link>
                        <Link
                          href={app.href}
                          className="inline-flex items-center gap-1 rounded-full bg-[#111214] text-white px-4 py-2 text-[12.5px] font-medium hover:bg-[#2563eb] transition-colors"
                        >
                          {isRescue
                            ? "Open Rescue"
                            : app.hasBlocker
                              ? "Resolve Blocker"
                              : "Review Docs"}
                          <ArrowRightIcon className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>

                    {/* Continuous 5-Step Progress Timeline */}
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 sm:gap-2.5">
                      {STAGE_STEPS.map((step, idx) => {
                        const completed = idx < app.stageIndex;
                        const current = idx === app.stageIndex;
                        const stepRescue = current && isRescue;

                        const barClass = stepRescue
                          ? "bg-[#c8372d]"
                          : current
                            ? "bg-[#2563eb]"
                            : completed
                              ? "bg-[#111214]"
                              : "bg-[#e5e7eb]";

                        return (
                          <div key={step} className="space-y-2">
                            <div
                              className={`h-1.5 w-full rounded-full ${barClass}`}
                            />
                            <p
                              className={`text-[12px] ${
                                stepRescue
                                  ? "font-medium text-[#c8372d]"
                                  : current
                                    ? "font-medium text-[#111214]"
                                    : completed
                                      ? "text-[#52555d]"
                                      : "text-[#8e9098]"
                              }`}
                            >
                              {idx + 1}. {step}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Clean Hairline Metadata Line */}
                    <div className="pt-3 border-t border-black/[0.045] flex flex-col md:flex-row md:items-center justify-between gap-2 text-[12.5px]">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#52555d]">
                        <span>
                          <span className="text-[#8e9098]">Pending with:</span>{" "}
                          <span className="font-medium text-[#111214]">
                            {app.currentOwner}
                          </span>
                        </span>
                        <span className="text-[#8e9098]">{app.statusNote}</span>
                      </div>
                      <span className="text-[12px] text-[#8e9098] shrink-0">
                        {app.demoWindowLabel}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Verification & Activity History (soft pill rows matching Overview) */}
        <section
          aria-labelledby="tracker-history-heading"
          className="ref-card p-6 sm:p-7 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="tracker-history-heading"
              className="font-text text-[16px] font-normal text-[#26282e]"
            >
              Verification &amp; Activity History
            </h2>
            <span className="text-[12.5px] text-[#8e9098]">
              {DEMO_AGENT_ACTIVITY.length} recent events
            </span>
          </div>

          <div className="space-y-2.5">
            {DEMO_AGENT_ACTIVITY.map((entry) => (
              <div
                key={entry.id}
                className="rounded-[18px] bg-[#f8f9fb] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[#111214]">
                    {entry.title}
                  </p>
                  <p className="text-[12.5px] text-[#8e9098] mt-0.5">
                    {entry.detail}
                  </p>
                </div>
                <span
                  className={`text-[12.5px] font-medium shrink-0 ${
                    entry.verb === "Detected"
                      ? "text-[#c8372d]"
                      : "text-[#52555d]"
                  }`}
                >
                  {entry.verb}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
