"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  CopyIcon,
} from "@/components/Icons";
import { StatusPill } from "@/components/ui/StatusPill";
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
    <div className="pb-12">
      <SubpageHero
        eyebrow="Rejection Explainer & Bilingual Grievance Studio"
        title="Rescue Assistant"
        description="Decode portal hold or rejection remarks in plain language and prepare formal clarification letters in English or Telugu."
        rightSlot={
          <div className="rounded-[18px] bg-[#102b55]/35 lg:bg-white/15 backdrop-blur-md border border-white/20 px-5 py-3.5 text-white">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/75">
              Bilingual Templates
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-[28px] font-medium tracking-tight tabular-nums leading-none">
                {DEMO_RESCUE_SCENARIOS.length}
                <span className="text-white/55"> drafts</span>
              </span>
              <span className="text-[12px] text-white/80">
                English · తెలుగు (Demo)
              </span>
            </div>
          </div>
        }
      />

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Scenario Triage & Rejection Breakdown */}
          <aside className="lg:col-span-5 space-y-5">
            {/* Hold Scenario Selector */}
            <div className="ref-card overflow-hidden">
              <div className="px-5 py-3.5 bg-[#fafbfc] border-b border-black/[0.06] flex items-center justify-between gap-2">
                <h2 className="font-display text-[15px] font-medium text-[#111214]">
                  Flagged Application Scenarios
                </h2>
                <StatusPill tone="amber">Demo</StatusPill>
              </div>

              <div className="divide-y divide-black/[0.06]">
                {DEMO_RESCUE_SCENARIOS.map((item) => {
                  const selected = item.id === activeScenario.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setScenarioId(item.id)}
                      className={`w-full text-left px-5 py-4 transition-colors cursor-pointer border-l-[3px] ${
                        selected
                          ? "bg-[#f6f9ff] border-l-[#2563eb]"
                          : "bg-white border-l-transparent hover:bg-[#fafbfc]"
                      }`}
                    >
                      <p className="text-[13.5px] font-semibold text-[#111214] leading-snug">
                        {item.applicationName}
                      </p>
                      <p className="text-[12px] text-[#d93829] mt-1 leading-snug">
                        {item.portalRemark}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Optional Custom Portal Remark Input */}
              <div className="p-5 border-t border-black/[0.06] bg-[#fafbfc] space-y-2">
                <label
                  htmlFor="custom-portal-remark"
                  className="block text-[12px] font-medium text-[#111214]"
                >
                  Paste a portal remark (Preview input)
                </label>
                <textarea
                  id="custom-portal-remark"
                  rows={2}
                  value={customRemark}
                  onChange={(e) => setCustomRemark(e.target.value)}
                  placeholder="e.g., Rejected: Aadhaar demographic mismatch at DWO..."
                  className="w-full rounded-xl border border-black/[0.1] bg-white px-3 py-2 text-[12.5px] text-[#111214] placeholder:text-[#8e9098] focus:border-[#2563eb] focus:outline-none"
                />
                {customRemark.trim().length > 0 ? (
                  <p className="text-[11.5px] text-[#2563eb] leading-relaxed">
                    Live custom remark analysis will route to Python FastAPI +
                    Gemini once connected. Showing the selected demonstration
                    breakdown below.
                  </p>
                ) : null}
              </div>
            </div>

            {/* Identified Issue & Recommended Next Actions */}
            <div className="ref-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/[0.06]">
                <div className="flex items-center gap-2">
                  <AlertTriangleIcon className="h-4 w-4 text-[#d93829]" />
                  <h2 className="font-display text-[16px] font-medium text-[#111214]">
                    Issue &amp; Recommended Actions
                  </h2>
                </div>
                <StatusPill tone="coral">Demo Analysis</StatusPill>
              </div>

              <div className="rounded-2xl bg-[#f4f5f7] border border-black/[0.05] p-4 space-y-1">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#52555d]">
                  Why This Hold Happens
                </p>
                <p className="text-[13px] text-[#111214] leading-relaxed">
                  {activeScenario.plainLanguageCause}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#52555d]">
                  Supporting Proof &amp; Next Actions
                </p>
                <ul className="space-y-2">
                  {activeScenario.requiredProof.map((proof) => (
                    <li
                      key={proof}
                      className="flex items-start gap-2 text-[12.5px] text-[#111214]"
                    >
                      <CheckCircleIcon className="h-4 w-4 text-[#15803d] shrink-0 mt-0.5" />
                      <span>{proof}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="text-[#52555d]">
                  Submit to:{" "}
                  <strong className="text-[#111214]">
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

          {/* Right Column: Editorial Grievance Letter Studio */}
          <section
            aria-label="Grievance letter generator"
            className="lg:col-span-7 ref-card p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/[0.06]">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#2563eb]">
                  Grievance Letter Preview (Demo Draft)
                </p>
                <h2 className="font-display text-[19px] font-medium text-[#111214] mt-0.5">
                  Formal Appeal / Clarification Letter
                </h2>
              </div>

              {/* Instant English / Telugu Toggle */}
              <div
                role="group"
                aria-label="Letter language"
                className="inline-flex rounded-full bg-[#f2f3f5] p-1 border border-black/[0.05]"
              >
                <button
                  type="button"
                  onClick={() => setLanguage("en")}
                  className={`rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                    language === "en"
                      ? "bg-[#102b55] text-white shadow-2xs"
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
                      ? "bg-[#102b55] text-white shadow-2xs"
                      : "text-[#52555d] hover:text-[#111214]"
                  }`}
                >
                  తెలుగు (Telugu)
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-black/[0.06] bg-[#f8f9fb] p-4 sm:p-5">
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
                className="w-full resize-y bg-transparent text-[13.5px] leading-[1.75] text-[#111214] focus:outline-none"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className="text-[11.5px] text-[#8e9098]">
                Replace bracketed placeholders before submitting. Live Gemini
                custom drafting connects via FastAPI.
              </p>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleResetDraft}
                  className="rounded-full border border-black/[0.1] bg-white px-4 py-2 text-[12.5px] font-medium text-[#111214] hover:border-[#111214] cursor-pointer transition-colors"
                >
                  Reset Draft
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="rounded-full border border-black/[0.1] bg-white px-4 py-2 text-[12.5px] font-medium text-[#111214] hover:border-[#2563eb] cursor-pointer transition-colors"
                >
                  Download .txt
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#111214] text-white px-4 py-2 text-[12.5px] font-medium hover:bg-[#2563eb] transition-colors cursor-pointer"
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
