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
  neutral: "bg-[#f4f5f7] text-[#52555d] border-black/[0.06]",
  terracotta: "bg-[#eff6ff] text-[#102b55] border-[#dbeafe]",
  cobalt: "bg-[#eff6ff] text-[#2563eb] border-[#dbeafe]",
  emerald: "bg-[#ecfdf3] text-[#15803d] border-[#bbf7d0]",
  amber: "bg-[#fff4eb] text-[#b45309] border-[#fed7aa]",
  coral: "bg-[#fef2f2] text-[#d93829] border-[#fecaca]",
  ink: "bg-[#111214] text-white border-[#111214]",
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
