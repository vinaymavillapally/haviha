"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import {
  ArrowRightIcon,
  CaretDownIcon,
  DocumentIcon,
  MoreIcon,
  ResetIcon,
  UploadCloudIcon,
  UploadIcon,
  WarningStatusIcon,
} from "@/components/Icons";
import { useStudentSession } from "@/components/providers/StudentSessionProvider";
import { Button, ButtonLink } from "@/components/ui/Button";
import { DetailDrawer } from "@/components/ui/DetailDrawer";
import { MintArcCard } from "@/components/ui/MintArcCard";
import { FadeInSection, HAVIHA_EASE } from "@/components/ui/MotionPrimitives";
import {
  StatusBadge,
  StatusIndicator,
  type SemanticStatus,
} from "@/components/ui/StatusPill";
import {
  deleteDocument,
  getDocument,
  getErrorMessage,
  uploadDocument,
  verifyDocument,
} from "@/lib/api/client";
import {
  BACKEND_DOCUMENT_TYPES,
  type BackendDocumentStatus,
  type BackendDocumentType,
  type DocumentRead,
  type DocumentSlotHealth,
  type ExtractedFieldValue,
} from "@/lib/api/types";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["pdf", "jpg", "jpeg", "png"]);
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
]);

const DOC_SLUG_TO_TYPE: Record<string, BackendDocumentType> = {
  aadhaar: "Aadhaar",
  income_certificate: "Income certificate",
  caste_certificate: "Caste certificate",
  ssc_memo: "SSC memo",
  bank_passbook: "Bank passbook",
  fee_receipt: "Fee receipt",
};

const DOC_SHORT_NAMES: Record<BackendDocumentType, string> = {
  Aadhaar: "Aadhaar",
  "Income certificate": "Income",
  "Caste certificate": "Caste",
  "SSC memo": "SSC",
  "Bank passbook": "Bank",
  "Fee receipt": "Fee",
};

function mapBackendDocStatus(status: BackendDocumentStatus): {
  semantic: SemanticStatus;
  label: string;
} {
  if (status === "Verified") return { semantic: "success", label: "Verified" };
  if (status === "Mismatch") return { semantic: "danger", label: "Mismatch" };
  if (status === "Pending") return { semantic: "info", label: "Pending" };
  if (status === "Missing") return { semantic: "warning", label: "Missing" };
  if (status === "Missing information" || status === "Needs action") {
    return { semantic: "warning", label: status };
  }
  return { semantic: "warning", label: "Needs review" };
}

function formatFieldLabel(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function isExtractedField(val: unknown): val is ExtractedFieldValue {
  return (
    Boolean(val) &&
    typeof val === "object" &&
    "value" in (val as Record<string, unknown>) &&
    "confidence" in (val as Record<string, unknown>)
  );
}

export function DocumentsWorkspace() {
  const searchParams = useSearchParams();
  const prefersReduced = useReducedMotion();
  const {
    studentId,
    healthReport,
    documents,
    initializing,
    dataLoading,
    refreshWorkspaceData,
  } = useStudentSession();

  const paramDoc = searchParams.get("doc") ?? "";
  const initialDoc: BackendDocumentType =
    DOC_SLUG_TO_TYPE[paramDoc] ?? "Aadhaar";

  const [expandedType, setExpandedType] = useState<BackendDocumentType | null>(
    initialDoc
  );
  const [mobileSheetType, setMobileSheetType] =
    useState<BackendDocumentType | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  const [uploadingType, setUploadingType] =
    useState<BackendDocumentType | null>(null);
  const [verifyingDocId, setVerifyingDocId] = useState<number | null>(null);
  const [deletingDocId, setDeletingDocId] = useState<number | null>(null);
  const [inspectedDocs, setInspectedDocs] = useState<
    Record<number, DocumentRead>
  >({});

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const targetType: BackendDocumentType = expandedType ?? "Aadhaar";

  // Pick latest DocumentRead record per DocumentType cleanly
  const latestDocByType = useMemo(() => {
    const map = new Map<BackendDocumentType, DocumentRead>();
    const sorted = [...documents].sort((a, b) => {
      const ta = new Date(a.uploaded_at).getTime();
      const tb = new Date(b.uploaded_at).getTime();
      if (tb !== ta) return tb - ta;
      return b.id - a.id;
    });
    for (const doc of sorted) {
      if (!map.has(doc.document_type) && doc.verification_status !== "Missing") {
        map.set(doc.document_type, inspectedDocs[doc.id] ?? doc);
      }
    }
    return map;
  }, [documents, inspectedDocs]);

  const slots = useMemo<DocumentSlotHealth[]>(() => {
    if (healthReport?.document_summary.documents) {
      return healthReport.document_summary.documents;
    }
    return BACKEND_DOCUMENT_TYPES.map((dt) => {
      const doc = latestDocByType.get(dt);
      return {
        document_type: dt,
        requirement_status: "unknown",
        uploaded: Boolean(doc),
        document_id: doc?.id ?? null,
        file_name: doc?.file_name ?? null,
        verification_status: doc?.verification_status ?? "Missing",
        summary: doc?.verification_notes ?? null,
        uploaded_at: doc?.uploaded_at ?? null,
        verified_at: doc?.verified_at ?? null,
      };
    });
  }, [healthReport, latestDocByType]);

  // Refresh single document detail when expanding an uploaded row
  useEffect(() => {
    const activeType = mobileSheetType ?? expandedType;
    if (!activeType) return;
    const doc = latestDocByType.get(activeType);
    if (!doc || inspectedDocs[doc.id]) return;

    let cancelled = false;
    void getDocument(doc.id)
      .then((fresh) => {
        if (!cancelled) {
          setInspectedDocs((prev) => ({ ...prev, [fresh.id]: fresh }));
        }
      })
      .catch(() => {
        // Non-fatal; table already holds list metadata
      });
    return () => {
      cancelled = true;
    };
  }, [expandedType, mobileSheetType, latestDocByType, inspectedDocs]);

  const verifiedCount =
    healthReport?.document_summary.verified_documents.length ?? 0;
  const mismatchCount =
    healthReport?.document_summary.mismatch_documents.length ?? 0;
  const pendingOrReviewCount =
    (healthReport?.document_summary.pending_documents.length ?? 0) +
    (healthReport?.document_summary.review_required_documents.length ?? 0);
  const missingCount =
    healthReport?.document_summary.missing_documents.length ?? 0;
  const applicableTotal =
    healthReport?.document_summary.applicable_core_types ?? 6;

  async function handleFileSelected(
    docType: BackendDocumentType,
    fileList: FileList | null
  ) {
    const file = fileList?.[0];
    if (
      !file ||
      !studentId ||
      uploadingType ||
      verifyingDocId ||
      deletingDocId
    ) {
      return;
    }

    setActionError(null);
    setActionFeedback(null);

    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      setActionError(
        `Unsupported file extension '.${ext || "unknown"}'. Allowed: PDF, JPG, JPEG, PNG.`
      );
      return;
    }
    if (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
      setActionError(
        `Unsupported MIME type '${file.type}'. Allowed: PDF, JPEG, PNG.`
      );
      return;
    }
    if (file.size <= 0) {
      setActionError("Uploaded file is empty.");
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setActionError("File exceeds the maximum allowed size of 5 MB.");
      return;
    }

    setUploadingType(docType);
    setExpandedType(docType);
    try {
      const uploaded = await uploadDocument({
        studentId,
        documentType: docType,
        file,
      });
      setInspectedDocs((prev) => ({ ...prev, [uploaded.id]: uploaded }));
      await refreshWorkspaceData();
      if (uploaded.analysis_error) {
        setActionError(
          `${docType} uploaded (${uploaded.file_name}), but extraction did not complete: ${uploaded.analysis_error}`
        );
      } else {
        setActionFeedback(
          `${docType} uploaded (${uploaded.file_name}) — Status: ${uploaded.verification_status}.`
        );
      }
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setUploadingType(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleRetryVerify(doc: DocumentRead) {
    if (verifyingDocId || deletingDocId || uploadingType) return;
    setActionError(null);
    setActionFeedback(null);
    setVerifyingDocId(doc.id);
    try {
      const updated = await verifyDocument(doc.id);
      setInspectedDocs((prev) => ({ ...prev, [updated.id]: updated }));
      await refreshWorkspaceData();
      setActionFeedback(
        `Re-evaluated ${updated.document_type}: ${updated.verification_status}.`
      );
    } catch (err) {
      setActionError(getErrorMessage(err));
      try {
        const latest = await getDocument(doc.id);
        setInspectedDocs((prev) => ({ ...prev, [latest.id]: latest }));
        await refreshWorkspaceData();
      } catch {
        // Keep existing UI error message if refreshing state fails
      }
    } finally {
      setVerifyingDocId(null);
    }
  }

  async function handleDelete(doc: DocumentRead) {
    if (deletingDocId || verifyingDocId || uploadingType) return;
    setActionError(null);
    setActionFeedback(null);
    setDeletingDocId(doc.id);
    try {
      await deleteDocument(doc.id);
      setInspectedDocs((prev) => {
        const next = { ...prev };
        delete next[doc.id];
        return next;
      });
      await refreshWorkspaceData();
      setActionFeedback(`Deleted ${doc.document_type} (${doc.file_name}).`);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setDeletingDocId(null);
    }
  }

  function renderDetailBody(slot: DocumentSlotHealth) {
    const doc = latestDocByType.get(slot.document_type) ?? null;
    const mapped = mapBackendDocStatus(slot.verification_status);
    const findings = doc?.validation_findings;
    const extractedEntries = doc?.extracted_data
      ? Object.entries(doc.extracted_data).filter(([, v]) => isExtractedField(v))
      : [];
    const isBlocker =
      slot.verification_status === "Mismatch" ||
      slot.verification_status === "Missing" ||
      slot.verification_status === "Missing information" ||
      slot.verification_status === "Needs action";

    return (
      <div className="space-y-4">
        {doc?.analysis_error ? (
          <div className="rounded-[14px] bg-[#FFF3D6] px-4 py-3 text-[13px]/[18px] text-[#8A5A00] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-medium">Automated extraction pending / failed</p>
              <p className="mt-0.5">{doc.analysis_error}</p>
            </div>
            <Button
              type="button"
              variant="secondary"
              disabled={
                Boolean(uploadingType) ||
                verifyingDocId === doc.id ||
                deletingDocId === doc.id
              }
              onClick={() => void handleRetryVerify(doc)}
              className="shrink-0 self-start sm:self-center"
            >
              <ResetIcon size={14} />
              {verifyingDocId === doc.id ? "Retrying..." : "Retry extraction"}
            </Button>
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <p className="text-[13px]/[18px] font-medium text-[#111111]">
              Validation Findings
            </p>
            <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
              {findings?.summary ??
                slot.summary ??
                "No document uploaded for this slot yet."}
            </p>
            {findings?.mismatches.length ? (
              <ul className="mt-2 space-y-1 text-[12px]/[18px] text-[#B02A2A]">
                {findings.mismatches.map((msg) => (
                  <li key={msg}>• {msg}</li>
                ))}
              </ul>
            ) : null}
            {findings?.missing_fields.length ? (
              <ul className="mt-2 space-y-1 text-[12px]/[18px] text-[#8A5A00]">
                {findings.missing_fields.map((msg) => (
                  <li key={msg}>• {msg}</li>
                ))}
              </ul>
            ) : null}
            {findings?.review_flags.length ? (
              <ul className="mt-2 space-y-1 text-[12px]/[18px] text-[#6B716E]">
                {findings.review_flags.map((msg) => (
                  <li key={msg}>• {msg}</li>
                ))}
              </ul>
            ) : null}
          </div>

          <div>
            <p className="text-[13px]/[18px] font-medium text-[#111111]">
              Requirement Scope &amp; Disclaimer
            </p>
            <p className="mt-1 text-[13px]/[20px] text-[#6B716E]">
              Scheme requirement status:{" "}
              <span className="font-medium text-[#111111]">
                {slot.requirement_status.replace(/_/g, " ")}
              </span>
            </p>
            <p className="mt-1.5 text-[12px]/[18px] text-[#6B716E]">
              {findings?.disclaimer ??
                "Automated checks evaluate visible field extraction and cross-document consistency only; they do not confirm government issuance or legal validity."}
            </p>
          </div>
        </div>

        {/* Extracted Fields Matrix */}
        <div className="pt-3 border-t border-[#ECEEEC] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px]/[18px] font-medium text-[#111111]">
              Extracted Fields (Sensitive digits masked)
            </p>
            <StatusBadge
              status={mapped.semantic}
              label={mapped.label}
              size="sm"
            />
          </div>

          {extractedEntries.length === 0 ? (
            <p className="text-[13px]/[18px] text-[#6B716E] py-2">
              No extracted fields persisted yet for this document.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {extractedEntries.map(([key, rawVal]) => {
                const field = rawVal as ExtractedFieldValue;
                return (
                  <div
                    key={key}
                    className="rounded-[14px] bg-white border border-[#ECEEEC] px-3.5 py-2.5"
                  >
                    <p className="text-[12px]/[16px] text-[#6B716E]">
                      {formatFieldLabel(key)}
                    </p>
                    <p className="text-[14px]/[20px] font-medium text-[#111111] mt-0.5 break-all">
                      {field.value !== null && field.value !== ""
                        ? String(field.value)
                        : "Unreadable / Not detected"}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <StatusIndicator
                        status={
                          field.readable && field.confidence >= 0.7
                            ? "success"
                            : "warning"
                        }
                        label={
                          field.readable
                            ? `Confidence ${Math.round(field.confidence * 100)}%`
                            : "Unclear"
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Document Actions Footer */}
        <div className="pt-3 border-t border-[#ECEEEC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label
              className={`inline-flex h-10 items-center gap-2 rounded-full bg-white border border-[#ECEEEC] px-4 text-[13px]/[18px] font-medium text-[#111111] shadow-[0_1px_3px_rgba(17,17,17,0.08)] hover:bg-[#F5F5F5] cursor-pointer ${
                uploadingType === slot.document_type ||
                Boolean(verifyingDocId) ||
                Boolean(deletingDocId)
                  ? "opacity-50 pointer-events-none"
                  : ""
              }`}
            >
              <UploadIcon size={16} />
              <span>
                {uploadingType === slot.document_type
                  ? "Uploading..."
                  : doc
                    ? "Upload Replacement"
                    : "Upload File"}
              </span>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                disabled={
                  Boolean(uploadingType) ||
                  Boolean(verifyingDocId) ||
                  Boolean(deletingDocId) ||
                  !studentId
                }
                className="sr-only"
                onChange={(e) =>
                  void handleFileSelected(slot.document_type, e.target.files)
                }
              />
            </label>

            {doc ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={
                    Boolean(uploadingType) ||
                    verifyingDocId === doc.id ||
                    deletingDocId === doc.id
                  }
                  onClick={() => void handleRetryVerify(doc)}
                >
                  <ResetIcon size={15} />
                  {verifyingDocId === doc.id ? "Verifying..." : "Verify / Retry"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={
                    Boolean(uploadingType) ||
                    deletingDocId === doc.id ||
                    verifyingDocId === doc.id
                  }
                  onClick={() => void handleDelete(doc)}
                  className="text-[#B02A2A] hover:bg-[#FDE4E4]"
                >
                  {deletingDocId === doc.id ? "Deleting..." : "Delete"}
                </Button>
              </>
            ) : null}
          </div>

          {isBlocker ? (
            <ButtonLink href="/rescue" variant="primary">
              Rescue Guidance
              <ArrowRightIcon size={16} />
            </ButtonLink>
          ) : null}
        </div>
      </div>
    );
  }

  const activeMobileSlot =
    slots.find((s) => s.document_type === mobileSheetType) ?? null;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <h1 className="text-[24px]/[32px] sm:text-[28px]/[36px] font-medium tracking-[-0.01em] text-[#111111]">
            Documents &amp; Health
          </h1>
          <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
            Upload your six core scholarship documents for Gemini Vision
            extraction, consistency validation, and health scoring.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          disabled={
            !studentId ||
            Boolean(uploadingType) ||
            Boolean(verifyingDocId) ||
            Boolean(deletingDocId)
          }
          onClick={() => fileInputRef.current?.click()}
          className="w-full sm:w-auto shrink-0"
        >
          <UploadIcon size={18} />
          {uploadingType ? `Uploading ${uploadingType}...` : `Upload ${targetType}`}
        </Button>
      </div>

      {actionError ? (
        <div
          role="alert"
          className="rounded-[16px] border border-[#FDE4E4] bg-white px-4 py-3 text-[13px]/[18px] text-[#B02A2A]"
        >
          {actionError}
        </div>
      ) : null}
      {actionFeedback ? (
        <div
          aria-live="polite"
          className="rounded-[16px] border border-[#DDF8E5] bg-white px-4 py-3 text-[13px]/[18px] text-[#137A37]"
        >
          {actionFeedback}
        </div>
      ) : null}

      {/* Upload Dropzone */}
      <section
        aria-label="Document upload dropzone"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          void handleFileSelected(targetType, e.dataTransfer.files);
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
          Drop a file to upload &amp; analyze for{" "}
          <span className="underline decoration-[#5EEA8F] decoration-2 underline-offset-4">
            {targetType}
          </span>
        </p>

        <p className="text-[13px]/[18px] text-[#6B716E]">
          PDF, JPG, or PNG · Max 5 MB · Stored privately &amp; checked via
          Gemini Vision + deterministic rules
        </p>

        <div className="pt-1 w-full sm:w-auto">
          <Button
            type="button"
            variant="secondary"
            disabled={
              !studentId ||
              Boolean(uploadingType) ||
              Boolean(verifyingDocId) ||
              Boolean(deletingDocId)
            }
            onClick={() => fileInputRef.current?.click()}
            className="w-full sm:w-auto"
          >
            {uploadingType === targetType
              ? "Uploading & Analyzing..."
              : `Browse for ${DOC_SHORT_NAMES[targetType]}`}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            disabled={
              !studentId ||
              Boolean(uploadingType) ||
              Boolean(verifyingDocId) ||
              Boolean(deletingDocId)
            }
            className="sr-only"
            onChange={(e) => void handleFileSelected(targetType, e.target.files)}
          />
        </div>
      </section>

      {/* Row 2: Documents Table (8 cols) + Health Summary & Checklist (4 cols) */}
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
                {initializing || dataLoading
                  ? "Syncing vault..."
                  : "Click a row to inspect, verify, or upload"}
              </span>
            </div>

            <div className="hidden md:block">
              <div className="h-11 rounded-[14px] bg-[#F5F5F5] px-4 grid grid-cols-[minmax(0,1fr)_140px_48px] lg:grid-cols-[minmax(0,1fr)_110px_148px_70px_48px] items-center text-[13px]/[18px] font-medium text-[#6B716E]">
                <span>Document</span>
                <span className="hidden lg:block">Slot</span>
                <span>Status</span>
                <span className="hidden lg:block text-right">Fields</span>
                <span className="sr-only">Expand</span>
              </div>

              <div className="mt-1 space-y-1">
                {slots.map((slot) => {
                  const doc = latestDocByType.get(slot.document_type);
                  const mapped = mapBackendDocStatus(slot.verification_status);
                  const isExpanded = expandedType === slot.document_type;
                  const fieldCount = doc?.extracted_data
                    ? Object.values(doc.extracted_data).filter(isExtractedField)
                        .length
                    : 0;

                  return (
                    <div
                      key={slot.document_type}
                      className="rounded-[14px] transition-colors"
                    >
                      <div
                        onClick={() =>
                          setExpandedType(isExpanded ? null : slot.document_type)
                        }
                        className={`min-h-[56px] px-4 py-2 grid grid-cols-[minmax(0,1fr)_140px_48px] lg:grid-cols-[minmax(0,1fr)_110px_148px_70px_48px] items-center rounded-[14px] cursor-pointer transition-colors ${
                          isExpanded ? "bg-[#F9FAF9]" : "hover:bg-[#F9FAF9]"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 pr-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111]">
                            <DocumentIcon size={16} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[14px]/[20px] font-medium text-[#111111] truncate">
                              {slot.document_type}
                            </p>
                            <p className="text-[12px]/[16px] text-[#6B716E] truncate">
                              {uploadingType === slot.document_type
                                ? "Uploading & extracting..."
                                : slot.file_name ?? "No file attached"}
                            </p>
                          </div>
                        </div>

                        <div className="hidden lg:block">
                          <span className="inline-flex h-8 items-center rounded-full bg-[#F3F4F3] px-3 text-[12px]/[16px] font-medium text-[#111111]">
                            {DOC_SHORT_NAMES[slot.document_type]}
                          </span>
                        </div>

                        <div>
                          <StatusIndicator
                            status={mapped.semantic}
                            label={mapped.label}
                          />
                        </div>

                        <div className="hidden lg:block text-right text-[13px]/[18px] text-[#6B716E] tabular-nums">
                          {fieldCount}
                        </div>

                        <div
                          className="flex justify-end"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedType(
                                isExpanded ? null : slot.document_type
                              );
                            }}
                            aria-expanded={isExpanded}
                            aria-label={`Toggle details for ${slot.document_type}`}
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
                              {renderDetailBody(slot)}
                            </div>
                          </m.div>
                        ) : null}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Mobile List Cards */}
            <div className="md:hidden space-y-2">
              {slots.map((slot) => {
                const mapped = mapBackendDocStatus(slot.verification_status);
                return (
                  <div
                    key={slot.document_type}
                    onClick={() => setMobileSheetType(slot.document_type)}
                    className="rounded-[14px] bg-[#F5F5F5] px-4 py-3.5 flex items-center justify-between gap-2 min-h-[56px] cursor-pointer active:bg-[#ECEEEC]"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[14px]/[20px] font-medium text-[#111111] truncate">
                          {slot.document_type}
                        </p>
                        <StatusIndicator
                          status={mapped.semantic}
                          label={mapped.label}
                          className="shrink-0"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-7 items-center rounded-full bg-white px-3 text-[12px]/[16px] font-medium text-[#111111]">
                          {DOC_SHORT_NAMES[slot.document_type]}
                        </span>
                        <span className="text-[12px]/[16px] text-[#6B716E] truncate">
                          {slot.file_name ?? "No file"}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMobileSheetType(slot.document_type);
                      }}
                      aria-label={`Open actions for ${slot.document_type}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#111111]"
                    >
                      <MoreIcon size={18} />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right Column: Health Arc + Correction Checklist */}
          <div className="lg:col-span-4 space-y-5">
            <MintArcCard
              title="Health Summary"
              headerRight={
                healthReport ? (
                  <StatusBadge
                    status={
                      healthReport.health_status === "Healthy"
                        ? "success"
                        : healthReport.health_status === "Critical"
                          ? "danger"
                          : "warning"
                    }
                    label={healthReport.health_status}
                    size="sm"
                  />
                ) : null
              }
              centerCaption={`${verifiedCount} of ${applicableTotal} verified`}
              centerValue={
                healthReport ? `${healthReport.health_score} / 100` : "—"
              }
              segments={[
                { label: "Verified", value: verifiedCount, opacity: 1 },
                {
                  label: "Pending / Review",
                  value: pendingOrReviewCount,
                  opacity: 0.65,
                },
                { label: "Mismatch", value: mismatchCount, opacity: 0.4 },
                { label: "Missing", value: missingCount, opacity: 0.2 },
              ]}
            />

            {/* Actionable Correction Checklist */}
            <section
              aria-label="Correction checklist"
              className="finvero-card p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
                  Correction Checklist
                </h2>
                <span className="text-[12px]/[16px] text-[#6B716E] tabular-nums">
                  {healthReport?.correction_checklist.length ?? 0} items
                </span>
              </div>

              {!healthReport ? (
                <p className="text-[13px]/[18px] text-[#6B716E]">
                  Waiting for health evaluation...
                </p>
              ) : healthReport.correction_checklist.length === 0 ? (
                <p className="text-[13px]/[18px] text-[#137A37]">
                  No correction items pending across uploaded documents.
                </p>
              ) : (
                <ul className="divide-y divide-[#ECEEEC]">
                  {healthReport.correction_checklist.map((item, idx) => (
                    <li key={`${item.issue}-${idx}`} className="py-2.5 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[13px]/[18px] font-medium text-[#111111]">
                          <WarningStatusIcon
                            size={14}
                            style={{
                              color:
                                item.severity === "critical"
                                  ? "#D64545"
                                  : item.is_blocking
                                    ? "#E5A100"
                                    : "#6B716E",
                            }}
                          />
                          {item.affected_document ?? "General"}
                        </span>
                        <span className="text-[11px]/[14px] text-[#6B716E]">
                          {item.is_blocking ? "Blocking" : "Advisory"}
                        </span>
                      </div>
                      <p className="text-[12px]/[18px] text-[#6B716E]">
                        {item.recommended_action}
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              {healthReport?.requirement_assessment.limitations.length ? (
                <div className="pt-2 border-t border-[#ECEEEC]">
                  <p className="text-[11px]/[16px] text-[#6B716E]">
                    {healthReport.requirement_assessment.limitations[0]}
                  </p>
                </div>
              ) : null}
            </section>
          </div>
        </div>
      </FadeInSection>

      <DetailDrawer
        open={Boolean(activeMobileSlot)}
        onClose={() => setMobileSheetType(null)}
        title={activeMobileSlot?.document_type ?? "Document Details"}
      >
        {activeMobileSlot ? renderDetailBody(activeMobileSlot) : null}
      </DetailDrawer>
    </div>
  );
}
