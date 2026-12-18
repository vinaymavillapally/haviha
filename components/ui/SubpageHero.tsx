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
    <section className="pt-2 pb-6 sm:pb-8 text-white">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="font-text text-[12px] font-medium uppercase tracking-[0.08em] text-[#93c5fd]">
              {eyebrow}
            </p>
            <h1 className="mt-1.5 font-display text-[30px] sm:text-[36px] font-medium tracking-[-0.025em] leading-[1.14] text-white">
              {title}
            </h1>
            <p className="mt-1.5 font-text text-[13.5px] sm:text-[14px] text-white/80 leading-relaxed">
              {description}
            </p>
          </div>
          {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
        </div>
      </div>
    </section>
  );
}
