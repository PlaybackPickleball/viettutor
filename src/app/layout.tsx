import type { Metadata, Viewport } from "next";
import { Mali } from "next/font/google";
import { BottomNav } from "@/components/BottomNav";
import { GetStartedGuide } from "@/components/GetStartedGuide";
import { NavMemory } from "@/components/nav/NavMemory";
import { KeyboardGuideReturnFocus } from "@/components/keyboard/KeyboardGuideReturnFocus";
import { TextSizeBoot } from "@/components/english/TextSizeBoot";
import { COMFORT_BOOT } from "@/lib/prefs/comfort";
import "./globals.css";

/** Single-storey handwritten “a” (child-learning style) for Write studio */
const hand = Mali({
  variable: "--font-hand",
  subsets: ["latin", "latin-ext", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "ẤMi Viet: learn Southern Vietnamese",
  description: "Learn Southern Vietnamese step by step: letters, tones, words, family messages and karaoke.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${hand.variable} antialiased`}>
        <script dangerouslySetInnerHTML={{ __html: COMFORT_BOOT }} />
        <TextSizeBoot />
        <NavMemory />
        <KeyboardGuideReturnFocus />
        {children}
        <GetStartedGuide />
        <BottomNav />
      </body>
    </html>
  );
}
