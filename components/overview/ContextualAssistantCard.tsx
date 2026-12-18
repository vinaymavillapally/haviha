"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRightIcon } from "@/components/Icons";
import { DEMO_PROMPT_RESPONSES, DEMO_READINESS } from "@/lib/demo-data";

const TOPIC_LABELS: Record<string, string> = {
  "/aadhaar-ssc-mismatch": "Aadhaar",
  "/missing-fee-receipt": "Fee Receipt",
  "/rescue-clarification": "Rescue",
  "/alternative-schemes": "Alternatives",
};

export function ContextualAssistantCard() {
  const [selectedChip, setSelectedChip] = useState<string>(
    DEMO_PROMPT_RESPONSES[0].chip
  );
  const [draftQuery, setDraftQuery] = useState<string>("");

  const activeItem =
    DEMO_PROMPT_RESPONSES.find((item) => item.chip === selectedChip) ??
    DEMO_PROMPT_RESPONSES[0];

  return (
    <section
      aria-labelledby="contextual-assistant-heading"
      className="ref-card p-6 sm:p-7 flex flex-col justify-between gap-6 h-full"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="contextual-assistant-heading"
            className="font-text text-[16px] font-normal text-[#26282e]"
          >
            Contextual Assistant
          </h2>
          <Link
            href="/rescue"
            className="text-[12.5px] font-normal text-[#8e9098] hover:text-[#111214] transition-colors"
          >
            View All
          </Link>
        </div>

        {/* Split-tone KPI + Single Inverted Black Badge */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline font-display text-[32px] font-medium tracking-[-0.03em] leading-none tabular-nums">
            <span className="text-[#111214]">{DEMO_READINESS.score}</span>
            <span className="text-[#9a9ca3]">.0%</span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#0e0f12] text-white px-3 py-1 text-[11.5px] font-medium">
            ↗ 2 fixes prioritized
          </span>
        </div>

        {/* Quiet Underline Topic Tabs (no pill clutter) */}
        <div className="flex items-center gap-4 border-b border-black/[0.06] overflow-x-auto no-scrollbar">
          {DEMO_PROMPT_RESPONSES.map((item) => {
            const active = item.chip === activeItem.chip;
            return (
              <button
                key={item.chip}
                type="button"
                onClick={() => {
                  setSelectedChip(item.chip);
                  setDraftQuery("");
                }}
                className={`pb-2.5 text-[12.5px] font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  active
                    ? "border-[#111214] text-[#111214]"
                    : "border-transparent text-[#8e9098] hover:text-[#111214]"
                }`}
              >
                {TOPIC_LABELS[item.chip] ?? item.label}
              </button>
            );
          })}
        </div>

        {/* Clean Guidance Typography (whitespace, no nested box) */}
        <div className="space-y-2">
          <p className="text-[14px] font-medium text-[#111214]">
            {activeItem.label}
          </p>

          {draftQuery.trim().length > 0 ? (
            <p className="text-[13px] text-[#52555d] leading-relaxed">
              Custom free-text guidance is not active in this preview. Clear the
              field or select a topic above to view guidance.
            </p>
          ) : (
            <>
              <p className="text-[13px] text-[#52555d] leading-relaxed">
                {activeItem.summary}
              </p>
              <p className="text-[12.5px] text-[#8e9098] pt-1 leading-relaxed">
                <span className="font-medium text-[#111214]">Next:</span>{" "}
                {activeItem.nextStep}
              </p>
            </>
          )}
        </div>
      </div>

      {/* Minimal Pill Query Bar */}
      <div className="flex items-center gap-2 rounded-full bg-[#f4f5f7] px-4 py-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-[#2563eb] transition-all">
        <input
          type="text"
          value={draftQuery}
          onChange={(e) => setDraftQuery(e.target.value)}
          placeholder="Ask about a document or hold..."
          aria-label="Contextual HAVIHA assistant query"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-[#111214] placeholder:text-[#8e9098] focus:outline-none py-1.5"
        />
        <Link
          href={activeItem.href}
          className="inline-flex items-center gap-1 rounded-full bg-[#111214] text-white px-3.5 py-1.5 text-[12px] font-medium hover:bg-[#2563eb] transition-colors shrink-0"
        >
          Open
          <ArrowRightIcon className="h-3 w-3" />
        </Link>
      </div>
    </section>
  );
}
