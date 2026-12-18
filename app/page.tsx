import { HeroReadiness } from "@/components/overview/HeroReadiness";
import { DocumentHealthChartCard } from "@/components/overview/DocumentHealthChartCard";
import { ProtectionTilesGrid } from "@/components/overview/ProtectionTilesGrid";
import { CriticalAndActivityCard } from "@/components/overview/CriticalAndActivityCard";
import { ContextualAssistantCard } from "@/components/overview/ContextualAssistantCard";

export default function OverviewPage() {
  return (
    <div className="pb-12">
      {/* 1. Hero: Scholarship Readiness Score & Stacked Frosted Pass */}
      <HeroReadiness />

      {/* Reference-matched 2-row Bento Grid */}
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 relative z-10 space-y-4">
        {/* Upper Bento Row: Document & Application Health Chart + 2x2 Protection Tiles */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7">
            <DocumentHealthChartCard />
          </div>
          <div className="lg:col-span-5">
            <ProtectionTilesGrid />
          </div>
        </div>

        {/* Lower Bento Row: Critical Issues & Agent Activity + Contextual Assistant */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7">
            <CriticalAndActivityCard />
          </div>
          <div className="lg:col-span-5">
            <ContextualAssistantCard />
          </div>
        </div>
      </div>
    </div>
  );
}
