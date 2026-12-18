"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowRightIcon,
  CheckCircleIcon,
  CompassIcon,
} from "@/components/Icons";
import { StatusPill } from "@/components/ui/StatusPill";
import { SubpageHero } from "@/components/ui/SubpageHero";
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

  const primaryCount = filtered.filter(
    (o) => o.kind === "Primary Match"
  ).length;
  const alternativeCount = filtered.filter(
    (o) => o.kind === "Alternative Scheme"
  ).length;

  return (
    <div className="pb-12">
      <SubpageHero
        eyebrow="Smart Eligibility Checker & Alternative Finder"
        title="Eligibility & Alternatives"
        description="Evaluate demonstration scholarship matches by student profile parameters and explore non-conflicting alternative schemes."
        rightSlot={
          <div className="rounded-[18px] bg-[#102b55]/35 lg:bg-white/15 backdrop-blur-md border border-white/20 px-5 py-3.5 text-white">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/75">
              Matched Opportunities
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-[28px] font-medium tracking-tight tabular-nums leading-none">
                {filtered.length}
                <span className="text-white/55">
                  /{DEMO_OPPORTUNITIES.length}
                </span>
              </span>
              <span className="text-[12px] text-white/80">
                {primaryCount} primary · {alternativeCount} alternatives
              </span>
            </div>
          </div>
        }
      />

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Rail: Student Eligibility Profile */}
          <aside className="lg:col-span-4 ref-card p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-black/[0.06]">
              <div className="flex items-center gap-2">
                <CompassIcon className="h-4 w-4 text-[#2563eb]" />
                <h2 className="font-display text-[16px] font-medium text-[#111214]">
                  Student Profile
                </h2>
              </div>
              <StatusPill tone="amber">Demo Filter</StatusPill>
            </div>

            <div className="space-y-4">
              {/* Course Level */}
              <div className="space-y-2">
                <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-[#52555d]">
                  Course Level
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {COURSE_LEVELS.map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setCourseFilter(level)}
                      className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium border transition-colors cursor-pointer ${
                        courseFilter === level
                          ? "bg-[#111214] text-white border-[#111214]"
                          : "bg-[#f4f5f7] text-[#52555d] border-black/[0.06] hover:border-[#2563eb] hover:text-[#111214]"
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scheme Scope */}
              <div className="space-y-2 pt-3 border-t border-black/[0.05]">
                <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-[#52555d]">
                  Scheme Scope
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {DOMICILES.map((dom) => (
                    <button
                      key={dom}
                      type="button"
                      onClick={() => setDomicileFilter(dom)}
                      className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium border transition-colors cursor-pointer ${
                        domicileFilter === dom
                          ? "bg-[#111214] text-white border-[#111214]"
                          : "bg-[#f4f5f7] text-[#52555d] border-black/[0.06] hover:border-[#2563eb] hover:text-[#111214]"
                      }`}
                    >
                      {dom}
                    </button>
                  ))}
                </div>
              </div>

              {/* Category Context */}
              <div className="space-y-2 pt-3 border-t border-black/[0.05]">
                <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-[#52555d]">
                  Category Context (Demo)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_CONTEXTS.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryTag(cat)}
                      className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium border transition-colors cursor-pointer ${
                        categoryTag === cat
                          ? "bg-[#102b55] text-white border-[#102b55]"
                          : "bg-[#f4f5f7] text-[#52555d] border-black/[0.06] hover:border-[#2563eb] hover:text-[#111214]"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#f4f5f7] border border-black/[0.05] p-3.5 space-y-1">
              <p className="text-[11.5px] font-semibold text-[#111214]">
                Active profile summary
              </p>
              <p className="text-[12px] text-[#52555d] leading-relaxed">
                {categoryTag} · {courseFilter} · Scope: {domicileFilter}.
                Authoritative eligibility checks will run in the Python FastAPI
                rule engine.
              </p>
            </div>
          </aside>

          {/* Right Panel: Scannable Results Ledger */}
          <section
            aria-label="Eligibility results"
            className="lg:col-span-8 ref-card overflow-hidden"
          >
            {/* Results Toolbar */}
            <div className="px-5 sm:px-6 py-4 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-full bg-[#f2f3f5] p-0.5 border border-black/[0.05]">
                {VIEW_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewTab(tab.id)}
                    className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                      viewTab === tab.id
                        ? "bg-white text-[#111214] shadow-2xs"
                        : "text-[#52555d] hover:text-[#111214]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <span className="text-[12px] text-[#8e9098] tabular-nums">
                Showing {filtered.length} of {DEMO_OPPORTUNITIES.length} sample
                schemes
              </span>
            </div>

            {/* Results Rows */}
            {filtered.length === 0 ? (
              <div className="p-8 sm:p-10 text-center space-y-2.5">
                <p className="font-display text-[16px] font-medium text-[#111214]">
                  No synthetic schemes match this filter combination.
                </p>
                <p className="text-[13px] text-[#52555d]">
                  Reset filters to inspect all demonstration primary and
                  alternative opportunities.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCourseFilter("All");
                    setDomicileFilter("All");
                    setViewTab("all");
                  }}
                  className="mt-1 inline-flex rounded-full bg-[#111214] text-white px-4 py-1.5 text-[12.5px] font-medium cursor-pointer hover:bg-[#2563eb] transition-colors"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="divide-y divide-black/[0.06]">
                {filtered.map((opp) => (
                  <article key={opp.id} className="p-5 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <StatusPill
                            tone={
                              opp.kind === "Primary Match"
                                ? "cobalt"
                                : "terracotta"
                            }
                          >
                            {opp.kind}
                          </StatusPill>
                          <span className="text-[11.5px] text-[#8e9098]">
                            {opp.demoTags.domicile} · {opp.demoTags.incomeScope}
                          </span>
                        </div>
                        <h3 className="font-display text-[18px] font-medium text-[#111214] leading-snug">
                          {opp.name}
                        </h3>
                        <p className="text-[12.5px] text-[#52555d] mt-0.5">
                          {opp.providerContext}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          href="/documents"
                          className="rounded-full border border-black/[0.1] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#111214] hover:border-[#2563eb] transition-colors"
                        >
                          Check Docs
                        </Link>
                        <Link
                          href="/tracker"
                          className="inline-flex items-center gap-1 rounded-full bg-[#111214] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#2563eb] transition-colors"
                        >
                          Tracker
                          <ArrowRightIcon className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>

                    {/* Side-by-side Rule Match vs AI Explanation */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="rounded-2xl bg-[#f4f5f7] border border-black/[0.05] p-3.5 space-y-2">
                        <p className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#52555d]">
                          Rule Match Criteria (Demo)
                        </p>
                        <ul className="space-y-1.5">
                          {opp.ruleMatchSummary.map((line) => (
                            <li
                              key={line}
                              className="flex items-start gap-2 text-[12.5px] text-[#111214]"
                            >
                              <CheckCircleIcon className="h-4 w-4 text-[#15803d] shrink-0 mt-0.5" />
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-2xl bg-[#eff6ff]/65 border border-[#dbeafe] p-3.5 space-y-1.5">
                        <p className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#102b55]">
                          Eligibility Explanation (Demo)
                        </p>
                        <p className="text-[12.5px] text-[#111214] leading-relaxed">
                          {opp.aiRecommendation}
                        </p>
                      </div>
                    </div>

                    <p className="text-[11.5px] text-[#8e9098]">
                      {opp.verifyPortalNote}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
