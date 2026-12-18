import type { ReactNode } from "react";

export type PillTone =
  | "neutral"
  | "terracotta"
  | "cobalt"
  | "emerald"
  | "amber"
  | "coral"
  | "ink";

/* Borderless, whisper-soft reference-style pills (no harsh red/outlined stickers) */
const TONE_CLASSES: Record<PillTone, string> = {
  neutral: "bg-[#f3f4f6] text-[#52555d]",
  terracotta: "bg-[#f3f4f6] text-[#102b55]",
  cobalt: "bg-[#eff5ff] text-[#2563eb]",
  emerald: "bg-[#eef7f1] text-[#1f7a4c]",
  amber: "bg-[#faf3ec] text-[#9e5822]",
  coral: "bg-[#fdf3f2] text-[#c8372d]",
  ink: "bg-[#111214] text-white",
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
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[12px] font-medium leading-5 whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
