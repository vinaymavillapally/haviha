"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRightIcon, CheckCircleIcon, CompassIcon } from "@/components/Icons";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { StatusPill } from "@/components/ui/StatusPill";
import { DEMO_OPPORTUNITIES } from "@/lib/demo-data";

const COURSE_LEVELS = ["All", "Undergraduate", "Diploma", "Postgraduate"] as const;
const DOMICILES = ["All", "Telangana", "All India"] as const;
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

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <SectionHeader
        eyebrow="Smart Eligibility Checker & Alternative Finder"
        title="Eligibility & Alternative Schemes"
        description="Filter synthetic demonstration matches by profile parameters. Official eligibility rule evaluation will run in the Python FastAPI engine."
        rightSlot={
          <StatusPill tone="amber">
            Synthetic Demo Rules · Verify on Official Portals
          </StatusPill>
        }
      />

      {/* Profile Selector Card (Clean segmented pills, zero cluttered tables) */}
      <section className="editorial-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0efeb] pb-3.5">
          <div className="flex items-center gap-2">
            <CompassIcon className="h-4 w-4 text-[#c84b20]" />
            <h2 className="text-[15.5px] font-semibold text-[#121316]">
              Student Profile Parameters (Demonstration Filter)
            </h2>
          </div>
          <span className="text-[12px] text-[#66686e]">
            Showing {filtered.length} of {DEMO_OPPORTUNITIES.length} sample entries
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Course Level */}
          <div className="space-y-2">
            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#5c5e64]">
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
                      ? "bg-[#121316] text-white border-[#121316]"
                      : "bg-[#f6f6f4] text-[#5c5e64] border-[#e6e4de] hover:border-[#121316]"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          {/* Domicile Scope */}
          <div className="space-y-2">
            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#5c5e64]">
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
                      ? "bg-[#121316] text-white border-[#121316]"
                      : "bg-[#f6f6f4] text-[#5c5e64] border-[#e6e4de] hover:border-[#121316]"
                  }`}
                >
                  {dom}
                </button>
              ))}
            </div>
          </div>

          {/* Category Context */}
          <div className="space-y-2">
            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#5c5e64]">
              Category Context (Demo)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {["BC / EBC / Minority", "SC / ST", "General / EWS"].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryTag(cat)}
                    className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium border transition-colors cursor-pointer ${
                      categoryTag === cat
                        ? "bg-[#fdf1ec] text-[#983214] border-[#f4d2c3]"
                        : "bg-[#f6f6f4] text-[#5c5e64] border-[#e6e4de] hover:border-[#c84b20]"
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        {/* View Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#f0efeb]">
          <div className="inline-flex rounded-full bg-[#f0efeb] p-1 border border-[#e6e4de]">
            {VIEW_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewTab(tab.id)}
                className={`rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                  viewTab === tab.id
                    ? "bg-white text-[#121316] shadow-2xs"
                    : "text-[#5c5e64] hover:text-[#121316]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <p className="text-[12px] text-[#66686e]">
            Selected context:{" "}
            <span className="font-medium text-[#121316]">{categoryTag}</span> ·{" "}
            <span className="font-medium text-[#121316]">{courseFilter}</span>
          </p>
        </div>
      </section>

      {/* Matched Schemes Grid */}
      {filtered.length === 0 ? (
        <div className="editorial-card p-8 text-center space-y-2">
          <p className="text-[15px] font-semibold text-[#121316]">
            No synthetic entries match this exact filter combination.
          </p>
          <p className="text-[13px] text-[#5c5e64]">
            Reset the scope or course filter above to inspect all demonstration
            primary and alternative schemes.
          </p>
          <button
            type="button"
            onClick={() => {
              setCourseFilter("All");
              setDomicileFilter("All");
              setViewTab("all");
            }}
            className="mt-2 inline-flex rounded-full bg-[#121316] text-white px-4 py-1.5 text-[12.5px] font-medium cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((opp) => (
            <article
              key={opp.id}
              className="editorial-card p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusPill
                    tone={
                      opp.kind === "Primary Match" ? "cobalt" : "terracotta"
                    }
                  >
                    {opp.kind}
                  </StatusPill>
                  <span className="text-[11.5px] text-[#66686e]">
                    {opp.demoTags.domicile} · {opp.demoTags.incomeScope}
                  </span>
                </div>

                <div>
                  <h3 className="text-[17px] font-semibold text-[#121316] leading-snug">
                    {opp.name}
                  </h3>
                  <p className="text-[12.5px] text-[#66686e] mt-0.5">
                    {opp.providerContext}
                  </p>
                </div>

                {/* Rule Engine Output */}
                <div className="rounded-2xl bg-[#f6f6f4] border border-[#e8e7e3] p-4 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5c5e64]">
                    Rule Match Summary (Demo)
                  </p>
                  <ul className="space-y-1.5">
                    {opp.ruleMatchSummary.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-[12.5px] text-[#121316]"
                      >
                        <CheckCircleIcon className="h-4 w-4 text-[#15803d] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* AI Guidance */}
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#983214] mb-1">
                    HAVIHA Guidance (Demo)
                  </p>
                  <p className="text-[13px] text-[#5c5e64] leading-relaxed">
                    {opp.aiRecommendation}
                  </p>
                </div>
              </div>

              <div className="pt-3.5 border-t border-[#f0efeb] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-[11.5px] text-[#66686e]">
                  {opp.verifyPortalNote}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href="/documents"
                    className="inline-flex items-center gap-1 rounded-full border border-[#d5d2ca] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#121316] hover:border-[#121316]"
                  >
                    Check Docs
                  </Link>
                  <Link
                    href="/tracker"
                    className="inline-flex items-center gap-1 rounded-full bg-[#121316] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#c84b20]"
                  >
                    Tracker
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
