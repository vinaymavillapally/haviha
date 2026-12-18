import Link from "next/link";
import { CompassIcon, DocumentIcon } from "@/components/Icons";
import { DEMO_DOCUMENTS, DEMO_READINESS, DEMO_STUDENT_CONTEXT } from "@/lib/demo-data";

export function HeroReadiness() {
  const verifiedCount = DEMO_DOCUMENTS.filter(
    (doc) => doc.status === "verified"
  ).length;

  return (
    <section className="pt-4 sm:pt-6">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          {/* Left: Greeting & Primary White Pill CTAs */}
          <div className="lg:col-span-7 pb-6 lg:pb-14">
            <p className="font-text text-[13.5px] text-white/75">
              Track your scholarship readiness, document checks, and rescue status
            </p>
            <h1 className="mt-2 font-display text-[36px] sm:text-[42px] lg:text-[44px] font-medium tracking-[-0.03em] leading-[1.1] text-white">
              Welcome Back, {DEMO_STUDENT_CONTEXT.firstName}!
            </h1>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/eligibility"
                className="inline-flex items-center gap-2 rounded-full bg-white text-[#111214] px-6 py-2.5 text-[13.5px] font-medium shadow-[0_6px_20px_rgba(16,43,85,0.16)] hover:bg-[#f4f5f7] transition-colors"
              >
                <CompassIcon className="h-4 w-4 text-[#2563eb]" />
                Check Eligibility
              </Link>
              <Link
                href="/documents"
                className="inline-flex items-center gap-2 rounded-full bg-white text-[#111214] px-6 py-2.5 text-[13.5px] font-medium shadow-[0_6px_20px_rgba(16,43,85,0.16)] hover:bg-[#f4f5f7] transition-colors"
              >
                <DocumentIcon className="h-4 w-4 text-[#2563eb]" />
                Verify Documents
              </Link>
            </div>
          </div>

          {/* Right: Stacked Glassmorphic Scholarship Readiness Card */}
          <div className="lg:col-span-5 lg:-mb-8">
            <div className="relative mx-auto max-w-[440px] lg:max-w-none">
              <div className="mx-8 h-2.5 rounded-t-[18px] bg-white/10" />
              <div className="mx-4 h-2.5 rounded-t-[18px] bg-white/15" />

              <div className="rounded-t-[24px] rounded-b-[20px] lg:rounded-b-none bg-[#102b55]/35 lg:bg-white/[0.16] backdrop-blur-xl border border-white/20 px-7 pt-6 pb-10 lg:pb-14 text-white shadow-[0_24px_54px_-16px_rgba(16,43,85,0.36)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[12px] tracking-[0.04em] text-white/75 font-text">
                    TS-ePASS · AY 2026–27
                  </span>
                  <span className="font-display text-[16px] font-semibold tracking-tight text-white/55">
                    HAVIHA
                  </span>
                </div>

                <div className="mt-5 text-center">
                  <p className="text-[11.5px] font-medium uppercase tracking-[0.08em] text-white/70">
                    Scholarship Readiness
                  </p>
                  <div className="mt-1.5 flex items-baseline justify-center font-display text-[42px] sm:text-[46px] font-medium tracking-[-0.03em] leading-none tabular-nums">
                    <span>{DEMO_READINESS.score}</span>
                    <span className="ml-1.5 text-[26px] sm:text-[28px] text-white/50">
                      / 100
                    </span>
                  </div>

                  <p className="mt-3 text-[12.5px] text-white/85">
                    {verifiedCount} of {DEMO_DOCUMENTS.length} core documents aligned
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
