import type { Metadata } from "next";
import "./globals.css";
import { AppStateProvider } from "./contexts/AppStateContext";
import SessionTimeout from "@/components/SessionTimeout";
import { LicenseGate } from "@/components/LicenseGate";
import { PwaRootClient } from "@/components/pwa/PwaRootClient";
import { FcmPushClient } from "@/components/pwa/FcmPushClient";
import { StaffFeaturePermissionsProvider } from "@/components/staff/StaffFeaturePermissionsProvider";
import { StaffShopSocketBridge } from "@/components/staff/StaffShopSocketBridge";

export const metadata: Metadata = {
  title: "Airasoft - Executive Command Center",
  description: "Premium enterprise resource planning",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Airasoft Staff",
    statusBarStyle: "black",
  },
  other: {
    "mobile-web-app-capable": "yes",
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "black",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: "/airasoft-icon.svg",
    shortcut: "/airasoft-icon.svg",
    apple: "/airasoft-icon.svg",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased bg-white text-slate-800">
        <PwaRootClient />
        <FcmPushClient />
        <AppStateProvider>
          <LicenseGate>
            <StaffFeaturePermissionsProvider>
              <StaffShopSocketBridge />
              {children}
            </StaffFeaturePermissionsProvider>
            <SessionTimeout />
          </LicenseGate>
        </AppStateProvider>
      </body>
    </html>
  );
}
