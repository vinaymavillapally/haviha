import Link from "next/link";
import {
  ArrowUpRightIcon,
  CompassIcon,
  DocumentIcon,
  RescueNavIcon,
  WarningStatusIcon,
} from "@/components/Icons";
import { StatusIndicator, type SemanticStatus } from "@/components/ui/StatusPill";
import {
  DEMO_CRITICAL_ISSUES,
  DEMO_DOCUMENTS,
  DEMO_OPPORTUNITIES,
  DEMO_RESCUE_SCENARIOS,
} from "@/lib/demo-data";

export function ProtectionTilesGrid() {
  const verifiedDocs = DEMO_DOCUMENTS.filter(
    (doc) => doc.status === "verified"
  ).length;
  const criticalCount = DEMO_CRITICAL_ISSUES.filter(
    (issue) => issue.severity === "critical"
  ).length;

  const tiles: {
    title: string;
    caption: string;
    href: string;
    value: string;
    status: SemanticStatus;
    statusLabel: string;
    icon: typeof DocumentIcon;
  }[] = [
    {
      title: "Core Documents",
      caption: "Vault readiness",
      href: "/documents",
      value: `${verifiedDocs} / ${DEMO_DOCUMENTS.length}`,
      status: "success",
      statusLabel: "4 aligned",
      icon: DocumentIcon,
    },
    {
      title: "Critical Issues",
      caption: "Docs & holds",
      href: "/documents?doc=aadhaar",
      value: `${criticalCount} active`,
      status: "warning",
      statusLabel: "Needs fix",
      icon: WarningStatusIcon,
    },
    {
      title: "Matched Schemes",
      caption: "Eligibility demos",
      href: "/eligibility",
      value: `${DEMO_OPPORTUNITIES.length}`,
      status: "success",
      statusLabel: "Matched",
      icon: CompassIcon,
    },
    {
      title: "Rescue Drafts",
      caption: "EN & తెలుగు",
      href: "/rescue",
      value: `${DEMO_RESCUE_SCENARIOS.length} ready`,
      status: "info",
      statusLabel: "Prepared",
      icon: RescueNavIcon,
    },
  ];

  return (
    <section
      aria-label="Scholarship protection metrics"
      className="flex flex-col h-full"
    >
      {/* Header row above 2x2 grid (Section 5) */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
          Protection Summary
        </h2>
        <Link
          href="/documents"
          className="inline-flex items-center h-8 px-2 rounded-full text-[13px]/[18px] font-medium text-[#454B48] hover:text-[#111111] hover:bg-white/60 transition-colors"
        >
          View More
        </Link>
      </div>

      {/* Solid white 2x2 tiles (Section 4: keep solid white, no glass effects) */}
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-4 flex-1">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.title}
              href={tile.href}
              className="group overview-solid-tile finvero-card-interactive p-4 min-h-[112px] sm:min-h-[120px] flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-[#111111]"
            >
              {/* Top row: 36px circle icon + title/caption + 32px ArrowUpRight circle */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-0 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111] transition-colors group-hover:bg-[#E3FAEA]">
                    <Icon size={18} />
                  </span>
                  <div className="sm:ml-2.5 min-w-0">
                    <p className="text-[13px]/[18px] sm:text-[14px]/[20px] font-medium text-[#111111]">
                      {tile.title}
                    </p>
                    <p className="text-[11px]/[14px] text-[#6B716E] mt-0.5">
                      {tile.caption}
                    </p>
                  </div>
                </div>

                <span
                  aria-hidden="true"
                  className="overview-tile-arrow flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111] transition-transform duration-150 group-hover:translate-x-[1px] group-hover:-translate-y-[1px]"
                >
                  <ArrowUpRightIcon size={16} />
                </span>
              </div>

              {/* Bottom row: 22/28 value left, restrained status right */}
              <div className="mt-auto pt-3 sm:pt-4 flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[20px]/[26px] sm:text-[22px]/[28px] font-medium text-[#111111] tabular-nums">
                  {tile.value}
                </span>
                <StatusIndicator
                  status={tile.status}
                  label={tile.statusLabel}
                  showIcon={false}
                />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
