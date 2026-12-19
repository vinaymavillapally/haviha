import { Suspense } from "react";
import { RescueWorkspace } from "@/components/rescue/RescueWorkspace";

export default function RescuePage() {
  return (
    <Suspense
      fallback={
        <div className="py-8 text-[14px]/[22px] text-[#6B716E]">
          Loading rescue assistant...
        </div>
      }
    >
      <RescueWorkspace />
    </Suspense>
  );
}
