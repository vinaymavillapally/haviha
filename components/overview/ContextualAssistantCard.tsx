"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRightIcon } from "@/components/Icons";
import { DEMO_PROMPT_RESPONSES, DEMO_READINESS } from "@/lib/demo-data";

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
      className="ref-card p-5 sm:p-6 flex flex-col justify-between gap-4 h-full"
    >
      {/* Header matching Reference Bottom-Right card */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="contextual-assistant-heading"
            className="font-display text-[17px] font-medium text-[#111214]"
          >
            Contextual Assistant
          </h2>
          <Link
            href="/rescue"
            className="text-[12.5px] font-medium text-[#8e9098] hover:text-[#111214] transition-colors"
          >
            Open Rescue
          </Link>
        </div>

        {/* Split-tone KPI + Inverted Black Pill (faithful to Reference Bottom-Right card) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline font-display text-[28px] font-medium tracking-[-0.025em] leading-none tabular-nums">
            <span className="text-[#111214]">{DEMO_READINESS.score}</span>
            <span className="text-[#9a9ca3]">.0% ready</span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#0e0f12] text-white px-3 py-1 text-[11.5px] font-medium">
            ↗ 2 fixes prioritized
          </span>
        </div>

        {/* Topic Pills */}
        <div className="flex flex-wrap gap-1.5">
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
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-mono transition-colors cursor-pointer border ${
                  active
                    ? "bg-[#102b55] text-white border-[#102b55]"
                    : "bg-[#f4f5f7] text-[#52555d] border-black/[0.06] hover:border-[#2563eb] hover:text-[#111214]"
                }`}
              >
                {item.chip}
              </button>
            );
          })}
        </div>

        {/* Actionable Guidance Output */}
        <div className="rounded-2xl bg-[#f4f5f7] border border-black/[0.05] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-[#111214]">
              {activeItem.label}
            </p>
            <span className="text-[10.5px] font-medium text-[#2563eb]">
              Demo Guidance
            </span>
          </div>

          {draftQuery.trim().length > 0 ? (
            <p className="text-[12.5px] text-[#52555d] leading-relaxed">
              Live custom queries will route to Python FastAPI + Gemini once
              connected. Clear the input or click a{" "}
              <span className="font-mono text-[#102b55]">/topic</span> chip above
              to inspect synthetic verification guidance.
            </p>
          ) : (
            <>
              <p className="text-[12.5px] text-[#52555d] leading-relaxed">
                {activeItem.summary}
              </p>
              <div className="pt-1 flex items-center justify-between gap-2">
                <span className="text-[11.5px] text-[#111214] font-medium">
                  Next: {activeItem.nextStep}
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Contextual Query Bar */}
      <div className="space-y-2">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-2xl sm:rounded-full border border-black/[0.09] bg-white px-3.5 py-2 focus-within:border-[#2563eb]">
          <span className="rounded-full bg-[#eff6ff] text-[#2563eb] px-2 py-0.5 font-mono text-[11px] shrink-0">
            {activeItem.chip}
          </span>
          <input
            type="text"
            value={draftQuery}
            onChange={(e) => setDraftQuery(e.target.value)}
            placeholder="Ask about a doc or hold..."
            aria-label="Contextual HAVIHA assistant query"
            className="min-w-[140px] flex-1 bg-transparent text-[12.5px] text-[#111214] placeholder:text-[#8e9098] focus:outline-none"
          />
          <Link
            href={activeItem.href}
            className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#111214] text-white px-3 py-1 text-[11.5px] font-medium hover:bg-[#2563eb] transition-colors shrink-0"
          >
            Open
            <ArrowRightIcon className="h-3 w-3" />
          </Link>
        </div>
        <p className="text-[11px] text-[#8e9098]">
          Rule checks &amp; Gemini guidance remain separate · FastAPI integration
          pending.
        </p>
      </div>
    </section>
  );
}
