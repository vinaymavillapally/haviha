import Link from "next/link";
import {
  AlertTriangleIcon,
  CompassIcon,
  DocumentIcon,
  ShieldCheckIcon,
} from "@/components/Icons";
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

  const tiles = [
    {
      title: "Core Documents",
      href: "/documents",
      primary: String(verifiedDocs),
      secondary: `/${DEMO_DOCUMENTS.length}`,
      delta: "4 aligned · 2 need action",
      deltaTone: "text-[#52555d]",
      icon: DocumentIcon,
    },
    {
      title: "Critical Issues",
      href: "/documents?doc=aadhaar",
      primary: String(criticalCount),
      secondary: " blockers",
      delta: "↗ Aadhaar mismatch · Fee missing",
      deltaTone: "text-[#d93829]",
      icon: AlertTriangleIcon,
    },
    {
      title: "Matched Schemes",
      href: "/eligibility",
      primary: String(DEMO_OPPORTUNITIES.length),
      secondary: " demos",
      delta: "↗ Primary & alternative finder",
      deltaTone: "text-[#15803d]",
      icon: CompassIcon,
    },
    {
      title: "Rescue Drafts",
      href: "/rescue",
      primary: String(DEMO_RESCUE_SCENARIOS.length),
      secondary: " ready",
      delta: "↗ English & తెలుగు letters",
      deltaTone: "text-[#2563eb]",
      icon: ShieldCheckIcon,
    },
  ] as const;

  return (
    <section
      aria-label="Scholarship protection metrics"
      className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-full"
    >
      {tiles.map((tile) => {
        const Icon = tile.icon;
        return (
          <Link
            key={tile.title}
            href={tile.href}
            className="ref-card p-5 flex flex-col justify-between min-h-[158px] hover:border-[#2563eb]/35 hover:shadow-[0_14px_34px_-16px_rgba(37,99,235,0.22)] transition-all group"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-text text-[14px] font-normal text-[#1e2025] leading-snug">
                {tile.title}
              </h3>
              <Icon className="h-4 w-4 text-[#9a9ca3] group-hover:text-[#2563eb] transition-colors shrink-0 mt-0.5" />
            </div>

            <div className="mt-4">
              <div className="font-display text-[28px] sm:text-[30px] font-medium tracking-[-0.025em] leading-none tabular-nums">
                <span className="text-[#111214]">{tile.primary}</span>
                <span className="text-[#9a9ca3]">{tile.secondary}</span>
              </div>
              <p className={`mt-2 text-[11.5px] font-medium ${tile.deltaTone}`}>
                {tile.delta}
              </p>
            </div>
          </Link>
        );
      })}
    </section>
  );
}
