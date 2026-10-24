import React from "react";

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
}

export function Toggle({ checked, onChange, label, description }: ToggleProps) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <div
        className={`relative mt-0.5 h-5 w-9 flex-shrink-0 rounded-full transition-all border ${
          checked
            ? "bg-gradient-to-r from-cyan-500 to-indigo-600 border-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.4)]"
            : "bg-white/[0.08] border-white/[0.1]"
        }`}
        onClick={() => onChange(!checked)}
      >
        <div
          className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white transition-transform ${
            checked ? "left-4.5 translate-x-4 shadow-[0_0_8px_rgba(255,255,255,0.8)]" : "left-0.5 translate-x-0"
          }`}
        />
      </div>
      {(label || description) && (
        <div className="flex flex-col">
          {label && <span className="text-sm font-medium text-ink-100">{label}</span>}
          {description && <span className="text-xs text-ink-400">{description}</span>}
        </div>
      )}
    </label>
  );
}
