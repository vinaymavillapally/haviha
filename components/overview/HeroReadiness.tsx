import {
  CompassIcon,
  DocumentIcon,
  RescueNavIcon,
  TrackerNavIcon,
} from "@/components/Icons";
import { ButtonLink } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusPill";
import {
  AnimatedReadinessBar,
  AnimatedScore,
} from "@/components/ui/MotionPrimitives";
import {
  DEMO_DOCUMENTS,
  DEMO_READINESS,
  DEMO_STUDENT_CONTEXT,
} from "@/lib/demo-data";

export function HeroReadiness() {
  const verifiedCount = DEMO_DOCUMENTS.filter(
    (doc) => doc.status === "verified"
  ).length;

  return (
    <section aria-label="Scholarship Readiness Hero" className="pt-2 sm:pt-4">
      <p className="text-[13px]/[18px] text-[#454B48]">
        Welcome back, {DEMO_STUDENT_CONTEXT.firstName} ·{" "}
        {DEMO_STUDENT_CONTEXT.academicContext}
      </p>

      <div className="mt-1.5 flex flex-col sm:flex-row sm:items-baseline flex-wrap gap-2 sm:gap-3">
        <h1 className="text-[32px]/[38px] sm:text-[40px]/[44px] lg:text-[44px]/[48px] font-medium tracking-[-0.02em] text-[#111111] tabular-nums">
          <AnimatedScore value={DEMO_READINESS.score} />
          <span className="text-[#454B48]"> / 100</span>{" "}
          <span className="text-[24px]/[32px] sm:text-[32px]/[40px] font-medium text-[#111111]">
            Readiness
          </span>
        </h1>

        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status="warning" label={DEMO_READINESS.label} size="sm" />
          <span className="text-[13px]/[18px] text-[#454B48]">
            {verifiedCount} of {DEMO_DOCUMENTS.length} core documents aligned
          </span>
        </div>
      </div>

      {/* Animated Readiness Progress Indicator */}
      <div className="mt-3 max-w-[260px]">
        <AnimatedReadinessBar value={DEMO_READINESS.score} />
      </div>

      {/* Action Row: Horizontal scroller on mobile, single row on desktop (Section 5) */}
      <div className="mt-5 -mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-3 overflow-x-auto no-scrollbar sm:flex-wrap snap-x snap-proximity">
        <ButtonLink
          href="/eligibility"
          variant="primary"
          className="snap-start shrink-0 shadow-[0_6px_16px_-6px_rgba(10,10,10,0.45)]"
        >
          <CompassIcon size={18} />
          Check Eligibility
        </ButtonLink>
        <ButtonLink
          href="/documents"
          variant="secondary"
          className="snap-start shrink-0 overview-glass-pill"
        >
          <DocumentIcon size={18} />
          Verify Documents
        </ButtonLink>
        <ButtonLink
          href="/rescue"
          variant="secondary"
          className="snap-start shrink-0 overview-glass-pill"
        >
          <RescueNavIcon size={18} />
          Rescue Assistant
        </ButtonLink>
        <ButtonLink
          href="/tracker"
          variant="secondary"
          className="snap-start shrink-0 overview-glass-pill"
        >
          <TrackerNavIcon size={18} />
          Application Tracker
        </ButtonLink>
      </div>
    </section>
  );
}
