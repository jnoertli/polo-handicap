import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { brand: { DEFAULT: "#FF5800", dark: "#D94A00" } },
      keyframes: { sway: { "0%, 100%": { transform: "rotate(-2.5deg)" }, "50%": { transform: "rotate(2.5deg)" } } },
      animation: { sway: "sway 7s ease-in-out infinite" },
      fontFamily: {
        brand: ['"Adelle"', '"Roboto Slab"', "Rockwell", "Georgia", "serif"],
        sans: ['"Buenos Aires"', '"Avenir Next"', "Avenir", "Futura", "Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
