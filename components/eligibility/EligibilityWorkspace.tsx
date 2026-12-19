"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { m, useReducedMotion } from "motion/react";
import {
  ArrowRightIcon,
  CompassIcon,
  DocumentIcon,
  SuccessIcon,
  WarningStatusIcon,
} from "@/components/Icons";
import { useStudentSession } from "@/components/providers/StudentSessionProvider";
import { evaluateEligibility, getErrorMessage } from "@/lib/api/client";
import type {
  EligibilityEvaluateResponse,
  EligibilityStudentInput,
  LocationType,
  SchemeEligibilityResult,
} from "@/lib/api/types";
import { Button, ButtonLink } from "@/components/ui/Button";
import {
  FadeInSection,
  staggerContainerVariants,
  staggerItemVariants,
} from "@/components/ui/MotionPrimitives";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusBadge, type SemanticStatus } from "@/components/ui/StatusPill";

const CATEGORIES = [
  "SC",
  "ST",
  "BC-A",
  "BC-B",
  "BC-C",
  "BC-D",
  "BC-E",
  "EBC",
  "Minority",
  "Disabled Welfare",
  "General",
] as const;

const EDUCATION_LEVELS = ["Post-Matric", "Pre-Matric", "Overseas"] as const;
const LOCATION_TYPES: readonly LocationType[] = ["Urban", "Rural"] as const;
const ADMISSION_TYPES = ["Convener", "Management Quota", "Spot Admission"] as const;

type ResultTab = "all" | "eligible" | "review" | "not_eligible";

function mapDecisionBadge(
  decision: SchemeEligibilityResult["overall_status"]
): { status: SemanticStatus; label: string } {
  if (decision === "eligible") {
    return { status: "success", label: "Eligible" };
  }
  if (decision === "needs_review") {
    return { status: "warning", label: "Needs Review" };
  }
  return { status: "danger", label: "Not Eligible" };
}

export function EligibilityWorkspace() {
  const searchParams = useSearchParams();
  const prefersReduced = useReducedMotion();
  const {
    student,
    locationType,
    setLocationType,
    eligibility: sessionEligibility,
    saveStudentProfile,
    initializing,
  } = useStudentSession();

  const initialTabParam = searchParams.get("tab");
  const isOnboarding = searchParams.get("onboarding") === "1";
  const initialTab: ResultTab =
    initialTabParam === "alternatives" || initialTabParam === "eligible"
      ? "eligible"
      : initialTabParam === "review"
        ? "review"
        : "all";

  const [viewTab, setViewTab] = useState<ResultTab>(initialTab);
  const [draftState, setDraftState] = useState<string | null>(null);
  const [draftDistrict, setDraftDistrict] = useState<string | null>(null);
  const [draftCategory, setDraftCategory] = useState<string | null>(null);
  const [draftIncome, setDraftIncome] = useState<string | null>(null);
  const [draftCourse, setDraftCourse] = useState<string | null>(null);
  const [draftYear, setDraftYear] = useState<string | null>(null);
  const [draftInstitution, setDraftInstitution] = useState<string | null>(null);
  const [educationLevel, setEducationLevel] = useState<string>("Post-Matric");
  const [admissionType, setAdmissionType] = useState<string>("Convener");
  const [draftLocType, setDraftLocType] = useState<LocationType | null>(null);

  const [customResult, setCustomResult] =
    useState<EligibilityEvaluateResponse | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [savingProfile, setSavingProfile] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const stateValue = draftState ?? student?.state ?? "";
  const districtValue = draftDistrict ?? student?.district ?? "";
  const category = draftCategory ?? student?.category ?? "";
  const incomeInput =
    draftIncome ??
    (student?.annual_family_income != null
      ? String(student.annual_family_income)
      : "");
  const course = draftCourse ?? student?.course ?? "";
  const yearInput =
    draftYear ??
    (student?.current_year != null ? String(student.current_year) : "");
  const institutionValue = draftInstitution ?? student?.institution_name ?? "";
  const locType = draftLocType ?? locationType;
  const result = customResult ?? sessionEligibility;

  const viewOptions = useMemo(() => {
    const allCount = result?.all_evaluations.length ?? 0;
    const eligCount = result?.eligible_alternatives.length ?? 0;
    const revCount = result?.review_alternatives.length ?? 0;
    const notEligCount = result?.not_eligible_schemes.length ?? 0;
    return [
      { id: "all" as const, label: `All (${allCount})` },
      { id: "eligible" as const, label: `Eligible (${eligCount})` },
      { id: "review" as const, label: `Review (${revCount})` },
      { id: "not_eligible" as const, label: `Not Eligible (${notEligCount})` },
    ];
  }, [result]);

  const visibleSchemes = useMemo<SchemeEligibilityResult[]>(() => {
    if (!result) return [];
    if (viewTab === "eligible") return result.eligible_alternatives;
    if (viewTab === "review") return result.review_alternatives;
    if (viewTab === "not_eligible") return result.not_eligible_schemes;
    return result.all_evaluations;
  }, [result, viewTab]);

  function buildStudentInput(): EligibilityStudentInput | null {
    const trimmedIncome = incomeInput.trim();
    let parsedIncome: number | null = null;
    if (trimmedIncome !== "") {
      const numeric = Number.parseInt(trimmedIncome, 10);
      if (!Number.isFinite(numeric) || numeric < 0) {
        setError("Annual family income must be a valid non-negative integer.");
        return null;
      }
      parsedIncome = numeric;
    }

    let parsedYear: number | null = null;
    if (yearInput.trim() !== "") {
      const y = Number.parseInt(yearInput.trim(), 10);
      if (Number.isInteger(y) && y >= 1 && y <= 10) {
        parsedYear = y;
      }
    }

    return {
      state: stateValue.trim() || null,
      category: category.trim() || null,
      annual_family_income: parsedIncome,
      location_type: locType,
      course: course.trim() || null,
      education_level: educationLevel,
      current_year: parsedYear,
      admission_type: admissionType,
    };
  }

  async function runEvaluate(e?: FormEvent) {
    if (e) e.preventDefault();
    if (submitting) return;
    setError(null);
    setFeedback(null);

    const studentInput = buildStudentInput();
    if (!studentInput) return;

    setSubmitting(true);
    try {
      setLocationType(locType);
      const res = await evaluateEligibility({ student_profile: studentInput });
      setCustomResult(res);
      setFeedback(
        `Evaluated ${res.all_evaluations.length} schemes (${res.eligible_alternatives.length} eligible, ${res.review_alternatives.length} needing review).`
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveToProfile() {
    if (!student || savingProfile || submitting) return;
    setError(null);
    setFeedback(null);

    const numericIncome = Number.parseInt(incomeInput.trim(), 10);
    const numericYear = Number.parseInt(yearInput.trim(), 10);
    if (stateValue.trim().length < 2 || districtValue.trim().length < 2) {
      setError("Domicile state and district must be at least 2 characters.");
      return;
    }
    if (!category.trim()) {
      setError("Select your social category before saving your profile.");
      return;
    }
    if (!Number.isFinite(numericIncome) || numericIncome < 0) {
      setError("Enter a valid non-negative annual family income.");
      return;
    }
    if (course.trim().length < 2 || institutionValue.trim().length < 2) {
      setError("Course and institution name must be at least 2 characters.");
      return;
    }
    if (!Number.isInteger(numericYear) || numericYear < 1 || numericYear > 10) {
      setError("Academic year must be between 1 and 10.");
      return;
    }

    setSavingProfile(true);
    try {
      setLocationType(locType);
      await saveStudentProfile({
        state: stateValue.trim(),
        district: districtValue.trim(),
        category: category.trim(),
        annual_family_income: numericIncome,
        course: course.trim(),
        current_year: numericYear,
        institution_name: institutionValue.trim(),
      });
      const res = await evaluateEligibility({
        student_profile: {
          state: stateValue.trim(),
          category: category.trim(),
          annual_family_income: numericIncome,
          location_type: locType,
          course: course.trim(),
          education_level: educationLevel,
          current_year: numericYear,
          admission_type: admissionType,
        },
      });
      setCustomResult(res);
      setFeedback(
        `Saved ${student.full_name}'s student profile and re-evaluated eligibility.`
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  }

  function handleResetToStudent() {
    setDraftState(null);
    setDraftDistrict(null);
    setDraftCategory(null);
    setDraftIncome(null);
    setDraftCourse(null);
    setDraftYear(null);
    setDraftInstitution(null);
    setDraftLocType(null);
    setCustomResult(null);
    setEducationLevel("Post-Matric");
    setAdmissionType("Convener");
    setError(null);
    setFeedback(null);
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <h1 className="text-[24px]/[32px] sm:text-[28px]/[36px] font-medium tracking-[-0.01em] text-[#111111]">
            Eligibility &amp; Alternatives
          </h1>
          <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
            Deterministic evaluation against verified Telangana scholarship
            criteria and official scheme alternatives.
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

      {student && (!student.profile_completed || isOnboarding) ? (
        <div
          role="status"
          className="rounded-[16px] border border-[#CBEFD8] bg-[#E3FAEA]/70 px-4 py-3 text-[13px]/[18px] text-[#0B3D2A]"
        >
          <span className="font-medium">
            {student.profile_completed
              ? "Profile saved."
              : "Complete your student profile:"}
          </span>{" "}
          {student.profile_completed
            ? "Your profile fields are stored privately under your account and reflected across eligibility, document validation, and Rescue Assistant."
            : "Fill in your domicile state, district, social category, annual family income, course, year, and college below, then click Save Profile."}
        </div>
      ) : null}

      {/* 4 / 8 Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <FadeInSection className="lg:col-span-4">
          <form
            onSubmit={runEvaluate}
            className="finvero-card p-4 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-2 min-h-[44px]">
              <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
                Student Eligibility Input
              </h2>
              <span className="text-[12px]/[16px] text-[#6B716E]">
                Rule Engine
              </span>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="elig-state"
                    className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                  >
                    Domicile State
                  </label>
                  <input
                    id="elig-state"
                    type="text"
                    value={stateValue}
                    onChange={(e) => setDraftState(e.target.value)}
                    placeholder="e.g., Telangana"
                    className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[14px]/[20px] text-[#111111]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="elig-district"
                    className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                  >
                    District
                  </label>
                  <input
                    id="elig-district"
                    type="text"
                    value={districtValue}
                    onChange={(e) => setDraftDistrict(e.target.value)}
                    placeholder="e.g., Hyderabad"
                    className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[14px]/[20px] text-[#111111]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="elig-category"
                  className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                >
                  Social Category
                </label>
                <select
                  id="elig-category"
                  value={category}
                  onChange={(e) => setDraftCategory(e.target.value)}
                  className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[14px]/[20px] text-[#111111]"
                >
                  <option value="">Select category</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="elig-income"
                  className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                >
                  Annual Family Income (INR)
                </label>
                <input
                  id="elig-income"
                  type="number"
                  min={0}
                  step={1000}
                  value={incomeInput}
                  onChange={(e) => setDraftIncome(e.target.value)}
                  placeholder="Leave blank to check missing-income handling"
                  className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[14px]/[20px] text-[#111111] tabular-nums"
                />
              </div>

              <fieldset className="space-y-2">
                <legend className="text-[13px]/[18px] font-medium text-[#111111] mb-1.5">
                  Location Type (Income Threshold)
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  {LOCATION_TYPES.map((loc) => {
                    const selected = locType === loc;
                    return (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setDraftLocType(loc)}
                        className={`h-11 rounded-[14px] border px-3.5 flex items-center justify-between text-[14px]/[20px] transition-all duration-150 cursor-pointer ${
                          selected
                            ? "border-[#0A0A0A] bg-[#E3FAEA] font-medium text-[#111111]"
                            : "border-[#DADEDB] bg-white text-[#111111] hover:bg-[#F9FAF9]"
                        }`}
                      >
                        <span>{loc}</span>
                        <span
                          aria-hidden="true"
                          className={`h-4 w-4 rounded-full border flex items-center justify-center ${
                            selected
                              ? "border-[#0A0A0A] bg-[#0A0A0A]"
                              : "border-[#DADEDB] bg-white"
                          }`}
                        >
                          {selected ? (
                            <span className="h-1.5 w-1.5 rounded-full bg-white" />
                          ) : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="elig-course"
                    className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                  >
                    Course
                  </label>
                  <input
                    id="elig-course"
                    type="text"
                    value={course}
                    onChange={(e) => setDraftCourse(e.target.value)}
                    placeholder="e.g., B.Tech CSE, Diploma"
                    className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[14px]/[20px] text-[#111111]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="elig-year"
                    className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                  >
                    Academic Year
                  </label>
                  <input
                    id="elig-year"
                    type="number"
                    min={1}
                    max={10}
                    value={yearInput}
                    onChange={(e) => setDraftYear(e.target.value)}
                    placeholder="1-10"
                    className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[14px]/[20px] text-[#111111] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="elig-institution"
                  className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                >
                  Institution Name
                </label>
                <input
                  id="elig-institution"
                  type="text"
                  value={institutionValue}
                  onChange={(e) => setDraftInstitution(e.target.value)}
                  placeholder="e.g., JNTUH College of Engineering"
                  className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[14px]/[20px] text-[#111111]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="elig-level"
                    className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                  >
                    Education Level
                  </label>
                  <select
                    id="elig-level"
                    value={educationLevel}
                    onChange={(e) => setEducationLevel(e.target.value)}
                    className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3 text-[13px]/[18px] text-[#111111]"
                  >
                    {EDUCATION_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="elig-admission"
                    className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                  >
                    Admission Quota
                  </label>
                  <select
                    id="elig-admission"
                    value={admissionType}
                    onChange={(e) => setAdmissionType(e.target.value)}
                    className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3 text-[13px]/[18px] text-[#111111]"
                  >
                    {ADMISSION_TYPES.map((adm) => (
                      <option key={adm} value={adm}>
                        {adm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-[12px] bg-[#FDE4E4] px-3 py-2 text-[12px]/[16px] text-[#B02A2A]"
              >
                {error}
              </p>
            ) : null}
            {feedback ? (
              <p
                aria-live="polite"
                className="rounded-[12px] bg-[#DDF8E5] px-3 py-2 text-[12px]/[16px] text-[#137A37]"
              >
                {feedback}
              </p>
            ) : null}

            <div className="pt-4 border-t border-[#ECEEEC] space-y-2.5">
              <Button
                type="submit"
                variant="primary"
                disabled={submitting || savingProfile}
                className="w-full"
              >
                {submitting ? "Evaluating..." : "Evaluate Eligibility"}
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!student || savingProfile || submitting}
                  onClick={() => void handleSaveToProfile()}
                >
                  {savingProfile ? "Saving..." : "Save Profile"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!student || submitting || savingProfile}
                  onClick={handleResetToStudent}
                >
                  Reset
                </Button>
              </div>
            </div>
          </form>
        </FadeInSection>

        <FadeInSection delay={0.05} className="lg:col-span-8">
          <section aria-label="Eligibility results" className="space-y-4">
            <div className="finvero-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="max-w-full overflow-x-auto no-scrollbar">
                <SegmentedControl
                  ariaLabel="Filter scheme decision"
                  options={viewOptions}
                  value={viewTab}
                  onChange={setViewTab}
                />
              </div>
              <span className="text-[13px]/[18px] text-[#6B716E] tabular-nums">
                {result
                  ? `Evaluated ${result.evaluation_date}`
                  : initializing
                    ? "Initializing..."
                    : "Ready to evaluate"}
              </span>
            </div>

            {initializing || (submitting && !result) ? (
              <div className="finvero-card p-8 text-center text-[14px]/[22px] text-[#6B716E]">
                Evaluating scholarship eligibility against verified Telangana
                rules...
              </div>
            ) : visibleSchemes.length === 0 ? (
              <div className="finvero-mint-card p-8 min-h-[240px] flex flex-col items-center justify-center text-center gap-3">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#111111]">
                  <CompassIcon size={24} />
                </span>
                <p className="text-[15px]/[24px] font-medium text-[#111111]">
                  No scholarships fall under this decision filter.
                </p>
                <p className="text-[13px]/[18px] text-[#6B716E]">
                  Switch to All Evaluated or update your profile inputs to test
                  different criteria.
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setViewTab("all")}
                >
                  Show All Evaluated
                </Button>
              </div>
            ) : (
              <m.div
                key={`results-${viewTab}-${visibleSchemes.length}`}
                initial="hidden"
                animate="visible"
                variants={
                  prefersReduced
                    ? { hidden: {}, visible: { transition: { staggerChildren: 0 } } }
                    : staggerContainerVariants
                }
                className="space-y-4"
              >
                {visibleSchemes.map((item) => {
                  const badge = mapDecisionBadge(item.overall_status);
                  const isEligible = item.overall_status === "eligible";
                  return (
                    <m.article
                      key={item.scholarship_id}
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
                        isEligible
                          ? "finvero-mint-card"
                          : item.overall_status === "needs_review"
                            ? "finvero-card shadow-[inset_4px_0_0_#E5A100]"
                            : "finvero-card"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <StatusBadge
                          status={badge.status}
                          label={badge.label}
                          size="lg"
                        />
                        <span className="text-[12px]/[16px] text-[#6B716E]">
                          {item.academic_year ?? "Academic year N/A"} · Window:{" "}
                          {item.application_status}
                          {item.application_deadline
                            ? ` (until ${item.application_deadline})`
                            : ""}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-[20px]/[28px] sm:text-[22px]/[30px] font-medium tracking-[-0.01em] text-[#111111]">
                          {item.scholarship_name}
                        </h3>
                        <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
                          {item.provider}
                        </p>
                      </div>

                      {(item.matched_criteria.length > 0 ||
                        item.failed_criteria.length > 0 ||
                        item.missing_information.length > 0 ||
                        item.unverified_criteria.length > 0) && (
                        <div className="divide-y divide-[#ECEEEC] border-t border-b border-[#ECEEEC]">
                          {item.matched_criteria.map((line) => (
                            <div
                              key={line}
                              className="py-2.5 flex items-start gap-3 text-[13px]/[20px] text-[#111111]"
                            >
                              <SuccessIcon
                                size={18}
                                style={{ color: "#1FA24A" }}
                                className="shrink-0 mt-0.5"
                              />
                              <span>{line}</span>
                            </div>
                          ))}
                          {item.failed_criteria.map((line) => (
                            <div
                              key={line}
                              className="py-2.5 flex items-start gap-3 text-[13px]/[20px] text-[#B02A2A]"
                            >
                              <WarningStatusIcon
                                size={18}
                                style={{ color: "#D64545" }}
                                className="shrink-0 mt-0.5"
                              />
                              <span>Failed: {line}</span>
                            </div>
                          ))}
                          {item.missing_information.map((line) => (
                            <div
                              key={line}
                              className="py-2.5 flex items-start gap-3 text-[13px]/[20px] text-[#8A5A00]"
                            >
                              <WarningStatusIcon
                                size={18}
                                style={{ color: "#E5A100" }}
                                className="shrink-0 mt-0.5"
                              />
                              <span>Missing input: {line}</span>
                            </div>
                          ))}
                          {item.unverified_criteria.map((line) => (
                            <div
                              key={line}
                              className="py-2.5 flex items-start gap-3 text-[13px]/[20px] text-[#6B716E]"
                            >
                              <WarningStatusIcon
                                size={18}
                                style={{ color: "#8A8F8C" }}
                                className="shrink-0 mt-0.5"
                              />
                              <span>Requires confirmation: {line}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div>
                        <p className="text-[13px]/[18px] font-medium text-[#111111]">
                          Evaluation Summary
                        </p>
                        <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
                          {item.explanation}
                        </p>
                      </div>

                      <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-[12px]/[16px] text-[#6B716E]">
                          Verification: {item.verification_status}
                          {item.source_url ? (
                            <>
                              {" · "}
                              <a
                                href={item.source_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#1D55B8] hover:underline"
                              >
                                Official Source
                              </a>
                            </>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <ButtonLink href="/documents" variant="secondary">
                            Check Docs
                          </ButtonLink>
                          <ButtonLink
                            href={`/tracker?scholarship_id=${item.scholarship_id}`}
                            variant="primary"
                          >
                            Track Application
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
