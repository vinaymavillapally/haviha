"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { m, useReducedMotion } from "motion/react";
import { ArrowRightIcon, ArrowUpRightIcon } from "@/components/Icons";
import { useStudentSession } from "@/components/providers/StudentSessionProvider";
import { askRescueAssistant, getErrorMessage } from "@/lib/api/client";
import type { RescueAskResponse } from "@/lib/api/types";
import { HAVIHA_EASE } from "@/components/ui/MotionPrimitives";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusIndicator } from "@/components/ui/StatusPill";

type TopicId = "health" | "missing" | "rescue" | "eligibility";

const TOPIC_OPTIONS: readonly { id: TopicId; label: string }[] = [
  { id: "health", label: "Health" },
  { id: "missing", label: "Missing Docs" },
  { id: "rescue", label: "Rescue" },
  { id: "eligibility", label: "Schemes" },
];

export function ContextualAssistantCard() {
  const { studentId, healthReport, eligibility, applications } =
    useStudentSession();
  const [selectedTopic, setSelectedTopic] = useState<TopicId>("health");
  const [draftQuery, setDraftQuery] = useState<string>("");
  const [asking, setAsking] = useState<boolean>(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [liveAnswer, setLiveAnswer] = useState<RescueAskResponse | null>(null);
  const prefersReduced = useReducedMotion();

  const blockingCount =
    healthReport?.issues.filter((i) => i.is_blocking).length ?? 0;

  async function handleAskSubmit(e: FormEvent) {
    e.preventDefault();
    if (!studentId || draftQuery.trim().length < 3 || asking) return;
    setAsking(true);
    setAskError(null);
    try {
      const result = await askRescueAssistant({
        student_id: studentId,
        application_id: applications[0]?.id ?? null,
        question: draftQuery.trim(),
        preferred_language: "English",
      });
      setLiveAnswer(result);
    } catch (error) {
      setAskError(getErrorMessage(error));
    } finally {
      setAsking(false);
    }
  }

  function renderTopicSummary() {
    if (liveAnswer) {
      return (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[14px]/[22px] font-medium text-[#111111]">
              {liveAnswer.likely_reason}
            </p>
            <button
              type="button"
              onClick={() => setLiveAnswer(null)}
              className="text-[12px]/[16px] text-[#6B716E] hover:text-[#111111] cursor-pointer shrink-0"
            >
              Clear
            </button>
          </div>
          <p className="text-[14px]/[22px] text-[#6B716E]">
            {liveAnswer.explanation}
          </p>
          {liveAnswer.recommended_next_steps[0] ? (
            <p className="text-[13px]/[18px] text-[#111111] pt-1">
              <span className="font-medium">Next: </span>
              <span className="text-[#6B716E]">
                {liveAnswer.recommended_next_steps[0]}
              </span>
            </p>
          ) : null}
          {!liveAnswer.ai_used && liveAnswer.fallback_reason ? (
            <p className="text-[11px]/[14px] text-[#6B716E]">
              Deterministic guidance ({liveAnswer.fallback_reason})
            </p>
          ) : null}
        </div>
      );
    }

    if (selectedTopic === "health") {
      const topChecklist = healthReport?.correction_checklist[0];
      return (
        <div className="space-y-2">
          <p className="text-[14px]/[22px] font-medium text-[#111111]">
            {healthReport
              ? `${healthReport.health_status} (${healthReport.health_score}/100)`
              : "Health Report Pending"}
          </p>
          <p className="text-[14px]/[22px] text-[#6B716E]">
            {healthReport?.score_explanation ??
              "Connecting to the Application Health engine..."}
          </p>
          {topChecklist ? (
            <p className="text-[13px]/[18px] text-[#111111] pt-1">
              <span className="font-medium">Next: </span>
              <span className="text-[#6B716E]">
                {topChecklist.recommended_action}
              </span>
            </p>
          ) : null}
        </div>
      );
    }

    if (selectedTopic === "missing") {
      const missing = healthReport?.document_summary.missing_documents ?? [];
      return (
        <div className="space-y-2">
          <p className="text-[14px]/[22px] font-medium text-[#111111]">
            {missing.length > 0
              ? `${missing.length} document slot(s) not uploaded`
              : "No missing core documents"}
          </p>
          <p className="text-[14px]/[22px] text-[#6B716E]">
            {missing.length > 0
              ? `Unuploaded slots: ${missing.join(", ")}.`
              : "All applicable core document slots currently have an uploaded file."}
          </p>
          <p className="text-[13px]/[18px] text-[#111111] pt-1">
            <span className="font-medium">Next: </span>
            <Link
              href="/documents"
              className="text-[#1D55B8] hover:underline"
            >
              Manage uploads in Documents &amp; Health
            </Link>
          </p>
        </div>
      );
    }

    if (selectedTopic === "rescue") {
      return (
        <div className="space-y-2">
          <p className="text-[14px]/[22px] font-medium text-[#111111]">
            Grievance &amp; Clarification Assistant
          </p>
          <p className="text-[14px]/[22px] text-[#6B716E]">
            Ask questions about rejections, holds, or document mismatches below,
            or generate formal English &amp; Telugu letters grounded in your
            records.
          </p>
          <p className="text-[13px]/[18px] text-[#111111] pt-1">
            <span className="font-medium">Next: </span>
            <Link href="/rescue" className="text-[#1D55B8] hover:underline">
              Open full Rescue Assistant
            </Link>
          </p>
        </div>
      );
    }

    const eligible = eligibility?.eligible_alternatives ?? [];
    const review = eligibility?.review_alternatives ?? [];
    return (
      <div className="space-y-2">
        <p className="text-[14px]/[22px] font-medium text-[#111111]">
          {eligible.length} eligible · {review.length} needs review
        </p>
        <p className="text-[14px]/[22px] text-[#6B716E]">
          {eligible.length > 0
            ? `Top verified match: ${eligible[0].scholarship_name}.`
            : "Update location or course details in Eligibility to confirm scheme fit."}
        </p>
        <p className="text-[13px]/[18px] text-[#111111] pt-1">
          <span className="font-medium">Next: </span>
          <Link href="/eligibility" className="text-[#1D55B8] hover:underline">
            Review full scheme breakdown
          </Link>
        </p>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="contextual-assistant-heading"
      className="overview-assistant-frame h-full"
    >
      <div className="overview-assistant-inner p-4 sm:p-5 flex flex-col justify-between gap-4 h-full">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 min-h-[44px]">
            <h2
              id="contextual-assistant-heading"
              className="text-[16px]/[24px] font-medium text-[#111111]"
            >
              Contextual Assistant
            </h2>
            <Link
              href="/rescue"
              aria-label="Open Rescue Assistant"
              className="haviha-btn-interactive flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111] hover:bg-[#ECEEEC]"
            >
              <ArrowUpRightIcon size={16} />
            </Link>
          </div>

          <div className="flex items-center justify-between gap-2">
            <StatusIndicator
              status={blockingCount > 0 ? "warning" : "info"}
              label={
                healthReport
                  ? `${blockingCount} blocking fix${blockingCount === 1 ? "" : "es"}`
                  : "Syncing health"
              }
            />
            <span className="text-[12px]/[16px] text-[#6B716E]">
              Live Rescue API
            </span>
          </div>

          <SegmentedControl
            ariaLabel="Assistant topic selector"
            options={TOPIC_OPTIONS}
            value={selectedTopic}
            onChange={(next) => {
              setSelectedTopic(next);
              setLiveAnswer(null);
              setAskError(null);
            }}
          />

          <div className="pt-3 border-t border-[#ECEEEC] space-y-2">
            <m.div
              key={liveAnswer ? "live-answer" : selectedTopic}
              initial={{ opacity: 0.4, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { duration: 0.15, ease: HAVIHA_EASE }
              }
            >
              {renderTopicSummary()}
            </m.div>
            {askError ? (
              <p role="alert" className="text-[12px]/[16px] text-[#B02A2A]">
                {askError}
              </p>
            ) : null}
          </div>
        </div>

        <form onSubmit={handleAskSubmit} className="flex items-center gap-2 pt-2">
          <input
            type="text"
            value={draftQuery}
            onChange={(e) => setDraftQuery(e.target.value)}
            placeholder="Ask about a document, delay, or hold..."
            aria-label="Contextual HAVIHA assistant query"
            disabled={asking || !studentId}
            className="finvero-input h-12 flex-1 min-w-0 rounded-[14px] border border-[#DADEDB] bg-white px-4 text-[15px]/[24px] text-[#111111] placeholder:text-[#8A8F8C] transition-[border-color,box-shadow] duration-150 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={asking || !studentId || draftQuery.trim().length < 3}
            className="haviha-btn-interactive inline-flex h-11 sm:h-10 items-center gap-2 rounded-full bg-[#0A0A0A] px-5 text-[14px]/[20px] font-medium text-white shadow-[0_6px_16px_-6px_rgba(10,10,10,0.45)] hover:bg-[#262626] shrink-0 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            {asking ? "Asking..." : "Ask"}
            <ArrowRightIcon size={16} />
          </button>
        </form>
      </div>
    </section>
  );
}
