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
import { SectionHeader } from "@/components/ui/SectionHeader";
import { StatusPill, type PillTone } from "@/components/ui/StatusPill";
import { DEMO_DOCUMENTS, DEMO_READINESS } from "@/lib/demo-data";
import type { CoreDocumentId, VerificationStatus } from "@/lib/types";

const STATUS_META: Record<VerificationStatus, { label: string; tone: PillTone }> = {
  verified: { label: "Aligned (Demo)", tone: "emerald" },
  mismatch: { label: "Mismatch Flagged", tone: "coral" },
  missing: { label: "Missing File", tone: "amber" },
  pending: { label: "Pending Check", tone: "neutral" },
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
  const issueCount = DEMO_DOCUMENTS.filter(
    (d) => d.status === "mismatch" || d.status === "missing"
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
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-8 space-y-7">
      <SectionHeader
        eyebrow="AI Document Verification & Application Health Report"
        title="Documents & Health"
        description="Inspect the 6 core scholarship documents for field inconsistencies and missing files. Live Gemini Vision extraction and Python validation rules will run via FastAPI."
        rightSlot={
          <StatusPill tone="amber">
            Synthetic Extraction Preview · FastAPI Pending
          </StatusPill>
        }
      />

      {/* Application Health Report Summary Strip */}
      <section className="editorial-card p-5 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-4 flex items-center gap-4">
            <div className="rounded-2xl bg-[#fdf1ec] border border-[#f4d2c3] px-4 py-3 text-center shrink-0">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#983214]">
                Health Score
              </p>
              <p className="text-[28px] font-semibold text-[#121316] tabular-nums leading-tight">
                {DEMO_READINESS.score}
                <span className="text-[14px] text-[#8b8d93]">/100</span>
              </p>
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-[#121316]">
                Application Health Report
              </h2>
              <p className="text-[12.5px] text-[#5c5e64] mt-0.5 leading-relaxed">
                {verifiedCount} of 6 core documents aligned · {issueCount}{" "}
                blockers flagged in demo checks.
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-2">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-[#121316]">
                Required Document Coverage (Demo)
              </span>
              <span className="tabular-nums text-[#5c5e64]">
                {verifiedCount} aligned · 1 mismatch · 1 missing
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {DEMO_DOCUMENTS.map((doc) => {
                const color =
                  doc.status === "verified"
                    ? "bg-[#15803d]"
                    : doc.status === "mismatch"
                      ? "bg-[#b91c1c]"
                      : "bg-[#d97706]";
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setSelectedId(doc.id)}
                    title={doc.name}
                    className={`h-2.5 rounded-full ${color} cursor-pointer transition-opacity hover:opacity-80`}
                  />
                );
              })}
            </div>
            <p className="text-[11.5px] text-[#66686e]">
              Click any segment or document card below to inspect deterministic
              field checks vs. HAVIHA guidance.
            </p>
          </div>

          <div className="lg:col-span-3 flex lg:justify-end">
            <Link
              href="/rescue"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#121316] text-white px-4 py-2 text-[12.5px] font-medium hover:bg-[#c84b20] transition-colors"
            >
              Draft Rescue Clarification
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Split Inspector: 6 Core Documents Rail + Field-by-Field Verification */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Rail: 6 Core Documents */}
        <aside className="lg:col-span-5 space-y-2.5">
          {DEMO_DOCUMENTS.map((doc) => {
            const meta = STATUS_META[doc.status];
            const isActive = doc.id === selectedDoc.id;

            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => setSelectedId(doc.id)}
                className={`w-full text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                  isActive
                    ? "bg-white border-[#121316] shadow-sm"
                    : "bg-white/80 border-[#e6e4de] hover:border-[#c84b20]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-xl border ${
                        isActive
                          ? "bg-[#121316] text-white border-[#121316]"
                          : "bg-[#f6f6f4] text-[#5c5e64] border-[#e6e4de]"
                      }`}
                    >
                      <DocumentIcon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[14px] font-semibold text-[#121316]">
                        {doc.name}
                      </p>
                      <p className="text-[11.5px] text-[#66686e]">
                        {stagedFiles[doc.id]
                          ? `Staged locally: ${stagedFiles[doc.id]?.name}`
                          : doc.fileName ?? "No file attached"}
                      </p>
                    </div>
                  </div>
                  <StatusPill tone={meta.tone}>{meta.label}</StatusPill>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Right Detail Panel */}
        <section className="lg:col-span-7 editorial-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#f0efeb] pb-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <StatusPill tone={STATUS_META[selectedDoc.status].tone}>
                  {STATUS_META[selectedDoc.status].label}
                </StatusPill>
                <span className="text-[11.5px] text-[#66686e]">
                  Core Vault Slot
                </span>
              </div>
              <h2 className="text-[20px] font-semibold text-[#121316]">
                {selectedDoc.name}
              </h2>
            </div>

            {/* Honest local file staging control */}
            <label className="inline-flex items-center gap-2 rounded-full border border-[#d5d2ca] bg-[#f6f6f4] px-3.5 py-2 text-[12.5px] font-medium text-[#121316] hover:border-[#121316] cursor-pointer transition-colors">
              <UploadIcon className="h-4 w-4 text-[#c84b20]" />
              <span>{stagedFile ? "Change Local File" : "Select File Preview"}</span>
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
            <div className="rounded-2xl bg-[#eff4ff] border border-[#dbeafe] p-3.5 text-[12.5px] text-[#1e3a8a]">
              <p className="font-semibold">
                File staged in browser: {stagedFile.name} ({stagedFile.sizeKb}{" "}
                KB)
              </p>
              <p className="mt-0.5 text-[#1d4ed8]">
                Gemini Vision structured extraction and Python rule validation
                have not run yet—they will execute automatically once the
                FastAPI upload endpoint is connected.
              </p>
            </div>
          ) : null}

          {/* Deterministic Check vs AI Explanation */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#f6f6f4] border border-[#e6e4de] p-4 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5c5e64]">
                Validation Rule Output (Demo)
              </p>
              <p className="text-[13px] text-[#121316] leading-relaxed">
                {selectedDoc.deterministicCheck}
              </p>
            </div>

            <div className="rounded-2xl bg-[#fdf1ec]/70 border border-[#f4d2c3] p-4 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#983214]">
                HAVIHA Explanation (Demo)
              </p>
              <p className="text-[13px] text-[#121316] leading-relaxed">
                {selectedDoc.aiExplanation}
              </p>
            </div>
          </div>

          {/* Extracted Fields Matrix */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-[#121316]">
                Structured Extraction &amp; Cross-Check Matrix (Synthetic Demo)
              </h3>
              <span className="text-[11.5px] text-[#66686e]">
                Target: Gemini Vision → Python Rules
              </span>
            </div>

            {selectedDoc.extractedFields.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#d5d2ca] bg-[#faf9f7] p-6 text-center space-y-2">
                <p className="text-[13.5px] font-medium text-[#121316]">
                  No extracted fields available because this document slot is empty.
                </p>
                <p className="text-[12.5px] text-[#5c5e64]">
                  {selectedDoc.recommendedAction}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#f0efeb] rounded-2xl border border-[#e6e4de] bg-white overflow-hidden">
                {selectedDoc.extractedFields.map((field) => (
                  <div
                    key={field.label}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3"
                  >
                    <div>
                      <p className="text-[11.5px] font-medium text-[#66686e]">
                        {field.label}
                      </p>
                      <p className="text-[13.5px] font-semibold text-[#121316]">
                        {field.value}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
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

          {/* Recommended Next Step */}
          <div className="rounded-2xl bg-[#121316] text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#f29f67]">
                Required Next Step
              </p>
              <p className="text-[13px] text-white/90 mt-0.5">
                {selectedDoc.recommendedAction}
              </p>
            </div>
            {selectedDoc.status === "mismatch" || selectedDoc.status === "missing" ? (
              <Link
                href="/rescue"
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white text-[#121316] px-4 py-1.5 text-[12px] font-semibold hover:bg-[#fdf1ec]"
              >
                Prepare Clarification
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
