import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRightIcon,
  DocumentIcon,
  InfoCircleIcon,
} from "@/components/Icons";
import { ButtonLink } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusPill";

async function PrepareContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="py-4 space-y-5 max-w-[760px]">
      <Link
        href={`/scholarships/${id}`}
        className="inline-flex items-center gap-1.5 text-[13px]/[18px] font-medium text-[#6B716E] hover:text-[#111111]"
      >
        ← Back to Scholarship Details
      </Link>

      <div className="finvero-mint-card p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[13px]/[18px] font-medium text-[#0B3D2A]">
            <InfoCircleIcon size={16} />
            <span>Phase 14 Coming Next</span>
          </span>
          <StatusBadge
            status="info"
            label="Application Builder Placeholder"
            size="sm"
          />
        </div>

        <h1 className="text-[24px]/[32px] sm:text-[28px]/[36px] font-medium tracking-[-0.01em] text-[#111111]">
          Prepare Scholarship Application (#{id})
        </h1>
        <p className="text-[14px]/[22px] text-[#454B48]">
          Interactive application packet preparation and pre-submission field
          checklists will arrive in the Application Builder phase. No
          application has been created or submitted to any government portal.
        </p>

        <div className="rounded-[14px] bg-white border border-[#ECEEEC] p-4 space-y-2 text-[13px]/[20px] text-[#6B716E]">
          <p className="font-medium text-[#111111]">
            Recommended preparation steps right now:
          </p>
          <ul className="space-y-1">
            <li>
              • Verify your core documents (Aadhaar, SSC Memo, Income &amp;
              Caste certificates, Bank Passbook) are consistent.
            </li>
            <li>
              • Ensure your student profile reflects your exact district,
              category, and annual family income.
            </li>
            <li>
              • Submit directly on the official Telangana ePASS portal once
              ready, then log your reference in the Application Tracker.
            </li>
          </ul>
        </div>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <ButtonLink href="/documents" variant="primary">
            <DocumentIcon size={16} />
            Check My Documents
          </ButtonLink>
          <ButtonLink
            href={`/tracker?scholarship_id=${id}`}
            variant="secondary"
          >
            Log Existing Reference in Tracker
            <ArrowRightIcon size={15} />
          </ButtonLink>
          <ButtonLink href={`/scholarships/${id}`} variant="secondary">
            Back to Scheme Details
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}

export default function PrepareScholarshipApplicationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="py-8 text-[14px]/[22px] text-[#6B716E]">
          Loading application preparation workspace...
        </div>
      }
    >
      <PrepareContent params={params} />
    </Suspense>
  );
}
