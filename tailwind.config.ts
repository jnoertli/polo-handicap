import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { brand: { DEFAULT: "#FF5800", dark: "#D94A00" } },
      fontFamily: {
        brand: ['"Adelle"', '"Roboto Slab"', "Rockwell", "Georgia", "serif"],
        // Buenos Aires (Standing-Rock-CI, lizenzpflichtig, nicht eingebunden) -> freie Ersatzschrift Jost (an Futura/Avenir angelehnt)
        sans: ['"Buenos Aires"', "Jost", '"Avenir Next"', "Avenir", "Futura", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
