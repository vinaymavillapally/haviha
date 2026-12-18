"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import {
  ArrowUpRightIcon,
  CaretDownIcon,
  CopyIcon,
  DownloadIcon,
  InfoCircleIcon,
  ResetIcon,
  SuccessIcon,
} from "@/components/Icons";
import { Button } from "@/components/ui/Button";
import { DetailDrawer } from "@/components/ui/DetailDrawer";
import { FadeInSection, HAVIHA_EASE } from "@/components/ui/MotionPrimitives";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusBadge } from "@/components/ui/StatusPill";
import { DEMO_RESCUE_SCENARIOS } from "@/lib/demo-data";

type LetterLang = "en" | "te";

const LANGUAGE_OPTIONS = [
  { id: "en", label: "English" },
  { id: "te", label: "తెలుగు (Telugu)" },
] as const;

export function RescueWorkspace() {
  const prefersReduced = useReducedMotion();
  const [scenarioId, setScenarioId] = useState<string>(
    DEMO_RESCUE_SCENARIOS[0].id
  );
  const [language, setLanguage] = useState<LetterLang>("en");
  const [customRemark, setCustomRemark] = useState<string>("");
  const [editedLetters, setEditedLetters] = useState<Record<string, string>>(
    {}
  );
  const [copied, setCopied] = useState<boolean>(false);
  const [tabletContextOpen, setTabletContextOpen] = useState<boolean>(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState<boolean>(false);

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

  function renderContextDetails() {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <StatusBadge status="danger" label="Hold / Clarification" size="sm" />
          <span className="text-[12px]/[16px] text-[#6B716E]">
            Demo Analysis
          </span>
        </div>

        <div>
          <p className="text-[12px]/[16px] text-[#6B716E]">Identified Cause</p>
          <p className="mt-1 text-[14px]/[22px] text-[#111111]">
            {activeScenario.plainLanguageCause}
          </p>
        </div>

        <div className="pt-3 border-t border-[#ECEEEC] space-y-2">
          <p className="text-[12px]/[16px] text-[#6B716E]">
            Supporting Proof to Attach
          </p>
          <ul className="space-y-2">
            {activeScenario.requiredProof.map((proof) => (
              <li
                key={proof}
                className="flex items-start gap-2.5 text-[14px]/[22px] text-[#111111]"
              >
                <SuccessIcon
                  size={18}
                  style={{ color: "#1FA24A" }}
                  className="shrink-0 mt-0.5"
                />
                <span>{proof}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-3 border-t border-[#ECEEEC] flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[12px]/[16px] text-[#6B716E]">Submit to</p>
            <p className="text-[14px]/[22px] font-medium text-[#111111]">
              {activeScenario.submissionOffice}
            </p>
          </div>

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
      {/* Page Header with page-level language switch right (Section 8) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <h1 className="text-[24px]/[32px] sm:text-[28px]/[36px] font-medium tracking-[-0.01em] text-[#111111]">
            Rescue Assistant
          </h1>
          <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
            Understand portal holds or rejections and prepare formal
            clarification letters in English or Telugu.
          </p>
        </div>

        <div className="shrink-0">
          <SegmentedControl
            ariaLabel="Grievance letter language"
            options={LANGUAGE_OPTIONS}
            value={language}
            onChange={setLanguage}
          />
        </div>
      </div>

      {/* Tablet Accordion Context Card (640-1023px, closed by default per Section 8) */}
      <div className="hidden sm:block lg:hidden finvero-card overflow-hidden">
        <button
          type="button"
          onClick={() => setTabletContextOpen((prev) => !prev)}
          aria-expanded={tabletContextOpen}
          className="w-full h-14 px-5 flex items-center justify-between text-[16px]/[24px] font-medium text-[#111111] cursor-pointer"
        >
          <span>Issue &amp; Next Actions — {activeScenario.applicationName}</span>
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
                {renderContextDetails()}
              </div>
            </m.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Form-to-Output Two-Column Workspace (Section 8) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Form + Context Card (5 cols on desktop) */}
        <FadeInSection className="lg:col-span-5">
        <aside className="space-y-5">
          {/* Scenario Selector Form (Section 2.4) */}
          <div className="finvero-card p-4 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 min-h-[44px]">
              <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
                Flagged Applications
              </h2>
              <span className="text-[12px]/[16px] text-[#6B716E]">
                {DEMO_RESCUE_SCENARIOS.length} holds
              </span>
            </div>

            <div className="space-y-2.5">
              {DEMO_RESCUE_SCENARIOS.map((item) => {
                const selected = item.id === activeScenario.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setScenarioId(item.id)}
                    className={`w-full text-left rounded-[14px] border px-4 py-3 flex items-start justify-between gap-3 transition-all duration-150 active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111] ${
                      selected
                        ? "border-[#0A0A0A] bg-[#E3FAEA]"
                        : "border-[#DADEDB] bg-white hover:bg-[#F9FAF9]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[14px]/[20px] font-medium text-[#111111]">
                        {item.applicationName}
                      </p>
                      <p className="text-[12px]/[16px] text-[#B02A2A] mt-1">
                        {item.portalRemark}
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 h-5 w-5 shrink-0 rounded-full border flex items-center justify-center ${
                        selected
                          ? "border-[#0A0A0A] bg-[#0A0A0A]"
                          : "border-[#DADEDB] bg-white"
                      }`}
                    >
                      {selected ? (
                        <span className="h-2 w-2 rounded-full bg-white" />
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-[#ECEEEC] space-y-2">
              <label
                htmlFor="custom-portal-remark"
                className="block text-[13px]/[18px] font-medium text-[#111111]"
              >
                Paste a portal remark
              </label>
              <textarea
                id="custom-portal-remark"
                rows={3}
                value={customRemark}
                onChange={(e) => setCustomRemark(e.target.value)}
                placeholder="e.g., Rejected: Aadhaar demographic mismatch at DWO..."
                className="finvero-input min-h-[100px] w-full resize-y rounded-[14px] border border-[#DADEDB] bg-white px-4 py-3 text-[15px]/[24px] text-[#111111] placeholder:text-[#8A8F8C]"
              />
              {customRemark.trim().length > 0 ? (
                <p className="text-[12px]/[16px] text-[#6B716E]">
                  Custom remark parsing is not active in this frontend preview;
                  showing the selected scenario breakdown.
                </p>
              ) : null}
            </div>
          </div>

          {/* Desktop Context Card (hidden on mobile/tablet where sheet/accordion handle it) */}
          <div className="hidden lg:block finvero-card p-5 space-y-4">
            <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
              Issue &amp; Next Actions
            </h2>
            <m.div
              key={activeScenario.id}
              initial={{ opacity: 0.4, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { duration: 0.16, ease: HAVIHA_EASE }
              }
            >
              {renderContextDetails()}
            </m.div>
          </div>
        </aside>
        </FadeInSection>

        {/* Right: Letter Output Card (7 cols) */}
        <FadeInSection delay={0.05} className="lg:col-span-7">
        <section
          aria-label="Grievance letter generator"
          className="finvero-card overflow-hidden flex flex-col"
        >
          {/* Card Header (64px) */}
          <div className="h-14 sm:h-16 px-4 sm:px-6 border-b border-[#ECEEEC] flex items-center justify-between gap-3">
            <h2 className="text-[16px]/[24px] font-medium text-[#111111] truncate">
              Formal Appeal / Clarification Letter
            </h2>

            <div className="flex items-center gap-2 shrink-0">
              {/* Mobile Context Sheet Trigger (Section 8) */}
              <button
                type="button"
                onClick={() => setMobileSheetOpen(true)}
                aria-label="View issue details"
                className="sm:hidden flex h-11 w-11 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111]"
              >
                <InfoCircleIcon size={18} />
              </button>

              <div className="hidden sm:flex items-center gap-2">
                <Button
                  type="button"
                  variant="icon"
                  onClick={handleResetDraft}
                  title="Reset draft"
                  aria-label="Reset draft"
                >
                  <ResetIcon size={16} />
                </Button>
                <Button
                  type="button"
                  variant="icon"
                  onClick={handleDownload}
                  title="Download .txt"
                  aria-label="Download letter as text"
                >
                  <DownloadIcon size={16} />
                </Button>
                <Button type="button" variant="primary" onClick={handleCopy}>
                  <CopyIcon size={16} />
                  {copied ? "Copied!" : "Copy Letter"}
                </Button>
              </div>
            </div>
          </div>

          {/* Letter Stationery Panel (Section 8) */}
          <div className="p-4 sm:p-6 space-y-4">
            <div className="rounded-[14px] border border-[#DADEDB] bg-white p-4 sm:p-6 max-w-[640px] mx-auto">
              <m.div
                key={`${activeScenario.id}-${language}`}
                initial={{ opacity: 0.4, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : { duration: 0.16, ease: HAVIHA_EASE }
                }
              >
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
                  className={`w-full resize-y bg-transparent text-[#111111] focus:outline-none ${
                    language === "te"
                      ? "font-telugu text-[16px]/[30px]"
                      : "text-[15px]/[26px]"
                  }`}
                />
              </m.div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 max-w-[640px] mx-auto">
              <p
                aria-live="polite"
                className="text-[12px]/[16px] text-[#6B716E]"
              >
                {copied
                  ? "Letter copied to clipboard."
                  : "Replace bracketed placeholders before printing or submitting."}
              </p>

              {/* Mobile Action Row (44px buttons) */}
              <div className="flex sm:hidden items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleResetDraft}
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
                  onClick={handleCopy}
                  className="flex-1"
                >
                  {copied ? "Copied!" : "Copy"}
                </Button>
              </div>
            </div>
          </div>
        </section>
        </FadeInSection>
      </div>

      {/* Mobile Context Bottom Sheet */}
      <DetailDrawer
        open={mobileSheetOpen}
        onClose={() => setMobileSheetOpen(false)}
        title={activeScenario.applicationName}
      >
        {renderContextDetails()}
      </DetailDrawer>
    </div>
  );
}
