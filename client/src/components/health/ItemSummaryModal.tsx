import { X, HelpCircle, CheckCircle, Tag } from "lucide-react";
import { UnresolvedItemFinding } from "@/types";

interface ItemSummaryModalProps {
  open: boolean;
  onClose: () => void;
  item: UnresolvedItemFinding | null;
  onResolve?: () => void;
  onIgnore?: () => void;
}

export function ItemSummaryModal({
  open,
  onClose,
  item,
  onResolve,
  onIgnore,
}: ItemSummaryModalProps) {
  if (!open || !item) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="panel w-full max-w-lg overflow-hidden border border-white/[0.08] bg-[#0c1017]/95 p-0 shadow-2xl backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <HelpCircle className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-ink-100">Item Summary</h2>
              <p className="text-xs text-ink-400">Review details of this unresolved conversation item</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-ink-400 hover:bg-white/[0.06] hover:text-white" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6 text-sm">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 rounded-md bg-white/[0.06] border border-white/[0.08] px-2 py-0.5 text-xs font-medium text-ink-300 capitalize">
              <Tag className="h-3 w-3" /> {item.category}
            </span>
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-medium capitalize ${
                item.status === "resolved"
                  ? "bg-emerald-950/60 text-emerald-400"
                  : item.status === "ignored"
                  ? "bg-white/[0.06] text-ink-400"
                  : "bg-amber-950/60 text-amber-300"
              }`}
            >
              Status: {item.status}
            </span>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#070a0f] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-400 mb-1.5">Unresolved Item</h3>
            <p className="text-ink-100 font-medium">{item.text}</p>
          </div>

          {item.context && (
            <div className="rounded-xl border border-white/[0.06] bg-[#070a0f]/60 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-400 mb-1.5">Context & Origin</h3>
              <p className="text-xs text-ink-300 leading-relaxed">{item.context}</p>
            </div>
          )}

          <div className="rounded-lg bg-[#070a0f]/40 p-3 text-xs text-ink-400 border border-white/[0.06]">
            💡 This summary is informational. You can mark this item as resolved or ignored below without modifying the chat history.
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.06]">
            {onIgnore && item.status !== "ignored" && (
              <button
                onClick={() => {
                  onIgnore();
                  onClose();
                }}
                className="btn-secondary text-xs"
              >
                Ignore Finding
              </button>
            )}
            {onResolve && item.status !== "resolved" && (
              <button
                onClick={() => {
                  onResolve();
                  onClose();
                }}
                className="btn-primary text-xs"
              >
                <CheckCircle className="h-3.5 w-3.5 mr-1" /> Mark as Resolved
              </button>
            )}
            <button onClick={onClose} className="btn-secondary text-xs">
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
