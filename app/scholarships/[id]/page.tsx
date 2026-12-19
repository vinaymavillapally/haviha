import { Suspense } from "react";
import { ScholarshipDetailWorkspace } from "@/components/scholarships/ScholarshipDetailWorkspace";

async function ScholarshipDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ScholarshipDetailWorkspace scholarshipIdRaw={id} />;
}

export default function ScholarshipDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="py-8 text-[14px]/[22px] text-[#6B716E]">
          Loading scholarship details...
        </div>
      }
    >
      <ScholarshipDetailContent params={params} />
    </Suspense>
  );
}
