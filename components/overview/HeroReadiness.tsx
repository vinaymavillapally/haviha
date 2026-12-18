import Link from "next/link";
import { CompassIcon, DocumentIcon } from "@/components/Icons";
import { DEMO_DOCUMENTS, DEMO_READINESS, DEMO_STUDENT_CONTEXT } from "@/lib/demo-data";

export function HeroReadiness() {
  const verifiedCount = DEMO_DOCUMENTS.filter(
    (doc) => doc.status === "verified"
  ).length;

  return (
    <section className="pt-3 sm:pt-5">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          {/* Left: Greeting & Dual White Pill CTAs (faithful to reference hero proportions) */}
          <div className="lg:col-span-7 pb-6 lg:pb-14">
            <p className="font-text text-[13.5px] text-white/80">
              Track your scholarship readiness, document verification, and rescue status
            </p>
            <h1 className="mt-2 font-display text-[36px] sm:text-[42px] lg:text-[44px] font-medium tracking-[-0.025em] leading-[1.12] text-white">
              Welcome Back, {DEMO_STUDENT_CONTEXT.firstName}!
            </h1>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/eligibility"
                className="inline-flex items-center gap-2 rounded-full bg-white text-[#111214] px-6 py-2.5 text-[13.5px] font-medium shadow-[0_6px_20px_rgba(16,43,85,0.2)] hover:bg-[#f4f5f7] transition-colors"
              >
                <CompassIcon className="h-4 w-4 text-[#2563eb]" />
                Check Eligibility
              </Link>
              <Link
                href="/documents"
                className="inline-flex items-center gap-2 rounded-full bg-white text-[#111214] px-6 py-2.5 text-[13.5px] font-medium shadow-[0_6px_20px_rgba(16,43,85,0.2)] hover:bg-[#f4f5f7] transition-colors"
              >
                <DocumentIcon className="h-4 w-4 text-[#2563eb]" />
                Verify Documents
              </Link>
            </div>
          </div>

          {/* Right: Stacked Frosted Glass Readiness Pass Card (tucks cleanly behind Bento Row 1) */}
          <div className="lg:col-span-5 lg:-mb-8">
            <div className="relative mx-auto max-w-[440px] lg:max-w-none">
              {/* Stacked top card silhouettes */}
              <div className="mx-8 h-2.5 rounded-t-[18px] bg-white/10 border-t border-x border-white/15" />
              <div className="mx-4 h-2.5 rounded-t-[18px] bg-white/16 border-t border-x border-white/20" />

              {/* Front translucent card */}
              <div className="rounded-t-[22px] rounded-b-[18px] lg:rounded-b-none bg-[#102b55]/35 lg:bg-white/[0.17] backdrop-blur-xl border border-white/25 px-7 pt-5 pb-10 lg:pb-14 text-white shadow-[0_24px_54px_-16px_rgba(16,43,85,0.42)]">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-[12px] tracking-[0.04em] text-white/80 font-text">
                    <span>•••• 2026</span>
                    <span>TS-ePASS Demo</span>
                  </div>
                  <span className="font-display text-[17px] font-semibold tracking-tight text-white/60">
                    HAVIHA
                  </span>
                </div>

                <div className="mt-5 text-center">
                  <p className="text-[11.5px] font-medium uppercase tracking-[0.08em] text-white/70">
                    Scholarship Readiness Score
                  </p>
                  <div className="mt-1 flex items-baseline justify-center font-display text-[38px] sm:text-[42px] font-medium tracking-[-0.025em] leading-none tabular-nums">
                    <span>{DEMO_READINESS.score}</span>
                    <span className="text-white/55">.0 / 100</span>
                  </div>

                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/16 border border-white/15 px-3 py-1 text-[12px] text-white/95">
                    <span>↗</span>
                    <span>
                      {verifiedCount} of {DEMO_DOCUMENTS.length} core docs aligned · Synthetic Demo
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
