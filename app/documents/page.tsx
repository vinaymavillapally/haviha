import { Suspense } from "react";
import { DocumentsWorkspace } from "@/components/documents/DocumentsWorkspace";

export default function DocumentsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-8 text-[14px]/[22px] text-[#6B716E]">
          Loading document vault &amp; health report...
        </div>
      }
    >
      <DocumentsWorkspace />
    </Suspense>
  );
}
