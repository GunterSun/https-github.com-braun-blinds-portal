import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import OfflineRuntime from "./offline-runtime";
import { GlobalSubpageBar } from "@/components/GlobalSubpageBar";
import { WebChatWidget } from "@/components/WebChatWidget";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.braunblinds.com"),
  title: "Braun Blinds | Custom Drapery, Roman Shades, Cornices & Smart Motorization",
  description:
    "Architectural custom window treatments crafted to 1/8-inch precision. Complimentary fabric swatches, in-home measure & installation across Southern California.",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "Braun Blinds | Architectural Custom Window Treatments",
    description:
      "Custom drapery, tailored Roman shades, zebra & solar rollers, upholstered cornices & smart motorization across Southern California.",
    url: "https://www.braunblinds.com",
    siteName: "Braun Blinds",
    type: "website",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <OfflineRuntime />
        <GlobalSubpageBar />
        {children}
        <WebChatWidget />
      </body>
    </html>
  );
}
