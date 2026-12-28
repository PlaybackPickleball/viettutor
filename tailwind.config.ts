import type { Config } from "tailwindcss";

const SYSTEM_FONT = ["system-ui", "-apple-system", "Segoe UI", "Arial", "sans-serif"];

export default {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#231f20",
        // The soft neutral line around cards, fields and rows.
        rule: "#e6ddd1",
        paper: "#fffdf8",
        soft: "#f4ede2",
        mist: "#f4ede2",
        cream: "#faf6ed",
        coral: "#c84435",
        "coral-deep": "#c84435",
        // Small coral text needs the darker shade to stay readable.
        "coral-ink": "#af3529",
        "coral-soft": "#f7e3dd",
        leaf: "#4e785e",
        jade: "#4e785e",
        "leaf-ink": "#385b43",
        "leaf-soft": "#e6efe6",
        amber: "#d39a20",
        "amber-ink": "#76571e",
        "amber-soft": "#f9edc8",
        lotus: "#ee8f9e",
      },
      fontFamily: {
        display: SYSTEM_FONT,
        sans: SYSTEM_FONT,
        hand: ["var(--font-hand)", "cursive"],
      },
      boxShadow: {
        soft: "0 2px 10px rgb(48 39 29 / 0.05)",
        action: "0 3px 7px rgb(181 59 37 / 0.13)",
      },
      keyframes: {
        breathe: {
          "0%, 100%": { transform: "scale(1)", opacity: "0.55" },
          "50%": { transform: "scale(1.08)", opacity: "0.85" },
        },
        riseIn: {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "none" },
        },
        strokeDraw: {
          "0%": { strokeDashoffset: "1" },
          "100%": { strokeDashoffset: "0" },
        },
        pulseRing: {
          "0%": { transform: "scale(0.92)", opacity: "0.7" },
          "70%": { transform: "scale(1.15)", opacity: "0" },
          "100%": { transform: "scale(1.15)", opacity: "0" },
        },
        pop: {
          "0%": { opacity: "0", transform: "scale(0.86) translateY(6px)" },
          "70%": { opacity: "1", transform: "scale(1.04) translateY(0)" },
          "100%": { opacity: "1", transform: "scale(1) translateY(0)" },
        },
        // The current lesson on the map.
        fadeIn: { "0%": { opacity: "0" }, "100%": { opacity: "1" } },
        gentlePulse: {
          "0%, 100%": { transform: "scale(1)", opacity: "0.45" },
          "50%": { transform: "scale(1.22)", opacity: "0" },
        },
        stampPress: {
          "0%": { opacity: "0", transform: "scale(1.7) rotate(6deg)" },
          "60%": { opacity: "1", transform: "scale(0.95) rotate(-8deg)" },
          "100%": { opacity: "1", transform: "scale(1) rotate(-6deg)" },
        },
        petal: {
          "0%": { opacity: "0", transform: "translate(0, 0) rotate(0deg)" },
          "20%": { opacity: "0.9" },
          "100%": { opacity: "0", transform: "translate(var(--drift), 7rem) rotate(200deg)" },
        },
        sparkle: {
          "0%, 100%": { opacity: "0.35", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.12)" },
        },
        welcomeGlow: {
          "0%, 100%": { opacity: "0.55", transform: "translate3d(0,0,0) scale(1)" },
          "50%": { opacity: "0.9", transform: "translate3d(12px,-10px,0) scale(1.06)" },
        },
      },
      animation: {
        breathe: "breathe 5s ease-in-out infinite",
        // Not "both": a held transform would make fixed panels inside the page scroll with it.
        riseIn: "riseIn 0.55s ease-out backwards",
        strokeDraw: "strokeDraw 1.6s ease-in-out forwards",
        pulseRing: "pulseRing 1.4s ease-out infinite",
        pop: "pop 0.45s ease-out backwards",
        fadeIn: "fadeIn 1.2s ease-out backwards",
        gentlePulse: "gentlePulse 2.6s ease-in-out infinite",
        stampPress: "stampPress 0.7s ease-out backwards",
        petal: "petal 2.4s ease-in both",
        sparkle: "sparkle 1.8s ease-in-out infinite",
        welcomeGlow: "welcomeGlow 8s ease-in-out infinite",
        welcomeGlowSlow: "welcomeGlow 10s ease-in-out infinite reverse",
      },
    },
  },
  plugins: [],
} satisfies Config;
