/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "var(--primary-color, #1e293b)",
          foreground: "var(--primary-foreground, #ffffff)",
        },
      },
    },
  },
  plugins: [],
}
