import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackDescription?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="p-4 rounded-xl border border-red-500/20 bg-red-950/20 text-xs text-red-200 flex flex-col gap-2 m-2">
          <div className="flex items-center gap-2 font-semibold text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{this.props.fallbackTitle || "Something went wrong in this section"}</span>
          </div>
          <p className="text-ink-400 text-[11px] leading-relaxed">
            {this.state.error?.message || this.props.fallbackDescription || "An unexpected error occurred."}
          </p>
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            className="self-start mt-1 flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/[0.06] hover:bg-white/[0.1] text-white text-[11px] transition-colors"
          >
            <RotateCcw className="h-3 w-3" /> Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
