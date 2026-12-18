import Link from "next/link";
import type { ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "icon";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "h-11 sm:h-10 px-5 rounded-full bg-[#0A0A0A] text-white text-[14px]/[20px] font-medium hover:bg-[#262626] active:bg-black active:scale-[0.98]",
  secondary:
    "h-11 sm:h-10 px-[18px] rounded-full bg-white text-[#111111] border border-[#ECEEEC] shadow-[0_1px_3px_rgba(17,17,17,0.08)] text-[14px]/[20px] font-medium hover:bg-[#F5F5F5] active:bg-[#ECEEEC]",
  ghost:
    "h-8 px-2 rounded-full bg-transparent text-[#111111] text-[13px]/[18px] font-medium hover:bg-[#F5F5F5] active:bg-[#ECEEEC]",
  icon:
    "h-11 w-11 sm:h-8 sm:w-8 rounded-full bg-[#F5F5F5] text-[#111111] hover:bg-[#ECEEEC] active:scale-[0.98]",
};

const BASE_CLASSES =
  "inline-flex items-center justify-center gap-2 transition-all duration-150 ease-out cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-[#111111] focus-visible:outline-offset-2 whitespace-nowrap";

export function Button({
  variant = "primary",
  className = "",
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  children: ReactNode;
}) {
  return (
    <button
      className={`${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  className = "",
  children,
  ariaLabel,
  title,
}: {
  href: string;
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
  ariaLabel?: string;
  title?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      title={title}
      className={`${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </Link>
  );
}
