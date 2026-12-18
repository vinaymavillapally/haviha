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
      deltaArrow: "↗",
      deltaAccent: "text-[#1f7a4c]",
      deltaLabel: "4 aligned for review",
      icon: DocumentIcon,
    },
    {
      title: "Critical Issues",
      href: "/documents?doc=aadhaar",
      primary: String(criticalCount),
      secondary: " active",
      deltaArrow: "↗",
      deltaAccent: "text-[#c8372d]",
      deltaLabel: "need attention before lock",
      icon: AlertTriangleIcon,
    },
    {
      title: "Matched Schemes",
      href: "/eligibility",
      primary: String(DEMO_OPPORTUNITIES.length),
      secondary: " schemes",
      deltaArrow: "↗",
      deltaAccent: "text-[#1f7a4c]",
      deltaLabel: "primary & alternatives",
      icon: CompassIcon,
    },
    {
      title: "Rescue Drafts",
      href: "/rescue",
      primary: String(DEMO_RESCUE_SCENARIOS.length),
      secondary: " ready",
      deltaArrow: "↗",
      deltaAccent: "text-[#2563eb]",
      deltaLabel: "English & తెలుగు",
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
            className="ref-card p-6 flex flex-col justify-between min-h-[164px] hover:shadow-[0_14px_34px_-12px_rgba(37,99,235,0.14)] transition-shadow group"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-text text-[15px] font-normal text-[#26282e] leading-snug">
                {tile.title}
              </h3>
              <Icon className="h-4 w-4 text-[#a1a3aa] group-hover:text-[#2563eb] transition-colors shrink-0 mt-0.5" />
            </div>

            <div className="mt-5">
              <div className="font-display text-[32px] font-medium tracking-[-0.03em] leading-none tabular-nums">
                <span className="text-[#111214]">{tile.primary}</span>
                <span className="text-[#9a9ca3]">{tile.secondary}</span>
              </div>
              <p className="mt-2.5 text-[12px] text-[#8e9098]">
                <span className={`font-medium ${tile.deltaAccent}`}>
                  {tile.deltaArrow}
                </span>{" "}
                {tile.deltaLabel}
              </p>
            </div>
          </Link>
        );
      })}
    </section>
  );
}
