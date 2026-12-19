import { Suspense } from "react";
import { TrackerWorkspace } from "@/components/tracker/TrackerWorkspace";

export default function TrackerPage() {
  return (
    <Suspense
      fallback={
        <div className="py-8 text-[14px]/[22px] text-[#6B716E]">
          Loading application tracker...
        </div>
      }
    >
      <TrackerWorkspace />
    </Suspense>
  );
}
