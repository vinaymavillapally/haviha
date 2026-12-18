"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  DocumentIcon,
  UploadIcon,
} from "@/components/Icons";
import { StatusPill, type PillTone } from "@/components/ui/StatusPill";
import { SubpageHero } from "@/components/ui/SubpageHero";
import { DEMO_DOCUMENTS, DEMO_READINESS } from "@/lib/demo-data";
import type { CoreDocumentId, VerificationStatus } from "@/lib/types";

const STATUS_META: Record<
  VerificationStatus,
  { label: string; tone: PillTone; barClass: string }
> = {
  verified: {
    label: "Aligned (Demo)",
    tone: "emerald",
    barClass: "bg-[#15803d]",
  },
  mismatch: {
    label: "Mismatch Flagged",
    tone: "coral",
    barClass: "bg-[#d93829]",
  },
  missing: {
    label: "Missing File",
    tone: "amber",
    barClass: "bg-[#d97706]",
  },
  pending: {
    label: "Pending Check",
    tone: "neutral",
    barClass: "bg-[#8e9098]",
  },
};

export function DocumentsWorkspace() {
  const searchParams = useSearchParams();
  const paramDoc = searchParams.get("doc") as CoreDocumentId | null;
  const initialDoc =
    DEMO_DOCUMENTS.find((d) => d.id === paramDoc)?.id ?? "aadhaar";

  const [selectedId, setSelectedId] = useState<CoreDocumentId>(initialDoc);
  const [stagedFiles, setStagedFiles] = useState<
    Partial<Record<CoreDocumentId, { name: string; sizeKb: number }>>
  >({});

  const selectedDoc =
    DEMO_DOCUMENTS.find((d) => d.id === selectedId) ?? DEMO_DOCUMENTS[0];

  const verifiedCount = DEMO_DOCUMENTS.filter(
    (d) => d.status === "verified"
  ).length;
  const mismatchCount = DEMO_DOCUMENTS.filter(
    (d) => d.status === "mismatch"
  ).length;
  const missingCount = DEMO_DOCUMENTS.filter(
    (d) => d.status === "missing"
  ).length;

  const stagedFile = stagedFiles[selectedDoc.id];

  function handleLocalFileSelect(
    docId: CoreDocumentId,
    fileList: FileList | null
  ) {
    const file = fileList?.[0];
    if (!file) return;
    setStagedFiles((prev) => ({
      ...prev,
      [docId]: {
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
      },
    }));
  }

  return (
    <div className="pb-12">
      <SubpageHero
        eyebrow="AI Document Verification & Application Health Report"
        title="Documents & Health"
        description="Inspect the six core scholarship documents for field inconsistencies and missing uploads. Structured Gemini Vision extraction connects via FastAPI."
        rightSlot={
          <div className="rounded-[18px] bg-[#102b55]/35 lg:bg-white/15 backdrop-blur-md border border-white/20 px-5 py-3.5 text-white flex items-center gap-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/75">
                Document Health
              </p>
              <p className="mt-0.5 font-display text-[28px] font-medium tracking-tight tabular-nums leading-none">
                {DEMO_READINESS.score}
                <span className="text-white/55">.0 / 100</span>
              </p>
            </div>
            <Link
              href="/rescue"
              className="rounded-full bg-white text-[#111214] px-4 py-2 text-[12.5px] font-medium hover:bg-[#f4f5f7] transition-colors whitespace-nowrap"
            >
              Rescue Draft →
            </Link>
          </div>
        }
      />

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 space-y-5">
        {/* Overall Document Coverage Bar */}
        <section
          aria-label="Overall document health summary"
          className="ref-card p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-[22px] font-medium text-[#111214] tabular-nums">
                {verifiedCount}
                <span className="text-[#9a9ca3]">
                  /{DEMO_DOCUMENTS.length}
                </span>
              </span>
              <span className="text-[13px] text-[#52555d]">
                core documents aligned in synthetic demonstration checks
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#52555d]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#15803d]" />
                {verifiedCount} Aligned
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#d93829]" />
                {mismatchCount} Mismatch
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#d97706]" />
                {missingCount} Missing
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {DEMO_DOCUMENTS.map((doc) => {
              const meta = STATUS_META[doc.status];
              const isSelected = doc.id === selectedDoc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setSelectedId(doc.id)}
                  className={`text-left rounded-xl p-2 border transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#f4f5f7] border-[#111214]"
                      : "bg-white border-black/[0.06] hover:border-[#2563eb]"
                  }`}
                >
                  <div className={`h-1.5 w-full rounded-full ${meta.barClass}`} />
                  <p className="mt-1.5 text-[11.5px] font-medium text-[#111214] truncate">
                    {doc.shortName}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Master–Detail Verification Console */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Unified 6-Document Vault Ledger */}
          <aside
            aria-label="Supported document types"
            className="lg:col-span-5 ref-card overflow-hidden divide-y divide-black/[0.06]"
          >
            <div className="px-5 py-3.5 bg-[#fafbfc] flex items-center justify-between">
              <h2 className="font-display text-[15px] font-medium text-[#111214]">
                Six Core Documents
              </h2>
              <span className="text-[11.5px] text-[#8e9098]">
                Select row to inspect
              </span>
            </div>

            {DEMO_DOCUMENTS.map((doc) => {
              const meta = STATUS_META[doc.status];
              const isActive = doc.id === selectedDoc.id;

              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setSelectedId(doc.id)}
                  className={`w-full text-left px-5 py-4 flex items-center justify-between gap-3 transition-colors cursor-pointer border-l-[3px] ${
                    isActive
                      ? "bg-[#f6f9ff] border-l-[#2563eb]"
                      : "bg-white border-l-transparent hover:bg-[#fafbfc]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                        isActive
                          ? "bg-[#102b55] text-white border-[#102b55]"
                          : "bg-[#f4f5f7] text-[#52555d] border-black/[0.05]"
                      }`}
                    >
                      <DocumentIcon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium text-[#111214] truncate">
                        {doc.name}
                      </p>
                      <p className="text-[11.5px] text-[#8e9098] truncate">
                        {stagedFiles[doc.id]
                          ? `Staged locally: ${stagedFiles[doc.id]?.name}`
                          : doc.fileName ?? "No file attached"}
                      </p>
                    </div>
                  </div>
                  <StatusPill tone={meta.tone}>{meta.label}</StatusPill>
                </button>
              );
            })}
          </aside>

          {/* Right: Structured Field Inspection & Correction Panel */}
          <section className="lg:col-span-7 ref-card p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-black/[0.06]">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <StatusPill tone={STATUS_META[selectedDoc.status].tone}>
                    {STATUS_META[selectedDoc.status].label}
                  </StatusPill>
                  <span className="text-[11.5px] text-[#8e9098]">
                    Vault Slot · Synthetic Extraction Preview
                  </span>
                </div>
                <h2 className="font-display text-[22px] font-medium tracking-tight text-[#111214]">
                  {selectedDoc.name}
                </h2>
              </div>

              {/* Honest local file staging */}
              <label className="inline-flex items-center gap-2 rounded-full border border-black/[0.1] bg-[#f4f5f7] px-4 py-2 text-[12.5px] font-medium text-[#111214] hover:border-[#2563eb] hover:bg-white cursor-pointer transition-colors">
                <UploadIcon className="h-4 w-4 text-[#2563eb]" />
                <span>
                  {stagedFile ? "Replace Staged File" : "Upload Preview"}
                </span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="sr-only"
                  onChange={(e) =>
                    handleLocalFileSelect(selectedDoc.id, e.target.files)
                  }
                />
              </label>
            </div>

            {stagedFile ? (
              <div className="rounded-2xl bg-[#eff6ff] border border-[#dbeafe] p-3.5 text-[12.5px] text-[#102b55]">
                <p className="font-semibold">
                  File staged in browser: {stagedFile.name} ({stagedFile.sizeKb}{" "}
                  KB)
                </p>
                <p className="mt-0.5 text-[#2563eb]">
                  Gemini Vision extraction and Python validation rules have not
                  run yet—they will execute once the FastAPI upload endpoint is
                  connected.
                </p>
              </div>
            ) : null}

            {/* Rule Validation vs AI Explanation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#f4f5f7] border border-black/[0.05] p-4 space-y-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#52555d]">
                  Validation Rule Check (Demo)
                </p>
                <p className="text-[13px] text-[#111214] leading-relaxed">
                  {selectedDoc.deterministicCheck}
                </p>
              </div>

              <div className="rounded-2xl bg-[#eff6ff]/70 border border-[#dbeafe] p-4 space-y-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#102b55]">
                  HAVIHA Explanation (Demo)
                </p>
                <p className="text-[13px] text-[#111214] leading-relaxed">
                  {selectedDoc.aiExplanation}
                </p>
              </div>
            </div>

            {/* Extracted Fields Matrix */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[14px] font-semibold text-[#111214]">
                  Extracted Information &amp; Consistency Matrix
                </h3>
                <span className="text-[11.5px] text-[#8e9098]">
                  Synthetic Demo · Target: Gemini Vision → Python
                </span>
              </div>

              {selectedDoc.extractedFields.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-black/[0.15] bg-[#fafbfc] p-6 text-center space-y-1.5">
                  <p className="text-[13.5px] font-medium text-[#111214]">
                    No extracted fields—this document slot is empty.
                  </p>
                  <p className="text-[12.5px] text-[#52555d]">
                    {selectedDoc.recommendedAction}
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-black/[0.06] bg-white overflow-hidden divide-y divide-black/[0.05]">
                  {selectedDoc.extractedFields.map((field) => (
                    <div
                      key={field.label}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3"
                    >
                      <div>
                        <p className="text-[11.5px] text-[#8e9098]">
                          {field.label}
                        </p>
                        <p className="text-[13.5px] font-medium text-[#111214]">
                          {field.value}
                        </p>
                      </div>
                      <div>
                        {field.matchesReference ? (
                          <StatusPill tone="emerald">
                            <CheckCircleIcon className="h-3.5 w-3.5" />
                            Consistent (Demo)
                          </StatusPill>
                        ) : (
                          <StatusPill tone="coral">
                            <AlertTriangleIcon className="h-3.5 w-3.5" />
                            {field.note ?? "Mismatch"}
                          </StatusPill>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Correction Guidance Strip */}
            <div className="rounded-2xl bg-[#0e0f12] text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#93c5fd]">
                  Correction Guidance
                </p>
                <p className="text-[13px] text-white/90 mt-0.5 leading-snug">
                  {selectedDoc.recommendedAction}
                </p>
              </div>
              {selectedDoc.status === "mismatch" ||
              selectedDoc.status === "missing" ? (
                <Link
                  href="/rescue"
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white text-[#111214] px-4 py-2 text-[12px] font-semibold hover:bg-[#eff6ff] transition-colors"
                >
                  Prepare Clarification
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </Link>
              ) : null}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
