import { ReactNode } from "react";

const VARIANTS: Record<string, string> = {
  default: "bg-ink-800 text-ink-300 border-ink-600",
  signal: "bg-signal-dim text-signal-soft border-signal-dim",
  branch: "bg-branch/10 text-branch border-branch/30",
  warn: "bg-amber-500/10 text-amber-400 border-amber-500/30",
};

export function Badge({ children, variant = "default" }: { children: ReactNode; variant?: keyof typeof VARIANTS }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${VARIANTS[variant]}`}>
      {children}
    </span>
  );
}
