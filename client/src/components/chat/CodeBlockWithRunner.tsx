import { useState } from "react";
import { Play, Copy, Check, Terminal, Loader2, Sparkles } from "lucide-react";
import { api } from "@/services/api";

interface CodeBlockProps {
  language?: string;
  code: string;
}

export function CodeBlockWithRunner({ language = "typescript", code }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [executionOutput, setExecutionOutput] = useState<{
    output: string;
    error?: string;
    executionTimeMs?: number;
    success?: boolean;
  } | null>(null);

  const cleanCode = code.trim();
  const normalizedLang = language.toLowerCase();
  const isRunnable = ["javascript", "typescript", "js", "ts", "python", "py"].includes(normalizedLang);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cleanCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable or denied
    }
  };

  const handleRunCode = async () => {
    if (isRunning) return;
    setIsRunning(true);
    setExecutionOutput(null);

    const langPayload = normalizedLang.startsWith("py") ? "python" : normalizedLang.startsWith("ts") ? "typescript" : "javascript";

    try {
      const { data } = await api.post<{ output: string; error?: string; executionTimeMs: number }>("/api/ai/run-code", {
        language: langPayload,
        code: cleanCode,
      });

      setExecutionOutput({
        output: data.output || (data.error ? "" : "Code executed successfully (no output)."),
        error: data.error,
        executionTimeMs: data.executionTimeMs,
        success: !data.error,
      });
    } catch (err: any) {
      setExecutionOutput({
        output: "",
        error: err?.message || "Execution request failed",
        executionTimeMs: 0,
        success: false,
      });
    } finally {
      setIsRunning(false);
    }
  };

  const lines = cleanCode.split("\n");

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-white/[0.08] bg-[#070a0f] shadow-2xl">
      {/* Code Header Bar */}
      <div className="flex items-center justify-between border-b border-white/[0.06] bg-[#0b0f17] px-3.5 py-1.5 text-xs text-ink-300">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-medium text-cyan-400 capitalize">
            {normalizedLang || "code"}
          </span>
          <span className="text-[10px] text-ink-500">• {lines.length} lines</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-ink-400 hover:bg-white/[0.06] hover:text-ink-100 transition-colors"
            title="Copy code"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>

          {isRunnable && (
            <button
              onClick={handleRunCode}
              disabled={isRunning}
              className="flex items-center gap-1.5 rounded-md border border-cyan-500/30 bg-cyan-950/40 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:border-cyan-400/60 hover:bg-cyan-900/50 shadow-[0_0_10px_rgba(6,182,212,0.2)] transition-all disabled:opacity-50"
              title="Run code (3s timeout)"
            >
              {isRunning ? <Loader2 className="h-3 w-3 animate-spin text-cyan-400" /> : <Play className="h-3 w-3 fill-cyan-400 text-cyan-400" />}
              <span>{isRunning ? "Running..." : "Run Code"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Code Content with Line Numbers */}
      <div className="relative overflow-x-auto p-3 font-mono text-xs leading-relaxed">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx} className="hover:bg-white/[0.02]">
                <td className="w-8 select-none pr-3 text-right text-[11px] text-ink-600 font-mono">
                  {idx + 1}
                </td>
                <td className="whitespace-pre font-mono text-ink-100">
                  {line || "\n"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Embedded Terminal Output Console matching Reference Screenshot */}
      {executionOutput && (
        <div className="border-t border-white/[0.08] bg-[#070b12] p-3 text-xs font-mono">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-mono font-bold uppercase ${
                  executionOutput.success
                    ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                    : "bg-red-500/20 text-red-400 border border-red-500/30"
                }`}
              >
                {executionOutput.success ? "SUCCESS" : "ERROR"}
              </span>
              <span className="text-[11px] text-ink-500 font-mono">stdout</span>
            </div>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(executionOutput.output || executionOutput.error || "");
                } catch {
                  // Clipboard API unavailable or denied
                }
              }}
              className="text-ink-500 hover:text-ink-200 p-1 rounded transition-colors"
              title="Copy output"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="rounded-lg border border-white/[0.04] bg-[#04060a] p-2.5 font-mono text-[11px] leading-relaxed text-ink-200 select-text max-h-60 overflow-y-auto">
            {executionOutput.output && (
              <pre className="whitespace-pre-wrap break-words font-mono text-ink-100 m-0">
                <span className="text-cyan-400">&gt;&gt;&gt;</span> {executionOutput.output}
              </pre>
            )}
            {executionOutput.error && (
              <pre className="whitespace-pre-wrap break-words font-mono text-red-400 m-0 mt-1">
                <span className="text-red-500">&gt;&gt;&gt;</span> {executionOutput.error}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

