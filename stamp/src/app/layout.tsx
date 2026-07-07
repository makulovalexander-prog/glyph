import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { InkDefs } from "@/components/StampCard";
import AppHeader from "@/components/AppHeader";

export const metadata: Metadata = {
  title: "Glyph — the stamp card they can't lose",
  description:
    "Your paper stamp card, digitized. No app to install, no hardware to buy, five minutes to set up.",
};

export const viewport: Viewport = {
  themeColor: "#0a0c10",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {/* Shared SVG ink filters (#ink-rough / #ink-erode) — mounted once. */}
        <InkDefs />
        <AppHeader />
        {children}
      </body>
    </html>
  );
}
