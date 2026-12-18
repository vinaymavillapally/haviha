"use client";

import type { ReactNode } from "react";
import { m, useReducedMotion } from "motion/react";
import { HAVIHA_EASE } from "@/components/ui/MotionPrimitives";

export interface ArcSegment {
  label: string;
  value: number;
  opacity?: number;
}

const DEFAULT_OPACITIES = [1, 0.7, 0.45, 0.25, 0.15];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
) {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function buildArcPaths(segments: ArcSegment[]) {
  const sorted = [...segments]
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = sorted.reduce((acc, s) => acc + s.value, 0) || 1;
  const gapDeg = 6;
  const usableArc = 180 - Math.max(0, sorted.length - 1) * gapDeg;

  const result: Array<ArcSegment & { opacity: number; d: string }> = [];
  let cursor = 180;

  for (let idx = 0; idx < sorted.length; idx++) {
    const seg = sorted[idx];
    const span = Math.max(6, (seg.value / total) * usableArc);
    const startAngle = cursor;
    const endAngle = Math.min(360, startAngle + span);
    cursor = endAngle + gapDeg;
    const opacity =
      seg.opacity ?? DEFAULT_OPACITIES[idx] ?? DEFAULT_OPACITIES[4];

    result.push({
      ...seg,
      opacity,
      d: describeArc(120, 120, 102, startAngle, endAngle),
    });
  }

  return result;
}

export function MintArcCard({
  title,
  headerRight,
  centerCaption,
  centerValue,
  segments,
}: {
  title: string;
  headerRight?: ReactNode;
  centerCaption: string;
  centerValue: string;
  segments: ArcSegment[];
}) {
  const paths = buildArcPaths(segments);
  const prefersReduced = useReducedMotion();

  return (
    <section className="finvero-mint-card p-4 sm:p-5 flex flex-col justify-between min-h-[300px]">
      <div className="flex items-center justify-between gap-2 min-h-[44px] mb-2">
        <h2 className="text-[16px]/[24px] font-medium text-[#111111]">
          {title}
        </h2>
        {headerRight ? <div className="shrink-0">{headerRight}</div> : null}
      </div>

      {/* Semi-circle SVG Gauge (Section 5 Slot C / Section 7 Row 2) */}
      <div className="relative mx-auto flex flex-col items-center justify-center my-2">
        <svg
          viewBox="0 0 240 132"
          className="w-[200px] h-[110px] sm:w-[240px] sm:h-[130px] overflow-visible"
          aria-hidden="true"
        >
          <path
            d={describeArc(120, 120, 102, 180, 360)}
            fill="none"
            stroke="#ECEEEC"
            strokeWidth="18"
            strokeLinecap="round"
          />
          {paths.map((seg, idx) => (
            <m.path
              key={seg.label}
              d={seg.d}
              fill="none"
              stroke="#5EEA8F"
              strokeOpacity={seg.opacity}
              strokeWidth="18"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : {
                      duration: 0.52,
                      delay: 0.08 + idx * 0.08,
                      ease: HAVIHA_EASE,
                    }
              }
            />
          ))}
        </svg>

        <div className="absolute bottom-1 sm:bottom-2 text-center">
          <p className="text-[13px]/[18px] text-[#6B716E]">{centerCaption}</p>
          <p className="text-[24px]/[32px] sm:text-[28px]/[36px] font-medium tracking-[-0.01em] text-[#111111] tabular-nums">
            {centerValue}
          </p>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-x-4 gap-y-2">
        {paths.map((seg) => (
          <div key={seg.label} className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: "#5EEA8F", opacity: seg.opacity }}
            />
            <span className="text-[12px]/[16px] text-[#111111]">
              {seg.label} ({seg.value})
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
