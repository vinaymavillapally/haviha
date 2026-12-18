"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRightIcon,
  CheckCircleIcon,
  ClockIcon,
  SearchIcon,
} from "@/components/Icons";
import { StatusPill, type PillTone } from "@/components/ui/StatusPill";
import { SubpageHero } from "@/components/ui/SubpageHero";
import { DEMO_AGENT_ACTIVITY, DEMO_APPLICATIONS } from "@/lib/demo-data";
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

  const blockerCount = DEMO_APPLICATIONS.filter((a) => a.hasBlocker).length;

  return (
    <div className="pb-12">
      <SubpageHero
        eyebrow="Application Stage & Verification Monitoring"
        title="Application Tracker"
        description="Follow tracked scholarship applications across submission stages, verification owners, pending actions, and recent check history."
        rightSlot={
          <div className="rounded-[18px] bg-[#102b55]/35 lg:bg-white/15 backdrop-blur-md border border-white/20 px-5 py-3.5 text-white">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/75">
              Tracked Applications
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-[28px] font-medium tracking-tight tabular-nums leading-none">
                {DEMO_APPLICATIONS.length}
                <span className="text-white/55"> active</span>
              </span>
              <span className="text-[12px] text-white/80">
                {blockerCount} need action (Demo)
              </span>
            </div>
          </div>
        }
      />

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 space-y-5">
        {/* Filter & Search Toolbar */}
        <div className="ref-card p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_STAGES.map((stage) => (
              <button
                key={stage}
                type="button"
                onClick={() => setStageFilter(stage)}
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium border transition-colors cursor-pointer ${
                  stageFilter === stage
                    ? "bg-[#111214] text-white border-[#111214]"
                    : "bg-[#f4f5f7] text-[#52555d] border-black/[0.06] hover:border-[#2563eb] hover:text-[#111214]"
                }`}
              >
                {stage}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <SearchIcon className="h-4 w-4 text-[#8e9098] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter scheme or verifier..."
              aria-label="Filter tracked applications"
              className="w-full rounded-full border border-black/[0.1] bg-[#f4f5f7] pl-9 pr-4 py-1.5 text-[13px] text-[#111214] placeholder:text-[#8e9098] focus:border-[#2563eb] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Structured Application Timeline Rows */}
        <section
          aria-label="Tracked applications"
          className="ref-card overflow-hidden"
        >
          {visibleApps.length === 0 ? (
            <div className="p-8 sm:p-10 text-center space-y-2.5">
              <p className="font-display text-[16px] font-medium text-[#111214]">
                No demonstration applications match this filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStageFilter("All");
                  setQuery("");
                }}
                className="inline-flex rounded-full bg-[#111214] text-white px-4 py-1.5 text-[12.5px] font-medium cursor-pointer hover:bg-[#2563eb] transition-colors"
              >
                Show All Applications
              </button>
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06]">
              {visibleApps.map((app) => (
                <article key={app.id} className="p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <StatusPill tone={STAGE_TONE[app.stage]}>
                          {app.stage}
                        </StatusPill>
                        <span className="text-[11.5px] text-[#8e9098]">
                          {app.portalContext}
                        </span>
                      </div>
                      <h2 className="font-display text-[18px] font-medium text-[#111214] leading-snug">
                        {app.schemeName}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Link
                        href="/documents"
                        className="rounded-full border border-black/[0.1] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#111214] hover:border-[#2563eb] transition-colors"
                      >
                        Health Report
                      </Link>
                      <Link
                        href={app.href}
                        className="inline-flex items-center gap-1 rounded-full bg-[#111214] text-white px-4 py-1.5 text-[12px] font-medium hover:bg-[#2563eb] transition-colors"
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

                  {/* Connected 5-Stage Progress Timeline */}
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                    {STAGE_STEPS.map((step, idx) => {
                      const completed = idx < app.stageIndex;
                      const current = idx === app.stageIndex;
                      const barColor =
                        current && app.stage === "Rescue Needed"
                          ? "bg-[#d93829]"
                          : current && app.stage === "Verification Pending"
                            ? "bg-[#d97706]"
                            : current
                              ? "bg-[#2563eb]"
                              : completed
                                ? "bg-[#111214]"
                                : "bg-[#e5e7eb]";

                      return (
                        <div
                          key={step}
                          className={`rounded-xl border px-3 py-2.5 ${
                            current
                              ? "border-[#111214] bg-[#f8f9fb]"
                              : "border-black/[0.05] bg-white"
                          }`}
                        >
                          <div className={`h-1.5 w-full rounded-full mb-2 ${barColor}`} />
                          <p
                            className={`text-[12px] ${
                              current
                                ? "font-semibold text-[#111214]"
                                : completed
                                  ? "font-medium text-[#52555d]"
                                  : "text-[#8e9098]"
                            }`}
                          >
                            {idx + 1}. {step}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pending Action & Date Window Strip */}
                  <div className="rounded-2xl bg-[#f4f5f7] border border-black/[0.05] px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-2 text-[12.5px]">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#52555d]">
                      <span className="inline-flex items-center gap-1.5">
                        <ClockIcon className="h-3.5 w-3.5 text-[#2563eb]" />
                        <strong className="text-[#111214]">
                          Pending with:
                        </strong>{" "}
                        {app.currentOwner}
                      </span>
                      <span>{app.statusNote}</span>
                    </div>
                    <span className="text-[11.5px] text-[#8e9098] shrink-0">
                      {app.demoWindowLabel}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Application & Check History Log */}
        <section
          aria-labelledby="tracker-history-heading"
          className="ref-card overflow-hidden"
        >
          <div className="px-5 sm:px-6 py-4 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="tracker-history-heading"
                className="font-display text-[17px] font-medium text-[#111214]"
              >
                Application &amp; Verification History
              </h2>
              <p className="text-[12.5px] text-[#52555d]">
                Chronological trace of recent HAVIHA demonstration checks and
                prepared actions.
              </p>
            </div>
            <StatusPill tone="neutral">Synthetic Demo History</StatusPill>
          </div>

          <div className="divide-y divide-black/[0.05]">
            {DEMO_AGENT_ACTIVITY.map((entry) => (
              <div
                key={entry.id}
                className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-start gap-3">
                  <CheckCircleIcon className="h-4 w-4 text-[#2563eb] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[13.5px] font-medium text-[#111214]">
                      {entry.title}
                    </p>
                    <p className="text-[12px] text-[#52555d] mt-0.5">
                      {entry.detail}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 pl-7 sm:pl-0 shrink-0">
                  <StatusPill
                    tone={entry.verb === "Detected" ? "coral" : "cobalt"}
                  >
                    {entry.verb}
                  </StatusPill>
                  <span className="text-[11.5px] text-[#8e9098] whitespace-nowrap">
                    {entry.layerTag}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
