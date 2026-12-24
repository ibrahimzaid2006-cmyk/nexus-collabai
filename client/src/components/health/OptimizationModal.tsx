import { useState } from "react";
import { X, Copy, Check, Sparkles, FileText, CheckCircle2, AlertCircle, ArrowRightLeft, Target } from "lucide-react";
import { OptimizationSummary } from "@/types";
import { useUIStore } from "@/store/uiStore";

interface OptimizationModalProps {
  open: boolean;
  onClose: () => void;
  summary: OptimizationSummary | null;
}

export function OptimizationModal({ open, onClose, summary }: OptimizationModalProps) {
  const [copied, setCopied] = useState(false);
  const addNotification = useUIStore((s) => s.addNotification);

  if (!open || !summary) return null;

  const handleCopy = async () => {
    const textParts: string[] = [];
    textParts.push(`# Conversation Optimization Summary\n`);
    if (summary.goal) {
      textParts.push(`## Goal\n${summary.goal}\n`);
    }
    if (summary.importantContext?.length) {
      textParts.push(`## Important Context\n${summary.importantContext.map((c) => `- ${c}`).join("\n")}\n`);
    }
    if (summary.decisions?.length) {
      textParts.push(`## Established Decisions\n${summary.decisions.map((d) => `- ${d}`).join("\n")}\n`);
    }
    if (summary.changedDecisions?.length) {
      textParts.push(`## Changed Decisions\n${summary.changedDecisions.map((cd) => `- ${cd}`).join("\n")}\n`);
    }
    if (summary.unresolvedItems?.length) {
      textParts.push(`## Unresolved Items\n${summary.unresolvedItems.map((u) => `- ${u}`).join("\n")}\n`);
    }
    if (summary.importantRequirements?.length) {
      textParts.push(`## Requirements\n${summary.importantRequirements.map((r) => `- ${r}`).join("\n")}\n`);
    }

    try {
      await navigator.clipboard.writeText(textParts.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addNotification("Could not copy summary to clipboard.", "error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="panel flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden border border-white/[0.08] bg-[#0c1017]/95 p-0 shadow-2xl backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-ink-100">Conversation Optimization</h2>
              <p className="text-xs text-ink-400">Structured synthesis of objectives, decisions, and open points</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-ink-200 transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Markdown</span>
                </>
              )}
            </button>
            <button onClick={onClose} className="rounded-lg p-1.5 text-ink-400 hover:bg-white/[0.06] hover:text-white" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-sm">
          {/* Goal */}
          <div className="rounded-xl border border-white/[0.08] bg-[#070a0f] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent-400 mb-1.5">
              <Target className="h-3.5 w-3.5" /> Primary Goal
            </div>
            <p className="text-ink-100 font-medium">{summary.goal || "No explicit goal identified."}</p>
          </div>

          {/* Context */}
          {summary.importantContext && summary.importantContext.length > 0 && (
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-400 mb-2">
                <FileText className="h-3.5 w-3.5" /> Important Context
              </div>
              <ul className="space-y-1.5 rounded-xl border border-white/[0.06] bg-[#070a0f]/40 p-3.5">
                {summary.importantContext.map((c, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-ink-200">
                    <span className="text-ink-500">•</span>
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Established Decisions */}
          {summary.decisions && summary.decisions.length > 0 && (
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-2">
                <CheckCircle2 className="h-3.5 w-3.5" /> Established Decisions
              </div>
              <ul className="space-y-1.5 rounded-xl border border-emerald-950/50 bg-emerald-950/10 p-3.5">
                {summary.decisions.map((d, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Changed Decisions */}
          {summary.changedDecisions && summary.changedDecisions.length > 0 && (
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400 mb-2">
                <ArrowRightLeft className="h-3.5 w-3.5" /> Changed Decisions
              </div>
              <ul className="space-y-2 rounded-xl border border-amber-950/50 bg-amber-950/10 p-3.5">
                {summary.changedDecisions.map((cd, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-amber-200">
                    <ArrowRightLeft className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{cd}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Unresolved Items */}
          {summary.unresolvedItems && summary.unresolvedItems.length > 0 && (
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-400 mb-2">
                <AlertCircle className="h-3.5 w-3.5" /> Unresolved Items
              </div>
              <ul className="space-y-1.5 rounded-xl border border-rose-950/50 bg-rose-950/10 p-3.5">
                {summary.unresolvedItems.map((u, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-rose-200">
                    <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0 mt-0.5" />
                    <span>{u}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Requirements */}
          {summary.importantRequirements && summary.importantRequirements.length > 0 && (
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-400 mb-2">
                <FileText className="h-3.5 w-3.5" /> Important Requirements
              </div>
              <ul className="space-y-1.5 rounded-xl border border-blue-950/50 bg-blue-950/10 p-3.5">
                {summary.importantRequirements.map((r, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-blue-200">
                    <span className="text-blue-400 font-bold">•</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-lg bg-[#070a0f]/60 p-3 text-center text-xs text-ink-400 border border-white/[0.06]">
            ℹ️ This optimization is read-only. Original conversation messages and branches remain untouched.
          </div>
        </div>
      </div>
    </div>
  );
}
