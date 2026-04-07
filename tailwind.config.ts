import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    // Prisma SQLite output embeds massive strings; scanning causes RangeError (stack) in postcss/tailwind.
    "!./app/generated/**",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};
export default config;
