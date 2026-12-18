"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  CopyIcon,
  SparkleIcon,
} from "@/components/Icons";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { StatusPill } from "@/components/ui/StatusPill";
import { DEMO_RESCUE_SCENARIOS } from "@/lib/demo-data";

type LetterLang = "en" | "te";

export function RescueWorkspace() {
  const [scenarioId, setScenarioId] = useState<string>(
    DEMO_RESCUE_SCENARIOS[0].id
  );
  const [language, setLanguage] = useState<LetterLang>("en");
  const [customRemark, setCustomRemark] = useState<string>("");
  const [editedLetters, setEditedLetters] = useState<Record<string, string>>({});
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

  function handleResetDraft() {
    setEditedLetters((prev) => {
      const next = { ...prev };
      delete next[letterKey];
      return next;
    });
  }

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-8 space-y-7">
      <SectionHeader
        eyebrow="Rejection Explainer & Bilingual Grievance Studio"
        title="Scholarship Rescue Assistant"
        description="Understand why an application was held or rejected and prepare a formal grievance letter in English or Telugu. Live custom generation will connect to Gemini via FastAPI."
        rightSlot={
          <StatusPill tone="amber">
            Synthetic Demo Drafts · English &amp; తెలుగు
          </StatusPill>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Scenario Selector & Rejection Breakdown */}
        <section className="lg:col-span-5 space-y-5">
          <div className="editorial-card p-5 space-y-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#983214] mb-2">
                Select Demonstration Hold Scenario
              </p>
              <div className="space-y-2">
                {DEMO_RESCUE_SCENARIOS.map((item) => {
                  const selected = item.id === activeScenario.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setScenarioId(item.id)}
                      className={`w-full text-left rounded-2xl p-3.5 border transition-all cursor-pointer ${
                        selected
                          ? "bg-[#fdf1ec] border-[#c84b20]"
                          : "bg-[#f6f6f4] border-[#e6e4de] hover:border-[#121316]"
                      }`}
                    >
                      <p className="text-[13px] font-semibold text-[#121316]">
                        {item.applicationName}
                      </p>
                      <p className="text-[12px] text-[#983214] mt-0.5">
                        {item.portalRemark}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Custom Portal Remark Input */}
            <div className="pt-3 border-t border-[#f0efeb] space-y-2">
              <label
                htmlFor="custom-portal-remark"
                className="block text-[12px] font-medium text-[#121316]"
              >
                Or paste a portal remark (Preview input)
              </label>
              <textarea
                id="custom-portal-remark"
                rows={2}
                value={customRemark}
                onChange={(e) => setCustomRemark(e.target.value)}
                placeholder="e.g., Rejected: Aadhaar demographic mismatch at DWO..."
                className="w-full rounded-xl border border-[#e0ddd5] bg-[#f6f6f4] px-3 py-2 text-[12.5px] text-[#121316] placeholder:text-[#8b8d93] focus:border-[#121316] focus:bg-white focus:outline-none"
              />
              {customRemark.trim().length > 0 ? (
                <p className="text-[11.5px] text-[#983214]">
                  Custom remark parsing will run through the Python FastAPI +
                  Gemini endpoint once connected. Showing the selected
                  demonstration breakdown below.
                </p>
              ) : null}
            </div>
          </div>

          {/* Plain-Language Cause & Required Proof */}
          <div className="editorial-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangleIcon className="h-4 w-4 text-[#b91c1c]" />
                <h2 className="text-[15.5px] font-semibold text-[#121316]">
                  Rejection Reason Breakdown
                </h2>
              </div>
              <StatusPill tone="coral">Demo Analysis</StatusPill>
            </div>

            <div className="rounded-2xl bg-[#f6f6f4] border border-[#e8e7e3] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5c5e64] mb-1">
                Plain-Language Cause
              </p>
              <p className="text-[13px] text-[#121316] leading-relaxed">
                {activeScenario.plainLanguageCause}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5c5e64] mb-2">
                Supporting Proof to Attach
              </p>
              <ul className="space-y-2">
                {activeScenario.requiredProof.map((proof) => (
                  <li
                    key={proof}
                    className="flex items-start gap-2 text-[12.5px] text-[#121316]"
                  >
                    <CheckCircleIcon className="h-4 w-4 text-[#15803d] shrink-0 mt-0.5" />
                    <span>{proof}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-3 border-t border-[#f0efeb] flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className="text-[#5c5e64]">
                Suggested Route:{" "}
                <strong className="text-[#121316]">
                  {activeScenario.submissionOffice}
                </strong>
              </span>
              <Link
                href="/documents"
                className="inline-flex items-center gap-1 font-semibold text-[#c84b20] hover:text-[#983214]"
              >
                Check Vault
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* Right: Bilingual Grievance Letter Studio */}
        <section className="lg:col-span-7 editorial-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f0efeb] pb-4">
            <div>
              <div className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-[#983214]">
                <SparkleIcon className="h-3.5 w-3.5" />
                <span>Grievance Letter Studio (Demo Template)</span>
              </div>
              <h2 className="text-[18px] font-semibold text-[#121316] mt-0.5">
                Formal Appeal / Clarification Letter
              </h2>
            </div>

            {/* Instant English / Telugu Toggle */}
            <div
              role="group"
              aria-label="Letter language"
              className="inline-flex rounded-full bg-[#f0efeb] p-1 border border-[#e6e4de]"
            >
              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={`rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                  language === "en"
                    ? "bg-[#121316] text-white"
                    : "text-[#5c5e64] hover:text-[#121316]"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage("te")}
                className={`rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                  language === "te"
                    ? "bg-[#121316] text-white"
                    : "text-[#5c5e64] hover:text-[#121316]"
                }`}
              >
                తెలుగు (Telugu)
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#e6e4de] bg-[#faf9f7] p-3 sm:p-4">
            <textarea
              aria-label="Grievance letter draft"
              value={currentLetter}
              onChange={(e) =>
                setEditedLetters((prev) => ({
                  ...prev,
                  [letterKey]: e.target.value,
                }))
              }
              rows={17}
              className="w-full resize-y bg-transparent text-[13.5px] leading-[1.7] text-[#121316] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11.5px] text-[#66686e]">
              Replace bracketed placeholders before printing or submitting at
              your college / welfare office.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetDraft}
                className="rounded-full border border-[#d5d2ca] bg-white px-4 py-2 text-[12.5px] font-medium text-[#121316] hover:border-[#121316] cursor-pointer"
              >
                Reset Draft
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#121316] text-white px-4 py-2 text-[12.5px] font-semibold hover:bg-[#c84b20] transition-colors cursor-pointer"
              >
                <CopyIcon className="h-3.5 w-3.5" />
                {copied ? "Copied!" : "Copy Letter"}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
