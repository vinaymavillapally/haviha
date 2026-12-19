"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CompassIcon,
  DangerStatusIcon,
  DocumentIcon,
  InfoStatusIcon,
  SuccessIcon,
  WarningStatusIcon,
} from "@/components/Icons";
import { useStudentSession } from "@/components/providers/StudentSessionProvider";
import { ButtonLink } from "@/components/ui/Button";
import { FadeInSection } from "@/components/ui/MotionPrimitives";
import {
  StatusBadge,
  StatusIndicator,
  type SemanticStatus,
} from "@/components/ui/StatusPill";
import {
  getErrorMessage,
  getScholarshipDetailAssessment,
} from "@/lib/api/client";
import type {
  DiscoveryStatus,
  ScholarshipDetailAssessmentResponse,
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

function mapVerificationBadge(status: string): {
  semantic: SemanticStatus;
  label: string;
} {
  if (status === "verified") return { semantic: "success", label: "Verified" };
  if (status === "partially_verified") {
    return { semantic: "warning", label: "Partially Verified" };
  }
  return { semantic: "info", label: "Needs Confirmation" };
}

function mapAppWindowLabel(status: string): {
  semantic: SemanticStatus;
  label: string;
} {
  if (status === "open") return { semantic: "success", label: "Open" };
  if (status === "closed") return { semantic: "danger", label: "Closed" };
  return { semantic: "warning", label: "Requires confirmation" };
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "Not published / requires confirmation";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatInr(val: number | null | undefined): string {
  if (val === null || val === undefined) return "Not specified / see criteria";
  return `₹${val.toLocaleString("en-IN")}`;
}

export function ScholarshipDetailWorkspace({
  scholarshipIdRaw,
}: {
  scholarshipIdRaw: string;
}) {
  const { authenticated, student, locationType } = useStudentSession();
  const parsedId = Number.parseInt(scholarshipIdRaw, 10);
  const isValidId =
    Number.isInteger(parsedId) &&
    parsedId > 0 &&
    String(parsedId) === scholarshipIdRaw.trim();

  const [detail, setDetail] =
    useState<ScholarshipDetailAssessmentResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(isValidId);
  const [error, setError] = useState<string | null>(
    isValidId ? null : "Invalid scholarship identifier."
  );

  useEffect(() => {
    if (!authenticated || !isValidId) return;
    let active = true;

    async function fetchDetail() {
      setLoading(true);
      setError(null);
      try {
        const res = await getScholarshipDetailAssessment(
          parsedId,
          student?.profile_completed ? locationType : undefined
        );
        if (active) {
          setDetail(res);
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

    void fetchDetail();
    return () => {
      active = false;
    };
  }, [
    authenticated,
    isValidId,
    parsedId,
    locationType,
    student?.profile_completed,
    student?.updated_at,
  ]);

  if (!isValidId || error) {
    return (
      <div className="py-6 space-y-4 max-w-[680px]">
        <Link
          href="/scholarships"
          className="inline-flex items-center gap-1.5 text-[13px]/[18px] font-medium text-[#6B716E] hover:text-[#111111]"
        >
          ← Back to Scholarships
        </Link>
        <div role="alert" className="finvero-card p-6 space-y-3">
          <h1 className="text-[20px]/[28px] font-medium text-[#111111]">
            Scholarship unavailable
          </h1>
          <p className="text-[14px]/[22px] text-[#B02A2A]">
            {error ?? "The requested scholarship identifier is invalid."}
          </p>
          <ButtonLink href="/scholarships" variant="primary">
            Browse Verified Scholarships
          </ButtonLink>
        </div>
      </div>
    );
  }

  if (loading || !detail) {
    return (
      <div className="py-6 space-y-4">
        <Link
          href="/scholarships"
          className="inline-flex items-center gap-1.5 text-[13px]/[18px] font-medium text-[#6B716E] hover:text-[#111111]"
        >
          ← Back to Scholarships
        </Link>
        <div className="finvero-card p-6 h-[220px] animate-pulse" />
      </div>
    );
  }

  const sch = detail.scholarship;
  const elig = detail.eligibility;
  const dBadge = mapDiscoveryBadge(detail.discovery_status);
  const verBadge = mapVerificationBadge(sch.verification_status);
  const appBadge = mapAppWindowLabel(sch.application_status);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="pt-1 flex items-center justify-between gap-2">
        <Link
          href="/scholarships"
          className="inline-flex items-center gap-1.5 text-[13px]/[18px] font-medium text-[#6B716E] hover:text-[#111111]"
        >
          ← Back to Scholarships
        </Link>
        <span className="text-[12px]/[16px] text-[#6B716E]">
          {detail.scholarship_type} · {sch.state}
        </span>
      </div>

      {/* Hero Summary Card */}
      <FadeInSection className="finvero-mint-card p-5 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px]/[18px] font-medium text-[#0B3D2A]">
            {sch.provider}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              status={verBadge.semantic}
              label={`Catalog: ${verBadge.label}`}
              size="sm"
            />
            <StatusBadge
              status={dBadge.semantic}
              label={dBadge.label}
              size="sm"
            />
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-[24px]/[32px] sm:text-[32px]/[40px] font-medium tracking-[-0.015em] text-[#111111]">
            {sch.name}
          </h1>
          <p className="text-[14px]/[22px] sm:text-[15px]/[24px] text-[#454B48] max-w-[72ch]">
            {sch.description}
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <ButtonLink
            href={`/scholarships/${sch.id}/prepare`}
            variant="primary"
            className="shadow-[0_6px_16px_-6px_rgba(10,10,10,0.45)]"
          >
            Prepare Application
            <ArrowRightIcon size={16} />
          </ButtonLink>

          {sch.official_url ? (
            <a
              href={sch.official_url}
              target="_blank"
              rel="noopener noreferrer"
              className="haviha-btn-interactive inline-flex h-11 sm:h-10 items-center justify-center gap-1.5 rounded-full bg-white border border-[#ECEEEC] px-4 text-[14px]/[20px] font-medium text-[#111111] shadow-[0_1px_3px_rgba(17,17,17,0.08)] hover:bg-[#F5F5F5]"
            >
              Official Application Website
              <ArrowUpRightIcon size={15} />
            </a>
          ) : null}

          <ButtonLink href={`/tracker?scholarship_id=${sch.id}`} variant="secondary">
            Track Existing App
          </ButtonLink>
        </div>
      </FadeInSection>

      {/* Main 8 / 4 Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* Deterministic Eligibility Assessment */}
          <FadeInSection className="finvero-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[18px]/[24px] font-medium text-[#111111]">
                  Your Eligibility Assessment
                </h2>
                <p className="text-[13px]/[18px] text-[#6B716E] mt-0.5">
                  Calculated deterministically in Python against{" "}
                  {student?.full_name ?? "your"} profile.
                </p>
              </div>
              <StatusBadge
                status={dBadge.semantic}
                label={dBadge.label}
                size="lg"
              />
            </div>

            <p className="rounded-[14px] bg-[#F5F5F5] px-4 py-3 text-[14px]/[22px] text-[#111111]">
              {elig.explanation}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Satisfied */}
              <div className="rounded-[14px] border border-[#ECEEEC] p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-[13px]/[18px] font-medium text-[#137A37]">
                  <SuccessIcon size={16} />
                  <span>Satisfied ({elig.matched_criteria.length})</span>
                </div>
                {elig.matched_criteria.length === 0 ? (
                  <p className="text-[12px]/[18px] text-[#6B716E]">
                    No verified criteria matched yet.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-[13px]/[19px] text-[#111111]">
                    {elig.matched_criteria.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Not Satisfied */}
              <div className="rounded-[14px] border border-[#ECEEEC] p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-[13px]/[18px] font-medium text-[#B02A2A]">
                  <DangerStatusIcon size={16} />
                  <span>Not Satisfied ({elig.failed_criteria.length})</span>
                </div>
                {elig.failed_criteria.length === 0 ? (
                  <p className="text-[12px]/[18px] text-[#6B716E]">
                    No disqualifying rules detected on checked fields.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-[13px]/[19px] text-[#B02A2A]">
                    {elig.failed_criteria.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Missing Information */}
              <div className="rounded-[14px] border border-[#ECEEEC] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[13px]/[18px] font-medium text-[#8A5A00]">
                    <WarningStatusIcon size={16} />
                    <span>
                      Missing Information ({elig.missing_information.length})
                    </span>
                  </span>
                  {elig.missing_information.length > 0 ? (
                    <Link
                      href="/eligibility?onboarding=1"
                      className="text-[12px]/[16px] font-medium text-[#111111] underline decoration-[#5EEA8F]"
                    >
                      Fill profile
                    </Link>
                  ) : null}
                </div>
                {elig.missing_information.length === 0 ? (
                  <p className="text-[12px]/[18px] text-[#6B716E]">
                    All core profile inputs for this scheme are supplied.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-[13px]/[19px] text-[#8A5A00]">
                    {elig.missing_information.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Not Verified */}
              <div className="rounded-[14px] border border-[#ECEEEC] p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-[13px]/[18px] font-medium text-[#1D55B8]">
                  <InfoStatusIcon size={16} />
                  <span>Not Verified ({elig.unverified_criteria.length})</span>
                </div>
                {elig.unverified_criteria.length === 0 ? (
                  <p className="text-[12px]/[18px] text-[#6B716E]">
                    No unverified sub-rules flagged for this check.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-[13px]/[19px] text-[#454B48]">
                    {elig.unverified_criteria.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </FadeInSection>

          {/* Benefits + Category + Education + Income Requirements */}
          <FadeInSection delay={0.05} className="finvero-card p-5 sm:p-6 space-y-5">
            <h2 className="text-[18px]/[24px] font-medium text-[#111111]">
              Benefits &amp; Eligibility Criteria
            </h2>

            <div className="space-y-2">
              <p className="text-[13px]/[18px] font-medium text-[#111111]">
                Scholarship Benefits
              </p>
              <p className="text-[14px]/[22px] text-[#454B48]">
                {detail.benefits_summary}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#ECEEEC]">
              <div className="rounded-[14px] bg-[#F5F5F5] p-3.5">
                <span className="text-[12px]/[16px] text-[#6B716E] block">
                  Category Requirements
                </span>
                <span className="text-[14px]/[20px] font-medium text-[#111111] mt-0.5 block">
                  {sch.category}
                </span>
              </div>
              <div className="rounded-[14px] bg-[#F5F5F5] p-3.5">
                <span className="text-[12px]/[16px] text-[#6B716E] block">
                  Education Level
                </span>
                <span className="text-[14px]/[20px] font-medium text-[#111111] mt-0.5 block">
                  {detail.education_levels.join(", ")}
                </span>
              </div>
              <div className="rounded-[14px] bg-[#F5F5F5] p-3.5">
                <span className="text-[12px]/[16px] text-[#6B716E] block">
                  Parent Income Ceiling
                </span>
                <span className="text-[14px]/[20px] font-medium text-[#111111] tabular-nums mt-0.5 block">
                  {sch.income_limit !== null
                    ? formatInr(sch.income_limit)
                    : "Varies by Rural / Urban"}
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#ECEEEC]">
              <p className="text-[13px]/[18px] font-medium text-[#111111]">
                Education &amp; Course Scope
              </p>
              <p className="text-[14px]/[22px] text-[#454B48]">{sch.course}</p>
            </div>

            {sch.criteria.length > 0 ? (
              <div className="space-y-2.5 pt-2 border-t border-[#ECEEEC]">
                <p className="text-[13px]/[18px] font-medium text-[#111111]">
                  Income &amp; Category Breakdown ({sch.criteria.length})
                </p>
                <div className="space-y-2">
                  {sch.criteria.map((crit) => (
                    <div
                      key={crit.id}
                      className="rounded-[14px] border border-[#ECEEEC] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <p className="text-[13px]/[18px] font-medium text-[#111111]">
                          {crit.category} · {crit.region_type} ·{" "}
                          {crit.education_level}
                        </p>
                        {crit.notes ? (
                          <p className="text-[12px]/[18px] text-[#6B716E]">
                            {crit.notes}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[13px]/[18px] font-medium text-[#111111] tabular-nums">
                          {crit.income_limit !== null
                            ? `${crit.income_limit_operator} ${formatInr(crit.income_limit)}`
                            : "Income unverified"}
                        </span>
                        <StatusIndicator
                          status={crit.is_verified ? "success" : "warning"}
                          label={crit.is_verified ? "Verified" : "Unconfirmed"}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {sch.eligibility_notes ? (
              <div className="space-y-1.5 pt-2 border-t border-[#ECEEEC]">
                <p className="text-[13px]/[18px] font-medium text-[#111111]">
                  Official Eligibility Requirements &amp; Notes
                </p>
                <p className="text-[13px]/[20px] text-[#6B716E]">
                  {sch.eligibility_notes}
                </p>
              </div>
            ) : null}

            {sch.exclusion_notes ? (
              <div className="space-y-1.5 pt-2 border-t border-[#ECEEEC]">
                <p className="text-[13px]/[18px] font-medium text-[#111111]">
                  Documented Exclusions
                </p>
                <p className="text-[13px]/[20px] text-[#6B716E]">
                  {sch.exclusion_notes}
                </p>
              </div>
            ) : null}
          </FadeInSection>

          {/* Required Documents */}
          <FadeInSection delay={0.08} className="finvero-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[18px]/[24px] font-medium text-[#111111]">
                Required Documents
              </h2>
              <ButtonLink href="/documents" variant="secondary">
                <DocumentIcon size={16} />
                Check Document Vault
              </ButtonLink>
            </div>

            <ul className="divide-y divide-[#ECEEEC]">
              {detail.required_documents.map((req) => (
                <li
                  key={req.name}
                  className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <p className="text-[14px]/[20px] font-medium text-[#111111]">
                      {req.name}
                    </p>
                    <p className="text-[12px]/[18px] text-[#6B716E]">
                      {req.note}
                    </p>
                  </div>
                  <StatusBadge
                    status={
                      req.requirement_status === "documented"
                        ? "success"
                        : "warning"
                    }
                    label={
                      req.requirement_status === "documented"
                        ? "Documented"
                        : "Confirm on Portal"
                    }
                    size="sm"
                    className="shrink-0"
                  />
                </li>
              ))}
            </ul>
          </FadeInSection>
        </div>

        {/* Right 4 Columns: Deadline, Instructions & Provenance */}
        <div className="lg:col-span-4 space-y-5">
          {/* Deadline & Application Window */}
          <FadeInSection delay={0.04} className="finvero-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
                Application Timeline
              </h2>
              <StatusIndicator status={appBadge.semantic} label={appBadge.label} />
            </div>

            <dl className="space-y-3 text-[13px]/[18px]">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#ECEEEC]">
                <dt className="text-[#6B716E]">Academic Year</dt>
                <dd className="font-medium text-[#111111]">
                  {sch.academic_year ?? "Requires confirmation"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#ECEEEC]">
                <dt className="text-[#6B716E]">Opening Date</dt>
                <dd className="font-medium text-[#111111] tabular-nums">
                  {formatDate(sch.application_open_date)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#ECEEEC]">
                <dt className="text-[#6B716E]">Application Deadline</dt>
                <dd className="font-medium text-[#111111] tabular-nums">
                  {formatDate(sch.application_deadline)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#6B716E]">Region Scope</dt>
                <dd className="font-medium text-[#111111] text-right">
                  {sch.eligible_regions ?? sch.state}
                </dd>
              </div>
            </dl>

            <ButtonLink
              href={`/scholarships/${sch.id}/prepare`}
              variant="primary"
              className="w-full"
            >
              Prepare Application
              <ArrowRightIcon size={15} />
            </ButtonLink>
          </FadeInSection>

          {/* Application Instructions */}
          <FadeInSection delay={0.08} className="finvero-card p-5 space-y-3">
            <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
              Application Instructions
            </h2>
            <ol className="space-y-2.5 text-[13px]/[20px] text-[#454B48]">
              {detail.application_instructions.map((step, idx) => (
                <li key={step} className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E3FAEA] text-[11px] font-medium text-[#137A37] mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </FadeInSection>

          {/* Official Website & Source Provenance */}
          <FadeInSection delay={0.1} className="finvero-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
                Official Source &amp; Portal
              </h2>
              <CompassIcon size={16} className="text-[#6B716E]" />
            </div>

            <div className="space-y-2 text-[12px]/[18px] text-[#6B716E]">
              <p>
                <span className="font-medium text-[#111111]">Source:</span>{" "}
                {sch.source_title ?? "Not recorded"}
              </p>
              <p>
                <span className="font-medium text-[#111111]">Last verified:</span>{" "}
                {formatDate(sch.verified_at)}
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              {sch.official_url ? (
                <a
                  href={sch.official_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between rounded-[14px] bg-[#F5F5F5] px-3.5 py-2.5 text-[13px]/[18px] font-medium text-[#111111] hover:bg-[#ECEEEC] transition-colors"
                >
                  <span>Official Application Website</span>
                  <ArrowUpRightIcon size={15} />
                </a>
              ) : (
                <p className="text-[12px]/[16px] text-[#6B716E]">
                  Official portal URL not stored.
                </p>
              )}

              {sch.source_url ? (
                <a
                  href={sch.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between rounded-[14px] border border-[#ECEEEC] px-3.5 py-2.5 text-[13px]/[18px] font-medium text-[#454B48] hover:bg-[#F9FAF9] transition-colors"
                >
                  <span>Verified Guidelines Source</span>
                  <ArrowUpRightIcon size={15} />
                </a>
              ) : null}
            </div>
          </FadeInSection>
        </div>
      </div>
    </div>
  );
}
