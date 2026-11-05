import { create } from "zustand";

export type ThemeMode = "dark";

interface ThemeState {
  mode: ThemeMode;
  effectiveTheme: "dark";
  setMode?: (mode: ThemeMode) => void;
}

function applyDarkTheme() {
  const html = document.documentElement;
  html.classList.remove("light");
  html.classList.add("dark");
  try {
    localStorage.setItem("nexus-theme", "dark");
  } catch {
    // ignore
  }
}

// Ensure permanent dark theme application
applyDarkTheme();

export const useThemeStore = create<ThemeState>(() => ({
  mode: "dark",
  effectiveTheme: "dark",
  setMode: () => {
    applyDarkTheme();
  },
}));
