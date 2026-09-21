import { create } from "zustand";

type ThemeMode = "dark" | "light" | "system";

interface ThemeState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  effectiveTheme: "dark" | "light";
}

function getEffective(mode: ThemeMode): "dark" | "light" {
  if (mode === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return mode;
}

function applyTheme(theme: "dark" | "light") {
  const html = document.documentElement;
  html.classList.remove("dark", "light");
  html.classList.add(theme);
}

const stored = (localStorage.getItem("nexus-theme") as ThemeMode) ?? "dark";
const initial = getEffective(stored);
applyTheme(initial);

export const useThemeStore = create<ThemeState>((set) => ({
  mode: stored,
  effectiveTheme: initial,
  setMode: (mode) => {
    localStorage.setItem("nexus-theme", mode);
    const effective = getEffective(mode);
    applyTheme(effective);
    set({ mode, effectiveTheme: effective });
  },
}));
