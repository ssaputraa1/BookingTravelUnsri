import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
      },
      colors: {
        cream: {
          DEFAULT: "#F6F3EC",
          card: "#FCFBF7",
          border: "#E5DFD2",
        },
        forest: {
          DEFAULT: "#173F2E",
          dark: "#102C20",
          light: "#235C44",
        },
      },
    },
  },
  plugins: [],
};

export default config;
