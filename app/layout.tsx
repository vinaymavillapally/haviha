import type { Metadata } from "next";
import { Suspense } from "react";
import { Noto_Sans_Telugu, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { StudentSessionProvider } from "@/components/providers/StudentSessionProvider";
import { MotionProvider } from "@/components/ui/MotionPrimitives";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const notoSansTelugu = Noto_Sans_Telugu({
  subsets: ["telugu", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-noto-telugu",
  display: "swap",
});

export const metadata: Metadata = {
  title: "HAVIHA — Scholarship Readiness & Protection Platform",
  description:
    "AI-powered scholarship assistance, document verification, and grievance rescue platform for college students in Telangana, India.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${notoSansTelugu.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F3F4F3] text-[#111111]">
        <MotionProvider>
          <Suspense
            fallback={
              <div className="min-h-screen flex items-center justify-center bg-[#F3F4F3] text-[14px]/[20px] text-[#6B716E]">
                Loading HAVIHA...
              </div>
            }
          >
            <StudentSessionProvider>
              <AppShell>{children}</AppShell>
            </StudentSessionProvider>
          </Suspense>
        </MotionProvider>
      </body>
    </html>
  );
}
