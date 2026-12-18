import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

export function HavihaMark(props: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" {...props}>
      <path
        d="M5 4.5H10.2V11.8H17.8V4.5H23V23.5H17.8V16.2H10.2V23.5H5V4.5Z"
        fill="currentColor"
      />
      <circle cx="14" cy="14" r="2.1" fill="#3B82F6" />
    </svg>
  );
}

export function ShieldCheckIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <path
        d="M10 2.5L16 4.9V9.6C16 13.4 13.4 16.5 10 17.5C6.6 16.5 4 13.4 4 9.6V4.9L10 2.5Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M7.4 10.1L9.2 11.9L12.8 8.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AlertTriangleIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <path
        d="M10 3.2L17.2 16H2.8L10 3.2Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10 8V11.4" strokeLinecap="round" />
      <circle cx="10" cy="13.8" r="0.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function DocumentIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <path
        d="M6 2.8H11.8L15.2 6.2V16.2C15.2 16.8 14.7 17.2 14.2 17.2H6C5.4 17.2 5 16.8 5 16.2V3.8C5 3.2 5.4 2.8 6 2.8Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M11.6 2.8V6.4H15.2M7.6 10.2H12.4M7.6 13.2H11.2" strokeLinecap="round" />
    </svg>
  );
}

export function SparkleIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" {...props}>
      <path
        d="M10 2.5L11.7 7.6L16.8 9.3L11.7 11L10 16.1L8.3 11L3.2 9.3L8.3 7.6L10 2.5Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" {...props}>
      <path d="M4.5 10H15.5M11.2 5.8L15.5 10L11.2 14.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CheckCircleIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <circle cx="10" cy="10" r="7.2" />
      <path d="M7.1 10.2L9.1 12.2L13.1 8.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <circle cx="10" cy="10" r="7.2" />
      <path d="M10 6.2V10.2L12.7 11.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <rect x="7.2" y="7.2" width="9.6" height="9.6" rx="2" />
      <path d="M12.8 7.2V5C12.8 4 12 3.2 11 3.2H5C4 3.2 3.2 4 3.2 5V11C3.2 12 4 12.8 5 12.8H7.2" />
    </svg>
  );
}

export function UploadIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <path d="M10 13.2V4.2M6.5 7.6L10 4.1L13.5 7.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 13.5V15C4 15.8 4.7 16.5 5.5 16.5H14.5C15.3 16.5 16 15.8 16 15V13.5" strokeLinecap="round" />
    </svg>
  );
}

export function CompassIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <circle cx="10" cy="10" r="7.2" />
      <path d="M12.8 7.2L11.1 11.1L7.2 12.8L8.9 8.9L12.8 7.2Z" strokeLinejoin="round" />
    </svg>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <circle cx="9" cy="9" r="5.5" />
      <path d="M13.2 13.2L16.8 16.8" strokeLinecap="round" />
    </svg>
  );
}
