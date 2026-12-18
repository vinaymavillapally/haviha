"use client";

import { useEffect, useRef, type ReactNode } from "react";
import {
  animate,
  domAnimation,
  LazyMotion,
  MotionConfig,
  m,
  useReducedMotion,
  type Variants,
} from "motion/react";

export const HAVIHA_EASE = [0.22, 1, 0.36, 1] as const;

export const staggerContainerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.02,
    },
  },
};

export const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.28,
      ease: HAVIHA_EASE,
    },
  },
};

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}

export function PageEntrance({
  routeKey,
  children,
  className = "",
}: {
  routeKey: string;
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <m.div
      key={routeKey}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={
        prefersReduced ? { duration: 0 } : { duration: 0.18, ease: HAVIHA_EASE }
      }
      className={className}
    >
      {children}
    </m.div>
  );
}

export function StaggerGroup({
  children,
  className = "",
  viewportOnce = false,
}: {
  children: ReactNode;
  className?: string;
  viewportOnce?: boolean;
}) {
  const prefersReduced = useReducedMotion();
  const variants: Variants = prefersReduced
    ? { hidden: {}, visible: { transition: { staggerChildren: 0 } } }
    : staggerContainerVariants;

  if (viewportOnce) {
    return (
      <m.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.15 }}
        variants={variants}
        className={className}
      >
        {children}
      </m.div>
    );
  }

  return (
    <m.div
      initial="hidden"
      animate="visible"
      variants={variants}
      className={className}
    >
      {children}
    </m.div>
  );
}

export function StaggerItem({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <m.div
      variants={
        prefersReduced
          ? {
              hidden: { opacity: 0, y: 8 },
              visible: {
                opacity: 1,
                y: 0,
                transition: { duration: 0 },
              },
            }
          : staggerItemVariants
      }
      className={className}
    >
      {children}
    </m.div>
  );
}

export function FadeInSection({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <m.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        prefersReduced
          ? { duration: 0 }
          : { duration: 0.24, delay, ease: HAVIHA_EASE }
      }
      className={className}
    >
      {children}
    </m.div>
  );
}

export function InteractiveSurface({
  children,
  className = "",
  hoverY = -2,
}: {
  children: ReactNode;
  className?: string;
  hoverY?: number;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <m.div
      whileHover={prefersReduced ? undefined : { y: hoverY }}
      whileTap={prefersReduced ? undefined : { scale: 0.992 }}
      transition={{ duration: 0.16, ease: HAVIHA_EASE }}
      className={className}
    >
      {children}
    </m.div>
  );
}

export function AnimatedScore({
  value,
  duration = 0.72,
  className = "",
}: {
  value: number;
  duration?: number;
  className?: string;
}) {
  const numberRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = numberRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      el.textContent = String(value);
      return;
    }

    el.textContent = "0";
    const controls = animate(0, value, {
      duration,
      ease: HAVIHA_EASE,
      onUpdate(latest) {
        el.textContent = String(Math.round(latest));
      },
    });

    return () => {
      controls.stop();
    };
  }, [value, duration]);

  return (
    <span
      className={`relative inline-block tabular-nums ${className}`}
      aria-label={String(value)}
    >
      <span className="invisible" aria-hidden="true">
        {value}
      </span>
      <span
        ref={numberRef}
        aria-hidden="true"
        className="absolute inset-0 text-right"
      >
        {value}
      </span>
    </span>
  );
}

export function AnimatedReadinessBar({
  value,
  max = 100,
  className = "",
}: {
  value: number;
  max?: number;
  className?: string;
}) {
  const ratio = Math.max(0, Math.min(1, value / max));
  const prefersReduced = useReducedMotion();

  return (
    <div
      role="progressbar"
      aria-label="Scholarship readiness score"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={`h-1.5 w-full overflow-hidden rounded-full bg-[#0B3D2A]/10 ${className}`}
    >
      <m.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: ratio }}
        transition={
          prefersReduced
            ? { duration: 0 }
            : { duration: 0.72, delay: 0.08, ease: HAVIHA_EASE }
        }
        style={{ transformOrigin: "left center" }}
        className="h-full w-full rounded-full bg-gradient-to-r from-[#1FA24A] to-[#5EEA8F]"
      />
    </div>
  );
}
