"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ArrowRightIcon,
  EyeIcon,
  EyeSlashIcon,
  HavihaMark,
  LockIcon,
  ShieldCheckIcon,
  SuccessIcon,
} from "@/components/Icons";
import { useStudentSession } from "@/components/providers/StudentSessionProvider";
import { Button } from "@/components/ui/Button";
import { FadeInSection } from "@/components/ui/MotionPrimitives";
import { StatusBadge } from "@/components/ui/StatusPill";
import { getErrorMessage } from "@/lib/api/client";

export default function LoginPage() {
  const router = useRouter();
  const { login, loginDemo, initializing, authenticated } = useStudentSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting || demoLoading) return;
    setError(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Enter your account password.");
      return;
    }

    setSubmitting(true);
    try {
      const session = await login({ email: trimmedEmail, password });
      if (!session.student.profile_completed) {
        router.replace("/eligibility?onboarding=1");
      } else {
        router.replace("/");
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin() {
    if (demoLoading || submitting) return;
    setError(null);
    setDemoLoading(true);
    try {
      await loginDemo();
      router.replace("/");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDemoLoading(false);
    }
  }

  if (initializing || authenticated) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="finvero-card px-6 py-5 text-[14px]/[20px] text-[#6B716E]">
          Loading account session...
        </div>
      </div>
    );
  }

  return (
    <div className="py-4 sm:py-8 lg:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start max-w-[1040px] mx-auto">
        {/* Left: Editorial Overview-aligned intro */}
        <FadeInSection className="lg:col-span-6 space-y-5 lg:pt-4">
          <div className="inline-flex items-center gap-2 overview-glass-pill rounded-full px-3.5 py-1.5">
            <HavihaMark className="h-5 w-5" />
            <span className="text-[12px]/[16px] font-medium text-[#454B48]">
              Telangana Student Scholarship Protection
            </span>
          </div>

          <div className="space-y-3">
            <h1 className="text-[32px]/[38px] sm:text-[40px]/[44px] font-medium tracking-[-0.02em] text-[#111111]">
              Welcome back to your scholarship workspace.
            </h1>
            <p className="text-[15px]/[24px] text-[#454B48] max-w-[46ch]">
              Sign in to access your private student profile, deterministic
              ePASS eligibility checks, document verification vault, and
              application tracker.
            </p>
          </div>

          <div className="overview-solid-tile p-5 space-y-3 max-w-[460px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[14px]/[20px] font-medium text-[#111111]">
                Private Student Isolation
              </span>
              <StatusBadge status="success" label="HttpOnly Cookie Auth" size="sm" />
            </div>
            <ul className="space-y-2 text-[13px]/[20px] text-[#6B716E]">
              <li className="flex items-start gap-2">
                <SuccessIcon size={16} className="text-[#1FA24A] mt-0.5 shrink-0" />
                <span>
                  Your Aadhaar, income certificate, and bank passbook uploads stay
                  isolated to your account.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheckIcon size={16} className="text-[#1FA24A] mt-0.5 shrink-0" />
                <span>
                  Short-lived sessions with automatic token rotation and CSRF
                  protection.
                </span>
              </li>
            </ul>
          </div>
        </FadeInSection>

        {/* Right: Sign In Card + Separated Demo Mode */}
        <FadeInSection delay={0.05} className="lg:col-span-6 space-y-4">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="overview-glass-card p-5 sm:p-7 space-y-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[20px]/[28px] font-medium tracking-[-0.01em] text-[#111111]">
                  Sign in
                </h2>
                <p className="mt-0.5 text-[13px]/[18px] text-[#6B716E]">
                  Use your registered HAVIHA email and password.
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111] shrink-0">
                <LockIcon size={18} />
              </span>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-[14px] border border-[#FDE4E4] bg-white px-4 py-3 text-[13px]/[18px] text-[#B02A2A]"
              >
                {error}
              </div>
            ) : null}

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                >
                  Email address
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[14px]/[20px] text-[#111111] placeholder:text-[#8A8F8C]"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white pl-3.5 pr-11 text-[14px]/[20px] text-[#111111] placeholder:text-[#8A8F8C]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full text-[#6B716E] hover:bg-[#F5F5F5] hover:text-[#111111] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111]"
                  >
                    {showPassword ? <EyeSlashIcon size={17} /> : <EyeIcon size={17} />}
                  </button>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={submitting || demoLoading}
              className="w-full shadow-[0_6px_16px_-6px_rgba(10,10,10,0.45)]"
            >
              <span>{submitting ? "Signing in..." : "Sign in"}</span>
              <ArrowRightIcon size={16} />
            </Button>

            <div className="pt-3 border-t border-[#ECEEEC] flex items-center justify-between gap-2 text-[13px]/[18px]">
              <span className="text-[#6B716E]">New to HAVIHA?</span>
              <Link
                href="/register"
                className="font-medium text-[#111111] underline decoration-[#5EEA8F] decoration-2 underline-offset-4 hover:text-[#0B3D2A]"
              >
                Create an account
              </Link>
            </div>
          </form>

          {/* Clearly Separated Synthetic Demo Entry */}
          <div className="finvero-mint-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[14px]/[20px] font-medium text-[#111111]">
                  Synthetic Demo Account
                </span>
                <StatusBadge status="info" label="Isolated Sandbox" size="sm" />
              </div>
              <p className="text-[12px]/[18px] text-[#454B48]">
                Preview HAVIHA with Ananya Kotha&apos;s pre-populated synthetic
                Telangana documents and application.
              </p>
            </div>

            <Button
              type="button"
              variant="secondary"
              disabled={demoLoading || submitting}
              onClick={() => void handleDemoLogin()}
              className="shrink-0 w-full sm:w-auto"
            >
              {demoLoading ? "Opening demo..." : "Explore Demo"}
            </Button>
          </div>
        </FadeInSection>
      </div>
    </div>
  );
}
