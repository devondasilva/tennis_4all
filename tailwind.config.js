/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'tennis-dark': '#073743',    // Ton bleu nuit premium
        'tennis-orange': '#f7921e',  // Ton orange terre battue / soleil
      },
    },
  },
  plugins: [],
}