import type { Config } from "tailwindcss";

// The `romantic` colours are CSS variables (see globals.css) so that a section
// can switch between the invitation's white pages and olive pages by adding
// the `theme-olive` class.
const themed = (name: string) => `rgb(var(--romantic-${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        romantic: {
          cream: themed("cream"),
          surface: themed("surface"),
          blush: themed("blush"),
          ink: themed("ink"),
          gold: themed("gold"),
          leaf: themed("leaf"),
        },
        admin: {
          bg: "#F8FAFC",
          fg: "#0F172A",
          muted: "#64748B",
          border: "#E2E8F0",
          accent: "#0F766E",
        },
      },
      fontFamily: {
        // Cormorant Garamond: headings and body text on guest pages
        display: ["var(--font-display)", "Georgia", "serif"],
        // Cardo: addresses
        address: ["var(--font-address)", "Georgia", "serif"],
        // Couple names: Alex Brush (open-source, SIL OFL), loaded with next/font
        couple: ["var(--font-couple)", "cursive"],
        // Flowing script lines (the invitation uses Slight)
        script: ["var(--font-script)", "cursive"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      animation: {
        aurora: "aurora 60s linear infinite",
        spotlight: "spotlight 2s ease .75s 1 forwards",
      },
      keyframes: {
        aurora: {
          from: { backgroundPosition: "50% 50%, 50% 50%" },
          to: { backgroundPosition: "350% 50%, 350% 50%" },
        },
        spotlight: {
          "0%": {
            opacity: "0",
            transform: "translate(-72%, -62%) scale(0.5)",
          },
          "100%": {
            opacity: "1",
            transform: "translate(-50%, -40%) scale(1)",
          },
        },
      },
    },
  },
  plugins: [],
};

export default config;
