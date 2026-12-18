import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "HAVIHA — Scholarship Readiness & Protection Platform",
  description:
    "AI-powered scholarship assistance, document verification, and grievance rescue platform for college students in Telangana, India.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#f4f5f7] text-[#111214] font-text">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
