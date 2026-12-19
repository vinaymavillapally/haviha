"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CompassIcon,
  InfoStatusIcon,
  ResetIcon,
  ScholarshipsNavIcon,
  SearchIcon,
  SuccessIcon,
  WarningStatusIcon,
} from "@/components/Icons";
import { useStudentSession } from "@/components/providers/StudentSessionProvider";
import { Button, ButtonLink } from "@/components/ui/Button";
import {
  FadeInSection,
  staggerContainerVariants,
  staggerItemVariants,
} from "@/components/ui/MotionPrimitives";
import { StatusBadge, StatusIndicator, type SemanticStatus } from "@/components/ui/StatusPill";
import { discoverScholarships, getErrorMessage } from "@/lib/api/client";
import type {
  DiscoveryStatus,
  ScholarshipDiscoveryResponse,
  ScholarshipSortBy,
} from "@/lib/api/types";

function mapDiscoveryBadge(status: DiscoveryStatus): {
  semantic: SemanticStatus;
  label: string;
} {
  if (status === "Eligible") return { semantic: "success", label: "Eligible" };
  if (status === "Potentially Eligible") {
    return { semantic: "info", label: "Potentially Eligible" };
  }
  if (status === "Information Missing") {
    return { semantic: "warning", label: "Information Missing" };
  }
  if (status === "Deadline Passed") {
    return { semantic: "neutral", label: "Deadline Passed" };
  }
  return { semantic: "danger", label: "Not Eligible" };
}

function mapAppWindowLabel(status: string): {
  semantic: SemanticStatus;
  label: string;
} {
  if (status === "open") return { semantic: "success", label: "Open" };
  if (status === "closed") return { semantic: "danger", label: "Closed" };
  return { semantic: "warning", label: "Requires confirmation" };
}

function formatDeadline(iso: string | null | undefined): string {
  if (!iso) return "Not confirmed";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatAppStatusOption(val: string): string {
  if (val === "open") return "Open";
  if (val === "closed") return "Closed";
  return "Requires confirmation";
}

export function ScholarshipsDiscoveryWorkspace() {
  const prefersReduced = useReducedMotion();
  const { student, authenticated, locationType } = useStudentSession();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [educationLevel, setEducationLevel] = useState("");
  const [category, setCategory] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [scholarshipType, setScholarshipType] = useState("");
  const [applicationStatus, setApplicationStatus] = useState("");
  const [sortBy, setSortBy] = useState<ScholarshipSortBy>("relevance");

  const [data, setData] = useState<ScholarshipDiscoveryResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 180);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!authenticated) return;
    let active = true;

    async function fetchCatalog() {
      setLoading(true);
      setError(null);
      try {
        const res = await discoverScholarships({
          search: debouncedSearch || undefined,
          education_level: educationLevel || undefined,
          category: category || undefined,
          state: stateFilter || undefined,
          scholarship_type: scholarshipType || undefined,
          application_status: applicationStatus || undefined,
          sort_by: sortBy,
          location_type: student?.profile_completed ? locationType : undefined,
        });
        if (active) {
          setData(res);
        }
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void fetchCatalog();
    return () => {
      active = false;
    };
  }, [
    authenticated,
    debouncedSearch,
    educationLevel,
    category,
    stateFilter,
    scholarshipType,
    applicationStatus,
    sortBy,
    locationType,
    student?.profile_completed,
    student?.updated_at,
  ]);

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
      educationLevel ||
      category ||
      stateFilter ||
      scholarshipType ||
      applicationStatus ||
      sortBy !== "relevance"
  );

  function handleClearFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setEducationLevel("");
    setCategory("");
    setStateFilter("");
    setScholarshipType("");
    setApplicationStatus("");
    setSortBy("relevance");
  }

  const summary = data?.summary;
  const facets = data?.available_filters;
  const items = data?.items ?? [];

  const summaryCards: {
    label: string;
    caption: string;
    value: string;
    semantic: SemanticStatus;
    statusLabel: string;
    icon: typeof CompassIcon;
  }[] = [
    {
      label: "Total Available",
      caption: "Verified catalog",
      value: summary ? String(summary.total_available) : "—",
      semantic: "neutral",
      statusLabel: "Database schemes",
      icon: ScholarshipsNavIcon,
    },
    {
      label: "Eligible Scholarships",
      caption: "For your profile",
      value: summary ? String(summary.eligible_count) : "—",
      semantic: summary && summary.eligible_count > 0 ? "success" : "neutral",
      statusLabel:
        summary && summary.eligible_count > 0 ? "Matched rules" : "None matched",
      icon: SuccessIcon,
    },
    {
      label: "Potential Matches",
      caption: "Needs confirmation",
      value: summary ? String(summary.potential_matches_count) : "—",
      semantic:
        summary && summary.potential_matches_count > 0 ? "info" : "neutral",
      statusLabel:
        summary && summary.information_missing_count > 0
          ? `${summary.information_missing_count} missing info`
          : "Partial rules",
      icon: CompassIcon,
    },
    {
      label: "Closing Soon",
      caption: "Within 30 days",
      value: summary ? String(summary.closing_soon_count) : "—",
      semantic: summary && summary.closing_soon_count > 0 ? "warning" : "neutral",
      statusLabel:
        summary && summary.closing_soon_count > 0
          ? "Check deadline"
          : "No urgent cutoff",
      icon: InfoStatusIcon,
    },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <h1 className="text-[24px]/[32px] sm:text-[28px]/[36px] font-medium tracking-[-0.01em] text-[#111111]">
            Scholarship Discovery
          </h1>
          <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
            Browse verified Telangana scholarship schemes with Python rule
            checks based on your profile.
          </p>
        </div>

        <ButtonLink
          href="/eligibility"
          variant="secondary"
          className="w-full sm:w-auto shrink-0"
        >
          <CompassIcon size={17} />
          What-If Calculator
        </ButtonLink>
      </div>

      {/* Missing Student Profile Notice */}
      {student && !student.profile_completed ? (
        <div
          role="status"
          className="rounded-[16px] border border-[#F5DFA6] bg-[#FFF3D6]/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-[13px]/[18px] text-[#8A5A00]">
            <WarningStatusIcon size={18} className="shrink-0 mt-0.5" />
            <span>
              Your student profile has incomplete fields. Schemes requiring
              category, state, income, or course will display{" "}
              <strong>Information Missing</strong> until completed.
            </span>
          </div>
          <ButtonLink
            href="/eligibility?onboarding=1"
            variant="primary"
            className="shrink-0 w-full sm:w-auto"
          >
            Complete Profile
            <ArrowRightIcon size={15} />
          </ButtonLink>
        </div>
      ) : null}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="finvero-card p-4 sm:p-5 flex flex-col justify-between min-h-[126px]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[14px]/[20px] font-medium text-[#111111]">
                    {card.label}
                  </p>
                  <p className="text-[12px]/[16px] text-[#6B716E]">
                    {card.caption}
                  </p>
                </div>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111] shrink-0">
                  <Icon size={16} />
                </span>
              </div>

              <div className="pt-3 flex items-baseline justify-between gap-2">
                <span className="text-[24px]/[32px] font-medium tracking-[-0.01em] text-[#111111] tabular-nums">
                  {card.value}
                </span>
                <StatusIndicator status={card.semantic} label={card.statusLabel} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Search, Filters & Sort Controls */}
      <FadeInSection className="finvero-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <SearchIcon
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B716E] pointer-events-none"
            />
            <input
              id="scholarship-search"
              type="search"
              aria-label="Search scholarships by name or provider"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search scholarships by name, department, or course..."
              className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white pl-10 pr-3.5 text-[14px]/[20px] text-[#111111] placeholder:text-[#8A8F8C]"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="scholarship-sort"
              className="text-[13px]/[18px] font-medium text-[#6B716E] whitespace-nowrap"
            >
              Sort by
            </label>
            <select
              id="scholarship-sort"
              aria-label="Sort scholarships"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ScholarshipSortBy)}
              className="finvero-input h-11 rounded-[14px] border border-[#DADEDB] bg-white px-3 text-[13px]/[18px] font-medium text-[#111111]"
            >
              <option value="relevance">Relevance (Your Match)</option>
              <option value="deadline">Deadline (Soonest)</option>
            </select>

            {hasActiveFilters ? (
              <Button
                type="button"
                variant="secondary"
                onClick={handleClearFilters}
                className="shrink-0"
              >
                <ResetIcon size={15} />
                Clear Filters
              </Button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label
              htmlFor="filter-education-level"
              className="block text-[12px]/[16px] font-medium text-[#6B716E] mb-1"
            >
              Education Level
            </label>
            <select
              id="filter-education-level"
              value={educationLevel}
              onChange={(e) => setEducationLevel(e.target.value)}
              className="finvero-input h-10 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3 text-[13px]/[18px] text-[#111111]"
            >
              <option value="">All Levels</option>
              {(facets?.education_levels ?? []).map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-category"
              className="block text-[12px]/[16px] font-medium text-[#6B716E] mb-1"
            >
              Category
            </label>
            <select
              id="filter-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="finvero-input h-10 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3 text-[13px]/[18px] text-[#111111]"
            >
              <option value="">All Categories</option>
              {(facets?.categories ?? []).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-state"
              className="block text-[12px]/[16px] font-medium text-[#6B716E] mb-1"
            >
              State
            </label>
            <select
              id="filter-state"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="finvero-input h-10 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3 text-[13px]/[18px] text-[#111111]"
            >
              <option value="">All States</option>
              {(facets?.states ?? []).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-type"
              className="block text-[12px]/[16px] font-medium text-[#6B716E] mb-1"
            >
              Scholarship Type
            </label>
            <select
              id="filter-type"
              value={scholarshipType}
              onChange={(e) => setScholarshipType(e.target.value)}
              className="finvero-input h-10 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3 text-[13px]/[18px] text-[#111111]"
            >
              <option value="">All Types</option>
              {(facets?.scholarship_types ?? []).map((tp) => (
                <option key={tp} value={tp}>
                  {tp}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-status"
              className="block text-[12px]/[16px] font-medium text-[#6B716E] mb-1"
            >
              Application Status
            </label>
            <select
              id="filter-status"
              value={applicationStatus}
              onChange={(e) => setApplicationStatus(e.target.value)}
              className="finvero-input h-10 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3 text-[13px]/[18px] text-[#111111]"
            >
              <option value="">All Statuses</option>
              {(facets?.application_statuses ?? []).map((st) => (
                <option key={st} value={st}>
                  {formatAppStatusOption(st)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </FadeInSection>

      {/* Error State */}
      {error ? (
        <div
          role="alert"
          className="rounded-[16px] border border-[#FDE4E4] bg-white px-4 py-3 text-[13px]/[18px] text-[#B02A2A]"
        >
          {error}
        </div>
      ) : null}

      {/* Results Header */}
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="text-[13px]/[18px] text-[#6B716E] tabular-nums">
          {loading
            ? "Evaluating verified scholarship schemes..."
            : `Showing ${items.length} of ${summary?.total_available ?? items.length} verified schemes`}
        </p>
      </div>

      {/* Cards Grid */}
      {loading && !data ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="finvero-card p-5 h-[220px] animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="finvero-card p-8 text-center space-y-3">
          <p className="text-[16px]/[24px] font-medium text-[#111111]">
            No scholarships match your current search or filters
          </p>
          <p className="text-[13px]/[18px] text-[#6B716E]">
            Clear filters to explore all verified schemes in the HAVIHA catalog.
          </p>
          {hasActiveFilters ? (
            <div className="pt-1">
              <Button type="button" variant="primary" onClick={handleClearFilters}>
                <ResetIcon size={15} />
                Clear all filters
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <m.div
          variants={prefersReduced ? undefined : staggerContainerVariants}
          initial={prefersReduced ? false : "hidden"}
          animate="visible"
          className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5"
        >
          {items.map((item) => {
            const sch = item.scholarship;
            const dBadge = mapDiscoveryBadge(item.discovery_status);
            const appStatus = mapAppWindowLabel(sch.application_status);
            const deadlineDisplay = formatDeadline(sch.application_deadline);

            return (
              <m.div
                key={sch.id}
                variants={prefersReduced ? undefined : staggerItemVariants}
              >
                <Link
                  href={`/scholarships/${sch.id}`}
                  className="finvero-card finvero-card-interactive p-5 flex flex-col justify-between gap-4 h-full group"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[12px]/[16px] text-[#6B716E] truncate max-w-[65%]">
                        {sch.provider}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.closing_soon ? (
                          <StatusBadge
                            status="warning"
                            label={
                              item.days_until_deadline === 0
                                ? "Closes today"
                                : `${item.days_until_deadline}d left`
                            }
                            size="sm"
                          />
                        ) : null}
                        <StatusBadge
                          status={dBadge.semantic}
                          label={dBadge.label}
                          size="sm"
                        />
                      </div>
                    </div>

                    <div>
                      <h2 className="text-[17px]/[24px] font-medium text-[#111111] group-hover:underline decoration-[#5EEA8F] decoration-2 underline-offset-4">
                        {sch.name}
                      </h2>
                      <p className="mt-1.5 text-[13px]/[20px] text-[#6B716E] line-clamp-3">
                        {sch.description}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 rounded-[14px] bg-[#F5F5F5] p-3 text-[12px]/[16px]">
                      <div className="min-w-0">
                        <span className="text-[#6B716E] block">
                          Verified Benefit / Amount
                        </span>
                        <span className="font-medium text-[#111111] truncate block mt-0.5">
                          {item.verified_amount ?? "Variable (not fixed)"}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[#6B716E] block">
                          Education Level
                        </span>
                        <span className="font-medium text-[#111111] truncate block mt-0.5">
                          {item.education_levels.join(", ")}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[#6B716E] block">
                          Target Category
                        </span>
                        <span className="font-medium text-[#111111] truncate block mt-0.5">
                          {sch.category}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[#6B716E] block">Deadline</span>
                        <span className="font-medium text-[#111111] tabular-nums truncate block mt-0.5">
                          {deadlineDisplay}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#ECEEEC] flex items-center justify-between gap-3">
                    <StatusIndicator
                      status={appStatus.semantic}
                      label={`Portal: ${appStatus.label}`}
                    />
                    <span className="inline-flex items-center gap-1 text-[13px]/[18px] font-medium text-[#111111]">
                      View Details
                      <ArrowUpRightIcon size={15} />
                    </span>
                  </div>
                </Link>
              </m.div>
            );
          })}
        </m.div>
      )}
    </div>
  );
}
