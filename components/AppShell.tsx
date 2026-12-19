"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { m, useReducedMotion } from "motion/react";
import { useStudentSession } from "@/components/providers/StudentSessionProvider";
import { PageEntrance } from "@/components/ui/MotionPrimitives";
import {
  DocumentsNavIcon,
  EligibilityNavIcon,
  HavihaMark,
  OverviewNavIcon,
  RescueNavIcon,
  TrackerNavIcon,
} from "@/components/Icons";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Overview",
    mobileLabel: "Overview",
    icon: OverviewNavIcon,
  },
  {
    href: "/eligibility",
    label: "Eligibility & Alternatives",
    mobileLabel: "Eligibility",
    icon: EligibilityNavIcon,
  },
  {
    href: "/documents",
    label: "Documents & Health",
    mobileLabel: "Documents",
    icon: DocumentsNavIcon,
  },
  {
    href: "/rescue",
    label: "Rescue Assistant",
    mobileLabel: "Rescue",
    icon: RescueNavIcon,
  },
  {
    href: "/tracker",
    label: "Application Tracker",
    mobileLabel: "Tracker",
    icon: TrackerNavIcon,
  },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isOverview = pathname === "/";
  const prefersReduced = useReducedMotion();
  const { student, initializing, sessionError, retrySession } =
    useStudentSession();

  const studentInitial = student?.full_name?.trim()?.[0]?.toUpperCase() ?? "H";
  const badgeLabel = initializing
    ? "Connecting profile..."
    : sessionError
      ? "Backend offline"
      : student
        ? `${student.category} · ${student.district} (Synthetic Demo)`
        : "Synthetic Demo · Telangana";

  return (
    <div className="min-h-screen flex flex-col text-[#111111] relative overflow-x-clip">
      {isOverview ? (
        <div
          aria-hidden="true"
          data-overview-atmosphere
          className="overview-atmosphere"
        />
      ) : null}

      {/* Top Bar: 56px mobile, 72px tablet/desktop */}
      <header className="relative z-10 h-14 sm:h-[72px] px-4 sm:px-6 lg:pl-6 lg:pr-8 flex items-center justify-between gap-3 shrink-0">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 rounded-full focus-visible:outline-2 focus-visible:outline-[#111111] focus-visible:outline-offset-2"
        >
          <HavihaMark className="h-7 w-7" />
          <span className="text-[18px]/[24px] font-semibold tracking-tight text-[#111111]">
            HAVIHA
          </span>
        </Link>

        {/* Existing top-right context only (no invented search/bell/settings) */}
        <div className="flex items-center gap-3">
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px]/[16px] font-medium ${
              isOverview
                ? "overview-glass-pill text-[#454B48]"
                : "bg-white border border-[#ECEEEC] text-[#6B716E] shadow-[0_1px_2px_rgba(17,17,17,0.04)]"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                sessionError ? "bg-[#D64545]" : "bg-[#5EEA8F]"
              }`}
            />
            {badgeLabel}
          </span>
          <span
            title={
              student
                ? `${student.full_name} (ID #${student.id})`
                : "HAVIHA student profile"
            }
            aria-label={
              student
                ? `${student.full_name} profile`
                : "HAVIHA demonstration profile"
            }
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-[#0A0A0A] text-white text-[14px]/[20px] font-medium"
          >
            {studentInitial}
          </span>
        </div>
      </header>

      {/* Fixed Left Icon Rail (>= 640px) */}
      <nav
        aria-label="Primary navigation"
        className="hidden sm:flex fixed left-4 top-24 z-30 w-14 flex-col items-center gap-2 rounded-full bg-white border border-[#ECEEEC] p-1.5 shadow-[0_1px_2px_rgba(17,17,17,0.04),0_8px_24px_-8px_rgba(17,17,17,0.06)]"
      >
        {NAV_ITEMS.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <div key={item.href} className="relative group">
              <Link
                href={item.href}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={`relative flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#111111] focus-visible:outline-offset-2 ${
                  active
                    ? "text-[#0A0A0A]"
                    : "bg-transparent text-[#6B716E] hover:bg-[#F5F5F5] hover:text-[#111111]"
                }`}
              >
                {active && (
                  <m.span
                    layoutId="desktop-rail-pill"
                    transition={
                      prefersReduced
                        ? { duration: 0 }
                        : {
                            type: "spring",
                            stiffness: 420,
                            damping: 34,
                            mass: 0.75,
                          }
                    }
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-[#5EEA8F] ring-4 ring-[#5EEA8F]/25"
                  />
                )}
                <span className="relative z-10 flex items-center justify-center">
                  <Icon size={20} />
                </span>
              </Link>
              <span
                role="tooltip"
                className="pointer-events-none opacity-0 group-hover:opacity-100 group-[&:has(:focus-visible)]:opacity-100 transition-opacity duration-150 absolute left-[56px] top-1/2 -translate-y-1/2 rounded-full bg-[#0A0A0A] text-white px-3 py-1.5 text-[12px]/[16px] font-medium whitespace-nowrap shadow-[0_1px_3px_rgba(17,17,17,0.08)]"
              >
                {item.label}
              </span>
            </div>
          );
        })}
      </nav>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 sm:ml-[88px] pb-[88px] sm:pb-10">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-2">
          {sessionError ? (
            <div
              role="alert"
              className="mb-4 rounded-[16px] border border-[#FDE4E4] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-[0_1px_2px_rgba(17,17,17,0.04)]"
            >
              <p className="text-[13px]/[18px] text-[#B02A2A]">
                {sessionError}
              </p>
              <button
                type="button"
                onClick={() => void retrySession()}
                className="h-8 rounded-full bg-[#0A0A0A] px-4 text-[12px]/[16px] font-medium text-white hover:bg-[#262626] cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          ) : null}
          <PageEntrance routeKey={pathname}>{children}</PageEntrance>
        </div>
      </main>

      {/* Fixed Bottom Tab Bar (< 640px) */}
      <nav
        aria-label="Mobile navigation"
        className="sm:hidden fixed inset-x-0 bottom-0 z-40 h-[calc(64px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-white border-t border-[#ECEEEC] grid grid-cols-5"
      >
        {NAV_ITEMS.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className="flex flex-col items-center justify-center gap-0.5 px-1 focus-visible:outline-2 focus-visible:outline-[#111111]"
            >
              <span
                className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                  active
                    ? "text-[#111111]"
                    : "bg-transparent text-[#6B716E]"
                }`}
              >
                {active && (
                  <m.span
                    layoutId="mobile-tab-pill"
                    transition={
                      prefersReduced
                        ? { duration: 0 }
                        : {
                            type: "spring",
                            stiffness: 420,
                            damping: 34,
                            mass: 0.75,
                          }
                    }
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-[#E3FAEA]"
                  />
                )}
                <span className="relative z-10 flex items-center justify-center">
                  <Icon size={22} />
                </span>
              </span>
              <span
                className={`text-[11px]/[14px] font-medium truncate max-w-full ${
                  active ? "text-[#111111]" : "text-[#6B716E]"
                }`}
              >
                {item.mobileLabel}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
