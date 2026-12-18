"use client";

import { useId } from "react";
import { m, useReducedMotion } from "motion/react";

export interface SegmentOption<T extends string> {
  id: T;
  label: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = "",
}: {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  const pillId = useId();
  const prefersReduced = useReducedMotion();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex h-9 max-w-full items-center rounded-full bg-[#F3F4F3] p-[3px] overflow-x-auto no-scrollbar ${className}`}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`relative h-[30px] shrink-0 whitespace-nowrap rounded-full px-2.5 sm:px-3.5 text-[12px] sm:text-[13px]/[18px] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111] focus-visible:outline-offset-2 ${
              active ? "text-[#111111]" : "text-[#6B716E] hover:text-[#111111]"
            }`}
          >
            {active && (
              <m.span
                layoutId={`segment-pill-${pillId}`}
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : {
                        type: "spring",
                        stiffness: 440,
                        damping: 36,
                        mass: 0.75,
                      }
                }
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-white shadow-[0_1px_3px_rgba(17,17,17,0.08)]"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
