import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { brand: { DEFAULT: "#FF5800", dark: "#D94A00" } },
      fontFamily: {
        brand: ['"Adelle"', '"Roboto Slab"', "Rockwell", "Georgia", "serif"],
        sans: ['"Buenos Aires"', '"Avenir Next"', "Avenir", "Futura", "Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
