"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HavihaMark, ShieldCheckIcon } from "@/components/Icons";

const NAV_ROUTES = [
  { href: "/", label: "Overview" },
  { href: "/eligibility", label: "Eligibility & Alternatives" },
  { href: "/documents", label: "Documents & Health" },
  { href: "/rescue", label: "Rescue Assistant" },
  { href: "/tracker", label: "Tracker" },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isOverview = pathname === "/";

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f5f7] text-[#111214] relative overflow-x-clip">
      {/* Continuous reference atmospheric blue gradient across nav, hero & upper bento edge */}
      {isOverview ? (
        <div
          aria-hidden="true"
          className="hero-blue-horizon pointer-events-none absolute inset-x-0 top-0 h-[760px] sm:h-[670px] lg:h-[560px]"
        />
      ) : null}

      <header
        className={
          isOverview
            ? "relative z-10 text-white"
            : "relative z-10 bg-white/90 backdrop-blur-md border-b border-black/[0.06] text-[#111214]"
        }
      >
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 py-4 sm:py-5">
            {/* Left Brand Mark (matches reference's crisp minimal top-left emblem) */}
            <Link
              href="/"
              className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] rounded-lg shrink-0"
            >
              <HavihaMark
                className={`h-7 w-7 ${
                  isOverview ? "text-white" : "text-[#102b55]"
                }`}
              />
              <span className="font-display text-[16px] font-semibold tracking-tight">
                HAVIHA
              </span>
            </Link>

            {/* Centered Open Pill Navigation (only active link carries the frosted pill) */}
            <nav
              aria-label="Primary"
              className="hidden lg:flex items-center gap-1"
            >
              {NAV_ROUTES.map((route) => {
                const active =
                  route.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(route.href);

                return (
                  <Link
                    key={route.href}
                    href={route.href}
                    className={`rounded-full px-4 py-1.5 text-[13px] transition-colors whitespace-nowrap ${
                      active
                        ? isOverview
                          ? "bg-white/18 backdrop-blur-md text-white font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                          : "bg-[#102b55] text-white font-medium"
                        : isOverview
                          ? "text-white/80 hover:text-white hover:bg-white/10 font-normal"
                          : "text-[#52555d] hover:text-[#111214] hover:bg-[#f2f3f5] font-normal"
                    }`}
                  >
                    {route.label}
                  </Link>
                );
              })}
            </nav>

            {/* Right Compact Utility Pair (matches reference's 2 circular silhouettes; zero fake notification/profile) */}
            <div className="flex items-center gap-2 shrink-0">
              <span
                title="Synthetic demonstration data"
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-medium ${
                  isOverview
                    ? "bg-white/15 backdrop-blur-md text-white/95 border border-white/15"
                    : "bg-[#eff6ff] text-[#102b55] border border-[#dbeafe]"
                }`}
              >
                <ShieldCheckIcon className="h-3.5 w-3.5" />
                <span>Demo Data</span>
              </span>
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111214] text-white font-display text-[13px] font-semibold shadow-xs"
              >
                H
              </span>
            </div>
          </div>

          {/* Mobile / Tablet Scrollable Pill Navigation */}
          <nav
            aria-label="Mobile Primary"
            className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-3 pt-0.5 no-scrollbar"
          >
            {NAV_ROUTES.map((route) => {
              const active =
                route.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(route.href);

              return (
                <Link
                  key={route.href}
                  href={route.href}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] transition-colors ${
                    active
                      ? isOverview
                        ? "bg-white/20 backdrop-blur-md text-white font-medium"
                        : "bg-[#102b55] text-white font-medium"
                      : isOverview
                        ? "bg-white/10 text-white/85 hover:bg-white/18"
                        : "bg-[#f2f3f5] text-[#52555d]"
                  }`}
                >
                  {route.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="relative z-10 flex-1">{children}</main>

      <footer className="relative z-10 mt-10 border-t border-black/[0.06] bg-[#f4f5f7]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[12px] text-[#52555d]">
          <p>
            <span className="font-semibold text-[#111214]">HAVIHA</span> —
            Student Scholarship Assistance &amp; Protection Prototype (Telangana).
          </p>
          <p>
            Synthetic demonstration data only. Always verify official rules
            and deadlines on TS ePASS / NSP portals.
          </p>
        </div>
      </footer>
    </div>
  );
}
