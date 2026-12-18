import { HeroReadiness } from "@/components/overview/HeroReadiness";
import { DocumentHealthChartCard } from "@/components/overview/DocumentHealthChartCard";
import { ProtectionTilesGrid } from "@/components/overview/ProtectionTilesGrid";
import { CriticalAndActivityCard } from "@/components/overview/CriticalAndActivityCard";
import { ContextualAssistantCard } from "@/components/overview/ContextualAssistantCard";
import { StaggerGroup, StaggerItem } from "@/components/ui/MotionPrimitives";

export default function OverviewPage() {
  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Hero (no card) + Action Row */}
      <HeroReadiness />

      <StaggerGroup className="space-y-6 sm:space-y-8">
        {/* Row 1: Slot A (7 cols) + Slot B 2x2 (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
          <StaggerItem className="lg:col-span-7">
            <DocumentHealthChartCard />
          </StaggerItem>
          <StaggerItem className="lg:col-span-5">
            <ProtectionTilesGrid />
          </StaggerItem>
        </div>

        {/* Row 2: Critical Issues & Activity (7 cols) + Contextual Assistant (5 cols) per Decision 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
          <StaggerItem className="lg:col-span-7">
            <CriticalAndActivityCard />
          </StaggerItem>
          <StaggerItem className="lg:col-span-5">
            <ContextualAssistantCard />
          </StaggerItem>
        </div>
      </StaggerGroup>
    </div>
  );
}
