"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  ArrowRightIcon,
  DocumentIcon,
  UploadIcon,
} from "@/components/Icons";
import { SubpageHero } from "@/components/ui/SubpageHero";
import { DEMO_DOCUMENTS, DEMO_READINESS } from "@/lib/demo-data";
import type { CoreDocumentId, VerificationStatus } from "@/lib/types";

const STATUS_BAR_CLASS: Record<VerificationStatus, string> = {
  verified: "bg-[#2563eb]",
  mismatch: "bg-[#c8372d]",
  missing: "bg-[#c8372d]/55",
  pending: "bg-[#d1d5db]",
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
  const blockerCount = DEMO_DOCUMENTS.filter(
    (d) => d.status === "mismatch" || d.status === "missing"
  ).length;

  const stagedFile = stagedFiles[selectedDoc.id];
  const isSelectedBlocker =
    selectedDoc.status === "mismatch" || selectedDoc.status === "missing";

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
    <div className="pb-14">
      <SubpageHero
        eyebrow="Document Verification & Health"
        title="Documents & Health"
        description="Inspect your six core scholarship documents for field mismatches and missing files."
        rightSlot={
          <div className="rounded-[20px] bg-[#102b55]/35 lg:bg-white/15 backdrop-blur-md border border-white/20 px-6 py-4 text-white flex items-center gap-5">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/70">
                Document Health
              </p>
              <p className="mt-1 font-display text-[30px] font-medium tracking-[-0.025em] tabular-nums leading-none">
                {DEMO_READINESS.score}
                <span className="text-[20px] text-white/50">/100</span>
              </p>
            </div>
            <Link
              href="/rescue"
              className="rounded-full bg-white text-[#111214] px-4 py-2 text-[12.5px] font-medium hover:bg-[#f4f5f7] transition-colors whitespace-nowrap"
            >
              Open Rescue →
            </Link>
          </div>
        }
      />

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Clean Coverage Bar */}
        <section
          aria-label="Overall document health summary"
          className="ref-card p-6 space-y-3.5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-[26px] font-medium text-[#111214] tabular-nums">
                {verifiedCount}
                <span className="text-[#9a9ca3]">
                  /{DEMO_DOCUMENTS.length}
                </span>
              </span>
              <span className="text-[13.5px] text-[#52555d]">
                core documents aligned
              </span>
            </div>

            <div className="flex items-center gap-5 text-[12.5px] text-[#52555d]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#2563eb]" />
                {verifiedCount} aligned
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#c8372d] font-medium">
                <span className="h-2 w-2 rounded-full bg-[#c8372d]" />
                {blockerCount} need attention
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-2">
            {DEMO_DOCUMENTS.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => setSelectedId(doc.id)}
                title={doc.name}
                aria-label={`Select ${doc.name}`}
                className={`h-2 rounded-full transition-opacity cursor-pointer hover:opacity-80 ${
                  STATUS_BAR_CLASS[doc.status]
                } ${
                  doc.id === selectedDoc.id
                    ? "ring-2 ring-[#111214] ring-offset-2"
                    : ""
                }`}
              />
            ))}
          </div>
        </section>

        {/* Master–Detail Verification Console */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Unified 6-Document Vault List (circular soft icons, zero red badge spam) */}
          <aside
            aria-label="Supported document types"
            className="lg:col-span-5 ref-card p-4 sm:p-5 space-y-1.5"
          >
            <div className="px-2 pb-2.5 flex items-center justify-between">
              <h2 className="font-text text-[15px] font-normal text-[#26282e]">
                Core Documents
              </h2>
              <span className="text-[12px] text-[#8e9098]">
                {DEMO_DOCUMENTS.length} slots
              </span>
            </div>

            {DEMO_DOCUMENTS.map((doc) => {
              const isActive = doc.id === selectedDoc.id;
              const isBlocker =
                doc.status === "mismatch" || doc.status === "missing";

              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setSelectedId(doc.id)}
                  className={`w-full text-left rounded-[18px] px-3.5 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[#f4f6fa]"
                      : "bg-white hover:bg-[#f8f9fb]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                        isActive
                          ? "bg-[#102b55] text-white"
                          : "bg-[#f2f3f5] text-[#52555d]"
                      }`}
                    >
                      <DocumentIcon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-[#111214] truncate">
                        {doc.name}
                      </p>
                      <p className="text-[12px] text-[#8e9098] truncate mt-0.5">
                        {stagedFiles[doc.id]
                          ? `Staged: ${stagedFiles[doc.id]?.name}`
                          : doc.fileName ?? "No file attached"}
                      </p>
                    </div>
                  </div>

                  {/* Subtle dot + clean text instead of harsh red pills */}
                  {isBlocker ? (
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#c8372d] shrink-0">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#c8372d]" />
                      {doc.status === "mismatch" ? "Review" : "Missing"}
                    </span>
                  ) : (
                    <span className="text-[12px] text-[#8e9098] shrink-0">
                      Aligned
                    </span>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Right: Structured Field Inspection & Correction Panel */}
          <section className="lg:col-span-7 ref-card p-6 sm:p-7 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-black/[0.045]">
              <div>
                <p
                  className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${
                    isSelectedBlocker ? "text-[#c8372d]" : "text-[#2563eb]"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSelectedBlocker ? "bg-[#c8372d]" : "bg-[#2563eb]"
                    }`}
                  />
                  {selectedDoc.status === "mismatch"
                    ? "Name mismatch flagged"
                    : selectedDoc.status === "missing"
                      ? "Document not uploaded"
                      : "Fields aligned"}
                </p>
                <h2 className="mt-1 font-display text-[24px] font-medium tracking-[-0.02em] text-[#111214]">
                  {selectedDoc.name}
                </h2>
              </div>

              <label className="inline-flex items-center gap-2 rounded-full bg-[#f4f5f7] px-4 py-2 text-[12.5px] font-medium text-[#111214] hover:bg-[#e8eaef] cursor-pointer transition-colors">
                <UploadIcon className="h-4 w-4 text-[#2563eb]" />
                <span>
                  {stagedFile ? "Replace File" : "Upload Document"}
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
              <div className="pb-5 border-b border-black/[0.045] text-[13px]">
                <p className="font-medium text-[#102b55]">
                  Staged locally: {stagedFile.name} ({stagedFile.sizeKb} KB)
                </p>
                <p className="text-[12.5px] text-[#8e9098] mt-0.5">
                  Preview staged in browser. Automated extraction runs once the
                  backend service is connected.
                </p>
              </div>
            ) : null}

            {/* Clean two-column Findings & Guidance */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1.5">
                <p className="text-[12px] font-medium text-[#8e9098]">
                  Verification Check
                </p>
                <p className="text-[13.5px] text-[#111214] leading-relaxed">
                  {selectedDoc.deterministicCheck}
                </p>
              </div>

              <div className="space-y-1.5 md:border-l md:border-black/[0.05] md:pl-6">
                <p className="text-[12px] font-medium text-[#8e9098]">
                  Guidance
                </p>
                <p className="text-[13.5px] text-[#52555d] leading-relaxed">
                  {selectedDoc.aiExplanation}
                </p>
              </div>
            </div>

            {/* Extracted Fields Table (plain text status, zero pill stickers) */}
            <div className="space-y-2 pt-2 border-t border-black/[0.045]">
              <h3 className="text-[14px] font-medium text-[#111214] pt-2">
                Extracted Information
              </h3>

              {selectedDoc.extractedFields.length === 0 ? (
                <div className="rounded-2xl bg-[#f8f9fb] py-8 px-5 text-center space-y-1.5">
                  <p className="text-[14px] font-medium text-[#111214]">
                    No fields available yet
                  </p>
                  <p className="text-[13px] text-[#8e9098]">
                    {selectedDoc.recommendedAction}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-black/[0.045]">
                  {selectedDoc.extractedFields.map((field) => (
                    <div
                      key={field.label}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3.5"
                    >
                      <div>
                        <p className="text-[12px] text-[#8e9098]">
                          {field.label}
                        </p>
                        <p className="text-[14px] font-medium text-[#111214] mt-0.5">
                          {field.value}
                        </p>
                      </div>
                      <span
                        className={`text-[12.5px] font-medium ${
                          field.matchesReference
                            ? "text-[#8e9098]"
                            : "text-[#c8372d]"
                        }`}
                      >
                        {field.matchesReference
                          ? "Matches baseline"
                          : field.note ?? "Differs from baseline"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recommended Next Step */}
            <div className="pt-4 border-t border-black/[0.045] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-[12px] font-medium text-[#8e9098]">
                  Recommended Next Step
                </p>
                <p className="text-[13.5px] text-[#111214] mt-0.5 leading-relaxed">
                  {selectedDoc.recommendedAction}
                </p>
              </div>
              {isSelectedBlocker ? (
                <Link
                  href="/rescue"
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#111214] text-white px-5 py-2.5 text-[12.5px] font-medium hover:bg-[#2563eb] transition-colors"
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
