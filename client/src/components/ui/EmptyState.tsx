import { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = "",
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-white/[0.12] bg-[#0c1017]/40 px-6 py-12 text-center animate-fade-in ${className}`}>
      {icon && <div className="mb-1 text-ink-500">{icon}</div>}
      <p className="font-display text-base font-semibold text-ink-100">{title}</p>
      {description && <p className="max-w-sm text-xs sm:text-sm text-ink-400 leading-relaxed">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
