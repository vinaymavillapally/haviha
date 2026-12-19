"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { m, useReducedMotion } from "motion/react";
import { useStudentSession } from "@/components/providers/StudentSessionProvider";
import { PageEntrance } from "@/components/ui/MotionPrimitives";
import {
  DocumentsNavIcon,
  EligibilityNavIcon,
  HavihaMark,
  OverviewNavIcon,
  RescueNavIcon,
  ScholarshipsNavIcon,
  SignOutIcon,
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
    href: "/scholarships",
    label: "Scholarships",
    mobileLabel: "Schemes",
    icon: ScholarshipsNavIcon,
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
    mobileLabel: "Docs",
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

const AUTH_ROUTES = new Set(["/login", "/register"]);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthRoute = AUTH_ROUTES.has(pathname);
  const isOverview = pathname === "/";
  const prefersReduced = useReducedMotion();
  const {
    user,
    student,
    authenticated,
    isDemoAccount,
    initializing,
    sessionError,
    logout,
    retrySession,
  } = useStudentSession();
  const [signingOut, setSigningOut] = useState(false);

  const showProtectedNav = authenticated && !isAuthRoute;
  const showAtmosphere = isOverview || isAuthRoute;

  const studentInitial =
    (user?.full_name ?? student?.full_name)?.trim()?.[0]?.toUpperCase() ?? "H";

  const badgeLabel = initializing
    ? "Verifying session..."
    : sessionError
      ? "Backend offline"
      : !authenticated || !student
        ? "Account Access"
        : isDemoAccount
          ? `${student.category ?? "BC-B"} · ${student.district ?? "Hyderabad"} (Synthetic Demo)`
          : student.profile_completed
            ? `${student.category} · ${student.district}`
            : "Complete Student Profile";

  async function handleLogout() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col text-[#111111] relative overflow-x-clip">
      {showAtmosphere ? (
        <div
          aria-hidden="true"
          data-overview-atmosphere
          className="overview-atmosphere"
        />
      ) : null}

      {/* Top Bar: 56px mobile, 72px tablet/desktop */}
      <header className="relative z-10 h-14 sm:h-[72px] px-4 sm:px-6 lg:pl-6 lg:pr-8 flex items-center justify-between gap-3 shrink-0">
        <Link
          href={authenticated ? "/" : "/login"}
          className="inline-flex items-center gap-2.5 rounded-full focus-visible:outline-2 focus-visible:outline-[#111111] focus-visible:outline-offset-2"
        >
          <HavihaMark className="h-7 w-7" />
          <span className="text-[18px]/[24px] font-semibold tracking-tight text-[#111111]">
            HAVIHA
          </span>
        </Link>

        {showProtectedNav ? (
          <div className="flex items-center gap-2 sm:gap-3">
            {student && !student.profile_completed && !isDemoAccount ? (
              <Link
                href="/eligibility?onboarding=1"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#FFF3D6] border border-[#F5DFA6] px-3 py-1.5 text-[12px]/[16px] font-medium text-[#8A5A00] hover:bg-[#FDE8B8] transition-colors"
              >
                <span className="h-2 w-2 rounded-full bg-[#E5A100]" />
                {badgeLabel}
              </Link>
            ) : (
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
            )}

            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={signingOut}
              aria-label="Sign out"
              className={`haviha-btn-interactive inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px]/[16px] font-medium cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#111111] ${
                isOverview
                  ? "overview-glass-pill text-[#111111] hover:bg-white"
                  : "bg-white border border-[#ECEEEC] text-[#111111] shadow-[0_1px_2px_rgba(17,17,17,0.04)] hover:bg-[#F5F5F5]"
              }`}
            >
              <SignOutIcon size={15} />
              <span className="hidden xs:inline sm:inline">
                {signingOut ? "Signing out..." : "Sign out"}
              </span>
            </button>

            <span
              title={
                user
                  ? `${user.full_name} (${user.email})`
                  : "HAVIHA student account"
              }
              aria-label={
                user ? `${user.full_name} account` : "HAVIHA student account"
              }
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-[#0A0A0A] text-white text-[14px]/[20px] font-medium shrink-0"
            >
              {studentInitial}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            {pathname === "/register" ? (
              <Link
                href="/login"
                className="overview-glass-pill haviha-btn-interactive inline-flex h-9 items-center rounded-full px-4 text-[13px]/[18px] font-medium text-[#111111]"
              >
                Sign in
              </Link>
            ) : pathname === "/login" ? (
              <Link
                href="/register"
                className="overview-glass-pill haviha-btn-interactive inline-flex h-9 items-center rounded-full px-4 text-[13px]/[18px] font-medium text-[#111111]"
              >
                Create account
              </Link>
            ) : null}
          </div>
        )}
      </header>

      {/* Fixed Left Icon Rail (>= 640px) — hidden when logged out */}
      {showProtectedNav ? (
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
      ) : null}

      {/* Main Content Area */}
      <main
        className={`relative z-10 flex-1 ${
          showProtectedNav ? "sm:ml-[88px] pb-[88px] sm:pb-10" : "pb-10"
        }`}
      >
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

          {!isAuthRoute && (initializing || (!authenticated && !sessionError)) ? (
            <div
              className="min-h-[60vh] flex items-center justify-center"
              aria-live="polite"
            >
              <div className="finvero-card px-6 py-5 text-center space-y-1.5">
                <p className="text-[14px]/[20px] font-medium text-[#111111]">
                  {initializing
                    ? "Checking your HAVIHA session..."
                    : "Redirecting to sign in..."}
                </p>
                <p className="text-[12px]/[16px] text-[#6B716E]">
                  Your scholarship records stay isolated to your account.
                </p>
              </div>
            </div>
          ) : (
            <PageEntrance routeKey={pathname}>{children}</PageEntrance>
          )}
        </div>
      </main>

      {/* Fixed Bottom Tab Bar (< 640px) — hidden when logged out */}
      {showProtectedNav ? (
        <nav
          aria-label="Mobile navigation"
          className="sm:hidden fixed inset-x-0 bottom-0 z-40 h-[calc(64px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-white border-t border-[#ECEEEC] grid grid-cols-6"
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
                className="flex flex-col items-center justify-center gap-0.5 px-0.5 focus-visible:outline-2 focus-visible:outline-[#111111]"
              >
                <span
                  className={`relative flex h-8 w-11 items-center justify-center rounded-full transition-colors ${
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
                  className={`text-[10px]/[13px] font-medium truncate max-w-full ${
                    active ? "text-[#111111]" : "text-[#6B716E]"
                  }`}
                >
                  {item.mobileLabel}
                </span>
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
