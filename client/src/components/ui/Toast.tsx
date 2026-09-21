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
    <div className="toast">
      <Icon className={`h-5 w-5 ${colorClass}`} />
      <span className="flex-1">{toast.message}</span>
      <button onClick={onClose} className="text-ink-400 hover:text-ink-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
