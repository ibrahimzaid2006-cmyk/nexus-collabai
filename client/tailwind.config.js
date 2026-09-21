/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Deep-space, indigo-tinted neutral scale (replaces flat grey)
        ink: {
          950: "#05040E",
          900: "#0B0A1F",
          800: "#12112A",
          700: "#1C1A3B",
          600: "#2C2955",
          500: "#453F80",
          400: "#6963A3",
          300: "#948DC7",
          200: "#C3BDE8",
          100: "#E9E6FA",
          50: "#F6F4FE",
        },
        // Primary accent — the blue edge of the Nexus CollabAI logo gradient
        signal: {
          DEFAULT: "#6C7CFF",
          soft: "#9FADFF",
          dim: "#26234F",
        },
        // Secondary accent — the violet edge of the logo gradient
        nebula: {
          DEFAULT: "#A855F7",
          soft: "#D0A8FF",
          dim: "#2E1D52",
        },
        // Tertiary glow accent for highlights / gradients
        aurora: {
          DEFAULT: "#F472B6",
          soft: "#FBA8D4",
        },
        branch: {
          DEFAULT: "#5FD3A6",
        },
        light: {
          bg: "#F8F9FC",
          surface: "#FFFFFF",
          border: "#E2E4EA",
          text: "#1A1D2B",
          muted: "#6B7280",
        },
      },
      fontFamily: {
        display: ["'Space Grotesk'", "sans-serif"],
        sans: ["'Inter'", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
      },
      boxShadow: {
        panel: "0 1px 0 0 rgba(255,255,255,0.05) inset, 0 8px 28px -12px rgba(0,0,0,0.6)",
        glow: "0 0 0 1px rgba(108,124,255,0.25), 0 0 24px -4px rgba(108,124,255,0.55)",
        "glow-nebula": "0 0 0 1px rgba(168,85,247,0.25), 0 0 28px -6px rgba(168,85,247,0.55)",
      },
      backgroundImage: {
        "cosmic-gradient": "linear-gradient(135deg, #6C7CFF 0%, #A855F7 60%, #F472B6 100%)",
        "cosmic-gradient-soft": "linear-gradient(135deg, rgba(108,124,255,0.16) 0%, rgba(168,85,247,0.16) 60%, rgba(244,114,182,0.12) 100%)",
      },
      keyframes: {
        twinkle: {
          "0%, 100%": { opacity: "0.35" },
          "50%": { opacity: "1" },
        },
        drift: {
          "0%": { transform: "translate3d(0,0,0)" },
          "50%": { transform: "translate3d(-2%, 2%, 0)" },
          "100%": { transform: "translate3d(0,0,0)" },
        },
        "drift-slow": {
          "0%": { transform: "translate3d(0,0,0) scale(1)" },
          "50%": { transform: "translate3d(3%, -3%, 0) scale(1.05)" },
          "100%": { transform: "translate3d(0,0,0) scale(1)" },
        },
      },
      animation: {
        twinkle: "twinkle 4s ease-in-out infinite",
        "twinkle-slow": "twinkle 7s ease-in-out infinite",
        drift: "drift 22s ease-in-out infinite",
        "drift-slow": "drift-slow 30s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
