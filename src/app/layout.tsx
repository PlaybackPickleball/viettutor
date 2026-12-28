import type { Metadata, Viewport } from "next";
import { Baloo_2, Be_Vietnam_Pro, Mali } from "next/font/google";
import { BottomNav } from "@/components/BottomNav";
import { GetStartedGuide } from "@/components/GetStartedGuide";
import { NavMemory } from "@/components/nav/NavMemory";
import { KeyboardGuideReturnFocus } from "@/components/keyboard/KeyboardGuideReturnFocus";
import { TextSizeBoot } from "@/components/english/TextSizeBoot";
import "./globals.css";

const display = Baloo_2({
  variable: "--font-display",
  subsets: ["latin", "latin-ext", "vietnamese"],
  weight: ["700", "800"],
});

const sans = Be_Vietnam_Pro({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

/** Single-storey handwritten “a” (child-learning style) for Write studio */
const hand = Mali({
  variable: "--font-hand",
  subsets: ["latin", "latin-ext", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "ẤMi Viet: learn Southern Vietnamese",
  description:
    "Learn Southern Vietnamese step by step: letters, tones, words, family messages and karaoke.",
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
    <html lang="en">
      <body className={`${display.variable} ${sans.variable} ${hand.variable} antialiased`}>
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
