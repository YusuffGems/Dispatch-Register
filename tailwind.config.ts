import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        leather:  "#3A1C17",  // oxblood cover
        leatherhi:"#5A2E24",  // raised grain
        brass:    "#B08D57",  // gold-foil accent
        brasshi:  "#D8B678",  // bright foil
        cream:    "#F3ECDD",  // laid paper
        creamdim: "#E4D9C2",
        ink:      "#211A14",  // writing ink
        soft:     "#6F6353",
        seal:     "#4C6152",  // acknowledged green
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        body:    ["var(--font-body)", "system-ui", "sans-serif"],
        mono:    ["var(--font-mono)", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
