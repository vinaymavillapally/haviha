"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import {
  ArrowRightIcon,
  CompassIcon,
  DocumentIcon,
  SuccessIcon,
} from "@/components/Icons";
import { Button, ButtonLink } from "@/components/ui/Button";
import {
  FadeInSection,
  HAVIHA_EASE,
  staggerContainerVariants,
  staggerItemVariants,
} from "@/components/ui/MotionPrimitives";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusBadge } from "@/components/ui/StatusPill";
import { DEMO_OPPORTUNITIES } from "@/lib/demo-data";

const COURSE_LEVELS = [
  "All",
  "Undergraduate",
  "Diploma",
  "Postgraduate",
] as const;
const DOMICILES = ["All", "Telangana", "All India"] as const;
const CATEGORY_CONTEXTS = [
  "BC / EBC / Minority",
  "SC / ST",
  "General / EWS",
] as const;
const VIEW_TABS = [
  { id: "all", label: "All Matched" },
  { id: "primary", label: "Primary Matches" },
  { id: "alternatives", label: "Alternative Finder" },
] as const;

export function EligibilityWorkspace() {
  const searchParams = useSearchParams();
  const prefersReduced = useReducedMotion();
  const initialTab =
    searchParams.get("tab") === "alternatives" ? "alternatives" : "all";

  const [viewTab, setViewTab] = useState<"all" | "primary" | "alternatives">(
    initialTab
  );
  const [courseFilter, setCourseFilter] = useState<string>("Undergraduate");
  const [domicileFilter, setDomicileFilter] = useState<string>("All");
  const [categoryTag, setCategoryTag] = useState<string>("BC / EBC / Minority");

  const filtered = useMemo(() => {
    return DEMO_OPPORTUNITIES.filter((opp) => {
      if (viewTab === "primary" && opp.kind !== "Primary Match") return false;
      if (viewTab === "alternatives" && opp.kind !== "Alternative Scheme") {
        return false;
      }
      if (
        domicileFilter !== "All" &&
        opp.demoTags.domicile !== domicileFilter
      ) {
        return false;
      }
      if (
        courseFilter !== "All" &&
        !opp.demoTags.courseLevels.includes(courseFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [viewTab, domicileFilter, courseFilter]);

  function resetFilters() {
    setCourseFilter("All");
    setDomicileFilter("All");
    setViewTab("all");
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Page Header (Section 3) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <h1 className="text-[24px]/[32px] sm:text-[28px]/[36px] font-medium tracking-[-0.01em] text-[#111111]">
            Eligibility &amp; Alternatives
          </h1>
          <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
            Review matched schemes by student profile and explore non-conflicting
            alternative scholarship pathways.
          </p>
        </div>

        <ButtonLink
          href="/documents"
          variant="primary"
          className="w-full sm:w-auto shrink-0"
        >
          <DocumentIcon size={18} />
          Verify Documents
        </ButtonLink>
      </div>

      {/* 4 / 8 Column Split (Approved Decision 3) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Form / Profile Card (4 cols, Section 2.4 radio rows) */}
        <FadeInSection className="lg:col-span-4">
        <aside className="finvero-card p-4 sm:p-6 space-y-6">
          <div className="flex items-center justify-between gap-2 min-h-[44px]">
            <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
              Student Profile
            </h2>
            <span className="text-[12px]/[16px] text-[#6B716E]">
              Demo Filters
            </span>
          </div>

          <div className="space-y-6">
            {/* Course Level */}
            <fieldset className="space-y-2">
              <legend className="text-[13px]/[18px] font-medium text-[#111111] mb-2">
                Course Level
              </legend>
              <div className="space-y-2">
                {COURSE_LEVELS.map((level) => {
                  const selected = courseFilter === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setCourseFilter(level)}
                      className={`w-full h-12 rounded-[14px] border px-4 flex items-center justify-between text-[14px]/[20px] transition-all duration-150 active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111] ${
                        selected
                          ? "border-[#0A0A0A] bg-[#E3FAEA] font-medium text-[#111111]"
                          : "border-[#DADEDB] bg-white text-[#111111] hover:bg-[#F9FAF9]"
                      }`}
                    >
                      <span>{level}</span>
                      <span
                        aria-hidden="true"
                        className={`h-5 w-5 rounded-full border flex items-center justify-center ${
                          selected
                            ? "border-[#0A0A0A] bg-[#0A0A0A]"
                            : "border-[#DADEDB] bg-white"
                        }`}
                      >
                        {selected ? (
                          <span className="h-2 w-2 rounded-full bg-white" />
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Scheme Scope */}
            <fieldset className="space-y-2">
              <legend className="text-[13px]/[18px] font-medium text-[#111111] mb-2">
                Scheme Scope
              </legend>
              <div className="space-y-2">
                {DOMICILES.map((dom) => {
                  const selected = domicileFilter === dom;
                  return (
                    <button
                      key={dom}
                      type="button"
                      onClick={() => setDomicileFilter(dom)}
                      className={`w-full h-12 rounded-[14px] border px-4 flex items-center justify-between text-[14px]/[20px] transition-all duration-150 active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111] ${
                        selected
                          ? "border-[#0A0A0A] bg-[#E3FAEA] font-medium text-[#111111]"
                          : "border-[#DADEDB] bg-white text-[#111111] hover:bg-[#F9FAF9]"
                      }`}
                    >
                      <span>{dom}</span>
                      <span
                        aria-hidden="true"
                        className={`h-5 w-5 rounded-full border flex items-center justify-center ${
                          selected
                            ? "border-[#0A0A0A] bg-[#0A0A0A]"
                            : "border-[#DADEDB] bg-white"
                        }`}
                      >
                        {selected ? (
                          <span className="h-2 w-2 rounded-full bg-white" />
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Category Context */}
            <fieldset className="space-y-2">
              <legend className="text-[13px]/[18px] font-medium text-[#111111] mb-2">
                Category Context (Demo)
              </legend>
              <div className="space-y-2">
                {CATEGORY_CONTEXTS.map((cat) => {
                  const selected = categoryTag === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryTag(cat)}
                      className={`w-full h-12 rounded-[14px] border px-4 flex items-center justify-between text-[14px]/[20px] transition-all duration-150 active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111] ${
                        selected
                          ? "border-[#0A0A0A] bg-[#E3FAEA] font-medium text-[#111111]"
                          : "border-[#DADEDB] bg-white text-[#111111] hover:bg-[#F9FAF9]"
                      }`}
                    >
                      <span>{cat}</span>
                      <span
                        aria-hidden="true"
                        className={`h-5 w-5 rounded-full border flex items-center justify-center ${
                          selected
                            ? "border-[#0A0A0A] bg-[#0A0A0A]"
                            : "border-[#DADEDB] bg-white"
                        }`}
                      >
                        {selected ? (
                          <span className="h-2 w-2 rounded-full bg-white" />
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <div className="pt-5 border-t border-[#ECEEEC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[12px]/[16px] text-[#6B716E]">
              {categoryTag} · {courseFilter}
            </p>
            <Button type="button" variant="secondary" onClick={resetFilters}>
              Reset
            </Button>
          </div>
        </aside>
        </FadeInSection>

        {/* Right Results Column (8 cols) */}
        <FadeInSection delay={0.05} className="lg:col-span-8">
        <section
          aria-label="Eligibility results"
          className="space-y-4"
        >
          {/* Segmented View Bar */}
          <div className="finvero-card p-4 flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              ariaLabel="Filter scheme type"
              options={VIEW_TABS}
              value={viewTab}
              onChange={setViewTab}
            />
            <span className="text-[13px]/[18px] text-[#6B716E] tabular-nums">
              Showing {filtered.length} of {DEMO_OPPORTUNITIES.length} schemes
            </span>
          </div>

          {filtered.length === 0 ? (
            <m.div
              key={`empty-${viewTab}-${courseFilter}-${domicileFilter}`}
              initial={{ opacity: 0.4, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { duration: 0.16, ease: HAVIHA_EASE }
              }
              className="finvero-mint-card p-8 min-h-[240px] flex flex-col items-center justify-center text-center gap-3"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#111111]">
                <CompassIcon size={24} />
              </span>
              <p className="text-[15px]/[24px] font-medium text-[#111111]">
                No schemes match this filter combination.
              </p>
              <p className="text-[13px]/[18px] text-[#6B716E]">
                Reset the profile filters to view all matched primary and
                alternative schemes.
              </p>
              <Button type="button" variant="secondary" onClick={resetFilters}>
                Reset Filters
              </Button>
            </m.div>
          ) : (
            <m.div
              key={`results-${viewTab}-${courseFilter}-${domicileFilter}`}
              initial="hidden"
              animate="visible"
              variants={
                prefersReduced
                  ? { hidden: {}, visible: { transition: { staggerChildren: 0 } } }
                  : staggerContainerVariants
              }
              className="space-y-4"
            >
              {filtered.map((opp) => {
                const isPrimary = opp.kind === "Primary Match";
                return (
                  <m.article
                    key={opp.id}
                    variants={
                      prefersReduced
                        ? {
                            hidden: { opacity: 0, y: 8 },
                            visible: {
                              opacity: 1,
                              y: 0,
                              transition: { duration: 0 },
                            },
                          }
                        : staggerItemVariants
                    }
                    className={`p-5 sm:p-6 space-y-4 ${
                      isPrimary
                        ? "finvero-mint-card"
                        : "finvero-card shadow-[inset_4px_0_0_#2F6FDB]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <StatusBadge
                        status={isPrimary ? "success" : "info"}
                        label={opp.kind}
                        size="lg"
                      />
                      <span className="text-[12px]/[16px] text-[#6B716E]">
                        {opp.demoTags.domicile} · {opp.demoTags.incomeScope}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-[20px]/[28px] sm:text-[24px]/[32px] font-medium tracking-[-0.01em] text-[#111111]">
                        {opp.name}
                      </h3>
                      <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
                        {opp.providerContext}
                      </p>
                    </div>

                    {/* Criteria rows (Section 6) */}
                    <div className="divide-y divide-[#ECEEEC] border-t border-b border-[#ECEEEC]">
                      {opp.ruleMatchSummary.map((line) => (
                        <div
                          key={line}
                          className="min-h-[48px] py-3 flex items-center gap-3 text-[14px]/[22px] text-[#111111]"
                        >
                          <SuccessIcon
                            size={20}
                            style={{ color: "#1FA24A" }}
                            className="shrink-0"
                          />
                          <span>{line}</span>
                        </div>
                      ))}
                    </div>

                    <div>
                      <p className="text-[13px]/[18px] font-medium text-[#111111]">
                        Eligibility Explanation (Demo)
                      </p>
                      <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
                        {opp.aiRecommendation}
                      </p>
                    </div>

                    <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-[12px]/[16px] text-[#6B716E]">
                        {opp.verifyPortalNote}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <ButtonLink href="/documents" variant="secondary">
                          Check Docs
                        </ButtonLink>
                        <ButtonLink href="/tracker" variant="primary">
                          Tracker
                          <ArrowRightIcon size={16} />
                        </ButtonLink>
                      </div>
                    </div>
                  </m.article>
                  );
                })}
              </m.div>
            )}
        </section>
        </FadeInSection>
      </div>
    </div>
  );
}
