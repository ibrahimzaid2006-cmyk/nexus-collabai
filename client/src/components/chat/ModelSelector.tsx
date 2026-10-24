import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check, Sparkles, Bot } from "lucide-react";

const MODELS = [
  {
    value: "gemini-3.6-flash",
    name: "Gemini 3.6 Flash",
    provider: "Google AI",
    icon: Sparkles,
  },
  {
    value: "openai/gpt-oss-20b",
    name: "GPT OSS 20B (Groq)",
    provider: "Groq",
    icon: Bot,
  },
];

export function ModelSelector({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const selected = MODELS.find((m) => m.value === value) || MODELS[0];

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-white/[0.08] bg-[#0c1017] text-xs font-medium text-slate-200 hover:text-white hover:border-cyan-500/40 hover:bg-[#0f1422] transition-all cursor-pointer"
      >
        <span className="truncate">{selected.name}</span>
        <ChevronDown className="h-3.5 w-3.5 text-ink-400" />
      </button>

      {open && (
        <div className="absolute top-full right-0 mt-1.5 w-52 rounded-xl border border-white/[0.1] bg-[#0c1017]/95 p-1.5 shadow-2xl backdrop-blur-xl z-50">
          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-500">
            Select AI Model
          </div>
          {MODELS.map((m) => {
            const Icon = m.icon;
            const isSelected = selected.value === m.value;
            return (
              <button
                key={m.value}
                type="button"
                onClick={() => {
                  onChange(m.value);
                  setOpen(false);
                }}
                className={`flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-xs transition-colors text-left ${
                  isSelected
                    ? "bg-purple-950/40 border border-purple-500/40 text-purple-200 font-semibold"
                    : "text-ink-300 hover:bg-white/[0.05] hover:text-white"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Icon className={`h-3.5 w-3.5 ${isSelected ? "text-purple-400" : "text-ink-500"}`} />
                  <div>
                    <span className="block font-medium">{m.name}</span>
                    <span className="block text-[10px] text-ink-500">{m.provider}</span>
                  </div>
                </div>
                {isSelected && <Check className="h-3.5 w-3.5 text-purple-400" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}