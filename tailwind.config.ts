import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { ink: "#1d1d1f", mist: "#f5f5f7", line: "#e8e8ed", accent: "#0071e3", sub: "#6e6e73" },
      fontFamily: { sans: ["-apple-system", "BlinkMacSystemFont", "SF Pro Display", "var(--font-inter)", "Helvetica Neue", "sans-serif"] },
      borderRadius: { card: "22px" },
    },
  },
  plugins: [],
} satisfies Config;
