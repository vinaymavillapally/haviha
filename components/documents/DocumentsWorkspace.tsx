"use client";

import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import {
  ArrowRightIcon,
  CaretDownIcon,
  DocumentIcon,
  MoreIcon,
  UploadCloudIcon,
  UploadIcon,
} from "@/components/Icons";
import { Button, ButtonLink } from "@/components/ui/Button";
import { DetailDrawer } from "@/components/ui/DetailDrawer";
import { MintArcCard } from "@/components/ui/MintArcCard";
import { FadeInSection, HAVIHA_EASE } from "@/components/ui/MotionPrimitives";
import {
  StatusBadge,
  StatusIndicator,
  type SemanticStatus,
} from "@/components/ui/StatusPill";
import { DEMO_DOCUMENTS } from "@/lib/demo-data";
import type {
  CoreDocumentId,
  DocumentCheckRecord,
  VerificationStatus,
} from "@/lib/types";

function mapDocStatus(status: VerificationStatus): {
  semantic: SemanticStatus;
  label: string;
} {
  if (status === "verified") return { semantic: "success", label: "Verified" };
  if (status === "mismatch") {
    return { semantic: "warning", label: "Mismatch to fix" };
  }
  if (status === "missing") return { semantic: "warning", label: "Missing" };
  return { semantic: "neutral", label: "Pending" };
}

export function DocumentsWorkspace() {
  const searchParams = useSearchParams();
  const prefersReduced = useReducedMotion();
  const paramDoc = searchParams.get("doc") as CoreDocumentId | null;
  const initialDoc =
    DEMO_DOCUMENTS.find((d) => d.id === paramDoc)?.id ?? "aadhaar";

  const [expandedId, setExpandedId] = useState<CoreDocumentId | null>(
    initialDoc
  );
  const [mobileSheetDoc, setMobileSheetDoc] =
    useState<DocumentCheckRecord | null>(null);
  const [stagedFiles, setStagedFiles] = useState<
    Partial<Record<CoreDocumentId, { name: string; sizeKb: number }>>
  >({});
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const targetDocId: CoreDocumentId = expandedId ?? "fee_receipt";
  const targetDoc =
    DEMO_DOCUMENTS.find((d) => d.id === targetDocId) ?? DEMO_DOCUMENTS[0];

  const verifiedCount = DEMO_DOCUMENTS.filter(
    (d) => d.status === "verified"
  ).length;
  const mismatchCount = DEMO_DOCUMENTS.filter(
    (d) => d.status === "mismatch"
  ).length;
  const missingCount = DEMO_DOCUMENTS.filter(
    (d) => d.status === "missing"
  ).length;

  function stageFile(docId: CoreDocumentId, fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setStagedFiles((prev) => ({
      ...prev,
      [docId]: {
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
      },
    }));
    setExpandedId(docId);
  }

  function renderDetailBody(doc: DocumentCheckRecord) {
    const mapped = mapDocStatus(doc.status);
    const staged = stagedFiles[doc.id];
    const isBlocker = doc.status === "mismatch" || doc.status === "missing";

    return (
      <div className="space-y-4">
        {staged ? (
          <div className="rounded-[14px] bg-[#E3EEFF] px-4 py-3 text-[13px]/[18px] text-[#1D55B8]">
            <p className="font-medium">
              Staged locally in browser: {staged.name} ({staged.sizeKb} KB)
            </p>
            <p className="mt-0.5">
              Frontend staging preview only—automated document verification is
              not yet connected.
            </p>
          </div>
        ) : null}

        {/* Label / Value Verification Findings */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <p className="text-[13px]/[18px] font-medium text-[#111111]">
              Verification Check (Demo)
            </p>
            <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
              {doc.deterministicCheck}
            </p>
          </div>
          <div>
            <p className="text-[13px]/[18px] font-medium text-[#111111]">
              Guidance (Demo)
            </p>
            <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
              {doc.aiExplanation}
            </p>
          </div>
        </div>

        {/* Extracted Fields Matrix */}
        <div className="pt-3 border-t border-[#ECEEEC] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px]/[18px] font-medium text-[#111111]">
              Extracted Information (Synthetic Demo)
            </p>
            <StatusBadge
              status={mapped.semantic}
              label={mapped.label}
              size="sm"
            />
          </div>

          {doc.extractedFields.length === 0 ? (
            <p className="text-[13px]/[18px] text-[#6B716E] py-2">
              No extracted fields available because this slot has no uploaded
              file yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {doc.extractedFields.map((field) => (
                <div
                  key={field.label}
                  className="rounded-[14px] bg-white border border-[#ECEEEC] px-3.5 py-2.5"
                >
                  <p className="text-[12px]/[16px] text-[#6B716E]">
                    {field.label}
                  </p>
                  <p className="text-[14px]/[20px] font-medium text-[#111111] mt-0.5">
                    {field.value}
                  </p>
                  <div className="mt-1.5">
                    <StatusIndicator
                      status={field.matchesReference ? "success" : "warning"}
                      label={
                        field.matchesReference
                          ? "Consistent"
                          : field.note ?? "Mismatch to fix"
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recommended Action Footer */}
        <div className="pt-3 border-t border-[#ECEEEC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[12px]/[16px] font-medium text-[#6B716E]">
              Recommended Next Step
            </p>
            <p className="text-[14px]/[22px] text-[#111111] mt-0.5">
              {doc.recommendedAction}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="inline-flex h-10 items-center gap-2 rounded-full bg-white border border-[#ECEEEC] px-4 text-[13px]/[18px] font-medium text-[#111111] shadow-[0_1px_3px_rgba(17,17,17,0.08)] hover:bg-[#F5F5F5] cursor-pointer">
              <UploadIcon size={16} />
              <span>{staged ? "Replace File" : "Stage File"}</span>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="sr-only"
                onChange={(e) => stageFile(doc.id, e.target.files)}
              />
            </label>
            {isBlocker ? (
              <ButtonLink href="/rescue" variant="primary">
                Prepare Clarification
                <ArrowRightIcon size={16} />
              </ButtonLink>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Page Header (Section 3 & Section 7) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <h1 className="text-[24px]/[32px] sm:text-[28px]/[36px] font-medium tracking-[-0.01em] text-[#111111]">
            Documents &amp; Health
          </h1>
          <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
            Inspect the six core scholarship documents for field mismatches and
            missing files.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          onClick={() => fileInputRef.current?.click()}
          className="w-full sm:w-auto shrink-0"
        >
          <UploadIcon size={18} />
          Upload Document
        </Button>
      </div>

      {/* Row 1: Dropzone Card (Section 7) */}
      <section
        aria-label="Document upload preview dropzone"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          stageFile(targetDoc.id, e.dataTransfer.files);
        }}
        className={`min-h-[140px] sm:min-h-[160px] rounded-[20px] border-[1.5px] border-dashed p-4 sm:p-6 flex flex-col items-center justify-center text-center gap-2.5 transition-all duration-200 ${
          isDragOver
            ? "border-[#5EEA8F] bg-[#E3FAEA] scale-[1.008]"
            : "border-[#DADEDB] bg-white"
        }`}
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111]">
          <UploadCloudIcon size={20} />
        </span>

        <p className="hidden sm:block text-[15px]/[24px] font-medium text-[#111111]">
          Drop a file to preview locally for{" "}
          <span className="underline decoration-[#5EEA8F] decoration-2 underline-offset-4">
            {targetDoc.name}
          </span>
        </p>

        <p className="text-[13px]/[18px] text-[#6B716E]">
          PDF, JPG, or PNG · Local browser staging preview only (AI extraction
          pending backend)
        </p>

        <div className="pt-1 w-full sm:w-auto">
          <Button
            type="button"
            variant="secondary"
            onClick={() => fileInputRef.current?.click()}
            className="w-full sm:w-auto"
          >
            Browse for {targetDoc.shortName}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            className="sr-only"
            onChange={(e) => stageFile(targetDoc.id, e.target.files)}
          />
        </div>
      </section>

      {/* Row 2: Documents Table (8 cols) + Verification Summary Arc (4 cols) */}
      <FadeInSection delay={0.05}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section
          aria-label="Core documents verification list"
          className="lg:col-span-8 finvero-card p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 min-h-[44px]">
            <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
              Six Core Documents
            </h2>
            <span className="text-[12px]/[16px] text-[#6B716E]">
              Click a row to inspect extracted fields
            </span>
          </div>

          {/* Desktop & Tablet Expandable Table (>= 768px; Slot/Fields collapse below lg) */}
          <div className="hidden md:block">
            <div className="h-11 rounded-[14px] bg-[#F5F5F5] px-4 grid grid-cols-[minmax(0,1fr)_140px_48px] lg:grid-cols-[minmax(0,1fr)_110px_138px_70px_48px] items-center text-[13px]/[18px] font-medium text-[#6B716E]">
              <span>Document</span>
              <span className="hidden lg:block">Slot</span>
              <span>Status</span>
              <span className="hidden lg:block text-right">Fields</span>
              <span className="sr-only">Expand</span>
            </div>

            <div className="mt-1 space-y-1">
              {DEMO_DOCUMENTS.map((doc) => {
                const mapped = mapDocStatus(doc.status);
                const isExpanded = expandedId === doc.id;
                const staged = stagedFiles[doc.id];

                return (
                  <div key={doc.id} className="rounded-[14px] transition-colors">
                    <div
                      onClick={() =>
                        setExpandedId(isExpanded ? null : doc.id)
                      }
                      className={`min-h-[56px] px-4 py-2 grid grid-cols-[minmax(0,1fr)_140px_48px] lg:grid-cols-[minmax(0,1fr)_110px_138px_70px_48px] items-center rounded-[14px] cursor-pointer transition-colors ${
                        isExpanded ? "bg-[#F9FAF9]" : "hover:bg-[#F9FAF9]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 pr-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111]">
                          <DocumentIcon size={16} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[14px]/[20px] font-medium text-[#111111] truncate">
                            {doc.name}
                          </p>
                          <p className="text-[12px]/[16px] text-[#6B716E] truncate">
                            {staged
                              ? `Staged: ${staged.name}`
                              : doc.fileName ?? "No file attached"}
                          </p>
                        </div>
                      </div>

                      <div className="hidden lg:block">
                        <span className="inline-flex h-8 items-center rounded-full bg-[#F3F4F3] px-3 text-[12px]/[16px] font-medium text-[#111111]">
                          {doc.shortName}
                        </span>
                      </div>

                      <div>
                        <StatusIndicator
                          status={mapped.semantic}
                          label={mapped.label}
                        />
                      </div>

                      <div className="hidden lg:block text-right text-[13px]/[18px] text-[#6B716E] tabular-nums">
                        {doc.extractedFields.length}
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedId(isExpanded ? null : doc.id);
                          }}
                          aria-expanded={isExpanded}
                          aria-label={`Toggle details for ${doc.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111] hover:bg-[#ECEEEC] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111]"
                        >
                          <CaretDownIcon
                            size={16}
                            className={`transition-transform duration-200 ${
                              isExpanded ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Inline Row Expansion (Section 7) */}
                    <AnimatePresence initial={false}>
                      {isExpanded ? (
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
                          <div className="mx-2 mt-2 mb-3 rounded-[14px] bg-[#F5F5F5] p-4">
                            {renderDetailBody(doc)}
                          </div>
                        </m.div>
                      ) : null}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile List Cards (< 768px) */}
          <div className="md:hidden space-y-2">
            {DEMO_DOCUMENTS.map((doc) => {
              const mapped = mapDocStatus(doc.status);
              const staged = stagedFiles[doc.id];

              return (
                <div
                  key={doc.id}
                  onClick={() => setMobileSheetDoc(doc)}
                  className="rounded-[14px] bg-[#F5F5F5] px-4 py-3.5 flex items-center justify-between gap-2 min-h-[56px] cursor-pointer active:bg-[#ECEEEC]"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[14px]/[20px] font-medium text-[#111111] truncate">
                        {doc.name}
                      </p>
                      <StatusIndicator
                        status={mapped.semantic}
                        label={mapped.label}
                        className="shrink-0"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-7 items-center rounded-full bg-white px-3 text-[12px]/[16px] font-medium text-[#111111]">
                        {doc.shortName}
                      </span>
                      <span className="text-[12px]/[16px] text-[#6B716E] truncate">
                        {staged ? staged.name : doc.fileName ?? "No file"}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMobileSheetDoc(doc);
                    }}
                    aria-label={`Open actions for ${doc.name}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#111111]"
                  >
                    <MoreIcon size={18} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Verification Summary Mint Arc Card (4 cols, Section 7) */}
        <div className="lg:col-span-4">
          <MintArcCard
            title="Verification Summary"
            centerCaption="Core Docs"
            centerValue={`${verifiedCount} / ${DEMO_DOCUMENTS.length}`}
            segments={[
              { label: "Verified", value: verifiedCount, opacity: 1 },
              { label: "Mismatch", value: mismatchCount, opacity: 0.55 },
              { label: "Missing", value: missingCount, opacity: 0.28 },
            ]}
          />
        </div>
      </div>
      </FadeInSection>

      {/* Mobile Bottom Sheet Detail Drawer */}
      <DetailDrawer
        open={Boolean(mobileSheetDoc)}
        onClose={() => setMobileSheetDoc(null)}
        title={mobileSheetDoc?.name ?? "Document Details"}
      >
        {mobileSheetDoc ? renderDetailBody(mobileSheetDoc) : null}
      </DetailDrawer>
    </div>
  );
}
