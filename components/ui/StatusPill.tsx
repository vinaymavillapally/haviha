import type { ReactNode } from "react";

export type PillTone =
  | "neutral"
  | "terracotta"
  | "cobalt"
  | "emerald"
  | "amber"
  | "coral"
  | "ink";

const TONE_CLASSES: Record<PillTone, string> = {
  neutral: "bg-[#f0efeb] text-[#5c5e64] border-[#e0ddd5]",
  terracotta: "bg-[#fdf1ec] text-[#983214] border-[#f4d2c3]",
  cobalt: "bg-[#eff4ff] text-[#1d4ed8] border-[#dbeafe]",
  emerald: "bg-[#ecfdf3] text-[#15803d] border-[#bbf7d0]",
  amber: "bg-[#fef3c7] text-[#b45309] border-[#fde68a]",
  coral: "bg-[#fef2f2] text-[#b91c1c] border-[#fecaca]",
  ink: "bg-[#121316] text-white border-[#121316]",
};

export function StatusPill({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: PillTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium leading-5 whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
