import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    // CI: nur Orange (Pantone 021), Schwarz und Weiss; alle anderen Farbklassen sind bewusst abgeschaltet
    colors: { transparent: "transparent", current: "currentColor", black: "#000000", white: "#ffffff", brand: { DEFAULT: "#ff5800", dark: "#ff5800" } },
    extend: {
      fontFamily: {
        brand: ['"Adelle"', '"Roboto Slab"', "Rockwell", "Georgia", "serif"],
        // Buenos Aires (Standing-Rock-CI, lizenzpflichtig, nicht eingebunden) -> freie Ersatzschrift Jost (an Futura/Avenir angelehnt)
        sans: ['"Buenos Aires"', "Jost", '"Avenir Next"', "Avenir", "Futura", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
