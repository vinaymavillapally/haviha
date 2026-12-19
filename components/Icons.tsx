import type { ComponentProps } from "react";
import {
  ArrowCounterClockwise,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  CaretDown,
  CaretRight,
  CheckCircle,
  Circle,
  Clock,
  CloudArrowUp,
  Compass,
  Copy,
  DotsThree,
  DownloadSimple,
  Eye,
  EyeSlash,
  FileText,
  GraduationCap,
  Info,
  Lifebuoy,
  ListChecks,
  Lock,
  MagnifyingGlass,
  SealCheck,
  ShieldCheck,
  SignOut,
  SlidersHorizontal,
  SquaresFour,
  UploadSimple,
  Warning,
  WarningCircle,
  X,
  XCircle,
} from "@phosphor-icons/react/ssr";

type PhosphorIconProps = ComponentProps<typeof SquaresFour>;

export function HavihaMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="28" height="28" rx="9" fill="#0A0A0A" />
      <path
        d="M8.5 7.5V20.5M19.5 7.5V20.5M8.5 14H19.5"
        stroke="#FFFFFF"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <circle cx="14" cy="14" r="2.2" fill="#5EEA8F" />
    </svg>
  );
}

/* Primary 5-route navigation icons (Section 3) */
export function OverviewNavIcon(props: PhosphorIconProps) {
  return <SquaresFour weight="regular" {...props} />;
}

export function EligibilityNavIcon(props: PhosphorIconProps) {
  return <SealCheck weight="regular" {...props} />;
}

export function DocumentsNavIcon(props: PhosphorIconProps) {
  return <FileText weight="regular" {...props} />;
}

export function RescueNavIcon(props: PhosphorIconProps) {
  return <Lifebuoy weight="regular" {...props} />;
}

export function TrackerNavIcon(props: PhosphorIconProps) {
  return <ListChecks weight="regular" {...props} />;
}

/* Semantic Status Icons (Section 1.4) */
export function SuccessIcon(props: PhosphorIconProps) {
  return <CheckCircle weight="regular" {...props} />;
}

export function InfoStatusIcon(props: PhosphorIconProps) {
  return <Clock weight="regular" {...props} />;
}

export function WarningStatusIcon(props: PhosphorIconProps) {
  return <Warning weight="regular" {...props} />;
}

export function DangerStatusIcon(props: PhosphorIconProps) {
  return <XCircle weight="regular" {...props} />;
}

export function NeutralStatusIcon(props: PhosphorIconProps) {
  return <Circle weight="regular" {...props} />;
}

/* Shared Action & UI Icons (Section 1.5) */
export function ArrowUpRightIcon(props: PhosphorIconProps) {
  return <ArrowUpRight weight="regular" {...props} />;
}

export function ArrowRightIcon(props: PhosphorIconProps) {
  return <ArrowRight weight="regular" {...props} />;
}

export function ArrowUpIcon(props: PhosphorIconProps) {
  return <ArrowUp weight="regular" {...props} />;
}

export function UploadCloudIcon(props: PhosphorIconProps) {
  return <CloudArrowUp weight="regular" {...props} />;
}

export function UploadIcon(props: PhosphorIconProps) {
  return <UploadSimple weight="regular" {...props} />;
}

export function CopyIcon(props: PhosphorIconProps) {
  return <Copy weight="regular" {...props} />;
}

export function DownloadIcon(props: PhosphorIconProps) {
  return <DownloadSimple weight="regular" {...props} />;
}

export function SearchIcon(props: PhosphorIconProps) {
  return <MagnifyingGlass weight="regular" {...props} />;
}

export function SlidersIcon(props: PhosphorIconProps) {
  return <SlidersHorizontal weight="regular" {...props} />;
}

export function MoreIcon(props: PhosphorIconProps) {
  return <DotsThree weight="bold" {...props} />;
}

export function CaretDownIcon(props: PhosphorIconProps) {
  return <CaretDown weight="regular" {...props} />;
}

export function CaretRightIcon(props: PhosphorIconProps) {
  return <CaretRight weight="regular" {...props} />;
}

export function CloseIcon(props: PhosphorIconProps) {
  return <X weight="regular" {...props} />;
}

export function ResetIcon(props: PhosphorIconProps) {
  return <ArrowCounterClockwise weight="regular" {...props} />;
}

export function CompassIcon(props: PhosphorIconProps) {
  return <Compass weight="regular" {...props} />;
}

export function DocumentIcon(props: PhosphorIconProps) {
  return <FileText weight="regular" {...props} />;
}

export function AlertCircleIcon(props: PhosphorIconProps) {
  return <WarningCircle weight="regular" {...props} />;
}

export function InfoCircleIcon(props: PhosphorIconProps) {
  return <Info weight="regular" {...props} />;
}

export function ShieldCheckIcon(props: PhosphorIconProps) {
  return <ShieldCheck weight="regular" {...props} />;
}

export function EyeIcon(props: PhosphorIconProps) {
  return <Eye weight="regular" {...props} />;
}

export function EyeSlashIcon(props: PhosphorIconProps) {
  return <EyeSlash weight="regular" {...props} />;
}

export function SignOutIcon(props: PhosphorIconProps) {
  return <SignOut weight="regular" {...props} />;
}

export function LockIcon(props: PhosphorIconProps) {
  return <Lock weight="regular" {...props} />;
}

export function ScholarshipsNavIcon(props: PhosphorIconProps) {
  return <GraduationCap weight="regular" {...props} />;
}
