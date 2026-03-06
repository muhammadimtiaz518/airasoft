import type { Metadata } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";
import { FloatingTools } from "@/components/tools/FloatingTools";
import { AppStateProvider } from "./contexts/AppStateContext";
import SessionTimeout from "@/components/SessionTimeout";

export const metadata: Metadata = {
  title: "Airasoft - Executive Command Center",
  description: "Premium enterprise resource planning",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased bg-white text-slate-800">
        <AppStateProvider>
          <AppShell>{children}</AppShell>
          <FloatingTools />
          <SessionTimeout />
        </AppStateProvider>
      </body>
    </html>
  );
}
