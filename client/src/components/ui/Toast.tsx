import React, { useEffect } from "react";
import { useUIStore } from "../../store/uiStore";
import { X, CheckCircle, AlertCircle, Info } from "lucide-react";

export function Toaster() {
  const { notifications, removeNotification } = useUIStore();

  return (
    <div className="toast-container">
      {notifications.map((toast) => (
        <Toast key={toast.id} toast={toast} onClose={() => removeNotification(toast.id)} />
      ))}
    </div>
  );
}

function Toast({ toast, onClose }: { toast: any; onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const Icon = toast.type === "success" ? CheckCircle : toast.type === "error" ? AlertCircle : Info;
  const colorClass =
    toast.type === "success" ? "text-branch" : toast.type === "error" ? "text-red-400" : "text-signal";

  return (
    <div className="toast animate-slide-up" role="status" aria-live="polite">
      <Icon className={`h-4 w-4 shrink-0 ${colorClass}`} />
      <span className="flex-1 text-xs text-ink-100 font-medium leading-relaxed">{toast.message}</span>
      <button
        onClick={onClose}
        className="p-1 rounded-md text-ink-400 hover:text-white hover:bg-white/[0.08] transition-colors focus-visible:ring-1 focus-visible:ring-cyan-400"
        title="Dismiss notification"
        aria-label="Dismiss notification"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
