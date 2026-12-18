import type { ReactNode } from "react";
import {
  DangerStatusIcon,
  InfoStatusIcon,
  NeutralStatusIcon,
  SuccessIcon,
  WarningStatusIcon,
} from "@/components/Icons";

export type SemanticStatus =
  | "success"
  | "info"
  | "warning"
  | "danger"
  | "neutral";

/** Keep PillTone compatible if referenced by existing helpers */
export type PillTone = SemanticStatus | "cobalt" | "emerald" | "amber" | "coral" | "ink" | "terracotta";

export const STATUS_TOKENS: Record<
  SemanticStatus,
  { bg: string; fg: string; dot: string }
> = {
  success: { bg: "#DDF8E5", fg: "#137A37", dot: "#1FA24A" },
  info: { bg: "#E3EEFF", fg: "#1D55B8", dot: "#2F6FDB" },
  warning: { bg: "#FFF3D6", fg: "#8A5A00", dot: "#E5A100" },
  danger: { bg: "#FDE4E4", fg: "#B02A2A", dot: "#D64545" },
  neutral: { bg: "#EEF0EF", fg: "#4F5552", dot: "#8A8F8C" },
};

function mapTone(tone: PillTone): SemanticStatus {
  if (tone === "emerald") return "success";
  if (tone === "cobalt") return "info";
  if (tone === "amber") return "warning";
  if (tone === "coral") return "danger";
  if (tone === "terracotta" || tone === "ink") return "neutral";
  return tone;
}

export function StatusIcon({
  status,
  size = 14,
}: {
  status: SemanticStatus;
  size?: number;
}) {
  const color = STATUS_TOKENS[status].dot;
  if (status === "success") {
    return <SuccessIcon size={size} style={{ color }} className="shrink-0" />;
  }
  if (status === "info") {
    return <InfoStatusIcon size={size} style={{ color }} className="shrink-0" />;
  }
  if (status === "warning") {
    return (
      <WarningStatusIcon size={size} style={{ color }} className="shrink-0" />
    );
  }
  if (status === "danger") {
    return (
      <DangerStatusIcon size={size} style={{ color }} className="shrink-0" />
    );
  }
  return (
    <NeutralStatusIcon size={size} style={{ color }} className="shrink-0" />
  );
}

/**
 * Restrained inline indicator (small coloured dot or icon + muted text).
 * Preferred for list rows, table cells, and secondary metadata (Section 1.4).
 */
export function StatusIndicator({
  status,
  label,
  showIcon = true,
  className = "",
}: {
  status: SemanticStatus;
  label: string;
  showIcon?: boolean;
  className?: string;
}) {
  const token = STATUS_TOKENS[status];
  const textColor =
    status === "danger"
      ? "text-[#B02A2A]"
      : status === "warning"
        ? "text-[#8A5A00]"
        : "text-[#6B716E]";

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[12px]/[16px] font-medium whitespace-nowrap ${textColor} ${className}`}
    >
      {showIcon ? (
        <StatusIcon status={status} size={14} />
      ) : (
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full shrink-0"
          style={{ backgroundColor: token.dot }}
        />
      )}
      <span>{label}</span>
    </span>
  );
}

/**
 * Filled result badge (24px compact / 32px large) reserved for key summaries (Section 1.4).
 */
export function StatusBadge({
  status,
  label,
  size = "sm",
  className = "",
}: {
  status: SemanticStatus;
  label: string;
  size?: "sm" | "lg";
  className?: string;
}) {
  const token = STATUS_TOKENS[status];
  const dims =
    size === "lg"
      ? "h-8 pl-2.5 pr-3.5 text-[14px]/[20px] gap-2"
      : "h-6 pl-2 pr-2.5 text-[12px]/[16px] gap-1.5";

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium whitespace-nowrap ${dims} ${className}`}
      style={{ backgroundColor: token.bg, color: token.fg }}
    >
      <StatusIcon status={status} size={size === "lg" ? 16 : 14} />
      <span>{label}</span>
    </span>
  );
}

export function StatusPill({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: PillTone;
  className?: string;
}) {
  const mapped = mapTone(tone);
  const token = STATUS_TOKENS[mapped];
  return (
    <span
      className={`inline-flex items-center gap-1.5 h-6 rounded-full pl-2 pr-2.5 text-[12px]/[16px] font-medium whitespace-nowrap ${className}`}
      style={{ backgroundColor: token.bg, color: token.fg }}
    >
      <StatusIcon status={mapped} size={14} />
      <span>{children}</span>
    </span>
  );
}
