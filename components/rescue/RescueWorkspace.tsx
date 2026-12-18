"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRightIcon,
  CheckCircleIcon,
  CopyIcon,
} from "@/components/Icons";
import { SubpageHero } from "@/components/ui/SubpageHero";
import { DEMO_RESCUE_SCENARIOS } from "@/lib/demo-data";

type LetterLang = "en" | "te";

export function RescueWorkspace() {
  const [scenarioId, setScenarioId] = useState<string>(
    DEMO_RESCUE_SCENARIOS[0].id
  );
  const [language, setLanguage] = useState<LetterLang>("en");
  const [customRemark, setCustomRemark] = useState<string>("");
  const [editedLetters, setEditedLetters] = useState<Record<string, string>>(
    {}
  );
  const [copied, setCopied] = useState<boolean>(false);

  const activeScenario =
    DEMO_RESCUE_SCENARIOS.find((s) => s.id === scenarioId) ??
    DEMO_RESCUE_SCENARIOS[0];

  const letterKey = `${activeScenario.id}:${language}`;
  const defaultLetter =
    language === "en"
      ? activeScenario.englishLetter
      : activeScenario.teluguLetter;
  const currentLetter = editedLetters[letterKey] ?? defaultLetter;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(currentLetter);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function handleDownload() {
    const blob = new Blob([currentLetter], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `haviha-${activeScenario.id}-${language}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function handleResetDraft() {
    setEditedLetters((prev) => {
      const next = { ...prev };
      delete next[letterKey];
      return next;
    });
  }

  return (
    <div className="pb-14">
      <SubpageHero
        eyebrow="Scholarship Rescue Assistant"
        title="Rescue Assistant"
        description="Understand portal holds or rejections and prepare formal clarification letters in English or Telugu."
        rightSlot={
          <div className="rounded-[20px] bg-[#102b55]/35 lg:bg-white/15 backdrop-blur-md border border-white/20 px-6 py-4 text-white">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/70">
              Bilingual Templates
            </p>
            <div className="mt-1 flex items-baseline gap-2.5">
              <span className="font-display text-[30px] font-medium tracking-[-0.025em] tabular-nums leading-none">
                {DEMO_RESCUE_SCENARIOS.length}
                <span className="text-[20px] text-white/50"> drafts</span>
              </span>
              <span className="text-[12.5px] text-white/80">
                English · తెలుగు
              </span>
            </div>
          </div>
        }
      />

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Scenario Triage & Rejection Breakdown */}
          <aside className="lg:col-span-5 space-y-6">
            <div className="ref-card p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-1">
                <h2 className="font-text text-[15px] font-normal text-[#26282e]">
                  Flagged Applications
                </h2>
                <span className="text-[12px] text-[#8e9098]">
                  {DEMO_RESCUE_SCENARIOS.length} holds
                </span>
              </div>

              <div className="space-y-2">
                {DEMO_RESCUE_SCENARIOS.map((item) => {
                  const selected = item.id === activeScenario.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setScenarioId(item.id)}
                      className={`w-full text-left rounded-[18px] px-4 py-3.5 transition-colors cursor-pointer ${
                        selected
                          ? "bg-[#f4f6fa]"
                          : "bg-white hover:bg-[#f8f9fb]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[14px] font-medium text-[#111214] leading-snug">
                          {item.applicationName}
                        </p>
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            selected ? "bg-[#2563eb]" : "bg-transparent"
                          }`}
                        />
                      </div>
                      <p className="text-[12px] text-[#c8372d] mt-1 leading-snug">
                        {item.portalRemark}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-black/[0.045] space-y-2">
                <label
                  htmlFor="custom-portal-remark"
                  className="block text-[12px] font-medium text-[#8e9098]"
                >
                  Paste a portal remark
                </label>
                <textarea
                  id="custom-portal-remark"
                  rows={2}
                  value={customRemark}
                  onChange={(e) => setCustomRemark(e.target.value)}
                  placeholder="e.g., Rejected: Aadhaar demographic mismatch at DWO..."
                  className="w-full rounded-2xl bg-[#f4f5f7] px-3.5 py-2.5 text-[13px] text-[#111214] placeholder:text-[#8e9098] focus:bg-white focus:ring-1 focus:ring-[#2563eb] focus:outline-none transition-all"
                />
                {customRemark.trim().length > 0 ? (
                  <p className="text-[12px] text-[#8e9098] leading-relaxed">
                    Custom remark parsing is not active in this preview;
                    showing the selected scenario breakdown below.
                  </p>
                ) : null}
              </div>
            </div>

            {/* Identified Issue & Recommended Next Actions */}
            <div className="ref-card p-6 sm:p-7 space-y-5">
              <h2 className="font-text text-[15px] font-normal text-[#26282e]">
                Issue &amp; Next Actions
              </h2>

              <div className="space-y-1.5 pt-3 border-t border-black/[0.045]">
                <p className="text-[12px] font-medium text-[#8e9098]">
                  Identified Cause
                </p>
                <p className="text-[13.5px] text-[#111214] leading-relaxed">
                  {activeScenario.plainLanguageCause}
                </p>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-black/[0.045]">
                <p className="text-[12px] font-medium text-[#8e9098]">
                  Supporting Proof to Attach
                </p>
                <ul className="space-y-2">
                  {activeScenario.requiredProof.map((proof) => (
                    <li
                      key={proof}
                      className="flex items-start gap-2.5 text-[13.5px] text-[#111214] leading-snug"
                    >
                      <CheckCircleIcon className="h-4 w-4 text-[#2563eb] shrink-0 mt-0.5" />
                      <span>{proof}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-black/[0.045] flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                <span className="text-[#8e9098]">
                  Submit to{" "}
                  <strong className="font-medium text-[#111214]">
                    {activeScenario.submissionOffice}
                  </strong>
                </span>
                <Link
                  href="/documents"
                  className="inline-flex items-center gap-1 font-medium text-[#2563eb] hover:text-[#102b55]"
                >
                  Check Vault
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </aside>

          {/* Right Column: Editorial Stationery Letter Studio (no nested box around textarea) */}
          <section
            aria-label="Grievance letter generator"
            className="lg:col-span-7 ref-card p-6 sm:p-7 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[12px] text-[#8e9098]">Grievance Draft</p>
                <h2 className="font-display text-[20px] font-medium tracking-[-0.015em] text-[#111214] mt-0.5">
                  Formal Appeal / Clarification Letter
                </h2>
              </div>

              <div
                role="group"
                aria-label="Letter language"
                className="inline-flex rounded-full bg-[#f3f4f6] p-1"
              >
                <button
                  type="button"
                  onClick={() => setLanguage("en")}
                  className={`rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                    language === "en"
                      ? "bg-[#0b0c0e] text-white"
                      : "text-[#52555d] hover:text-[#111214]"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage("te")}
                  className={`rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                    language === "te"
                      ? "bg-[#0b0c0e] text-white"
                      : "text-[#52555d] hover:text-[#111214]"
                  }`}
                >
                  తెలుగు (Telugu)
                </button>
              </div>
            </div>

            <div className="border-t border-b border-black/[0.045] py-5">
              <textarea
                aria-label="Grievance letter draft"
                value={currentLetter}
                onChange={(e) =>
                  setEditedLetters((prev) => ({
                    ...prev,
                    [letterKey]: e.target.value,
                  }))
                }
                rows={18}
                className="w-full resize-y bg-transparent text-[14px] leading-[1.8] text-[#111214] focus:outline-none"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[12px] text-[#8e9098]">
                Replace bracketed placeholders before printing or submitting.
              </p>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleResetDraft}
                  className="rounded-full bg-[#f4f5f7] px-4 py-2 text-[12.5px] font-medium text-[#111214] hover:bg-[#e8eaef] cursor-pointer transition-colors"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="rounded-full bg-[#f4f5f7] px-4 py-2 text-[12.5px] font-medium text-[#111214] hover:bg-[#e8eaef] cursor-pointer transition-colors"
                >
                  Download .txt
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#111214] text-white px-5 py-2 text-[12.5px] font-medium hover:bg-[#2563eb] transition-colors cursor-pointer"
                >
                  <CopyIcon className="h-3.5 w-3.5" />
                  {copied ? "Copied!" : "Copy Letter"}
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
