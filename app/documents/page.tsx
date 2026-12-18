import { Suspense } from "react";
import { DocumentsWorkspace } from "@/components/documents/DocumentsWorkspace";

export default function DocumentsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-10 text-[13.5px] text-[#5c5e64]">
          Loading document vault &amp; health report...
        </div>
      }
    >
      <DocumentsWorkspace />
    </Suspense>
  );
}
