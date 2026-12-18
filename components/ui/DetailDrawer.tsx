"use client";

import { useEffect, type ReactNode } from "react";
import { CloseIcon } from "@/components/Icons";

export function DetailDrawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Scrim */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#111111]/25 transition-opacity"
      />

      {/* Bottom Sheet (<640px) / Right Drawer (>=640px) */}
      <div className="relative z-10 w-full sm:w-[400px] lg:w-[440px] max-h-[90vh] sm:max-h-none sm:h-full bg-white rounded-t-[20px] sm:rounded-t-none sm:rounded-l-[20px] shadow-[0_12px_32px_rgba(17,17,17,0.12)] flex flex-col overflow-hidden">
        {/* Mobile grab handle */}
        <div className="flex sm:hidden justify-center pt-3 pb-1">
          <span className="h-1 w-9 rounded-full bg-[#DADEDB]" />
        </div>

        {/* Header 72px */}
        <div className="h-14 sm:h-[72px] px-5 sm:px-6 border-b border-[#ECEEEC] flex items-center justify-between gap-3 shrink-0">
          <h2 className="text-[18px]/[24px] font-medium text-[#111111] truncate">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111] hover:bg-[#ECEEEC] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111]"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {children}
        </div>
      </div>
    </div>
  );
}
