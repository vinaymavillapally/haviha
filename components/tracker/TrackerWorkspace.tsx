"use client";

import { useMemo, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import {
  ArrowUpRightIcon,
  RescueNavIcon,
  SearchIcon,
} from "@/components/Icons";
import { ButtonLink } from "@/components/ui/Button";
import { DetailDrawer } from "@/components/ui/DetailDrawer";
import { FadeInSection, HAVIHA_EASE } from "@/components/ui/MotionPrimitives";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  STATUS_TOKENS,
  StatusBadge,
  StatusIndicator,
  type SemanticStatus,
} from "@/components/ui/StatusPill";
import { DEMO_AGENT_ACTIVITY, DEMO_APPLICATIONS } from "@/lib/demo-data";
import type { ApplicationStage, ScholarshipApplication } from "@/lib/types";

const STAGE_STEPS = [
  "Draft",
  "Docs Verified",
  "Submitted",
  "Verification",
  "Outcome / Rescue",
] as const;

const FILTER_OPTIONS = [
  { id: "All", label: "All" },
  { id: "Rescue Needed", label: "Rescue Needed" },
  { id: "Verification Pending", label: "Pending" },
  { id: "Submitted", label: "Submitted" },
] as const;

function getShortPortalLabel(portalContext: string) {
  if (portalContext.includes("State Portal")) return "TS ePASS";
  if (portalContext.includes("National Scholarship")) return "NSP Portal";
  if (portalContext.includes("Central Technical")) return "AICTE Portal";
  return portalContext.split(" · ")[0];
}

type FilterStage = (typeof FILTER_OPTIONS)[number]["id"];

function mapStageStatus(stage: ApplicationStage): SemanticStatus {
  if (stage === "Rescue Needed") return "danger";
  if (stage === "Docs Verified") return "success";
  if (stage === "Draft") return "neutral";
  return "info";
}

export function TrackerWorkspace() {
  const prefersReduced = useReducedMotion();
  const [stageFilter, setStageFilter] = useState<FilterStage>("All");
  const [query, setQuery] = useState<string>("");
  const [selectedApp, setSelectedApp] =
    useState<ScholarshipApplication | null>(null);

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
    <div className="space-y-5 sm:space-y-6">
      {/* Page Header (Section 3) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <h1 className="text-[24px]/[32px] sm:text-[28px]/[36px] font-medium tracking-[-0.01em] text-[#111111]">
            Application Tracker
          </h1>
          <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
            Monitor scholarship application stages, institutional
            verifications, and pending actions.
          </p>
        </div>

        <ButtonLink
          href="/rescue"
          variant="primary"
          className="w-full sm:w-auto shrink-0"
        >
          <RescueNavIcon size={18} />
          Rescue Assistant
        </ButtonLink>
      </div>

      {/* Applications Table Card (Section 9 Row 2) */}
      <FadeInSection>
      <section
        aria-label="Tracked applications"
        className="finvero-card p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 min-h-[44px]">
          <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
            Tracked Applications
          </h2>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="max-w-full overflow-x-auto no-scrollbar">
              <SegmentedControl
                ariaLabel="Filter applications by stage"
                options={FILTER_OPTIONS}
                value={stageFilter}
                onChange={setStageFilter}
              />
            </div>

            <div className="relative w-full sm:w-[240px]">
              <SearchIcon
                size={16}
                className="text-[#8A8F8C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter scheme or verifier..."
                aria-label="Filter tracked applications"
                className="finvero-input h-10 w-full rounded-full border border-[#DADEDB] bg-white pl-9 pr-4 text-[13px]/[18px] text-[#111111] placeholder:text-[#8A8F8C]"
              />
            </div>
          </div>
        </div>

        {visibleApps.length === 0 ? (
          <div className="min-h-[240px] flex flex-col items-center justify-center text-center gap-3 py-8">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111]">
              <SearchIcon size={24} />
            </span>
            <p className="text-[15px]/[24px] font-medium text-[#111111]">
              No applications match this filter.
            </p>
            <p className="text-[13px]/[18px] text-[#6B716E]">
              Reset the stage filter or clear your search term.
            </p>
            <button
              type="button"
              onClick={() => {
                setStageFilter("All");
                setQuery("");
              }}
              className="h-10 px-5 rounded-full bg-white border border-[#ECEEEC] shadow-[0_1px_3px_rgba(17,17,17,0.08)] text-[14px]/[20px] font-medium text-[#111111] hover:bg-[#F5F5F5] cursor-pointer"
            >
              Show All Applications
            </button>
          </div>
        ) : (
          <>
            {/* Desktop & Tablet Table (>= 768px; secondary columns appear at lg >= 1024px) */}
            <div className="hidden md:block">
              <div className="h-11 rounded-[14px] bg-[#F5F5F5] px-4 grid grid-cols-[minmax(0,1fr)_140px_48px] lg:grid-cols-[minmax(0,1fr)_124px_145px_150px_72px_48px] items-center text-[13px]/[18px] font-medium text-[#6B716E]">
                <span>Scheme</span>
                <span className="hidden lg:block">Portal</span>
                <span>Status</span>
                <span className="hidden lg:block">Pending With</span>
                <span className="hidden lg:block text-right">Stage</span>
                <span className="sr-only">Details</span>
              </div>

              <m.div
                key={`desktop-${stageFilter}`}
                initial={{ opacity: 0.4, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : { duration: 0.16, ease: HAVIHA_EASE }
                }
                className="mt-1 space-y-1"
              >
                {visibleApps.map((app) => {
                  const status = mapStageStatus(app.stage);
                  const shortPortal = getShortPortalLabel(app.portalContext);
                  return (
                    <div
                      key={app.id}
                      onClick={() => setSelectedApp(app)}
                      className="min-h-[56px] px-4 py-2.5 grid grid-cols-[minmax(0,1fr)_140px_48px] lg:grid-cols-[minmax(0,1fr)_124px_145px_150px_72px_48px] items-center rounded-[14px] hover:bg-[#F9FAF9] transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 pr-3">
                        <p className="text-[14px]/[20px] font-medium text-[#111111] truncate">
                          {app.schemeName}
                        </p>
                        <p className="text-[12px]/[16px] text-[#6B716E] truncate">
                          {app.statusNote}
                        </p>
                      </div>

                      <div className="hidden lg:block pr-2">
                        <span className="inline-flex h-8 items-center rounded-full bg-[#F3F4F3] px-3 text-[12px]/[16px] font-medium text-[#111111] whitespace-nowrap">
                          {shortPortal}
                        </span>
                      </div>

                      <div>
                        <StatusIndicator status={status} label={app.stage} />
                      </div>

                      <div className="hidden lg:block text-[13px]/[18px] text-[#6B716E] truncate pr-2">
                        {app.currentOwner}
                      </div>

                      <div className="hidden lg:block text-right text-[13px]/[18px] font-medium text-[#111111] tabular-nums">
                        {app.stageIndex + 1} / 5
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedApp(app);
                          }}
                          aria-label={`Inspect ${app.schemeName}`}
                          className="haviha-btn-interactive flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111] hover:bg-[#ECEEEC] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111]"
                        >
                          <ArrowUpRightIcon size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </m.div>
            </div>

            {/* Mobile List Cards (< 768px) with 4px left status stripe */}
            <m.div
              key={`mobile-${stageFilter}`}
              initial={{ opacity: 0.4, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { duration: 0.16, ease: HAVIHA_EASE }
              }
              className="md:hidden space-y-2"
            >
              {visibleApps.map((app) => {
                const status = mapStageStatus(app.stage);
                const dotColor = STATUS_TOKENS[status].dot;
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setSelectedApp(app)}
                    className="w-full text-left rounded-[14px] bg-[#F5F5F5] px-4 py-3.5 space-y-2 min-h-[56px] active:bg-[#ECEEEC] cursor-pointer"
                    style={{ boxShadow: `inset 4px 0 0 ${dotColor}` }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[14px]/[20px] font-medium text-[#111111]">
                        {app.schemeName}
                      </p>
                      <StatusIndicator
                        status={status}
                        label={app.stage}
                        className="shrink-0"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-7 items-center rounded-full bg-white px-3 text-[12px]/[16px] font-medium text-[#111111]">
                        {app.portalContext.split(" · ")[0]}
                      </span>
                      <span className="text-[12px]/[16px] text-[#6B716E] tabular-nums">
                        Stage {app.stageIndex + 1}/5
                      </span>
                    </div>
                  </button>
                );
              })}
            </m.div>
          </>
        )}
      </section>
      </FadeInSection>

      {/* Application & Verification History Card (Standard 2.3 card below) */}
      <FadeInSection delay={0.05}>
      <section
        aria-labelledby="tracker-history-heading"
        className="finvero-card p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2 min-h-[44px]">
          <h2
            id="tracker-history-heading"
            className="text-[16px]/[24px] font-medium text-[#111111]"
          >
            Verification &amp; Activity History
          </h2>
          <span className="text-[12px]/[16px] text-[#6B716E]">
            {DEMO_AGENT_ACTIVITY.length} recent events
          </span>
        </div>

        <div className="divide-y divide-[#ECEEEC]">
          {DEMO_AGENT_ACTIVITY.map((entry) => {
            const entryStatus: SemanticStatus =
              entry.verb === "Detected"
                ? "warning"
                : entry.verb === "Checked"
                  ? "success"
                  : "info";
            return (
              <div
                key={entry.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-[14px]/[20px] font-medium text-[#111111]">
                    {entry.title}
                  </p>
                  <p className="text-[13px]/[18px] text-[#6B716E] mt-0.5">
                    {entry.detail}
                  </p>
                </div>
                <StatusIndicator
                  status={entryStatus}
                  label={entry.verb}
                  className="shrink-0"
                />
              </div>
            );
          })}
        </div>
      </section>
      </FadeInSection>

      {/* Detail Drawer (440px Desktop) / Bottom Sheet (90vh Mobile) */}
      <DetailDrawer
        open={Boolean(selectedApp)}
        onClose={() => setSelectedApp(null)}
        title={selectedApp?.schemeName ?? "Application Details"}
      >
        {selectedApp ? (
          <>
            <div className="space-y-4">
              <StatusBadge
                status={mapStageStatus(selectedApp.stage)}
                label={selectedApp.stage}
                size="lg"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#ECEEEC]">
                <div>
                  <p className="text-[12px]/[16px] text-[#6B716E]">Portal</p>
                  <p className="text-[14px]/[22px] font-medium text-[#111111] mt-0.5">
                    {selectedApp.portalContext}
                  </p>
                </div>
                <div>
                  <p className="text-[12px]/[16px] text-[#6B716E]">
                    Pending With
                  </p>
                  <p className="text-[14px]/[22px] font-medium text-[#111111] mt-0.5">
                    {selectedApp.currentOwner}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[12px]/[16px] text-[#6B716E]">
                    Current Status Note
                  </p>
                  <p className="text-[14px]/[22px] text-[#111111] mt-0.5">
                    {selectedApp.statusNote}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[12px]/[16px] text-[#6B716E]">Window</p>
                  <p className="text-[13px]/[18px] text-[#6B716E] mt-0.5">
                    {selectedApp.demoWindowLabel}
                  </p>
                </div>
              </div>
            </div>

            {/* Vertical Stage Timeline (Section 9) */}
            <div className="pt-4 border-t border-[#ECEEEC] space-y-4">
              <h3 className="text-[15px]/[22px] font-medium text-[#111111]">
                Application Stage Timeline
              </h3>

              <ol className="space-y-5">
                {STAGE_STEPS.map((step, idx) => {
                  const completed = idx < selectedApp.stageIndex;
                  const current = idx === selectedApp.stageIndex;
                  const stepStatus: SemanticStatus =
                    current && selectedApp.stage === "Rescue Needed"
                      ? "danger"
                      : current
                        ? "info"
                        : completed
                          ? "success"
                          : "neutral";
                  const dotColor = STATUS_TOKENS[stepStatus].dot;
                  const isLast = idx === STAGE_STEPS.length - 1;

                  return (
                    <li key={step} className="relative pl-7">
                      {!isLast ? (
                        <span
                          aria-hidden="true"
                          className="absolute left-[5px] top-4 bottom-[-24px] w-[2px] bg-[#ECEEEC]"
                        />
                      ) : null}
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1 h-3 w-3 rounded-full"
                        style={{
                          backgroundColor: dotColor,
                          boxShadow: current
                            ? `0 0 0 4px ${dotColor}40`
                            : undefined,
                        }}
                      />
                      <p className="text-[14px]/[20px] font-medium text-[#111111]">
                        {idx + 1}. {step}
                      </p>
                      <p className="text-[12px]/[16px] text-[#6B716E]">
                        {current
                          ? selectedApp.currentOwner
                          : completed
                            ? "Completed in demo timeline"
                            : "Upcoming stage"}
                      </p>
                      {current ? (
                        <p className="mt-1 text-[13px]/[18px] text-[#111111]">
                          {selectedApp.statusNote}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="pt-4 border-t border-[#ECEEEC] flex flex-col sm:flex-row gap-3">
              <ButtonLink
                href="/documents"
                variant="secondary"
                className="flex-1"
              >
                Health Report
              </ButtonLink>
              <ButtonLink
                href={selectedApp.href}
                variant="primary"
                className="flex-1"
              >
                {selectedApp.stage === "Rescue Needed"
                  ? "Open Rescue"
                  : selectedApp.hasBlocker
                    ? "Resolve Blocker"
                    : "Review Docs"}
              </ButtonLink>
            </div>
          </>
        ) : null}
      </DetailDrawer>
    </div>
  );
}
