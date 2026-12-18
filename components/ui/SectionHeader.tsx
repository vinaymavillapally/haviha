import type { ReactNode } from "react";

export function SectionHeader({
  eyebrow,
  title,
  description,
  rightSlot,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  rightSlot?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
      <div>
        {eyebrow ? (
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#2563eb] mb-1">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="font-display text-[20px] sm:text-[22px] font-medium tracking-[-0.02em] text-[#111214]">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-[13.5px] text-[#52555d] max-w-2xl">
            {description}
          </p>
        ) : null}
      </div>
      {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
    </div>
  );
}
