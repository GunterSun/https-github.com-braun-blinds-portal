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
  title: "Braun Blinds Smart Portal",
  description: "Braun Blinds unified customer, order, finance, factory, logistics and installation portal.",
  manifest: "/manifest.webmanifest",
  other: {
    "codex-preview": "development",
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
