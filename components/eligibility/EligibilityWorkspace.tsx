"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRightIcon, CheckCircleIcon } from "@/components/Icons";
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
    <div className="pb-14">
      <SubpageHero
        eyebrow="Eligibility & Alternative Finder"
        title="Eligibility & Alternatives"
        description="Review matched schemes by student profile and explore backup scholarship pathways."
        rightSlot={
          <div className="rounded-[20px] bg-[#102b55]/35 lg:bg-white/15 backdrop-blur-md border border-white/20 px-6 py-4 text-white">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/70">
              Matched Schemes
            </p>
            <div className="mt-1 flex items-baseline gap-2.5">
              <span className="font-display text-[30px] font-medium tracking-[-0.025em] tabular-nums leading-none">
                {filtered.length}
                <span className="text-[20px] text-white/50">
                  /{DEMO_OPPORTUNITIES.length}
                </span>
              </span>
              <span className="text-[12.5px] text-white/80">
                {primaryCount} primary · {alternativeCount} alternatives
              </span>
            </div>
          </div>
        }
      />

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Reference-matched Segmented White Pill Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="ref-pill-track inline-flex max-w-full overflow-x-auto no-scrollbar">
            {VIEW_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewTab(tab.id)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 sm:px-5 py-2 text-[12px] sm:text-[13px] font-medium transition-colors cursor-pointer ${
                  viewTab === tab.id
                    ? "bg-[#0b0c0e] text-white"
                    : "text-[#111214] hover:text-[#2563eb]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-[13px] text-[#8e9098] tabular-nums">
            Showing {filtered.length} of {DEMO_OPPORTUNITIES.length} schemes
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Rail: Minimal Selectable Profile Rows (zero pill spam) */}
          <aside className="lg:col-span-4 ref-card p-6 sm:p-7 space-y-6">
            <div>
              <h2 className="font-text text-[16px] font-normal text-[#26282e]">
                Student Profile
              </h2>
              <p className="text-[12.5px] text-[#8e9098] mt-1">
                Select parameters to filter matches
              </p>
            </div>

            <div className="space-y-5">
              {/* Course Level */}
              <div className="space-y-1.5 pt-4 border-t border-black/[0.045]">
                <p className="text-[11.5px] font-medium text-[#8e9098] mb-2">
                  Course Level
                </p>
                {COURSE_LEVELS.map((level) => {
                  const selected = courseFilter === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setCourseFilter(level)}
                      className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-[13.5px] transition-colors cursor-pointer ${
                        selected
                          ? "bg-[#f4f6fa] text-[#111214] font-medium"
                          : "text-[#52555d] hover:text-[#111214]"
                      }`}
                    >
                      <span>{level}</span>
                      <span
                        className={`h-2 w-2 rounded-full ${
                          selected ? "bg-[#2563eb]" : "bg-transparent"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Scheme Scope */}
              <div className="space-y-1.5 pt-4 border-t border-black/[0.045]">
                <p className="text-[11.5px] font-medium text-[#8e9098] mb-2">
                  Scheme Scope
                </p>
                {DOMICILES.map((dom) => {
                  const selected = domicileFilter === dom;
                  return (
                    <button
                      key={dom}
                      type="button"
                      onClick={() => setDomicileFilter(dom)}
                      className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-[13.5px] transition-colors cursor-pointer ${
                        selected
                          ? "bg-[#f4f6fa] text-[#111214] font-medium"
                          : "text-[#52555d] hover:text-[#111214]"
                      }`}
                    >
                      <span>{dom}</span>
                      <span
                        className={`h-2 w-2 rounded-full ${
                          selected ? "bg-[#2563eb]" : "bg-transparent"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Category Context */}
              <div className="space-y-1.5 pt-4 border-t border-black/[0.045]">
                <p className="text-[11.5px] font-medium text-[#8e9098] mb-2">
                  Category Context
                </p>
                {CATEGORY_CONTEXTS.map((cat) => {
                  const selected = categoryTag === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryTag(cat)}
                      className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-[13.5px] transition-colors cursor-pointer ${
                        selected
                          ? "bg-[#f4f6fa] text-[#111214] font-medium"
                          : "text-[#52555d] hover:text-[#111214]"
                      }`}
                    >
                      <span>{cat}</span>
                      <span
                        className={`h-2 w-2 rounded-full ${
                          selected ? "bg-[#2563eb]" : "bg-transparent"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="pt-4 border-t border-black/[0.045] text-[12px] text-[#8e9098] leading-relaxed">
              Active filter: {categoryTag} · {courseFilter}. Confirm official
              criteria on TS ePASS and NSP portals.
            </p>
          </aside>

          {/* Right Panel: Scannable Results Ledger */}
          <section
            aria-label="Eligibility results"
            className="lg:col-span-8 ref-card overflow-hidden"
          >
            {filtered.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="font-display text-[17px] font-medium text-[#111214]">
                  No schemes match this filter combination.
                </p>
                <p className="text-[13.5px] text-[#8e9098]">
                  Reset filters to view all primary and alternative options.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCourseFilter("All");
                    setDomicileFilter("All");
                    setViewTab("all");
                  }}
                  className="mt-1 inline-flex rounded-full bg-[#111214] text-white px-5 py-2 text-[13px] font-medium cursor-pointer hover:bg-[#2563eb] transition-colors"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="divide-y divide-black/[0.045]">
                {filtered.map((opp) => (
                  <article key={opp.id} className="p-6 sm:p-7 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div>
                        <p className="text-[12px] font-medium text-[#2563eb]">
                          {opp.kind}
                          <span className="text-[#8e9098] font-normal">
                            {" "}
                            · {opp.demoTags.domicile} ·{" "}
                            {opp.demoTags.incomeScope}
                          </span>
                        </p>
                        <h3 className="mt-1 font-display text-[19px] font-medium tracking-[-0.015em] text-[#111214] leading-snug">
                          {opp.name}
                        </h3>
                        <p className="text-[13px] text-[#8e9098] mt-0.5">
                          {opp.providerContext}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <Link
                          href="/documents"
                          className="rounded-full bg-[#f4f5f7] px-4 py-2 text-[12.5px] font-medium text-[#111214] hover:bg-[#e8eaef] transition-colors"
                        >
                          Check Docs
                        </Link>
                        <Link
                          href="/tracker"
                          className="inline-flex items-center gap-1 rounded-full bg-[#111214] px-4 py-2 text-[12.5px] font-medium text-white hover:bg-[#2563eb] transition-colors"
                        >
                          Tracker
                          <ArrowRightIcon className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
                      <div className="space-y-2">
                        <p className="text-[12px] font-medium text-[#8e9098]">
                          Criteria Matched
                        </p>
                        <ul className="space-y-2">
                          {opp.ruleMatchSummary.map((line) => (
                            <li
                              key={line}
                              className="flex items-start gap-2.5 text-[13.5px] text-[#111214] leading-snug"
                            >
                              <CheckCircleIcon className="h-4 w-4 text-[#2563eb] shrink-0 mt-0.5" />
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-2 md:border-l md:border-black/[0.05] md:pl-6">
                        <p className="text-[12px] font-medium text-[#8e9098]">
                          Guidance &amp; Fit
                        </p>
                        <p className="text-[13.5px] text-[#52555d] leading-relaxed">
                          {opp.aiRecommendation}
                        </p>
                      </div>
                    </div>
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
