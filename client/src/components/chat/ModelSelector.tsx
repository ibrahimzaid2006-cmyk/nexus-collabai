const MODELS = [
  {
    value: "gemini-3.6-flash",
    label: "Gemini 3.6 Flash — fast & capable",
  },
  {
    value: "openai/gpt-oss-20b",
    label: "GPT OSS 20B (Groq)",
  },
];

export function ModelSelector({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const effectiveValue = MODELS.some((m) => m.value === value)
    ? value
    : "gemini-3.6-flash";

  return (
    <select
      className="rounded-lg border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-ink-300 outline-none focus:border-signal"
      value={effectiveValue}
      onChange={(e) => onChange(e.target.value)}
    >
      {MODELS.map((m) => (
        <option key={m.value} value={m.value}>
          {m.label}
        </option>
      ))}
    </select>
  );
}