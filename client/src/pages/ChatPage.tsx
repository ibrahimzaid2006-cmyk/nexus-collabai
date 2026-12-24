import { useState, useMemo, useEffect, useRef } from "react";
import { Link, useNavigate, useParams, useSearchParams, useLocation } from "react-router-dom";
import {
  GitBranch,
  PanelRightClose,
  PanelRightOpen,
  Pin,
  Info,
  Wrench,
  Activity,
  Image as ImageIcon,
  Sparkles,
  Loader2,
  Users,
  ChevronRight,
  ChevronLeft,
  Edit2,
  Trash2,
  MoreVertical,
  FileText,
  Globe,
  Terminal,
  Mic,
  MessageSquare,
  Plus,
  Copy,
  Check,
  Play,
  ExternalLink,
} from "lucide-react";
import { MessageList } from "@/components/chat/MessageList";
import { PromptComposer } from "@/components/chat/PromptComposer";
import { TypingIndicator } from "@/components/chat/TypingIndicator";
import { BranchTree } from "@/components/branches/BranchTree";
import { CreateBranchDialog } from "@/components/branches/CreateBranchDialog";
import { ConversationHealthPanel } from "@/components/health/ConversationHealthPanel";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dropdown } from "@/components/ui/Dropdown";
import { GeneratedImageActions } from "@/components/image/GeneratedImageActions";
import { Avatar } from "@/components/ui/Avatar";
import { api } from "@/services/api";
import { useChat, useUpdateChat, useDeleteChat } from "@/hooks/useChats";
import { useWorkspace, useWorkspaceMembers } from "@/hooks/useWorkspaces";
import { useMessages, useSendMessage, useTypingIndicator } from "@/hooks/useMessages";
import { useBranchTree } from "@/hooks/useBranches";
import { useConversationHealth } from "@/hooks/useConversationHealth";
import { useWorkspaceContext } from "@/hooks/useWorkspaceContext";
import { useAuthStore } from "@/store/authStore";
import { useUIStore } from "@/store/uiStore";
import { Message, MessageAttachment, Branch, BranchNode } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Tabs } from "@/components/ui/Tabs";
import { TeamLoungeWidget } from "@/components/team/TeamLoungeWidget";

function getRelativeTime(dateString?: string) {
  if (!dateString) return "Recently";
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return "Just now";
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `${diffInDays}d ago`;
  return `${Math.floor(diffInDays / 7)}w ago`;
}

export function ChatPage() {
  const { workspaceId, chatId, branchId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const { contextPanelOpen, toggleContextPanel, addNotification } = useUIStore();
  const [activeTab, setActiveTab] = useState("tools");
  const [forkMessage, setForkMessage] = useState<Message | null>(null);

  // Image Gen State
  const [showImageModal, setShowImageModal] = useState(false);
  const [imagePrompt, setImagePrompt] = useState("");
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  // Rename & Delete modal states
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameTitle, setRenameTitle] = useState("");
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Web Search Modal State
  const [showWebSearchModal, setShowWebSearchModal] = useState(false);
  const [webSearchQuery, setWebSearchQuery] = useState("");
  const [webSearchResult, setWebSearchResult] = useState<string | null>(null);
  const [webSearchSources, setWebSearchSources] = useState<string[]>([]);
  const [webSearchLoading, setWebSearchLoading] = useState(false);
  const [webSearchError, setWebSearchError] = useState<string | null>(null);
  const [webSearchCopied, setWebSearchCopied] = useState(false);

  // Code Runner Modal State
  const [showCodeRunnerModal, setShowCodeRunnerModal] = useState(false);
  const [codeRunnerLang, setCodeRunnerLang] = useState<"typescript" | "javascript" | "python">("typescript");
  const [codeRunnerCode, setCodeRunnerCode] = useState(
    `// Test your algorithm or logic in an isolated sandbox\nfunction calculateStats(items: number[]) {\n  const total = items.reduce((acc, curr) => acc + curr, 0);\n  return {\n    count: items.length,\n    sum: total,\n    average: total / (items.length || 1)\n  };\n}\n\nconsole.log("Result:", calculateStats([10, 25, 40, 85, 120]));\n`
  );
  const [codeRunnerOutput, setCodeRunnerOutput] = useState<{
    output: string;
    error?: string;
    executionTimeMs: number;
  } | null>(null);
  const [codeRunnerLoading, setCodeRunnerLoading] = useState(false);

  // AI Prompt Refiner Modal State
  const [showRefinerModal, setShowRefinerModal] = useState(false);
  const [refinerInput, setRefinerInput] = useState("");
  const [refinerOutput, setRefinerOutput] = useState<string | null>(null);
  const [refinerLoading, setRefinerLoading] = useState(false);
  const [refinerError, setRefinerError] = useState<string | null>(null);
  const refinerRequestRef = useRef(0);
  const refinerInFlightRef = useRef(false);

  useEffect(() => {
    // Invalidate any in-flight refiner modal request when switching chats
    refinerRequestRef.current += 1;
    refinerInFlightRef.current = false;
    setShowRefinerModal(false);
    setRefinerLoading(false);
    setCodeRunnerOutput(null);
  }, [chatId]);

  // Voice Input trigger & composer text sync state
  const [startVoiceTrigger, setStartVoiceTrigger] = useState(false);
  const [composerText, setComposerText] = useState("");

  useEffect(() => {
    if (searchParams.get("voice") === "true") {
      setStartVoiceTrigger(true);
    }

    const promptFromQuery = searchParams.get("prompt");
    const promptFromState = (location.state as any)?.prompt;
    const promptToLoad = promptFromQuery || promptFromState;
    if (promptToLoad) {
      setComposerText((prev) => {
        if (prev && prev.includes(promptToLoad)) return prev;
        return prev ? `${prev}\n\n${promptToLoad}` : promptToLoad;
      });
      if (promptFromQuery) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete("prompt");
        const nextQuery = nextParams.toString();
        navigate(`${location.pathname}${nextQuery ? `?${nextQuery}` : ""}`, { replace: true });
      }
    }
  }, [searchParams, location.state, location.pathname, navigate]);

  const { data: chat, isLoading: chatLoading, isError: chatError } = useChat(chatId);
  const { data: wsData } = useWorkspace(workspaceId);
  const isCollaborative = wsData?.workspace?.type === "collaborative";
  const { data: wsContext } = useWorkspaceContext(workspaceId);
  const { data: membersData } = useWorkspaceMembers(workspaceId || "");
  const members = membersData || [];
  const { data: messages, isLoading, typingUserIds } = useMessages(chatId, branchId ?? null);
  const { data: health } = useConversationHealth(chatId as string, branchId ?? null);
  const { data: branchTree, isLoading: branchTreeLoading } = useBranchTree(chatId);
  const sendMessage = useSendMessage(chatId as string, branchId ?? null);
  const updateChat = useUpdateChat(workspaceId as string);
  const deleteChat = useDeleteChat(workspaceId as string);
  const { notifyTyping } = useTypingIndicator(chatId);

  // Dynamic Real Token Economy & Health Metrics for Individual Personal Chats
  const { estimatedTokens, maxTokens, tokenPercentage } = useMemo(() => {
    // Match backend tokenBudget.ts: ceil(chars / 3.5) + 4/msg + 258/image + extractedText
    let estimated = 0;
    for (const m of messages || []) {
      estimated += Math.ceil((m.content?.length || 0) / 3.5) + 4;
      for (const a of m.attachments || []) {
        if (a.mimeType?.startsWith("image/")) estimated += 258;
        if (a.extractedText) estimated += Math.ceil(a.extractedText.length / 3.5);
      }
    }
    if (wsContext?.instructions) estimated += Math.ceil(wsContext.instructions.length / 3.5);
    if (wsContext?.knowledgeBase) estimated += Math.ceil(wsContext.knowledgeBase.length / 3.5);
    const isGroq = Boolean(chat?.model && (chat.model.includes("gpt-oss") || chat.model.startsWith("llama") || chat.model.startsWith("openai/")));
    const max = isGroq ? 6_000 : 120_000;
    const percentage = estimated > 0 ? Number(Math.min(100, Math.max(0.1, (estimated / max) * 100)).toFixed(1)) : 0;
    return { estimatedTokens: estimated, maxTokens: max, tokenPercentage: percentage };
  }, [messages, wsContext?.instructions, wsContext?.knowledgeBase, chat?.model]);

  // Compute Overall Health Score (only when genuine analysis exists with sufficient data)
  const hasHealthAnalysis = Boolean(
    health?.metrics &&
      health.metrics.goalClarity?.status !== "Insufficient data" &&
      health.metrics.contextQuality?.status !== "Insufficient data"
  );
  const hasInsufficientHealth = Boolean(
    health?.metrics &&
      (health.metrics.goalClarity?.status === "Insufficient data" ||
        health.metrics.contextQuality?.status === "Insufficient data")
  );
  let computedHealthScore: number | null = null;
  let computedHealthStatus = "Not analyzed";
  if (hasHealthAnalysis && health?.metrics) {
    const goalScore = Number.isFinite(health.metrics.goalClarity?.score) ? health.metrics.goalClarity.score : 0;
    const contextScore = Number.isFinite(health.metrics.contextQuality?.score) ? health.metrics.contextQuality.score : 0;
    if (health.metrics.workspaceAlignment?.ownerGuidelinesFound && health.metrics.workspaceAlignment?.status !== "Not Applicable") {
      const alignScore = Number.isFinite(health.metrics.workspaceAlignment.score) ? health.metrics.workspaceAlignment.score : 0;
      computedHealthScore = Math.round(goalScore * 0.35 + contextScore * 0.35 + alignScore * 0.30);
    } else {
      computedHealthScore = Math.round(goalScore * 0.5 + contextScore * 0.5);
    }
    computedHealthScore = Math.max(0, Math.min(100, computedHealthScore));
    computedHealthStatus = computedHealthScore >= 80 ? "Optimal" : computedHealthScore >= 60 ? "Moderate" : "Review Needed";
  } else if (hasInsufficientHealth) {
    computedHealthStatus = "Insufficient data";
  }

  const activeBranch = useMemo(() => {
    if (!branchId || !branchTree) return null;
    const findBranch = (nodes: BranchNode[]): Branch | null => {
      for (const node of nodes) {
        if (node.branch._id === branchId) return node.branch;
        const found = findBranch(node.children);
        if (found) return found;
      }
      return null;
    };
    return findBranch(branchTree);
  }, [branchId, branchTree]);

  const handleCreateBranch = () => {
    if (!messages || messages.length === 0) {
      addNotification("Please send at least one message in the chat before creating a branch.", "info");
      return;
    }
    const latest = messages[messages.length - 1];
    setForkMessage(latest);
  };

  const handleRenameChat = () => {
    setRenameTitle(chat?.title || "");
    setShowRenameModal(true);
  };

  const handleConfirmRename = () => {
    const trimmed = renameTitle.trim();
    if (!trimmed) {
      addNotification("Conversation title cannot be empty", "error");
      return;
    }
    if (trimmed !== chat?.title) {
      updateChat.mutate(
        { chatId: chatId as string, title: trimmed },
        {
          onSuccess: () => setShowRenameModal(false),
          onError: (err: any) =>
            addNotification(err?.message || "Failed to rename conversation", "error"),
        }
      );
      return;
    }
    setShowRenameModal(false);
  };

  const handleTogglePinChat = () => {
    if (chat) {
      updateChat.mutate(
        { chatId: chatId as string, isPinned: !chat.isPinned },
        {
          onError: (err: any) =>
            addNotification(err?.message || "Failed to update pin status", "error"),
        }
      );
    }
  };

  const handleDeleteChat = () => {
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = () => {
    deleteChat.mutate(chatId as string, {
      onSuccess: () => {
        setShowDeleteModal(false);
        navigate(`/workspace/${workspaceId}`);
      },
      onError: (err: any) => {
        setShowDeleteModal(false);
        addNotification(err?.message || "Failed to delete conversation", "error");
      },
    });
  };

  if (!workspaceId || !chatId) return null;

  if (chatLoading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#080b11]">
        <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
      </div>
    );
  }

  if (chatError || !chat) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-6 text-center bg-[#080b11]">
        <div className="max-w-md rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 p-8 shadow-xl">
          <MessageSquare className="mx-auto mb-3 h-8 w-8 text-ink-400" />
          <h2 className="font-display text-lg font-semibold text-white">Conversation not found</h2>
          <p className="mt-2 text-xs text-ink-400 leading-relaxed">
            This conversation may have been deleted or you don't have access to it.
          </p>
          <Link
            to={isCollaborative ? `/workspace/${workspaceId}` : "/dashboard"}
            className="btn-primary mt-5 inline-flex items-center gap-2 text-xs"
          >
            <span>{isCollaborative ? "Back to Workspace" : "Back to Dashboard"}</span>
          </Link>
        </div>
      </div>
    );
  }

  if (branchId && !branchTreeLoading && branchTree && !activeBranch) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-6 text-center bg-[#080b11]">
        <div className="max-w-md rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 p-8 shadow-xl">
          <GitBranch className="mx-auto mb-3 h-8 w-8 text-cyan-400" />
          <h2 className="font-display text-lg font-semibold text-white">Branch not found</h2>
          <p className="mt-2 text-xs text-ink-400 leading-relaxed">
            This branch may have been deleted or you don't have access to it.
          </p>
          <Link
            to={`/workspace/${workspaceId}/chat/${chatId}`}
            className="btn-primary mt-5 inline-flex items-center gap-2 text-xs"
          >
            <span>Return to main conversation</span>
          </Link>
        </div>
      </div>
    );
  }

  const selectedModel =
    chat?.model === "openai/gpt-oss-20b"
      ? "openai/gpt-oss-20b"
      : "gemini-3.6-flash";

  const handleSend = async (content: string, attachments: MessageAttachment[]): Promise<boolean> => {
    try {
      await sendMessage.mutateAsync({ content, attachments, model: selectedModel });
      return true;
    } catch {
      return false;
    }
  };

  const handleGenerateImage = async () => {
    if (!imagePrompt.trim()) return;
    setImageLoading(true);
    setImageError(null);
    try {
      const { data } = await api.post<{ imageUrl: string }>("/api/ai/generate-image", {
        prompt: imagePrompt.trim(),
      });
      setGeneratedImage(data.imageUrl);
    } catch (err: any) {
      setImageError(err.response?.data?.message || "Failed to generate image");
    } finally {
      setImageLoading(false);
    }
  };

  const handleWebSearch = async () => {
    if (!webSearchQuery.trim() || webSearchLoading) return;
    setWebSearchLoading(true);
    setWebSearchError(null);
    setWebSearchResult(null);
    setWebSearchSources([]);
    try {
      const { data } = await api.post<{ result: string; query: string; sources?: string[] }>("/api/ai/web-search", {
        query: webSearchQuery.trim(),
      });
      setWebSearchResult(data.result);
      setWebSearchSources(data.sources || []);
    } catch (err: any) {
      setWebSearchError(err.response?.data?.message || err.response?.data?.error || "Failed to search the web.");
    } finally {
      setWebSearchLoading(false);
    }
  };

  const handleRunCodeModal = async () => {
    if (!codeRunnerCode.trim() || codeRunnerLoading) return;
    setCodeRunnerLoading(true);
    setCodeRunnerOutput(null);
    try {
      const { data } = await api.post<{ output: string; error?: string; executionTimeMs: number }>("/api/ai/run-code", {
        language: codeRunnerLang,
        code: codeRunnerCode.trim(),
      });
      setCodeRunnerOutput(data);
    } catch (err: any) {
      setCodeRunnerOutput({
        output: "",
        error: err?.message || "Execution failed",
        executionTimeMs: 0,
      });
    } finally {
      setCodeRunnerLoading(false);
    }
  };

  const handleRefinePromptModal = async () => {
    if (!refinerInput.trim() || refinerLoading || refinerInFlightRef.current) return;
    refinerInFlightRef.current = true;
    const reqId = ++refinerRequestRef.current;
    setRefinerLoading(true);
    setRefinerError(null);
    try {
      const { data } = await api.post<{ enhancedPrompt: string }>("/api/ai/enhance-prompt", {
        prompt: refinerInput.trim(),
      });
      if (reqId !== refinerRequestRef.current) return;
      const result = (data.enhancedPrompt || (data as any).prompt || "").trim();
      if (!result) {
        setRefinerError("Refinement returned an empty result. Your original prompt was preserved.");
      } else {
        setRefinerOutput(result);
      }
    } catch (err: any) {
      if (reqId === refinerRequestRef.current) {
        setRefinerError(err?.message || "Failed to refine prompt. Your original prompt was preserved.");
      }
    } finally {
      refinerInFlightRef.current = false;
      if (reqId === refinerRequestRef.current) {
        setRefinerLoading(false);
      }
    }
  };

  return (
    <div className="flex flex-1 overflow-hidden">
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Center Conversation Header */}
        <header className="relative z-20 flex items-center justify-between border-b border-white/[0.06] bg-[#0c1017]/80 px-4 md:px-6 py-2.5 backdrop-blur-xl shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to={isCollaborative ? `/workspace/${workspaceId}` : "/dashboard"}
              className="p-1.5 -ml-1 text-ink-400 hover:text-white rounded-lg hover:bg-white/[0.06] transition-colors shrink-0 focus-visible:ring-1 focus-visible:ring-cyan-400"
              title={isCollaborative ? "Back to Workspace" : "Back to Dashboard"}
              aria-label="Back"
            >
              <ChevronLeft className="h-4 w-4" />
            </Link>

            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-semibold text-white tracking-tight truncate max-w-[170px] sm:max-w-xs md:max-w-md">
                  {chat?.title || "Conversation"}
                </h1>
                <button
                  onClick={handleRenameChat}
                  className="p-1 text-ink-500 hover:text-cyan-300 rounded hover:bg-white/[0.05] transition-colors"
                  title="Rename conversation"
                >
                  <Edit2 className="h-3 w-3" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-ink-400 mt-0.5">
                <span>{isCollaborative ? wsData?.workspace?.name || "Team Workspace" : "Personal Chat"}</span>
                <span className="text-white/20">•</span>
                <span className="text-cyan-400 flex items-center gap-1 font-mono">
                  <GitBranch className="h-3 w-3 text-cyan-400" />
                  {branchId ? (activeBranch?.name ?? "Branch") : "main"}
                </span>
                {branchId && (
                  <>
                    <span className="text-white/20">•</span>
                    <Link
                      to={`/workspace/${workspaceId}/chat/${chatId}`}
                      className="text-cyan-400 hover:text-cyan-300 hover:underline transition-colors"
                      title="Return to main conversation thread"
                    >
                      Return to main
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Branch Button */}
            <button
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] text-xs font-medium text-ink-200 hover:text-white hover:bg-white/[0.06] transition-colors"
              title="Create branch from latest message"
              onClick={handleCreateBranch}
            >
              <GitBranch className="h-3.5 w-3.5 text-cyan-400" />
              <span>+ Branch</span>
            </button>

            {/* Dropdown for Pin, Rename, Delete */}
            <Dropdown
              trigger={
                <button
                  type="button"
                  className="p-1.5 rounded-lg text-ink-400 hover:text-white hover:bg-white/[0.06] transition-colors focus-visible:ring-1 focus-visible:ring-cyan-400"
                  title="More actions"
                  aria-label="More actions"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>
              }
              items={[
                {
                  label: chat?.isPinned ? "Unpin Chat" : "Pin Chat",
                  icon: <Pin className="h-4 w-4" />,
                  onClick: handleTogglePinChat,
                },
                {
                  label: "Rename Chat",
                  icon: <Edit2 className="h-4 w-4" />,
                  onClick: handleRenameChat,
                },
                {
                  label: "Delete Chat",
                  icon: <Trash2 className="h-4 w-4" />,
                  onClick: handleDeleteChat,
                  danger: true,
                },
              ]}
            />

            {/* Toggle context panel button */}
            <button
              className={`p-1.5 rounded-lg border transition-all ${
                contextPanelOpen
                  ? "bg-indigo-600/20 border-indigo-500/40 text-indigo-300 shadow-[0_0_10px_rgba(99,102,241,0.2)]"
                  : "bg-white/[0.03] border-white/[0.08] text-ink-400 hover:text-white hover:bg-white/[0.06]"
              }`}
              onClick={toggleContextPanel}
              title="Toggle side panel"
            >
              {contextPanelOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <MessageList
          messages={messages ?? []}
          isLoading={isLoading}
          userName={user?.name}
          onFork={(message) => setForkMessage(message)}
        />
        <TypingIndicator count={typingUserIds.length} />
        <PromptComposer
          key={chatId}
          onSend={handleSend}
          onType={notifyTyping}
          sending={sendMessage.isPending}
          selectedModel={selectedModel}
          onModelChange={(model) => updateChat.mutate({ chatId, model })}
          externalStartVoice={startVoiceTrigger}
          onVoiceTriggerHandled={() => setStartVoiceTrigger(false)}
          initialText={composerText}
          onTextChange={setComposerText}
        />
      </div>

      {contextPanelOpen && (
        <aside className="w-80 shrink-0 flex flex-col overflow-hidden border-l border-white/[0.06] bg-[#0c1017]/95 backdrop-blur-xl h-full animate-slide-left">
          <Tabs
            className="px-2 border-b border-white/[0.06]"
            active={activeTab}
            onChange={setActiveTab}
            tabs={[
              { key: "tools", label: "Tools", icon: <Wrench className="h-3.5 w-3.5" /> },
              { key: "branches", label: "Branches", icon: <GitBranch className="h-3.5 w-3.5" /> },
              { key: "context", label: "Context", icon: <Info className="h-3.5 w-3.5" /> },
            ]}
          />

          {/* Context Tab: Conversation Health & Token Economy */}
          {activeTab === "context" && (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-4 animate-fade-in">
              {/* Conversation Health & Token Economy Card */}
              <div className="p-3.5 rounded-2xl border border-white/[0.08] bg-[#090d15]/90 space-y-3.5 shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-cyan-400" />
                    <h3 className="text-xs font-semibold text-white tracking-tight">
                      Conversation Health & Token Economy
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {health?.metrics?.workspaceAlignment?.ownerGuidelinesFound &&
                      health.metrics.workspaceAlignment.status !== "Not Applicable" && (
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-indigo-950/50 border border-indigo-500/30 text-indigo-300">
                          Owner Aligned
                        </span>
                      )}
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                        computedHealthScore === null
                          ? "bg-white/[0.04] border-white/[0.12] text-ink-400"
                          : computedHealthScore >= 80
                          ? "bg-cyan-950/40 border-cyan-500/30 text-cyan-300"
                          : computedHealthScore >= 60
                          ? "bg-amber-950/40 border-amber-500/30 text-amber-300"
                          : "bg-rose-950/40 border-rose-500/30 text-rose-300"
                      }`}
                    >
                      {computedHealthStatus}
                    </span>
                  </div>
                </div>

                {/* Circular Gauge & Telemetry Stats */}
                <div className="grid grid-cols-2 gap-3 items-center">
                  <div className="flex flex-col items-center justify-center p-3 rounded-xl border border-white/[0.06] bg-[#070a0f]">
                    <div className="relative flex items-center justify-center h-20 w-20">
                      <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                        <path
                          className="text-white/[0.06]"
                          strokeWidth="3.5"
                          stroke="currentColor"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                        <path
                          className={`${
                            computedHealthScore === null
                              ? "text-white/[0.12]"
                              : computedHealthScore >= 80
                              ? "text-cyan-400 drop-shadow-[0_0_8px_rgba(6,182,212,0.6)]"
                              : computedHealthScore >= 60
                              ? "text-amber-400 drop-shadow-[0_0_8px_rgba(245,158,11,0.6)]"
                              : "text-rose-400 drop-shadow-[0_0_8px_rgba(244,63,94,0.6)]"
                          }`}
                          strokeDasharray={`${computedHealthScore ?? 0}, 100`}
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          stroke="currentColor"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                      </svg>
                      <div className="absolute flex flex-col items-center">
                        <span className="font-display text-lg font-bold text-white tracking-tight">
                          {computedHealthScore !== null ? computedHealthScore : "—"}
                        </span>
                        <span className="text-[9px] text-ink-500 -mt-1 font-mono">/100</span>
                      </div>
                    </div>
                    <span className={`text-[10px] font-semibold mt-1.5 text-center ${computedHealthScore !== null ? "text-cyan-300" : "text-ink-400"}`}>
                      {computedHealthScore === null
                        ? hasInsufficientHealth
                          ? "Insufficient Data"
                          : "Not Analyzed Yet"
                        : computedHealthScore >= 80
                        ? "Optimal Context Health"
                        : computedHealthScore >= 60
                        ? "Moderate Context Health"
                        : "Attention Recommended"}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <div className="p-2 rounded-xl border border-white/[0.06] bg-[#070a0f]">
                      <span className="text-[9px] text-ink-500 block">Context Scope</span>
                      <span className="text-xs font-mono font-bold text-emerald-400 truncate block">
                        {isCollaborative ? "Workspace Member" : "Personal Direct"}
                      </span>
                    </div>
                    <div className="p-2 rounded-xl border border-white/[0.06] bg-[#070a0f]">
                      <span className="text-[9px] text-ink-500 block">Owner Guidelines</span>
                      <span className="text-xs font-mono font-bold text-cyan-400 truncate block">
                        {health?.metrics?.workspaceAlignment?.ownerGuidelinesFound ? "Enforced" : "Independent"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Token Economy Bar */}
                <div className="p-2.5 rounded-xl border border-white/[0.06] bg-[#070a0f] space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-ink-300">Token Economy</span>
                    <span className="font-mono text-cyan-300 text-[10px]">{tokenPercentage}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.8)] transition-all duration-300"
                      style={{ width: `${Math.min(tokenPercentage, 100)}%` }}
                    />
                  </div>
                  <span className="text-[9px] font-mono text-ink-500 block">
                    {estimatedTokens.toLocaleString()} / {maxTokens.toLocaleString()} tokens estimated
                  </span>
                </div>

                {/* Real Action Buttons */}
                <ConversationHealthPanel chatId={chatId} branchId={branchId ?? null} />
              </div>

              {/* Workspace Directives & Context Guidelines (if collaborative and guidelines exist) */}
              {isCollaborative &&
                Boolean(
                  wsContext?.instructions ||
                    wsContext?.knowledgeBase ||
                    (wsContext?.sharedFiles && wsContext.sharedFiles.length > 0)
                ) && (
                  <div className="p-3.5 rounded-2xl border border-white/[0.08] bg-[#090d15]/90 space-y-3 shadow-xl">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-cyan-400" />
                        <h3 className="text-xs font-semibold text-white tracking-tight">
                          Active Workspace Directives
                        </h3>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-950/40 border border-indigo-500/30 text-indigo-300">
                        Owner Rules
                      </span>
                    </div>

                    {wsContext?.instructions && (
                      <div className="p-2.5 rounded-xl border border-white/[0.06] bg-[#070a0f] space-y-1">
                        <span className="text-[10px] font-semibold text-ink-400 block uppercase tracking-wider">
                          Prompt Instructions
                        </span>
                        <p className="text-xs text-ink-200 line-clamp-3 select-text leading-relaxed">
                          {wsContext.instructions}
                        </p>
                      </div>
                    )}

                    {wsContext?.knowledgeBase && (
                      <div className="p-2.5 rounded-xl border border-white/[0.06] bg-[#070a0f] space-y-1">
                        <span className="text-[10px] font-semibold text-ink-400 block uppercase tracking-wider">
                          Knowledge Base
                        </span>
                        <p className="text-xs text-ink-200 line-clamp-3 select-text leading-relaxed">
                          {wsContext.knowledgeBase}
                        </p>
                      </div>
                    )}

                    {wsContext?.sharedFiles && wsContext.sharedFiles.length > 0 && (
                      <div className="p-2.5 rounded-xl border border-white/[0.06] bg-[#070a0f] space-y-1.5">
                        <span className="text-[10px] font-semibold text-ink-400 block uppercase tracking-wider">
                          Shared Context Files ({wsContext.sharedFiles.length})
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {wsContext.sharedFiles.map((f) => (
                            <span
                              key={f._id || f.publicId}
                              className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-ink-300 truncate max-w-[200px]"
                              title={f.fileName}
                            >
                              📎 {f.fileName}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
            </div>
          )}

          {/* Tab 2: Branches */}
          {activeTab === "branches" && (
            <div className="flex-1 overflow-y-auto p-4 space-y-4 animate-fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <GitBranch className="h-4 w-4 text-cyan-400" />
                  <span>Branch Tree</span>
                </div>
                <button
                  onClick={handleCreateBranch}
                  className="text-xs font-semibold text-cyan-300 hover:text-white transition-colors"
                >
                  + Create Branch
                </button>
              </div>
              <BranchTree
                nodes={branchTree ?? []}
                basePath={`/workspace/${workspaceId}/chat/${chatId}`}
                onCreateBranch={handleCreateBranch}
              />
            </div>
          )}

          {/* Tools Tab: Useful Tools 2x2 Grid, Prompt Refiner, Quick Actions, Context Tags */}
          {activeTab === "tools" && (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-4 animate-fade-in">
              {/* Chat Context Tags Cloud matching Reference 1 & 5 */}
              <div className="space-y-2">
                <span className="text-[11px] font-semibold text-white px-1 block">
                  Chat Context
                </span>
                <div className="flex flex-wrap gap-1.5 p-2 rounded-xl border border-white/[0.06] bg-[#070a0f]/60">
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-indigo-950/40 border border-indigo-500/30 text-indigo-300">
                    {chat?.model || selectedModel}
                  </span>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-cyan-950/40 border border-cyan-500/30 text-cyan-300">
                    {branchId ? (activeBranch?.name ?? "Branch") : "🌿 main"}
                  </span>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-white/[0.03] border border-white/[0.08] text-ink-300">
                    {messages?.length || 0} messages
                  </span>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-white/[0.03] border border-white/[0.08] text-ink-300">
                    {isCollaborative ? "Collaborative" : "Private"}
                  </span>
                </div>
              </div>

              {/* Quick Actions Grid matching Reference 1 & 5 */}
              <div className="space-y-2">
                <span className="text-[11px] font-semibold text-white px-1 block">
                  Quick Actions
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleCreateBranch}
                    className="flex flex-col items-start gap-1.5 p-3 rounded-xl border border-white/[0.08] bg-[#090d14] hover:bg-white/[0.04] hover:border-cyan-500/30 text-xs font-medium text-ink-200 transition-all text-left"
                  >
                    <GitBranch className="h-4 w-4 text-cyan-400" />
                    <span>New Branch</span>
                  </button>
                  <button
                    onClick={handleTogglePinChat}
                    className="flex flex-col items-start gap-1.5 p-3 rounded-xl border border-white/[0.08] bg-[#090d14] hover:bg-white/[0.04] hover:border-cyan-500/30 text-xs font-medium text-ink-200 transition-all text-left"
                  >
                    <Pin className={`h-4 w-4 ${chat?.isPinned ? "fill-cyan-400 text-cyan-400" : "text-ink-400"}`} />
                    <span>Pin Chat</span>
                  </button>
                  <button
                    onClick={handleRenameChat}
                    className="flex flex-col items-start gap-1.5 p-3 rounded-xl border border-white/[0.08] bg-[#090d14] hover:bg-white/[0.04] hover:border-cyan-500/30 text-xs font-medium text-ink-200 transition-all text-left"
                  >
                    <Edit2 className="h-4 w-4 text-ink-400" />
                    <span>Rename</span>
                  </button>
                  <button
                    onClick={handleDeleteChat}
                    className="flex flex-col items-start gap-1.5 p-3 rounded-xl border border-rose-900/30 bg-rose-950/10 hover:bg-rose-950/20 text-xs font-medium text-rose-400 transition-all text-left"
                  >
                    <Trash2 className="h-4 w-4 text-rose-400" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              {/* AI Prompt Refiner Card matching Reference 1 & 5 */}
              <div
                onClick={() => {
                  setRefinerInput(composerText || "");
                  setRefinerOutput(null);
                  setRefinerError(null);
                  setShowRefinerModal(true);
                }}
                className="p-3.5 rounded-xl border border-purple-500/30 bg-purple-950/10 hover:bg-purple-950/20 transition-all cursor-pointer space-y-1.5 shadow-[0_0_15px_rgba(168,85,247,0.1)]"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-300">
                  <Sparkles className="h-3.5 w-3.5 text-purple-400" />
                  <span>AI Prompt Refiner</span>
                </div>
                <p className="text-[11px] text-ink-400 leading-relaxed">
                  Refine and optimize your instructions for maximum clarity and reasoning quality.
                </p>
              </div>

              {/* Useful Tools 2x2 Grid matching Reference 1 & 5 */}
              <div className="space-y-2">
                <span className="text-[11px] font-semibold text-white px-1 block">
                  Useful Tools
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      setGeneratedImage(null);
                      setImageError(null);
                      setShowImageModal(true);
                    }}
                    className="flex flex-col items-center justify-center p-3 rounded-xl border border-white/[0.08] bg-[#090d14] hover:bg-white/[0.04] hover:border-cyan-500/30 transition-all group"
                    title="AI Image Generator"
                  >
                    <ImageIcon className="h-4 w-4 text-ink-400 group-hover:text-cyan-400 transition-colors mb-1.5" />
                    <span className="text-xs text-ink-300">Image Gen</span>
                  </button>

                  <button
                    onClick={() => {
                      setWebSearchQuery(chat?.title || "");
                      setWebSearchResult(null);
                      setWebSearchError(null);
                      setShowWebSearchModal(true);
                    }}
                    className="flex flex-col items-center justify-center p-3 rounded-xl border border-white/[0.08] bg-[#090d14] hover:bg-white/[0.04] hover:border-cyan-500/30 transition-all group"
                    title="AI Web Search & Verification"
                  >
                    <Globe className="h-4 w-4 text-ink-400 group-hover:text-cyan-400 transition-colors mb-1.5" />
                    <span className="text-xs text-ink-300">Web Search</span>
                  </button>

                  <button
                    onClick={() => {
                      setCodeRunnerOutput(null);
                      setShowCodeRunnerModal(true);
                    }}
                    className="flex flex-col items-center justify-center p-3 rounded-xl border border-white/[0.08] bg-[#090d14] hover:bg-white/[0.04] hover:border-cyan-500/30 transition-all group"
                    title="Code Interpreter & Sandbox Runner"
                  >
                    <Terminal className="h-4 w-4 text-ink-400 group-hover:text-cyan-400 transition-colors mb-1.5" />
                    <span className="text-xs text-ink-300">Code Run</span>
                  </button>

                  <button
                    onClick={() => setStartVoiceTrigger(true)}
                    className="flex flex-col items-center justify-center p-3 rounded-xl border border-white/[0.08] bg-[#090d14] hover:bg-white/[0.04] hover:border-cyan-500/30 transition-all group"
                    title="Voice Input (Speech-to-Text)"
                  >
                    <Mic className="h-4 w-4 text-ink-400 group-hover:text-cyan-400 transition-colors mb-1.5" />
                    <span className="text-xs text-ink-300">Voice</span>
                  </button>
                </div>
              </div>

              {/* Collaborative Team Lounge Preview (if collaborative) */}
              {isCollaborative && (
                <div className="pt-2">
                  <div className="rounded-xl border border-white/[0.08] overflow-hidden">
                    <TeamLoungeWidget
                      workspaceId={workspaceId}
                      onOpenHealth={() => setActiveTab("context")}
                      healthScore={computedHealthScore}
                      healthStatus={computedHealthScore !== null ? computedHealthStatus : null}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      )}

      <CreateBranchDialog
        open={Boolean(forkMessage)}
        onClose={() => setForkMessage(null)}
        chatId={chatId}
        forkMessage={forkMessage}
        onCreated={(newBranchId) => navigate(`/workspace/${workspaceId}/chat/${chatId}/branch/${newBranchId}`)}
      />

      {/* AI Image Generator Modal in Chat */}
      <Modal
        open={showImageModal}
        onClose={() => setShowImageModal(false)}
        title="AI Image Generator"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-ink-400 mb-2">
              Image Prompt
            </label>
            <textarea
              className="input w-full resize-none h-24 text-sm"
              placeholder="e.g. A high-tech digital workspace with holographic diagrams..."
              value={imagePrompt}
              onChange={(e) => setImagePrompt(e.target.value)}
              autoFocus
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              className="btn-primary flex items-center gap-2 text-xs py-2"
              onClick={handleGenerateImage}
              disabled={imageLoading || !imagePrompt.trim()}
            >
              {imageLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {imageLoading ? "Generating..." : "Generate Image"}
            </button>
          </div>

          {imageError && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
              {imageError}
            </div>
          )}

          {generatedImage && (
            <div className="mt-4 flex flex-col items-center gap-3">
              <div className="relative group w-full flex justify-center bg-[#070a0f] rounded-xl p-2 border border-white/[0.08]">
                <img
                  src={generatedImage}
                  alt={imagePrompt}
                  className="max-h-72 w-full rounded-lg object-contain shadow-glow"
                />
              </div>
              <div className="w-full flex flex-wrap justify-between items-center gap-2 bg-[#0c1017] border border-white/[0.08] rounded-xl p-2.5">
                <GeneratedImageActions
                  imageUrl={generatedImage}
                  prompt={imagePrompt}
                  workspaceId={workspaceId || null}
                />
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Web Search Modal */}
      <Modal
        open={showWebSearchModal}
        onClose={() => setShowWebSearchModal(false)}
        title="AI Web Search & Verification"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-ink-400 mb-2">
              Search Query
            </label>
            <div className="flex gap-2">
              <input
                className="input flex-1 text-sm"
                placeholder={`e.g. Latest web frameworks, AI models, and tech updates in ${new Date().getFullYear()}...`}
                value={webSearchQuery}
                onChange={(e) => setWebSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleWebSearch()}
                autoFocus
              />
              <button
                className="btn-primary flex items-center gap-1.5 px-4 text-xs font-medium"
                onClick={handleWebSearch}
                disabled={webSearchLoading || !webSearchQuery.trim()}
              >
                {webSearchLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
                <span>{webSearchLoading ? "Searching..." : "Search"}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-ink-400">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
              <span>Powered by Google Search grounding engine ({new Date().getFullYear()}).</span>
            </span>
            <Link
              to={`/workspace/${workspaceId}/search`}
              className="text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
            >
              <span>Search local chat history</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          {webSearchError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
              {webSearchError}
            </div>
          )}

          {webSearchResult && (
            <div className="rounded-xl border border-white/[0.08] bg-[#070a0f] p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Search Summary (Present Day Grounding)</span>
                </span>
                <button
                  type="button"
                  className="flex items-center gap-1 text-[11px] text-ink-400 hover:text-cyan-300 transition-colors"
                  onClick={() => {
                    navigator.clipboard.writeText(webSearchResult);
                    setWebSearchCopied(true);
                    setTimeout(() => setWebSearchCopied(false), 2000);
                  }}
                >
                  {webSearchCopied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  <span>{webSearchCopied ? "Copied" : "Copy"}</span>
                </button>
              </div>

              <div className="max-h-64 overflow-y-auto pr-1 text-xs text-ink-200 leading-relaxed whitespace-pre-wrap select-text">
                {webSearchResult}
              </div>

              {webSearchSources.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/[0.04]">
                  {webSearchSources.map((source) => (
                    <span
                      key={source}
                      className="text-[10px] font-mono text-ink-400 bg-white/[0.04] border border-white/[0.08] px-2 py-0.5 rounded"
                    >
                      [{source}]
                    </span>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.04]">
                <button
                  type="button"
                  className="btn-ghost text-xs"
                  onClick={() => setShowWebSearchModal(false)}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="btn-primary text-xs"
                  onClick={() => {
                    if (!webSearchResult) return;
                    const sourcesText =
                      webSearchSources && webSearchSources.length > 0
                        ? `\n\nSources: ${webSearchSources.map((s) => `[${s}]`).join(" ")}`
                        : "";
                    const textToInsert = `${webSearchResult}${sourcesText}`;
                    setComposerText((prev) => (prev ? prev + "\n\n" + textToInsert : textToInsert));
                    setShowWebSearchModal(false);
                    addNotification("Web search findings added to prompt composer", "success");
                  }}
                >
                  Insert into Composer
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Code Runner Modal */}
      <Modal
        open={showCodeRunnerModal}
        onClose={() => setShowCodeRunnerModal(false)}
        title="Code Interpreter & Sandbox Runner"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase text-ink-400">
              Language & Script
            </label>
            <div className="flex items-center gap-1 bg-ink-950 p-1 rounded-lg border border-white/[0.06]">
              {(["typescript", "javascript", "python"] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setCodeRunnerLang(lang)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono capitalize transition-all ${
                    codeRunnerLang === lang
                      ? "bg-indigo-600 text-white font-semibold"
                      : "text-ink-400 hover:text-white"
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          <textarea
            className="w-full font-mono text-xs h-44 resize-y bg-[#05070a] border border-white/[0.08] rounded-xl p-3 text-ink-100 outline-none focus:border-indigo-500/50 transition-colors"
            value={codeRunnerCode}
            onChange={(e) => setCodeRunnerCode(e.target.value)}
            placeholder="Write or paste your code snippet here..."
          />

          <div className="flex justify-between items-center">
            <span className="text-[11px] text-ink-500 font-mono">
              Runs in secure, isolated sandbox with zero secrets exposure
            </span>
            <button
              className="btn-primary flex items-center gap-2 text-xs py-2 px-4"
              onClick={handleRunCodeModal}
              disabled={codeRunnerLoading || !codeRunnerCode.trim()}
            >
              {codeRunnerLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-3.5 w-3.5 fill-white" />}
              <span>{codeRunnerLoading ? "Executing..." : "Run in Sandbox"}</span>
            </button>
          </div>

          {codeRunnerOutput && (
            <div className="rounded-xl border border-white/[0.08] bg-[#070a0f] p-3 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-mono text-xs text-ink-300">
                  <Terminal className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Terminal Output</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-ink-500">
                    {codeRunnerOutput.executionTimeMs}ms
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase ${
                      !codeRunnerOutput.error
                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                        : "bg-red-500/20 text-red-400 border border-red-500/30"
                    }`}
                  >
                    {!codeRunnerOutput.error ? "SUCCESS" : "ERROR"}
                  </span>
                </div>
              </div>

              <div className="rounded-lg bg-[#05070a] border border-white/[0.04] p-2.5 font-mono text-[11px] max-h-36 overflow-y-auto text-ink-100 whitespace-pre-wrap select-text">
                {codeRunnerOutput.error ? (
                  <span className="text-red-400">{codeRunnerOutput.error}</span>
                ) : (
                  codeRunnerOutput.output || "Code executed successfully."
                )}
              </div>

              <div className="flex justify-end gap-2 pt-1 border-t border-white/[0.04]">
                <button
                  type="button"
                  className="btn-ghost text-xs"
                  onClick={() => setShowCodeRunnerModal(false)}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="btn-primary text-xs"
                  onClick={() => {
                    const snippet = `\`\`\`${codeRunnerLang}\n${codeRunnerCode.trim()}\n\`\`\``;
                    setComposerText((prev) => (prev ? prev + "\n\n" + snippet : snippet));
                    setShowCodeRunnerModal(false);
                    addNotification("Code snippet inserted into composer", "success");
                  }}
                >
                  Insert Code into Chat
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Prompt Refiner Modal */}
      <Modal
        open={showRefinerModal}
        onClose={() => {
          refinerRequestRef.current += 1;
          setRefinerLoading(false);
          setShowRefinerModal(false);
        }}
        title="AI Prompt Refiner"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-ink-400 mb-2">
              Original Prompt Draft
            </label>
            <textarea
              className="input w-full resize-none h-24 text-sm"
              placeholder="e.g. Write a function that caches auth tokens..."
              value={refinerInput}
              onChange={(e) => setRefinerInput(e.target.value)}
              autoFocus
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              className="btn-primary flex items-center gap-2 text-xs py-2 px-4"
              onClick={handleRefinePromptModal}
              disabled={refinerLoading || !refinerInput.trim()}
            >
              {refinerLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{refinerLoading ? "Refining..." : "Refine with AI"}</span>
            </button>
          </div>

          {refinerError && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
              {refinerError}
            </div>
          )}

          {refinerOutput && (
            <div className="rounded-xl border border-indigo-500/40 bg-[#090d15] p-3.5 space-y-3 shadow-glow-nebula">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-300 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                  <span>Refined Prompt Result</span>
                </span>
                <span className="text-[10px] font-mono text-ink-400 bg-[#0c1017] px-2 py-0.5 rounded border border-white/[0.08]">
                  {refinerOutput.split(/\s+/).filter(Boolean).length} words • {refinerOutput.length} chars
                </span>
              </div>

              <div className="max-h-56 overflow-y-auto whitespace-pre-wrap text-sm text-ink-100 leading-relaxed font-sans select-text border-y border-white/[0.06] py-2">
                {refinerOutput}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-ink-400">
                  Ready to paste directly into your prompt composer.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="btn-ghost text-xs"
                    onClick={() => setShowRefinerModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn-primary text-xs"
                    onClick={() => {
                      setComposerText(refinerOutput);
                      setShowRefinerModal(false);
                      addNotification("Refined prompt loaded into composer", "success");
                    }}
                  >
                    Apply to Composer
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Rename Chat Modal */}
      <Modal open={showRenameModal} onClose={() => setShowRenameModal(false)} title="Rename Conversation">
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-ink-400">Conversation Title</label>
            <input
              className="input"
              value={renameTitle}
              onChange={(e) => setRenameTitle(e.target.value)}
              placeholder="e.g. Project brainstorm"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleConfirmRename()}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setShowRenameModal(false)}>
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={handleConfirmRename}
              disabled={!renameTitle.trim() || renameTitle.trim() === chat?.title}
            >
              Save Title
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Chat Confirmation */}
      <ConfirmDialog
        open={showDeleteModal}
        title="Delete Conversation"
        message="Are you sure you want to permanently delete this chat? All messages and associated conversation branches will be removed."
        confirmLabel={deleteChat.isPending ? "Deleting..." : "Delete"}
        danger
        confirmDisabled={deleteChat.isPending}
        onCancel={() => setShowDeleteModal(false)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
