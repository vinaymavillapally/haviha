"use client";

import Link from "next/link";
import { useState } from "react";
import { m, useReducedMotion } from "motion/react";
import { ArrowRightIcon, ArrowUpRightIcon } from "@/components/Icons";
import { HAVIHA_EASE } from "@/components/ui/MotionPrimitives";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusIndicator } from "@/components/ui/StatusPill";
import { DEMO_PROMPT_RESPONSES } from "@/lib/demo-data";

const TOPIC_OPTIONS = [
  { id: "/aadhaar-ssc-mismatch", label: "Aadhaar" },
  { id: "/missing-fee-receipt", label: "Fee Receipt" },
  { id: "/rescue-clarification", label: "Rescue" },
  { id: "/alternative-schemes", label: "Alternatives" },
] as const;

export function ContextualAssistantCard() {
  const [selectedChip, setSelectedChip] = useState<string>(
    DEMO_PROMPT_RESPONSES[0].chip
  );
  const [draftQuery, setDraftQuery] = useState<string>("");
  const prefersReduced = useReducedMotion();

  const activeItem =
    DEMO_PROMPT_RESPONSES.find((item) => item.chip === selectedChip) ??
    DEMO_PROMPT_RESPONSES[0];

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
          <StatusIndicator status="info" label="2 fixes prioritized" />
          <span className="text-[12px]/[16px] text-[#6B716E]">
            Demo Guidance
          </span>
        </div>

        <SegmentedControl
          ariaLabel="Assistant topic selector"
          options={TOPIC_OPTIONS}
          value={
            selectedChip as
              | "/aadhaar-ssc-mismatch"
              | "/missing-fee-receipt"
              | "/rescue-clarification"
              | "/alternative-schemes"
          }
          onChange={(next) => {
            setSelectedChip(next);
            setDraftQuery("");
          }}
        />

        <div className="pt-3 border-t border-[#ECEEEC] space-y-2">
          <m.div
            key={draftQuery.trim().length > 0 ? "custom" : activeItem.chip}
            initial={{ opacity: 0.4, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: 0.15, ease: HAVIHA_EASE }
            }
            className="space-y-2"
          >
            <p className="text-[14px]/[22px] font-medium text-[#111111]">
              {activeItem.label}
            </p>
            {draftQuery.trim().length > 0 ? (
              <p className="text-[14px]/[22px] text-[#6B716E]">
                Custom free-text queries are not active in this frontend
                preview. Clear the field or select a topic above to view
                guidance.
              </p>
            ) : (
              <>
                <p className="text-[14px]/[22px] text-[#6B716E]">
                  {activeItem.summary}
                </p>
                <p className="text-[13px]/[18px] text-[#111111] pt-1">
                  <span className="font-medium">Next: </span>
                  <span className="text-[#6B716E]">{activeItem.nextStep}</span>
                </p>
              </>
            )}
          </m.div>
        </div>
      </div>

      {/* Input matching Section 2.4 / Pill Query */}
      <div className="flex items-center gap-2 pt-2">
        <input
          type="text"
          value={draftQuery}
          onChange={(e) => setDraftQuery(e.target.value)}
          placeholder="Ask about a document or hold..."
          aria-label="Contextual HAVIHA assistant query"
          className="finvero-input h-12 flex-1 min-w-0 rounded-[14px] border border-[#DADEDB] bg-white px-4 text-[15px]/[24px] text-[#111111] placeholder:text-[#8A8F8C] transition-[border-color,box-shadow] duration-150"
        />
        <Link
          href={activeItem.href}
          className="haviha-btn-interactive inline-flex h-11 sm:h-10 items-center gap-2 rounded-full bg-[#0A0A0A] px-5 text-[14px]/[20px] font-medium text-white shadow-[0_6px_16px_-6px_rgba(10,10,10,0.45)] hover:bg-[#262626] shrink-0"
        >
          Open
          <ArrowRightIcon size={16} />
        </Link>
      </div>
      </div>
    </section>
  );
}
