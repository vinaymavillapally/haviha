import { Suspense } from "react";
import { EligibilityWorkspace } from "@/components/eligibility/EligibilityWorkspace";

export default function EligibilityPage() {
  return (
    <Suspense
      fallback={
        <div className="py-8 text-[14px]/[22px] text-[#6B716E]">
          Loading eligibility workspace...
        </div>
      }
    >
      <EligibilityWorkspace />
    </Suspense>
  );
}
