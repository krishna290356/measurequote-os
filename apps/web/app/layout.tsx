import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AppShell } from "@/components/app-shell";
import { AuthProvider } from "@/components/auth-provider";
import { CompanyProvider } from "@/components/company-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "MeasureQuote OS",
  description: "Interior measurement to BOQ to quotation SaaS.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <CompanyProvider>
            <AppShell>{children}</AppShell>
          </CompanyProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
