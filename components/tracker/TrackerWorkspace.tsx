"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { m, useReducedMotion } from "motion/react";
import {
  ArrowUpRightIcon,
  RescueNavIcon,
  SearchIcon,
} from "@/components/Icons";
import { useStudentSession } from "@/components/providers/StudentSessionProvider";
import { Button, ButtonLink } from "@/components/ui/Button";
import { DetailDrawer } from "@/components/ui/DetailDrawer";
import { FadeInSection, HAVIHA_EASE } from "@/components/ui/MotionPrimitives";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  STATUS_TOKENS,
  StatusBadge,
  StatusIndicator,
  type SemanticStatus,
} from "@/components/ui/StatusPill";
import {
  createApplication,
  getApplicationDetail,
  getErrorMessage,
  listScholarships,
  updateApplicationStatus,
} from "@/lib/api/client";
import type {
  ApplicationDetailRead,
  ApplicationRead,
  BackendApplicationStatus,
  ScholarshipRead,
} from "@/lib/api/types";

const FILTER_OPTIONS = [
  { id: "All", label: "All" },
  { id: "Submitted", label: "Submitted" },
  { id: "Institute verification", label: "Institute" },
  { id: "Department verification", label: "Department" },
  { id: "Rejected", label: "Rejected" },
] as const;

type FilterStage = (typeof FILTER_OPTIONS)[number]["id"];

function mapBackendStageStatus(stage: BackendApplicationStatus): SemanticStatus {
  if (stage === "Rejected") return "danger";
  if (stage === "Approved" || stage === "Disbursed") return "success";
  if (stage === "Submitted") return "neutral";
  return "info";
}

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function TrackerWorkspace() {
  const searchParams = useSearchParams();
  const prefersReduced = useReducedMotion();
  const {
    studentId,
    applications,
    initializing,
    dataLoading,
    refreshWorkspaceData,
  } = useStudentSession();

  const paramScholarshipId = searchParams.get("scholarship_id");
  const parsedScholarshipId = paramScholarshipId
    ? Number.parseInt(paramScholarshipId, 10)
    : NaN;

  const [stageFilter, setStageFilter] = useState<FilterStage>("All");
  const [query, setQuery] = useState<string>("");

  const [selectedDetail, setSelectedDetail] =
    useState<ApplicationDetailRead | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [scholarships, setScholarships] = useState<ScholarshipRead[]>([]);
  const [showCreateForm, setShowCreateForm] = useState<boolean>(
    Number.isInteger(parsedScholarshipId) && parsedScholarshipId > 0
  );
  const [newScholarshipId, setNewScholarshipId] = useState<string>(
    Number.isInteger(parsedScholarshipId) && parsedScholarshipId > 0
      ? String(parsedScholarshipId)
      : ""
  );
  const [newRef, setNewRef] = useState<string>("");
  const [newInitialStage, setNewInitialStage] =
    useState<BackendApplicationStatus>("Submitted");
  const [newDescription, setNewDescription] = useState<string>("");
  const [creating, setCreating] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const [nextStageChoice, setNextStageChoice] =
    useState<BackendApplicationStatus | null>(null);
  const [transitionNote, setTransitionNote] = useState<string>("");
  const [updatingStatus, setUpdatingStatus] = useState<boolean>(false);

  // Load active scholarships for the Create Application selector
  useEffect(() => {
    let cancelled = false;
    void listScholarships({ is_active: true, limit: 25 })
      .then((res) => {
        if (!cancelled) {
          setScholarships(res.items);
          setNewScholarshipId((prev) => {
            if (prev) return prev;
            return res.items[0] ? String(res.items[0].id) : "";
          });
        }
      })
      .catch(() => {
        // Error surfaces cleanly when opening create form
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return applications.filter((app) => {
      if (stageFilter !== "All" && app.status !== stageFilter) return false;
      if (
        q &&
        !app.scholarship.name.toLowerCase().includes(q) &&
        !app.scholarship.provider.toLowerCase().includes(q) &&
        !app.application_reference.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [applications, stageFilter, query]);

  const allowedTransitionsForSelected = useMemo<BackendApplicationStatus[]>(() => {
    if (!selectedDetail || selectedDetail.progress.is_terminal) return [];
    const options: BackendApplicationStatus[] = [
      ...selectedDetail.progress.remaining_stages,
      "Rejected",
    ];
    return options;
  }, [selectedDetail]);

  const effectiveNextStage: BackendApplicationStatus =
    nextStageChoice && allowedTransitionsForSelected.includes(nextStageChoice)
      ? nextStageChoice
      : (allowedTransitionsForSelected[0] ?? "Institute verification");

  async function openApplicationDetail(app: ApplicationRead) {
    if (!studentId) return;
    setDetailError(null);
    setDetailLoading(true);
    setTransitionNote("");
    try {
      const detail = await getApplicationDetail(app.id, studentId);
      setSelectedDetail(detail);
    } catch (err) {
      setDetailError(getErrorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleCreateApplication(e: FormEvent) {
    e.preventDefault();
    if (!studentId || creating) return;
    setCreateError(null);
    setActionFeedback(null);

    const schId = Number.parseInt(newScholarshipId, 10);
    if (!Number.isInteger(schId) || schId <= 0) {
      setCreateError("Select a valid scholarship scheme.");
      return;
    }
    if (newRef.trim().length < 3) {
      setCreateError("Application reference must be at least 3 characters.");
      return;
    }

    setCreating(true);
    try {
      const created = await createApplication({
        student_id: studentId,
        scholarship_id: schId,
        application_reference: newRef.trim(),
        status: newInitialStage,
        description: newDescription.trim() || null,
      });
      await refreshWorkspaceData();
      setSelectedDetail(created);
      setNewRef("");
      setNewDescription("");
      setShowCreateForm(false);
      setActionFeedback(
        `Added tracked application ${created.application_reference}.`
      );
    } catch (err) {
      setCreateError(getErrorMessage(err));
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusTransition(e: FormEvent) {
    e.preventDefault();
    if (!studentId || !selectedDetail || updatingStatus) return;
    setDetailError(null);
    setActionFeedback(null);
    setUpdatingStatus(true);
    try {
      const updated = await updateApplicationStatus(
        selectedDetail.id,
        {
          status: effectiveNextStage,
          description: transitionNote.trim() || null,
        },
        studentId
      );
      setSelectedDetail(updated);
      setTransitionNote("");
      await refreshWorkspaceData();
      setActionFeedback(
        `Updated ${updated.application_reference} to '${updated.status}'.`
      );
    } catch (err) {
      setDetailError(getErrorMessage(err));
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <h1 className="text-[24px]/[32px] sm:text-[28px]/[36px] font-medium tracking-[-0.01em] text-[#111111]">
            Application Tracker
          </h1>
          <p className="mt-1 text-[14px]/[22px] text-[#6B716E]">
            Internal HAVIHA tracker for scholarship stages, chronological
            events, and elapsed stage durations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="secondary"
            disabled={!studentId}
            onClick={() => setShowCreateForm((prev) => !prev)}
          >
            {showCreateForm ? "Close Form" : "+ Track Application"}
          </Button>
          <ButtonLink href="/rescue" variant="primary">
            <RescueNavIcon size={18} />
            Rescue Assistant
          </ButtonLink>
        </div>
      </div>

      {actionFeedback ? (
        <div
          aria-live="polite"
          className="rounded-[16px] border border-[#DDF8E5] bg-white px-4 py-3 text-[13px]/[18px] text-[#137A37]"
        >
          {actionFeedback}
        </div>
      ) : null}

      {/* Create Tracked Application Card */}
      {showCreateForm ? (
        <FadeInSection>
          <form
            onSubmit={handleCreateApplication}
            className="finvero-card p-4 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
                Track a Scholarship Application
              </h2>
              <span className="text-[12px]/[16px] text-[#6B716E]">
                Internal HAVIHA Tracker (does not submit to live ePASS)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="trk-scheme"
                  className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                >
                  Scholarship Scheme
                </label>
                <select
                  id="trk-scheme"
                  value={newScholarshipId}
                  onChange={(e) => setNewScholarshipId(e.target.value)}
                  className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[13px]/[18px] text-[#111111]"
                >
                  {scholarships.map((sch) => (
                    <option key={sch.id} value={sch.id}>
                      {sch.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="trk-ref"
                  className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                >
                  Application Reference
                </label>
                <input
                  id="trk-ref"
                  type="text"
                  value={newRef}
                  onChange={(e) => setNewRef(e.target.value)}
                  placeholder="e.g., TS-2026-BC-1042"
                  className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[14px]/[20px] text-[#111111]"
                />
              </div>

              <div>
                <label
                  htmlFor="trk-stage"
                  className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                >
                  Initial Stage
                </label>
                <select
                  id="trk-stage"
                  value={newInitialStage}
                  onChange={(e) =>
                    setNewInitialStage(
                      e.target.value as BackendApplicationStatus
                    )
                  }
                  className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[13px]/[18px] text-[#111111]"
                >
                  <option value="Submitted">Submitted</option>
                  <option value="Institute verification">
                    Institute verification
                  </option>
                  <option value="Department verification">
                    Department verification
                  </option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="trk-desc"
                className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
              >
                Timeline Note (Optional)
              </label>
              <input
                id="trk-desc"
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="e.g., Submitted fresh post-matric registration details for tracking"
                className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[14px]/[20px] text-[#111111]"
              />
            </div>

            {createError ? (
              <p
                role="alert"
                className="rounded-[12px] bg-[#FDE4E4] px-3 py-2 text-[12px]/[16px] text-[#B02A2A]"
              >
                {createError}
              </p>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowCreateForm(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={creating}>
                {creating ? "Creating..." : "Create Tracked Application"}
              </Button>
            </div>
          </form>
        </FadeInSection>
      ) : null}

      {/* Applications Table Card */}
      <FadeInSection>
        <section
          aria-label="Tracked applications"
          className="finvero-card p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 min-h-[44px]">
            <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
              Tracked Applications ({applications.length})
            </h2>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
              <div className="w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar pr-1">
                <SegmentedControl
                  ariaLabel="Filter applications by stage"
                  options={FILTER_OPTIONS}
                  value={stageFilter}
                  onChange={setStageFilter}
                />
              </div>

              <div className="relative w-full sm:w-[240px]">
                <SearchIcon
                  size={16}
                  className="text-[#8A8F8C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter scheme or reference..."
                  aria-label="Filter tracked applications"
                  className="finvero-input h-10 w-full rounded-full border border-[#DADEDB] bg-white pl-9 pr-4 text-[13px]/[18px] text-[#111111] placeholder:text-[#8A8F8C]"
                />
              </div>
            </div>
          </div>

          {initializing || (dataLoading && applications.length === 0) ? (
            <div className="py-12 text-center text-[14px]/[22px] text-[#6B716E]">
              Loading tracked applications...
            </div>
          ) : visibleApps.length === 0 ? (
            <div className="min-h-[240px] flex flex-col items-center justify-center text-center gap-3 py-8">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111]">
                <SearchIcon size={24} />
              </span>
              <p className="text-[15px]/[24px] font-medium text-[#111111]">
                {applications.length === 0
                  ? "No applications tracked yet."
                  : "No applications match this filter."}
              </p>
              <p className="text-[13px]/[18px] text-[#6B716E]">
                {applications.length === 0
                  ? "Add a scholarship application to track stages and timeline events."
                  : "Reset the stage filter or clear your search term."}
              </p>
              {applications.length === 0 ? (
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => setShowCreateForm(true)}
                >
                  + Track First Application
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setStageFilter("All");
                    setQuery("");
                  }}
                >
                  Show All Applications
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="hidden md:block">
                <div className="h-11 rounded-[14px] bg-[#F5F5F5] px-4 grid grid-cols-[minmax(0,1fr)_160px_48px] lg:grid-cols-[minmax(0,1fr)_140px_170px_130px_90px_48px] items-center text-[13px]/[18px] font-medium text-[#6B716E]">
                  <span>Scheme &amp; Reference</span>
                  <span className="hidden lg:block">Submitted</span>
                  <span>Current Stage</span>
                  <span className="hidden lg:block">Last Update</span>
                  <span className="hidden lg:block text-right">Progress</span>
                  <span className="sr-only">Details</span>
                </div>

                <m.div
                  key={`desktop-${stageFilter}-${visibleApps.length}`}
                  initial={{ opacity: 0.4, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    prefersReduced
                      ? { duration: 0 }
                      : { duration: 0.16, ease: HAVIHA_EASE }
                  }
                  className="mt-1 space-y-1"
                >
                  {visibleApps.map((app) => {
                    const status = mapBackendStageStatus(app.status);
                    const doneCount = app.progress.completed_stages.length;
                    const totalSteps = app.progress.pipeline_stages.length;
                    return (
                      <div
                        key={app.id}
                        onClick={() => void openApplicationDetail(app)}
                        className="min-h-[56px] px-4 py-2.5 grid grid-cols-[minmax(0,1fr)_160px_48px] lg:grid-cols-[minmax(0,1fr)_140px_170px_130px_90px_48px] items-center rounded-[14px] hover:bg-[#F9FAF9] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0 pr-3">
                          <p className="text-[14px]/[20px] font-medium text-[#111111] truncate">
                            {app.scholarship.name}
                          </p>
                          <p className="text-[12px]/[16px] text-[#6B716E] truncate">
                            {app.application_reference} ·{" "}
                            {app.progress.delay_indicator.elapsed_days_in_current_stage}
                            d in current stage
                          </p>
                        </div>

                        <div className="hidden lg:block text-[13px]/[18px] text-[#6B716E]">
                          {formatShortDate(app.submitted_at)}
                        </div>

                        <div>
                          <StatusIndicator status={status} label={app.status} />
                        </div>

                        <div className="hidden lg:block text-[13px]/[18px] text-[#6B716E]">
                          {formatShortDate(app.latest_update)}
                        </div>

                        <div className="hidden lg:block text-right text-[13px]/[18px] font-medium text-[#111111] tabular-nums">
                          {doneCount} / {totalSteps}
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void openApplicationDetail(app);
                            }}
                            aria-label={`Inspect ${app.scholarship.name}`}
                            className="haviha-btn-interactive flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111] hover:bg-[#ECEEEC] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111]"
                          >
                            <ArrowUpRightIcon size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </m.div>
              </div>

              {/* Mobile List Cards */}
              <div className="md:hidden space-y-2">
                {visibleApps.map((app) => {
                  const status = mapBackendStageStatus(app.status);
                  const dotColor = STATUS_TOKENS[status].dot;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => void openApplicationDetail(app)}
                      className="w-full text-left rounded-[14px] bg-[#F5F5F5] px-4 py-3.5 space-y-2 min-h-[56px] active:bg-[#ECEEEC] cursor-pointer"
                      style={{ boxShadow: `inset 4px 0 0 ${dotColor}` }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[14px]/[20px] font-medium text-[#111111]">
                          {app.scholarship.name}
                        </p>
                        <StatusIndicator
                          status={status}
                          label={app.status}
                          className="shrink-0"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-7 items-center rounded-full bg-white px-3 text-[12px]/[16px] font-medium text-[#111111]">
                          {app.application_reference}
                        </span>
                        <span className="text-[12px]/[16px] text-[#6B716E] tabular-nums">
                          {app.progress.completed_stages.length}/
                          {app.progress.pipeline_stages.length} stages done
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </FadeInSection>

      {/* Detail Drawer */}
      <DetailDrawer
        open={Boolean(selectedDetail) || detailLoading}
        onClose={() => {
          setSelectedDetail(null);
          setDetailError(null);
        }}
        title={selectedDetail?.scholarship.name ?? "Application Details"}
      >
        {detailLoading && !selectedDetail ? (
          <p className="text-[14px]/[22px] text-[#6B716E] py-4">
            Loading application timeline...
          </p>
        ) : selectedDetail ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge
                status={mapBackendStageStatus(selectedDetail.status)}
                label={selectedDetail.status}
                size="lg"
              />
              <span className="text-[12px]/[16px] text-[#6B716E]">
                Ref: {selectedDetail.application_reference}
              </span>
            </div>

            {detailError ? (
              <p
                role="alert"
                className="rounded-[12px] bg-[#FDE4E4] px-3 py-2 text-[12px]/[16px] text-[#B02A2A]"
              >
                {detailError}
              </p>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#ECEEEC]">
              <div>
                <p className="text-[12px]/[16px] text-[#6B716E]">Provider</p>
                <p className="text-[14px]/[22px] font-medium text-[#111111] mt-0.5">
                  {selectedDetail.scholarship.provider}
                </p>
              </div>
              <div>
                <p className="text-[12px]/[16px] text-[#6B716E]">
                  Academic Year &amp; Deadline
                </p>
                <p className="text-[14px]/[22px] font-medium text-[#111111] mt-0.5">
                  {selectedDetail.scholarship.academic_year ?? "N/A"} ·{" "}
                  {selectedDetail.scholarship.application_deadline ?? "Unconfirmed"}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-[12px]/[16px] text-[#6B716E]">
                  Elapsed Time &amp; SLA Transparency
                </p>
                <p className="text-[13px]/[20px] text-[#111111] mt-0.5">
                  {selectedDetail.progress.delay_indicator.message}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-[11px]/[16px] text-[#6B716E]">
                  {selectedDetail.progress.tracking_scope_note}
                </p>
              </div>
            </div>

            {/* Stage Progress Checklist */}
            <div className="pt-4 border-t border-[#ECEEEC] space-y-3">
              <h3 className="text-[15px]/[22px] font-medium text-[#111111]">
                Stage Progress
              </h3>
              <ol className="space-y-3">
                {selectedDetail.progress.pipeline_stages.map((stage) => {
                  const isCompleted =
                    selectedDetail.progress.completed_stages.includes(stage);
                  const isCurrent =
                    selectedDetail.progress.current_stage === stage;
                  const dotColor = isCurrent
                    ? STATUS_TOKENS.info.dot
                    : isCompleted
                      ? STATUS_TOKENS.success.dot
                      : STATUS_TOKENS.neutral.dot;

                  return (
                    <li
                      key={stage}
                      className="flex items-center justify-between gap-2 text-[13px]/[18px]"
                    >
                      <span className="flex items-center gap-2.5 text-[#111111]">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: dotColor }}
                        />
                        <span className={isCurrent ? "font-medium" : ""}>
                          {stage}
                        </span>
                      </span>
                      <span className="text-[12px]/[16px] text-[#6B716E]">
                        {isCurrent
                          ? "Current stage"
                          : isCompleted
                            ? "Completed"
                            : "Remaining"}
                      </span>
                    </li>
                  );
                })}
                {selectedDetail.progress.current_stage === "Rejected" ? (
                  <li className="flex items-center justify-between gap-2 text-[13px]/[18px] text-[#B02A2A] font-medium">
                    <span className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full shrink-0 bg-[#D64545]"
                      />
                      Rejected
                    </span>
                    <span className="text-[12px]/[16px]">Terminal</span>
                  </li>
                ) : null}
              </ol>
            </div>

            {/* Chronological ApplicationEvents */}
            <div className="pt-4 border-t border-[#ECEEEC] space-y-3">
              <h3 className="text-[15px]/[22px] font-medium text-[#111111]">
                Chronological Event History ({selectedDetail.events.length})
              </h3>
              <ol className="space-y-3">
                {selectedDetail.events.map((ev) => (
                  <li
                    key={ev.id}
                    className="rounded-[12px] bg-[#F5F5F5] px-3.5 py-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px]/[18px] font-medium text-[#111111]">
                        {ev.previous_status
                          ? `${ev.previous_status} → ${ev.new_status}`
                          : `Initial: ${ev.new_status}`}
                      </span>
                      <span className="text-[11px]/[14px] text-[#6B716E]">
                        {formatShortDate(ev.created_at)}
                      </span>
                    </div>
                    <p className="text-[12px]/[18px] text-[#6B716E]">
                      {ev.description}
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            {/* Stage Transition Controls */}
            {allowedTransitionsForSelected.length > 0 ? (
              <form
                onSubmit={handleStatusTransition}
                className="pt-4 border-t border-[#ECEEEC] space-y-3"
              >
                <h3 className="text-[15px]/[22px] font-medium text-[#111111]">
                  Update Internal Stage
                </h3>
                <div className="space-y-2">
                  <select
                    aria-label="Next application stage"
                    value={effectiveNextStage}
                    onChange={(e) =>
                      setNextStageChoice(
                        e.target.value as BackendApplicationStatus
                      )
                    }
                    className="finvero-input h-10 w-full rounded-[12px] border border-[#DADEDB] bg-white px-3 text-[13px]/[18px] text-[#111111]"
                  >
                    {allowedTransitionsForSelected.map((st) => (
                      <option key={st} value={st}>
                        Move to: {st}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={transitionNote}
                    onChange={(e) => setTransitionNote(e.target.value)}
                    placeholder="Event note (optional)..."
                    className="finvero-input h-10 w-full rounded-[12px] border border-[#DADEDB] bg-white px-3 text-[13px]/[18px] text-[#111111]"
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={updatingStatus}
                  className="w-full"
                >
                  {updatingStatus ? "Updating..." : "Record Stage Transition"}
                </Button>
              </form>
            ) : null}

            <div className="pt-4 border-t border-[#ECEEEC] flex flex-col sm:flex-row gap-3">
              <ButtonLink
                href="/documents"
                variant="secondary"
                className="flex-1"
              >
                Health Report
              </ButtonLink>
              <ButtonLink
                href={`/rescue?application_id=${selectedDetail.id}`}
                variant="primary"
                className="flex-1"
              >
                Open Rescue
              </ButtonLink>
            </div>
          </div>
        ) : null}
      </DetailDrawer>
    </div>
  );
}
