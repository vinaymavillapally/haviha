import { Suspense } from "react";
import { EligibilityWorkspace } from "@/components/eligibility/EligibilityWorkspace";

export default function EligibilityPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-10 text-[13.5px] text-[#5c5e64]">
          Loading eligibility workspace...
        </div>
      }
    >
      <EligibilityWorkspace />
    </Suspense>
  );
}
