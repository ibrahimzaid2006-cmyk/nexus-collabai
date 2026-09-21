import React from "react";

interface TabsProps {
  tabs: { key: string; label: string; icon?: React.ReactNode }[];
  active: string;
  onChange: (key: string) => void;
  className?: string;
}

export function Tabs({ tabs, active, onChange, className = "" }: TabsProps) {
  return (
    <div className={`flex items-center gap-1 border-b border-ink-800/70 p-2 ${className}`}>
      {tabs.map((tab) => (
        <button
          key={tab.key}
          onClick={() => onChange(tab.key)}
          className={`relative flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            active === tab.key ? "text-signal" : "text-ink-400 hover:text-ink-200"
          }`}
        >
          {tab.icon}
          {tab.label}
          {active === tab.key && (
            <div className="absolute -bottom-2 left-0 right-0 h-0.5 rounded-full bg-signal shadow-glow" />
          )}
        </button>
      ))}
    </div>
  );
}
