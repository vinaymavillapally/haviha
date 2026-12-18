import type { ReactNode } from "react";

export function SubpageHero({
  eyebrow,
  title,
  description,
  rightSlot,
}: {
  eyebrow: string;
  title: string;
  description: string;
  rightSlot?: ReactNode;
}) {
  return (
    <section className="pt-3 pb-7 sm:pb-9 text-white">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-xl">
            <p className="font-text text-[12px] font-medium tracking-[0.04em] text-white/70">
              {eyebrow}
            </p>
            <h1 className="mt-1.5 font-display text-[32px] sm:text-[38px] font-medium tracking-[-0.03em] leading-[1.12] text-white">
              {title}
            </h1>
            <p className="mt-2 font-text text-[14px] text-white/80 leading-relaxed">
              {description}
            </p>
          </div>
          {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
        </div>
      </div>
    </section>
  );
}
