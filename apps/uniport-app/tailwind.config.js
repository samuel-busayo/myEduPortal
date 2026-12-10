import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: [
    resolve(__dirname, "index.html"),
    resolve(__dirname, "src/**/*.{js,ts,jsx,tsx}"),
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "rgb(var(--primary-rgb, 20 31 82) / <alpha-value>)",
          foreground: "var(--primary-foreground, #ffffff)",
          accent: "rgb(var(--primary-accent-rgb, 108 124 198) / <alpha-value>)",
        },
        secondary: {
          DEFAULT: "rgb(var(--secondary-rgb, 255 214 51) / <alpha-value>)",
          foreground: "var(--secondary-foreground, #0f172a)",
        },
        accent: {
          DEFAULT: "rgb(var(--secondary-rgb, 255 214 51) / <alpha-value>)",
          foreground: "var(--secondary-foreground, #0f172a)",
        },
        ring: "rgb(var(--primary-rgb, 20 31 82) / <alpha-value>)",
      },
    },
  },
  plugins: [],
};

