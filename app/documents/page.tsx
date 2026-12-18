import { Suspense } from "react";
import { DocumentsWorkspace } from "@/components/documents/DocumentsWorkspace";

export default function DocumentsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-8 text-[13.5px] text-white/85">
          Loading document vault &amp; health report...
        </div>
      }
    >
      <DocumentsWorkspace />
    </Suspense>
  );
}
