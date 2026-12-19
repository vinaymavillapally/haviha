"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import {
  ArrowRightIcon,
  EyeIcon,
  EyeSlashIcon,
  HavihaMark,
  SuccessIcon,
} from "@/components/Icons";
import { useStudentSession } from "@/components/providers/StudentSessionProvider";
import { Button } from "@/components/ui/Button";
import { FadeInSection } from "@/components/ui/MotionPrimitives";
import { StatusBadge, StatusIndicator } from "@/components/ui/StatusPill";
import { getErrorMessage } from "@/lib/api/client";

interface PasswordCheck {
  id: string;
  label: string;
  passed: boolean;
}

function evaluatePasswordStrength(password: string): {
  checks: PasswordCheck[];
  passedCount: number;
  label: string;
  semantic: "danger" | "warning" | "info" | "success";
} {
  const checks: PasswordCheck[] = [
    { id: "len", label: "At least 8 characters", passed: password.length >= 8 },
    { id: "upper", label: "One uppercase letter (A-Z)", passed: /[A-Z]/.test(password) },
    { id: "lower", label: "One lowercase letter (a-z)", passed: /[a-z]/.test(password) },
    { id: "digit", label: "One number (0-9)", passed: /\d/.test(password) },
    {
      id: "special",
      label: "One special character (!@#$...)",
      passed: /[^A-Za-z0-9\s]/.test(password),
    },
  ];
  const passedCount = checks.filter((c) => c.passed).length;

  if (!password) {
    return { checks, passedCount, label: "Not entered", semantic: "warning" };
  }
  if (passedCount <= 2) {
    return { checks, passedCount, label: "Weak", semantic: "danger" };
  }
  if (passedCount <= 4) {
    return { checks, passedCount, label: "Fair", semantic: "warning" };
  }
  return { checks, passedCount, label: "Strong", semantic: "success" };
}

export default function RegisterPage() {
  const router = useRouter();
  const { register, initializing, authenticated } = useStudentSession();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);
  const allPasswordChecksPass = strength.passedCount === strength.checks.length;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (!allPasswordChecksPass) {
      setError("Please satisfy all password strength requirements before continuing.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Password and confirm password do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await register({
        full_name: trimmedName,
        email: trimmedEmail,
        password,
        confirm_password: confirmPassword,
      });
      router.replace("/eligibility?onboarding=1");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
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
    <div className="py-4 sm:py-8 lg:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start max-w-[1040px] mx-auto">
        {/* Left: Onboarding Overview */}
        <FadeInSection className="lg:col-span-5 space-y-5 lg:pt-4">
          <div className="inline-flex items-center gap-2 overview-glass-pill rounded-full px-3.5 py-1.5">
            <HavihaMark className="h-5 w-5" />
            <span className="text-[12px]/[16px] font-medium text-[#454B48]">
              New Student Onboarding
            </span>
          </div>

          <div className="space-y-3">
            <h1 className="text-[32px]/[38px] sm:text-[40px]/[44px] font-medium tracking-[-0.02em] text-[#111111]">
              Create your personal scholarship account.
            </h1>
            <p className="text-[15px]/[24px] text-[#454B48]">
              Start with an isolated student workspace. We initialize your
              profile with empty academic fields so you enter only your verified
              details.
            </p>
          </div>

          <div className="overview-solid-tile p-5 space-y-3">
            <p className="text-[14px]/[20px] font-medium text-[#111111]">
              What happens after registration
            </p>
            <ol className="space-y-2.5 text-[13px]/[20px] text-[#6B716E]">
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E3FAEA] text-[11px] font-medium text-[#137A37] mt-0.5">
                  1
                </span>
                <span>
                  Your account is created with Argon2id password protection and
                  an individual student profile.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E3FAEA] text-[11px] font-medium text-[#137A37] mt-0.5">
                  2
                </span>
                <span>
                  You&apos;ll be guided to enter your Telangana district, social
                  category, income, and college details.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E3FAEA] text-[11px] font-medium text-[#137A37] mt-0.5">
                  3
                </span>
                <span>
                  Upload and verify documents or track scholarship applications
                  privately under your own account.
                </span>
              </li>
            </ol>
          </div>
        </FadeInSection>

        {/* Right: Registration Form Card */}
        <FadeInSection delay={0.05} className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="overview-glass-card p-5 sm:p-7 space-y-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[20px]/[28px] font-medium tracking-[-0.01em] text-[#111111]">
                  Create account
                </h2>
                <p className="mt-0.5 text-[13px]/[18px] text-[#6B716E]">
                  No shared demo data will be attached to this account.
                </p>
              </div>
              <StatusBadge status="info" label="Student Account" size="sm" />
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
                  htmlFor="reg-full-name"
                  className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                >
                  Full name
                </label>
                <input
                  id="reg-full-name"
                  name="full_name"
                  type="text"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your name as on SSC Memo"
                  className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[14px]/[20px] text-[#111111] placeholder:text-[#8A8F8C]"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                >
                  Email address
                </label>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white px-3.5 text-[14px]/[20px] text-[#111111] placeholder:text-[#8A8F8C]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white pl-3.5 pr-11 text-[14px]/[20px] text-[#111111] placeholder:text-[#8A8F8C]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full text-[#6B716E] hover:bg-[#F5F5F5] hover:text-[#111111] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111]"
                    >
                      {showPassword ? (
                        <EyeSlashIcon size={17} />
                      ) : (
                        <EyeIcon size={17} />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm-password"
                    className="block text-[13px]/[18px] font-medium text-[#111111] mb-1.5"
                  >
                    Confirm password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-confirm-password"
                      name="confirm_password"
                      type={showConfirm ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="finvero-input h-11 w-full rounded-[14px] border border-[#DADEDB] bg-white pl-3.5 pr-11 text-[14px]/[20px] text-[#111111] placeholder:text-[#8A8F8C]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((prev) => !prev)}
                      aria-label={
                        showConfirm
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                      className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full text-[#6B716E] hover:bg-[#F5F5F5] hover:text-[#111111] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111]"
                    >
                      {showConfirm ? (
                        <EyeSlashIcon size={17} />
                      ) : (
                        <EyeIcon size={17} />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Password Strength Feedback */}
              <div className="rounded-[14px] bg-[#F5F5F5] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px]/[16px] font-medium text-[#111111]">
                    Password strength
                  </span>
                  <StatusIndicator
                    status={strength.semantic}
                    label={strength.label}
                  />
                </div>
                <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
                  {strength.checks.map((chk, idx) => (
                    <span
                      key={chk.id}
                      className={`h-1.5 rounded-full transition-colors ${
                        idx < strength.passedCount
                          ? strength.passedCount === 5
                            ? "bg-[#1FA24A]"
                            : strength.passedCount >= 3
                              ? "bg-[#E5A100]"
                              : "bg-[#D64545]"
                          : "bg-[#DADEDB]"
                      }`}
                    />
                  ))}
                </div>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
                  {strength.checks.map((chk) => (
                    <li
                      key={chk.id}
                      className={`flex items-center gap-1.5 text-[12px]/[16px] ${
                        chk.passed ? "text-[#137A37]" : "text-[#6B716E]"
                      }`}
                    >
                      <SuccessIcon
                        size={14}
                        className={
                          chk.passed ? "text-[#1FA24A]" : "text-[#8A8F8C]"
                        }
                      />
                      <span>{chk.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={submitting}
              className="w-full shadow-[0_6px_16px_-6px_rgba(10,10,10,0.45)]"
            >
              <span>{submitting ? "Creating account..." : "Create account"}</span>
              <ArrowRightIcon size={16} />
            </Button>

            <div className="pt-3 border-t border-[#ECEEEC] flex items-center justify-between gap-2 text-[13px]/[18px]">
              <span className="text-[#6B716E]">Already have an account?</span>
              <Link
                href="/login"
                className="font-medium text-[#111111] underline decoration-[#5EEA8F] decoration-2 underline-offset-4 hover:text-[#0B3D2A]"
              >
                Sign in
              </Link>
            </div>
          </form>
        </FadeInSection>
      </div>
    </div>
  );
}
