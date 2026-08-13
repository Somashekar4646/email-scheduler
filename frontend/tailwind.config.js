/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#0B0F14",
          900: "#101720",
          800: "#161F2B",
          700: "#202C3B",
          600: "#2C3A4D",
        },
        paper: "#EDEBE3",
        signal: {
          DEFAULT: "#E8A63C",
          dim: "#B8832C",
        },
        wire: {
          green: "#4C9A7F",
          red: "#C25450",
        },
      },
      fontFamily: {
        display: ["'IBM Plex Serif'", "serif"],
        body: ["'Inter'", "sans-serif"],
        mono: ["'IBM Plex Mono'", "monospace"],
      },
    },
  },
  plugins: [],
};
