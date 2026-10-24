import { ReactNode } from "react";

const VARIANTS: Record<string, string> = {
  default: "bg-white/[0.04] text-ink-300 border-white/[0.08]",
  signal: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  branch: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  warn: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  aurora: "bg-purple-500/15 text-purple-300 border-purple-500/30",
};

export function Badge({ children, variant = "default" }: { children: ReactNode; variant?: keyof typeof VARIANTS }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${VARIANTS[variant]}`}>
      {children}
    </span>
  );
}
