import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Repeat,
  HelpCircle,
  RefreshCw,
  CheckCircle2,
  Eye,
  RotateCcw,
  Ban,
  ArrowRight,
  Compass,
  Sparkles,
} from "lucide-react";
import {
  useConversationHealth,
  useAnalyzeConversation,
  useOptimizeConversation,
  useUpdateHealthItem,
} from "@/hooks/useConversationHealth";
import { OptimizationSummary, UnresolvedItemFinding } from "@/types";
import { ItemSummaryModal } from "./ItemSummaryModal";
import { OptimizationModal } from "./OptimizationModal";
import { useUIStore } from "@/store/uiStore";

interface ConversationHealthPanelProps {
  chatId: string;
  branchId: string | null;
}

export function ConversationHealthPanel({ chatId, branchId }: ConversationHealthPanelProps) {
  const { data: health, isLoading, isError, error } = useConversationHealth(chatId, branchId);
  const analyzeMutation = useAnalyzeConversation(chatId, branchId);
  const optimizeMutation = useOptimizeConversation(chatId, branchId);
  const updateItemMutation = useUpdateHealthItem(chatId, branchId);
  const addNotification = useUIStore((s) => s.addNotification);

  const [selectedSummaryItem, setSelectedSummaryItem] = useState<UnresolvedItemFinding | null>(null);
  const [optimizationModalSummary, setOptimizationModalSummary] = useState<OptimizationSummary | null>(null);

  // Reset modal states when switching conversations or branches
  useEffect(() => {
    setSelectedSummaryItem(null);
    setOptimizationModalSummary(null);
  }, [chatId, branchId]);

  const handleAnalyze = () => {
    if (analyzeMutation.isPending) return;
    analyzeMutation.mutate(undefined, {
      onError: (err: any) => {
        addNotification(err?.message || "Failed to analyze conversation health.", "error");
      },
    });
  };

  const handleOptimize = () => {
    if (optimizeMutation.isPending) return;
    optimizeMutation.mutate(undefined, {
      onSuccess: (summary) => {
        setOptimizationModalSummary(summary);
      },
      onError: (err: any) => {
        addNotification(err?.message || "Failed to optimize conversation.", "error");
      },
    });
  };

  const handleItemAction = (itemId: string, action: "resolve" | "ignore" | "open") => {
    updateItemMutation.mutate(
      { itemId, action },
      {
        onError: (err: any) => {
          addNotification(err?.message || "Failed to update finding status.", "error");
        },
      }
    );
  };

  return (
    <div className="space-y-4">
      {/* Panel Action Header */}
      <div className="panel p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-accent-400" />
            <h3 className="text-sm font-medium text-ink-100">Conversation Health</h3>
          </div>
          {health?.analyzedAt && (
            <span className="text-[10px] text-ink-500">
              {new Date(health.analyzedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </div>

        <p className="text-xs text-ink-400 leading-relaxed">
          Audit conversation flow for goal clarity, repeated topics, conflicting decisions, and unresolved tasks.
        </p>

        <div className="pt-1 space-y-2">
          <button
            onClick={handleAnalyze}
            disabled={analyzeMutation.isPending}
            className="btn-primary w-full justify-center text-xs py-2 shadow-glow"
          >
            {analyzeMutation.isPending ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                Analyzing Conversation...
              </>
            ) : (
              <>
                <Activity className="h-3.5 w-3.5 mr-1.5" />
                Analyze Conversation
              </>
            )}
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={handleOptimize}
              disabled={optimizeMutation.isPending}
              className="btn-secondary flex-1 justify-center text-xs py-1.5"
            >
              {optimizeMutation.isPending ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Summarizing...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 mr-1.5 text-emerald-400" />
                  Optimize Summary
                </>
              )}
            </button>
            {health?.optimizationSummary?.goal && (
              <button
                onClick={() => setOptimizationModalSummary(health.optimizationSummary ?? null)}
                className="btn-secondary text-xs py-1.5 px-2.5"
                title="View saved optimization summary"
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        {(analyzeMutation.isError || optimizeMutation.isError || isError) && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-[11px] text-rose-300">
            {((analyzeMutation.error || optimizeMutation.error || error) as any)?.message ||
              "Unable to load or compute conversation health."}
          </div>
        )}
      </div>

      {/* Loading state for initial fetch */}
      {isLoading && (
        <div className="p-6 text-center text-xs text-ink-500 flex flex-col items-center gap-2">
          <RefreshCw className="h-4 w-4 animate-spin text-ink-400" />
          Loading health status...
        </div>
      )}

      {/* Not analyzed yet banner */}
      {!isLoading && !isError && !health && (
        <div className="rounded-xl border border-dashed border-white/[0.12] bg-[#0c1017]/40 p-6 text-center space-y-2">
          <Activity className="h-8 w-8 text-cyan-500/40 mx-auto" />
          <p className="text-xs font-medium text-ink-300">No health analysis performed yet</p>
          <p className="text-[11px] text-ink-500 max-w-xs mx-auto">
            Click <strong>Analyze Conversation</strong> to evaluate goal clarity, context quality, and open questions.
          </p>
        </div>
      )}

      {/* Health Metrics & Findings */}
      {health && (
        <div className="space-y-4">
          {/* Transparent Metrics Card */}
          <div className="panel p-3.5 space-y-3 bg-[#0c1017]/90 border border-white/[0.08]">
            {/* Goal Clarity */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-ink-300 font-medium flex items-center gap-1.5">
                  Goal clarity
                </span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      health.metrics.goalClarity.status === "Clear"
                        ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                        : health.metrics.goalClarity.status === "Goal Shifted"
                        ? "bg-amber-500/10 text-amber-300 border border-amber-500/20"
                        : health.metrics.goalClarity.status === "Moderate"
                        ? "bg-blue-500/10 text-blue-300 border border-blue-500/20"
                        : "bg-ink-800 text-ink-400"
                    }`}
                  >
                    {health.metrics.goalClarity.status}
                  </span>
                  <span className="font-mono font-bold text-ink-100">
                    {health.metrics.goalClarity.status === "Insufficient data"
                      ? "—"
                      : `${health.metrics.goalClarity.score}%`}
                  </span>
                </div>
              </div>
              <div className="h-1.5 w-full bg-ink-800/70 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${
                    health.metrics.goalClarity.status === "Insufficient data"
                      ? "bg-white/[0.1]"
                      : health.metrics.goalClarity.score >= 80
                      ? "bg-emerald-400"
                      : health.metrics.goalClarity.score >= 60
                      ? "bg-amber-400"
                      : "bg-rose-400"
                  }`}
                  style={{
                    width: `${
                      health.metrics.goalClarity.status === "Insufficient data"
                        ? 0
                        : health.metrics.goalClarity.score
                    }%`,
                  }}
                />
              </div>
              {health.metrics.goalClarity.explanation && (
                <p className="text-[11px] text-ink-400 pt-0.5 leading-relaxed">
                  {health.metrics.goalClarity.explanation}
                </p>
              )}
            </div>

            {/* Context Quality */}
            <div className="space-y-1 pt-2 border-t border-white/[0.06]">
              <div className="flex items-center justify-between text-xs">
                <span className="text-ink-300 font-medium">Context quality</span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      health.metrics.contextQuality.status === "Robust"
                        ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                        : health.metrics.contextQuality.status === "Sufficient"
                        ? "bg-blue-500/10 text-blue-300 border border-blue-500/20"
                        : "bg-amber-500/10 text-amber-300 border border-amber-500/20"
                    }`}
                  >
                    {health.metrics.contextQuality.status}
                  </span>
                  <span className="font-mono font-bold text-ink-100">
                    {health.metrics.contextQuality.status === "Insufficient data"
                      ? "—"
                      : `${health.metrics.contextQuality.score}%`}
                  </span>
                </div>
              </div>
              <div className="h-1.5 w-full bg-white/[0.08] rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${
                    health.metrics.contextQuality.status === "Insufficient data"
                      ? "bg-white/[0.1]"
                      : health.metrics.contextQuality.score >= 75
                      ? "bg-emerald-400"
                      : health.metrics.contextQuality.score >= 50
                      ? "bg-blue-400"
                      : "bg-amber-400"
                  }`}
                  style={{
                    width: `${
                      health.metrics.contextQuality.status === "Insufficient data"
                        ? 0
                        : health.metrics.contextQuality.score
                    }%`,
                  }}
                />
              </div>
              {health.metrics.contextQuality.explanation && (
                <p className="text-[11px] text-ink-400 pt-0.5 leading-relaxed">
                  {health.metrics.contextQuality.explanation}
                </p>
              )}
            </div>

            {/* Workspace Owner Alignment Section (When evaluated in workspace with owner directives) */}
            {health.metrics.workspaceAlignment?.ownerGuidelinesFound &&
              health.metrics.workspaceAlignment.status !== "Not Applicable" && (
                <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink-300 font-medium flex items-center gap-1.5">
                      <Compass className="h-3.5 w-3.5 text-indigo-400" />
                      Owner Context Alignment
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          health.metrics.workspaceAlignment.status === "Aligned"
                            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                            : health.metrics.workspaceAlignment.status === "Partially Aligned"
                            ? "bg-amber-500/10 text-amber-300 border border-amber-500/20"
                            : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                        }`}
                      >
                        {health.metrics.workspaceAlignment.status}
                      </span>
                      <span className="font-mono font-bold text-ink-100">
                        {health.metrics.workspaceAlignment.score}%
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full bg-white/[0.08] rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${
                        health.metrics.workspaceAlignment.score >= 80
                          ? "bg-emerald-400"
                          : health.metrics.workspaceAlignment.score >= 60
                          ? "bg-amber-400"
                          : "bg-rose-400"
                      }`}
                      style={{ width: `${health.metrics.workspaceAlignment.score}%` }}
                    />
                  </div>
                  {health.metrics.workspaceAlignment.explanation && (
                    <p className="text-[11px] text-ink-400 pt-0.5 leading-relaxed">
                      {health.metrics.workspaceAlignment.explanation}
                    </p>
                  )}
                  {health.metrics.workspaceAlignment.missingOwnerRequirements &&
                    health.metrics.workspaceAlignment.missingOwnerRequirements.length > 0 && (
                      <div className="mt-2 p-2 rounded-lg bg-amber-500/5 border border-amber-500/20 space-y-1">
                        <span className="text-[10px] font-semibold text-amber-300 uppercase tracking-wider block">
                          Missing Workspace Directives ({health.metrics.workspaceAlignment.missingOwnerRequirements.length})
                        </span>
                        <ul className="text-[11px] text-amber-200/90 list-disc list-inside space-y-0.5">
                          {health.metrics.workspaceAlignment.missingOwnerRequirements.map((req, idx) => (
                            <li key={idx}>{req}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  {health.metrics.workspaceAlignment.conflictsWithOwnerDirectives &&
                    health.metrics.workspaceAlignment.conflictsWithOwnerDirectives.length > 0 && (
                      <div className="mt-2 p-2 rounded-lg bg-rose-500/5 border border-rose-500/20 space-y-1">
                        <span className="text-[10px] font-semibold text-rose-300 uppercase tracking-wider block">
                          Conflicts with Owner Rules ({health.metrics.workspaceAlignment.conflictsWithOwnerDirectives.length})
                        </span>
                        <ul className="text-[11px] text-rose-200/90 list-disc list-inside space-y-0.5">
                          {health.metrics.workspaceAlignment.conflictsWithOwnerDirectives.map((conflict, idx) => (
                            <li key={idx}>{conflict}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                </div>
              )}

            {/* Quick Indicators Grid */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/[0.06] text-center">
              <div className="rounded-lg bg-[#0c1017] p-2 border border-white/[0.08]">
                <div className="text-[10px] uppercase font-semibold text-ink-400 mb-0.5">Repetition</div>
                <div className="text-base font-bold font-mono text-ink-100">{health.metrics.repetitionCount}</div>
              </div>
              <div className="rounded-lg bg-[#0c1017] p-2 border border-white/[0.08]">
                <div className="text-[10px] uppercase font-semibold text-amber-400/90 mb-0.5">Conflicts</div>
                <div className="text-base font-bold font-mono text-amber-300">{health.metrics.conflictCount}</div>
              </div>
              <div className="rounded-lg bg-[#0c1017] p-2 border border-white/[0.08]">
                <div className="text-[10px] uppercase font-semibold text-rose-400/90 mb-0.5">Unresolved</div>
                <div className="text-base font-bold font-mono text-rose-300">{health.metrics.unresolvedCount}</div>
              </div>
            </div>
          </div>

          {/* Contradictions Finding Section */}
          {health.findings.contradictions && health.findings.contradictions.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-400">
                <AlertTriangle className="h-3.5 w-3.5" /> Possible Contradictions ({health.findings.contradictions.length})
              </div>
              <div className="space-y-2">
                {health.findings.contradictions.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between text-[11px] font-medium text-amber-300">
                      <span>⚠️ Topic: {c.topic}</span>
                      <span className="text-[10px] text-ink-500">Possible conflict</span>
                    </div>

                    <div className="space-y-1.5 rounded-lg bg-[#070a0f] p-2.5 border border-white/[0.06]">
                      <div className="text-[11px] text-ink-300">
                        <strong className="text-ink-400">Earlier: </strong>
                        <span>{c.earlierStatement}</span>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-ink-500">
                        <ArrowRight className="h-3 w-3" />
                      </div>
                      <div className="text-[11px] text-amber-200">
                        <strong className="text-amber-400/90">Later: </strong>
                        <span>{c.laterStatement}</span>
                      </div>
                    </div>

                    <p className="text-[11px] text-ink-400 italic">
                      {c.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Repeated Topics Finding Section */}
          {health.findings.repeatedTopics && health.findings.repeatedTopics.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-300">
                <Repeat className="h-3.5 w-3.5 text-ink-400" /> Repeated Topics ({health.findings.repeatedTopics.length})
              </div>
              <div className="space-y-1.5">
                {health.findings.repeatedTopics.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-white/[0.08] bg-[#0c1017] p-2.5 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between font-medium text-ink-200">
                      <span className="flex items-center gap-1.5">
                        <Repeat className="h-3 w-3 text-cyan-400" />
                        {r.topic}
                      </span>
                      <span className="rounded bg-white/[0.06] border border-white/[0.08] px-1.5 py-0.5 text-[10px] font-mono text-cyan-300">
                        {r.count}x discussed
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-400">{r.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Unresolved Items Finding Section */}
          {health.findings.unresolvedItems && health.findings.unresolvedItems.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-400">
                  <HelpCircle className="h-3.5 w-3.5" /> Unresolved Items ({health.metrics.unresolvedCount} open)
                </div>
              </div>
              <div className="space-y-2">
                {health.findings.unresolvedItems.map((u) => {
                  const isResolved = u.status === "resolved";
                  const isIgnored = u.status === "ignored";

                  return (
                    <div
                      key={u.id}
                      className={`rounded-xl border p-3 text-xs space-y-2 transition-all ${
                        isResolved
                          ? "border-emerald-950/40 bg-emerald-950/10 opacity-75"
                          : isIgnored
                          ? "border-white/[0.04] bg-white/[0.02] opacity-50"
                          : "border-rose-950/60 bg-rose-950/15"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-white/[0.06] border border-white/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-ink-300 uppercase tracking-wider">
                              {u.category}
                            </span>
                            {isResolved && (
                              <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-medium">
                                <CheckCircle2 className="h-3 w-3" /> Resolved
                              </span>
                            )}
                            {isIgnored && (
                              <span className="flex items-center gap-1 text-[10px] text-ink-400 font-medium">
                                <Ban className="h-3 w-3" /> Ignored
                              </span>
                            )}
                          </div>
                          <p className={`font-medium ${isResolved ? "line-through text-ink-400" : "text-ink-100"}`}>
                            {u.text}
                          </p>
                          {u.context && (
                            <p className="text-[11px] text-ink-400 italic">
                              Context: {u.context}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Action buttons: Resolve, Summarize, Ignore */}
                      <div className="flex items-center gap-1.5 pt-1 border-t border-white/[0.04]">
                        {!isResolved ? (
                          <button
                            onClick={() => handleItemAction(u.id, "resolve")}
                            disabled={updateItemMutation.isPending}
                            className="btn-secondary !px-2 !py-0.5 text-[11px] text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-500/30"
                          >
                            <CheckCircle2 className="h-3 w-3 mr-1" /> Resolve
                          </button>
                        ) : (
                          <button
                            onClick={() => handleItemAction(u.id, "open")}
                            disabled={updateItemMutation.isPending}
                            className="btn-secondary !px-2 !py-0.5 text-[11px] text-ink-400 hover:text-ink-200"
                          >
                            <RotateCcw className="h-3 w-3 mr-1" /> Reopen
                          </button>
                        )}

                        <button
                          onClick={() => setSelectedSummaryItem(u)}
                          className="btn-secondary !px-2 !py-0.5 text-[11px] text-ink-300 hover:text-ink-100"
                        >
                          <Eye className="h-3 w-3 mr-1" /> Summarize
                        </button>

                        {!isIgnored ? (
                          <button
                            onClick={() => handleItemAction(u.id, "ignore")}
                            disabled={updateItemMutation.isPending}
                            className="btn-secondary !px-2 !py-0.5 text-[11px] text-ink-500 hover:text-ink-400"
                          >
                            Ignore
                          </button>
                        ) : (
                          <button
                            onClick={() => handleItemAction(u.id, "open")}
                            disabled={updateItemMutation.isPending}
                            className="btn-secondary !px-2 !py-0.5 text-[11px] text-ink-400 hover:text-ink-200"
                          >
                            Un-ignore
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Clean state if no findings were flagged */}
          {(!health.findings.contradictions || health.findings.contradictions.length === 0) &&
            (!health.findings.repeatedTopics || health.findings.repeatedTopics.length === 0) &&
            (!health.findings.unresolvedItems || health.findings.unresolvedItems.length === 0) && (
              <div className="rounded-xl border border-emerald-950/60 bg-emerald-950/10 p-3.5 text-center text-xs text-emerald-300">
                ✅ No contradictions, repetitions, or unresolved items detected in this conversation!
              </div>
            )}
        </div>
      )}

      {/* Item Summary Modal */}
      <ItemSummaryModal
        open={Boolean(selectedSummaryItem)}
        onClose={() => setSelectedSummaryItem(null)}
        item={selectedSummaryItem}
        onResolve={() => {
          if (selectedSummaryItem) {
            handleItemAction(selectedSummaryItem.id, "resolve");
          }
        }}
        onIgnore={() => {
          if (selectedSummaryItem) {
            handleItemAction(selectedSummaryItem.id, "ignore");
          }
        }}
      />
      {/* Optimization Summary Modal */}
      <OptimizationModal
        open={Boolean(optimizationModalSummary)}
        onClose={() => setOptimizationModalSummary(null)}
        summary={optimizationModalSummary}
      />
    </div>
  );
}
