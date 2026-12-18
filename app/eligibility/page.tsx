import { Suspense } from "react";
import { EligibilityWorkspace } from "@/components/eligibility/EligibilityWorkspace";

export default function EligibilityPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-8 text-[13.5px] text-white/85">
          Loading eligibility workspace...
        </div>
      }
    >
      <EligibilityWorkspace />
    </Suspense>
  );
}
