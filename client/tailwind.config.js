/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Deep-space, indigo-tinted neutral scale (replaces flat grey)
        ink: {
          950: "#080B11",
          900: "#0C1017",
          850: "#0E131F",
          800: "#131927",
          700: "#1A2234",
          600: "#242F46",
          500: "#453F80",
          400: "#6963A3",
          300: "#948DC7",
          200: "#C3BDE8",
          100: "#E9E6FA",
          50: "#F6F4FE",
        },
        navy: {
          950: "#070A0F",
          900: "#0B0F17",
          850: "#0E131F",
          800: "#131927",
          700: "#1A2234",
          600: "#242F46",
          500: "#364566",
        },
        neon: {
          cyan: "#06B6D4",
          "cyan-bright": "#22D3EE",
          purple: "#7C3AED",
          violet: "#6366F1",
          emerald: "#10B981",
        },
        // Primary accent — the blue edge of the Nexus CollabAI logo gradient
        signal: {
          DEFAULT: "#6366F1",
          soft: "#9FADFF",
          dim: "#1E1E38",
        },
        // Secondary accent — the violet edge of the logo gradient
        nebula: {
          DEFAULT: "#7C3AED",
          soft: "#C084FC",
          dim: "#2E1D52",
        },
        // Tertiary accent
        aurora: {
          DEFAULT: "#8B5CF6",
          soft: "#C4B5FD",
        },
        branch: {
          DEFAULT: "#06B6D4",
          glow: "#22D3EE",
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
        panel: "0 1px 0 0 rgba(255,255,255,0.06) inset, 0 10px 30px -10px rgba(0,0,0,0.7)",
        glow: "0 0 0 1px rgba(99,102,241,0.3), 0 0 24px -4px rgba(99,102,241,0.5)",
        "glow-nebula": "0 0 0 1px rgba(124,58,237,0.35), 0 0 28px -6px rgba(124,58,237,0.55)",
        "glow-cyan": "0 0 0 1px rgba(6,182,212,0.4), 0 0 20px -3px rgba(6,182,212,0.4)",
        "glow-purple": "0 0 0 1px rgba(124,58,237,0.4), 0 0 22px -4px rgba(124,58,237,0.5)",
      },
      backgroundImage: {
        "cosmic-gradient": "linear-gradient(135deg, #6366F1 0%, #7C3AED 50%, #6366F1 100%)",
        "cosmic-gradient-soft": "linear-gradient(135deg, rgba(99,102,241,0.16) 0%, rgba(124,58,237,0.16) 50%, rgba(6,182,212,0.12) 100%)",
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
