import React from "react";

interface TabsProps {
  tabs: { key: string; label: string; icon?: React.ReactNode }[];
  active: string;
  onChange: (key: string) => void;
  className?: string;
}

export function Tabs({ tabs, active, onChange, className = "" }: TabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Navigation Tabs"
      className={`flex items-center gap-1 border-b border-white/[0.06] p-1.5 overflow-x-auto no-scrollbar ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = active === tab.key;
        return (
          <button
            key={tab.key}
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab.key)}
            className={`relative flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-all duration-150 outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 shrink-0 ${
              isActive
                ? "text-cyan-400 font-semibold bg-cyan-950/20 shadow-sm"
                : "text-ink-400 hover:text-white hover:bg-white/[0.04]"
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {isActive && (
              <div className="absolute -bottom-1.5 left-2 right-2 h-0.5 rounded-full bg-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.8)] animate-scale-in" />
            )}
          </button>
        );
      })}
    </div>
  );
}
