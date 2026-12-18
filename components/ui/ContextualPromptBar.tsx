"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRightIcon, SparkleIcon } from "@/components/Icons";
import { StatusPill } from "@/components/ui/StatusPill";
import type { PromptChipResponse } from "@/lib/types";

/**
 * Ref 1-inspired context-embedded prompt bar.
 * Transparently previews pre-authored synthetic responses for /slash-chips
 * rather than faking a live LLM call before FastAPI + Gemini are connected.
 */
export function ContextualPromptBar({
  chips,
  initialChip,
}: {
  chips: PromptChipResponse[];
  initialChip?: string;
}) {
  const [selectedChip, setSelectedChip] = useState<string>(
    initialChip ?? chips[0]?.chip ?? ""
  );
  const [customNote, setCustomNote] = useState<string>("");

  const activeResponse =
    chips.find((item) => item.chip === selectedChip) ?? chips[0];

  return (
    <div className="ai-prompt-tray border-t border-[#e6e4de] px-4 sm:px-5 py-4 rounded-b-[20px]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#121316]">
          <SparkleIcon className="h-3.5 w-3.5 text-[#c84b20]" />
          <span>Inspect HAVIHA findings by topic</span>
        </div>
        <span className="text-[11px] text-[#66686e]">
          Demo Preview · Live Gemini explanations connect via FastAPI
        </span>
      </div>

      {/* Clickable slash chips */}
      <div className="flex flex-wrap items-center gap-1.5 mb-3">
        {chips.map((item) => {
          const isSelected = item.chip === activeResponse?.chip;
          return (
            <button
              key={item.chip}
              type="button"
              onClick={() => {
                setSelectedChip(item.chip);
                setCustomNote("");
              }}
              className={`rounded-full px-2.5 py-1 text-[12px] font-mono transition-colors cursor-pointer border ${
                isSelected
                  ? "bg-[#121316] text-white border-[#121316]"
                  : "bg-white text-[#983214] border-[#f0d5c8] hover:border-[#c84b20]"
              }`}
            >
              {item.chip}
            </button>
          );
        })}
      </div>

      {/* Inline input box + honest demo preview */}
      <div className="rounded-2xl bg-white border border-[#e0ddd5] p-3.5 shadow-xs">
        <div className="flex items-center gap-2 border-b border-[#f0efeb] pb-2.5 mb-2.5">
          <span className="rounded-md bg-[#fdf1ec] border border-[#f4d2c3] px-2 py-0.5 font-mono text-[11.5px] text-[#983214] shrink-0">
            {activeResponse?.chip}
          </span>
          <input
            type="text"
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="Type a note or select a /topic chip above to inspect..."
            aria-label="Inspect a HAVIHA finding"
            className="w-full bg-transparent text-[13px] text-[#121316] placeholder:text-[#8b8d93] focus:outline-none"
          />
        </div>

        {customNote.trim().length > 0 ? (
          <p className="text-[12.5px] text-[#5c5e64] leading-relaxed">
            Custom free-text queries will be handled by the Python FastAPI + Gemini
            backend once connected. Select any{" "}
            <span className="font-mono text-[#983214]">/topic</span> chip above to
            review synthetic demonstration guidance now.
          </p>
        ) : activeResponse ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-medium text-[#121316]">
                {activeResponse.label}
              </p>
              <StatusPill tone="amber">{activeResponse.sourceType}</StatusPill>
            </div>
            <p className="text-[12.5px] text-[#5c5e64] leading-relaxed">
              {activeResponse.summary}
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <p className="text-[12px] text-[#121316]">
                <span className="font-medium">Next step: </span>
                {activeResponse.nextStep}
              </p>
              <Link
                href={activeResponse.href}
                className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#c84b20] hover:text-[#983214] shrink-0"
              >
                {activeResponse.hrefLabel}
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
