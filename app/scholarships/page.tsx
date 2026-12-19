import { Suspense } from "react";
import { ScholarshipsDiscoveryWorkspace } from "@/components/scholarships/ScholarshipsDiscoveryWorkspace";

export default function ScholarshipsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-8 text-[14px]/[22px] text-[#6B716E]">
          Loading scholarship discovery workspace...
        </div>
      }
    >
      <ScholarshipsDiscoveryWorkspace />
    </Suspense>
  );
}
