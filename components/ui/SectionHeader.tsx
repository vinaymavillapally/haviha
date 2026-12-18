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
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#983214] mb-1">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-[#121316]">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-[13.5px] text-[#5c5e64] max-w-2xl">
            {description}
          </p>
        ) : null}
      </div>
      {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
    </div>
  );
}
