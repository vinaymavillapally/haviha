"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CaretDownIcon,
  CopyIcon,
  DownloadIcon,
  InfoCircleIcon,
  ResetIcon,
  SuccessIcon,
  WarningStatusIcon,
} from "@/components/Icons";
import { useStudentSession } from "@/components/providers/StudentSessionProvider";
import { Button } from "@/components/ui/Button";
import { DetailDrawer } from "@/components/ui/DetailDrawer";
import { FadeInSection, HAVIHA_EASE } from "@/components/ui/MotionPrimitives";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusBadge } from "@/components/ui/StatusPill";
import {
  askRescueAssistant,
  generateRescueLetter,
  getErrorMessage,
} from "@/lib/api/client";
import type {
  LetterType,
  PreferredLanguage,
  RescueAskResponse,
  RescueLetterResponse,
} from "@/lib/api/types";

const LANGUAGE_OPTIONS = [
  { id: "English", label: "English" },
  { id: "Telugu", label: "తెలుగు (Telugu)" },
] as const;

const LETTER_TYPE_OPTIONS: {
  id: LetterType;
  label: string;
  hint: string;
}[] = [
  {
    id: "institute_verification_follow_up",
    label: "Institute Verification Follow-Up",
    hint: "Follow up on pending college/principal forwarding.",
  },
  {
    id: "department_verification_follow_up",
    label: "Department Verification Follow-Up",
    hint: "Request status review from Welfare Department.",
  },
  {
    id: "missing_document_clarification",
    label: "Missing Document Clarification",
    hint: "Submit or clarify uploaded supporting proofs.",
  },
  {
    id: "incorrect_application_details_correction",
    label: "Incorrect Details Correction",
    hint: "Request correction for name, IFSC, or income discrepancy.",
  },
  {
    id: "rejection_clarification_request",
    label: "Rejection Clarification Request",
    hint: "Request documented rejection ground and next steps.",
  },
];

export function RescueWorkspace() {
  const searchParams = useSearchParams();
  const prefersReduced = useReducedMotion();
  const { studentId, student, applications, healthReport, initializing } =
    useStudentSession();

  const paramAppId = searchParams.get("application_id");
  const parsedParamAppId = paramAppId ? Number.parseInt(paramAppId, 10) : NaN;

  const [language, setLanguage] = useState<PreferredLanguage>("English");
  const [userSelectedAppId, setUserSelectedAppId] = useState<
    number | null | undefined
  >(
    Number.isInteger(parsedParamAppId) && parsedParamAppId > 0
      ? parsedParamAppId
      : undefined
  );
  const [letterType, setLetterType] = useState<LetterType>(
    "rejection_clarification_request"
  );
  const [question, setQuestion] = useState<string>(
    "Why might my scholarship face a delay or hold, and what should I do next?"
  );
  const [additionalContext, setAdditionalContext] = useState<string>("");

  const [askResponse, setAskResponse] = useState<RescueAskResponse | null>(null);
  const [askLoading, setAskLoading] = useState<boolean>(false);
  const [askError, setAskError] = useState<string | null>(null);

  const [letterResponse, setLetterResponse] =
    useState<RescueLetterResponse | null>(null);
  const [editedBody, setEditedBody] = useState<string | null>(null);
  const [letterLoading, setLetterLoading] = useState<boolean>(false);
  const [letterError, setLetterError] = useState<string | null>(null);

  const [copied, setCopied] = useState<boolean>(false);
  const [tabletContextOpen, setTabletContextOpen] = useState<boolean>(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState<boolean>(false);

  const defaultAppId =
    applications.length > 0
      ? (applications.find((a) => a.status === "Rejected") ?? applications[0])
          .id
      : null;
  const selectedAppId =
    userSelectedAppId !== undefined ? userSelectedAppId : defaultAppId;

  const currentLetterText = editedBody ?? letterResponse?.letter_body ?? "";

  async function handleAskSubmit(e?: FormEvent) {
    if (e) e.preventDefault();
    if (!studentId || askLoading || question.trim().length < 3) return;
    setAskLoading(true);
    setAskError(null);
    try {
      const res = await askRescueAssistant({
        student_id: studentId,
        application_id: selectedAppId,
        question: question.trim(),
        preferred_language: language,
      });
      setAskResponse(res);
    } catch (err) {
      setAskError(getErrorMessage(err));
    } finally {
      setAskLoading(false);
    }
  }

  async function handleGenerateLetter() {
    if (!studentId || letterLoading) return;
    setLetterLoading(true);
    setLetterError(null);
    try {
      const res = await generateRescueLetter({
        student_id: studentId,
        application_id: selectedAppId,
        letter_type: letterType,
        preferred_language: language,
        additional_context: additionalContext.trim() || null,
      });
      setLetterResponse(res);
      setEditedBody(null);
    } catch (err) {
      setLetterError(getErrorMessage(err));
    } finally {
      setLetterLoading(false);
    }
  }

  async function handleCopy() {
    if (!currentLetterText) return;
    try {
      await navigator.clipboard.writeText(currentLetterText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function handleDownload() {
    if (!currentLetterText) return;
    const blob = new Blob([currentLetterText], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `haviha-${letterType}-${language.toLowerCase()}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function renderEvidenceContext() {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <StatusBadge
            status={
              askResponse
                ? askResponse.reason_verified
                  ? "warning"
                  : "info"
                : "neutral"
            }
            label={
              askResponse
                ? askResponse.reason_verified
                  ? "Evidence Verified"
                  : "Reason Unconfirmed"
                : "Ready to Analyze"
            }
            size="sm"
          />
          {askResponse ? (
            <span className="text-[11px]/[14px] text-[#6B716E]">
              {askResponse.ai_used
                ? "Gemini Grounded"
                : "Deterministic Fallback"}
            </span>
          ) : null}
        </div>

        {askResponse ? (
          <>
            <div>
              <p className="text-[12px]/[16px] text-[#6B716E]">Likely Reason</p>
              <p className="mt-1 text-[14px]/[22px] font-medium text-[#111111]">
                {askResponse.likely_reason}
              </p>
              <p className="mt-1.5 text-[14px]/[22px] text-[#6B716E]">
                {askResponse.explanation}
              </p>
            </div>

            {askResponse.supporting_evidence.length > 0 ? (
              <div className="pt-3 border-t border-[#ECEEEC] space-y-2">
                <p className="text-[12px]/[16px] font-medium text-[#111111]">
                  Confirmed Supporting Evidence
                </p>
                <ul className="space-y-1.5">
                  {askResponse.supporting_evidence.map((ev) => (
                    <li
                      key={ev}
                      className="flex items-start gap-2 text-[13px]/[20px] text-[#111111]"
                    >
                      <SuccessIcon
                        size={16}
                        style={{ color: "#1FA24A" }}
                        className="shrink-0 mt-0.5"
                      />
                      <span>{ev}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {askResponse.possible_explanations.length > 0 ? (
              <div className="pt-3 border-t border-[#ECEEEC] space-y-2">
                <p className="text-[12px]/[16px] font-medium text-[#8A5A00]">
                  Unconfirmed Possibilities (Verify on ePASS)
                </p>
                <ul className="space-y-1.5">
                  {askResponse.possible_explanations.map((pos) => (
                    <li
                      key={pos}
                      className="flex items-start gap-2 text-[13px]/[20px] text-[#6B716E]"
                    >
                      <WarningStatusIcon
                        size={16}
                        style={{ color: "#E5A100" }}
                        className="shrink-0 mt-0.5"
                      />
                      <span>{pos}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="pt-3 border-t border-[#ECEEEC] space-y-2">
              <p className="text-[12px]/[16px] font-medium text-[#111111]">
                Recommended Next Steps
              </p>
              <ul className="space-y-1.5 text-[13px]/[20px] text-[#111111]">
                {askResponse.recommended_next_steps.map((step) => (
                  <li key={step}>• {step}</li>
                ))}
              </ul>
            </div>

            {askResponse.fallback_reason ? (
              <p className="rounded-[12px] bg-[#FFF3D6] px-3 py-2 text-[12px]/[16px] text-[#8A5A00]">
                Deterministic fallback active: {askResponse.fallback_reason}
              </p>
            ) : null}

            <p className="text-[11px]/[16px] text-[#6B716E] pt-2 border-t border-[#ECEEEC]">
              {askResponse.uncertainty_disclaimer}
            </p>
          </>
        ) : (
          <div className="space-y-2">
            <p className="text-[14px]/[22px] text-[#6B716E]">
              Ask a question about your application status or document findings
              to inspect confirmed evidence separately from unconfirmed
              possibilities.
            </p>
            {healthReport && healthReport.issues.length > 0 ? (
              <p className="text-[12px]/[18px] text-[#111111]">
                Detected {healthReport.issues.length} health issue(s) across your
                documents ready for context-aware rescue analysis.
              </p>
            ) : null}
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <Link
            href="/documents"
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px]/[18px] font-medium text-[#111111] hover:bg-[#F5F5F5] transition-colors"
          >
            Check Vault
            <ArrowUpRightIcon size={14} />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <h1 className="text-[24px]/[32px] sm:text-[28px]/[36px] font-medium tracking-[-0.01em] text-[#111111]">
            Rescue Assistant
          </h1>
          <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
            Explain application rejections or delays and draft formal
            clarification letters in English or Telugu.
          </p>
        </div>

        <div className="shrink-0">
          <SegmentedControl
            ariaLabel="Rescue response and letter language"
            options={LANGUAGE_OPTIONS}
            value={language}
            onChange={setLanguage}
          />
        </div>
      </div>

      {/* Tablet Accordion Context Card */}
      <div className="hidden sm:block lg:hidden finvero-card overflow-hidden">
        <button
          type="button"
          onClick={() => setTabletContextOpen((prev) => !prev)}
          aria-expanded={tabletContextOpen}
          className="w-full h-14 px-5 flex items-center justify-between text-[16px]/[24px] font-medium text-[#111111] cursor-pointer"
        >
          <span>Rescue Evidence &amp; Next Actions</span>
          <CaretDownIcon
            size={18}
            className={`transition-transform duration-200 ${
              tabletContextOpen ? "rotate-180" : ""
            }`}
          />
        </button>
        <AnimatePresence initial={false}>
          {tabletContextOpen ? (
            <m.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { duration: 0.22, ease: HAVIHA_EASE }
              }
              className="overflow-hidden"
            >
              <div className="px-5 pb-5 pt-2 border-t border-[#ECEEEC]">
                {renderEvidenceContext()}
              </div>
            </m.div>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Ask Form + Letter Scenario Selector + Grounded Analysis (5 cols) */}
        <FadeInSection className="lg:col-span-5">
          <aside className="space-y-5">
            <form
              onSubmit={handleAskSubmit}
              className="finvero-card p-4 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 min-h-[36px]">
                <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
                  Ask Rescue Assistant
                </h2>
                <span className="text-[12px]/[16px] text-[#6B716E]">
                  {student ? student.full_name : "Loading profile"}
                </span>
              </div>

              <div>
                <label
                  htmlFor="rescue-app-select"
                  className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                >
                  Linked Application (Optional)
                </label>
                <select
                  id="rescue-app-select"
                  value={selectedAppId ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setUserSelectedAppId(
                      val ? Number.parseInt(val, 10) : null
                    );
                  }}
                  className="finvero-input min-h-11 h-11 w-full truncate rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[13px]/[18px] text-[#111111]"
                >
                  <option value="">
                    General vault (no specific app)
                  </option>
                  {applications.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.application_reference} · {app.scholarship.category} (
                      {app.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="rescue-question"
                  className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                >
                  Your Question ({language})
                </label>
                <textarea
                  id="rescue-question"
                  rows={3}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask about a rejection reason, verification delay, IFSC mismatch, or income issue..."
                  className="finvero-input min-h-[92px] w-full resize-y rounded-[14px] border border-[#DADEDB] bg-white px-4 py-3 text-[14px]/[22px] text-[#111111] placeholder:text-[#8A8F8C]"
                />
              </div>

              {askError ? (
                <p
                  role="alert"
                  className="rounded-[12px] bg-[#FDE4E4] px-3 py-2 text-[12px]/[16px] text-[#B02A2A]"
                >
                  {askError}
                </p>
              ) : null}

              <Button
                type="submit"
                variant="primary"
                disabled={
                  initializing ||
                  !studentId ||
                  askLoading ||
                  question.trim().length < 3
                }
                className="w-full"
              >
                {askLoading ? "Analyzing Records..." : `Ask Rescue (${language})`}
                <ArrowRightIcon size={16} />
              </Button>
            </form>

            {/* Letter Type Selector Card */}
            <div className="finvero-card p-4 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
                  Grievance Letter Setup
                </h2>
                <span className="text-[12px]/[16px] text-[#6B716E]">
                  5 Templates
                </span>
              </div>

              <div className="space-y-2">
                {LETTER_TYPE_OPTIONS.map((opt) => {
                  const selected = letterType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLetterType(opt.id)}
                      className={`w-full text-left rounded-[14px] border px-4 py-2.5 flex items-start justify-between gap-3 transition-all duration-150 cursor-pointer ${
                        selected
                          ? "border-[#0A0A0A] bg-[#E3FAEA]"
                          : "border-[#DADEDB] bg-white hover:bg-[#F9FAF9]"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-[13px]/[18px] font-medium text-[#111111]">
                          {opt.label}
                        </p>
                        <p className="text-[12px]/[16px] text-[#6B716E] mt-0.5">
                          {opt.hint}
                        </p>
                      </div>
                      <span
                        aria-hidden="true"
                        className={`mt-1 h-4 w-4 shrink-0 rounded-full border flex items-center justify-center ${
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

              <div>
                <label
                  htmlFor="rescue-extra-context"
                  className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                >
                  Additional Context (Optional)
                </label>
                <textarea
                  id="rescue-extra-context"
                  rows={2}
                  value={additionalContext}
                  onChange={(e) => setAdditionalContext(e.target.value)}
                  placeholder="Optional clarification note (never paste full Aadhaar or bank account numbers)..."
                  className="finvero-input min-h-[72px] w-full resize-y rounded-[14px] border border-[#DADEDB] bg-white px-3.5 py-2.5 text-[13px]/[20px] text-[#111111] placeholder:text-[#8A8F8C]"
                />
              </div>

              {letterError ? (
                <p
                  role="alert"
                  className="rounded-[12px] bg-[#FDE4E4] px-3 py-2 text-[12px]/[16px] text-[#B02A2A]"
                >
                  {letterError}
                </p>
              ) : null}

              <Button
                type="button"
                variant="secondary"
                disabled={initializing || !studentId || letterLoading}
                onClick={() => void handleGenerateLetter()}
                className="w-full"
              >
                {letterLoading
                  ? "Generating Letter..."
                  : `Generate ${language} Letter`}
              </Button>
            </div>

            {/* Desktop Evidence Context Card */}
            <div className="hidden lg:block finvero-card p-5 space-y-4">
              <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
                Evidence &amp; Explanation
              </h2>
              {renderEvidenceContext()}
            </div>
          </aside>
        </FadeInSection>

        {/* Right: Generated Explanation Summary & Editable Letter Stationery (7 cols) */}
        <FadeInSection delay={0.05} className="lg:col-span-7">
          <section
            aria-label="Grievance letter generator"
            className="finvero-card overflow-hidden flex flex-col"
          >
            <div className="h-14 sm:h-16 px-4 sm:px-6 border-b border-[#ECEEEC] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[16px]/[24px] font-medium text-[#111111] truncate">
                  {letterResponse?.subject ?? "Formal Clarification / Grievance Letter"}
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(true)}
                  aria-label="View evidence details"
                  className="sm:hidden flex h-11 w-11 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111]"
                >
                  <InfoCircleIcon size={18} />
                </button>

                <div className="hidden sm:flex items-center gap-2">
                  <Button
                    type="button"
                    variant="icon"
                    disabled={!letterResponse}
                    onClick={() => setEditedBody(null)}
                    title="Reset edits"
                    aria-label="Reset edits"
                  >
                    <ResetIcon size={16} />
                  </Button>
                  <Button
                    type="button"
                    variant="icon"
                    disabled={!currentLetterText}
                    onClick={handleDownload}
                    title="Download .txt"
                    aria-label="Download letter as text"
                  >
                    <DownloadIcon size={16} />
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    disabled={!currentLetterText}
                    onClick={() => void handleCopy()}
                  >
                    <CopyIcon size={16} />
                    {copied ? "Copied!" : "Copy Letter"}
                  </Button>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              {letterResponse ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 max-w-[640px] mx-auto">
                    <StatusBadge
                      status={letterResponse.ai_used ? "success" : "info"}
                      label={
                        letterResponse.ai_used
                          ? "Gemini Grounded Draft"
                          : "Deterministic Fallback Draft"
                      }
                      size="sm"
                    />
                    {letterResponse.application_reference ? (
                      <span className="text-[12px]/[16px] text-[#6B716E]">
                        Ref: {letterResponse.application_reference}
                      </span>
                    ) : null}
                  </div>

                  {letterResponse.fallback_reason ? (
                    <p className="rounded-[12px] bg-[#FFF3D6] px-3 py-2 text-[12px]/[16px] text-[#8A5A00] max-w-[640px] mx-auto">
                      {letterResponse.fallback_reason}
                    </p>
                  ) : null}

                  <div className="rounded-[14px] border border-[#DADEDB] bg-white p-4 sm:p-6 max-w-[640px] mx-auto">
                    <textarea
                      aria-label="Generated grievance letter"
                      value={currentLetterText}
                      onChange={(e) => setEditedBody(e.target.value)}
                      rows={16}
                      className={`w-full resize-y bg-transparent text-[#111111] focus:outline-none ${
                        language === "Telugu"
                          ? "font-telugu text-[16px]/[30px]"
                          : "text-[15px]/[26px]"
                      }`}
                    />
                  </div>

                  <div className="space-y-2 max-w-[640px] mx-auto">
                    <p
                      aria-live="polite"
                      className="text-[12px]/[16px] text-[#6B716E]"
                    >
                      {copied
                        ? "Letter copied to clipboard."
                        : letterResponse.placeholders_notice}
                    </p>

                    <div className="flex sm:hidden items-center gap-2 pt-1">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setEditedBody(null)}
                        className="flex-1"
                      >
                        Reset
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={handleDownload}
                        className="flex-1"
                      >
                        Download
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() => void handleCopy()}
                        className="flex-1"
                      >
                        {copied ? "Copied!" : "Copy"}
                      </Button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="min-h-[340px] flex flex-col items-center justify-center text-center gap-3 p-6">
                  <p className="text-[15px]/[24px] font-medium text-[#111111]">
                    Select a letter template and click &ldquo;Generate {language} Letter&rdquo;.
                  </p>
                  <p className="text-[13px]/[20px] text-[#6B716E] max-w-[440px]">
                    HAVIHA drafts your letter strictly from stored student
                    details, application references, and verified health issues
                    without inventing officer names or contacts.
                  </p>
                  <Button
                    type="button"
                    variant="primary"
                    disabled={initializing || !studentId || letterLoading}
                    onClick={() => void handleGenerateLetter()}
                  >
                    {letterLoading
                      ? "Generating..."
                      : `Generate ${language} Letter`}
                  </Button>
                </div>
              )}
            </div>
          </section>
        </FadeInSection>
      </div>

      <DetailDrawer
        open={mobileSheetOpen}
        onClose={() => setMobileSheetOpen(false)}
        title="Evidence & Next Actions"
      >
        {renderEvidenceContext()}
      </DetailDrawer>
    </div>
  );
}
