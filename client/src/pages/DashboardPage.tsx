import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  MessageSquare,
  Plus,
  Zap,
  Image as ImageIcon,
  Globe,
  Code,
  Mic,
  BookOpen,
  FolderOpen,
  Clock,
  Play,
  Search,
  Loader2,
  Users,
  Sparkles,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Folder,
  Bot,
  Download,
  Copy,
  Check,
  Maximize2,
  FileText,
  Layers,
  Paperclip,
} from "lucide-react";
import { useWorkspaces, useCreateWorkspace } from "@/hooks/useWorkspaces";
import { useChats, useCreateChat } from "@/hooks/useChats";
import { useAuthStore } from "@/store/authStore";
import { useSavedImages } from "@/hooks/useSavedImages";
import { useLibrary } from "@/hooks/useLibrary";
import { ImageViewerModal } from "@/components/image/ImageViewerModal";
import { downloadImage } from "@/utils/downloadImage";
import { SavedImage } from "@/types";
import { Modal } from "@/components/ui/Modal";
import { api } from "@/services/api";
import { GeneratedImageActions } from "@/components/image/GeneratedImageActions";
import { Avatar } from "@/components/ui/Avatar";
import { useUIStore } from "@/store/uiStore";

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

function formatSize(bytes?: number) {
  if (!bytes) return "";
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const { data: workspaces, isLoading: wsLoading } = useWorkspaces();
  const personalWorkspace = workspaces?.find((w) => w.type === "personal") || workspaces?.[0];
  const collabWorkspaces = workspaces?.filter((w) => w.type === "collaborative") || [];
  const createWorkspace = useCreateWorkspace();
  const createChat = useCreateChat();

  const { data: personalChats } = useChats(personalWorkspace?._id);

  const effectiveWorkspaceId = personalWorkspace?._id || workspaces?.[0]?._id;

  // Library Data & State
  const { data: savedImagesData, isLoading: isSavedImagesLoading } = useSavedImages({
    workspaceId: effectiveWorkspaceId,
  });
  const { data: attachmentFiles, isLoading: isAttachmentsLoading } = useLibrary(effectiveWorkspaceId);

  const [libraryTab, setLibraryTab] = useState<"saved-images" | "attachments">("saved-images");
  const [selectedLibraryImage, setSelectedLibraryImage] = useState<SavedImage | null>(null);
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);

  const handleCopyPrompt = (e: React.MouseEvent, promptText: string, id: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(promptText);
    setCopiedPromptId(id);
    setTimeout(() => setCopiedPromptId(null), 2000);
  };

  const [showCreateWs, setShowCreateWs] = useState(false);
  const [wsName, setWsName] = useState("");

  // Tool Modals
  const [activeTool, setActiveTool] = useState<"image" | "web" | "code" | null>(null);

  // Image Gen State
  const [imagePrompt, setImagePrompt] = useState("");
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  // Web Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResult, setSearchResult] = useState<string | null>(null);
  const [searchSources, setSearchSources] = useState<string[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // Code Runner State
  const [codeSnippet, setCodeSnippet] = useState(
    "console.log('Hello from Nexus CollabAI!');\nconst numbers = [1, 2, 3, 4, 5];\nconsole.log('Sum:', numbers.reduce((a, b) => a + b, 0));"
  );
  const [codeLanguage, setCodeLanguage] = useState<"javascript" | "python">("javascript");
  const [codeOutput, setCodeOutput] = useState<string | null>(null);
  const [codeRunning, setCodeRunning] = useState(false);

  const handleCreateWorkspace = async () => {
    if (!wsName.trim()) return;
    try {
      const ws = await createWorkspace.mutateAsync(wsName.trim());
      setShowCreateWs(false);
      setWsName("");
      navigate(`/workspace/${ws._id}`);
    } catch (err: any) {
      console.error("Failed to create workspace", err);
      useUIStore.getState().addNotification(
        err?.response?.data?.message || err?.message || "Failed to create workspace",
        "error"
      );
    }
  };

  const handleNewPersonalChat = async () => {
    let target = personalWorkspace || workspaces?.find((w) => w.type === "personal") || workspaces?.[0];
    if (!target) {
      try {
        target = await createWorkspace.mutateAsync("Personal");
      } catch (err) {
        console.error("Failed to create workspace", err);
        return;
      }
    }
    if (!target?._id) return;
    try {
      const chat = await createChat.mutateAsync({
        workspaceId: target._id,
        title: "New chat",
      });
      navigate(`/workspace/${target._id}/chat/${chat._id}`);
    } catch (err) {
      console.error("Failed to create chat", err);
    }
  };

  const handleResumeLastChat = () => {
    if (personalChats && personalChats.length > 0 && personalWorkspace) {
      navigate(`/workspace/${personalWorkspace._id}/chat/${personalChats[0]._id}`);
    } else {
      handleNewPersonalChat();
    }
  };

  // Tool Handlers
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
      setImageError(err.response?.data?.message || "Image generation failed. Please try again.");
    } finally {
      setImageLoading(false);
    }
  };

  const handleWebSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearchLoading(true);
    setSearchSources([]);
    try {
      const { data } = await api.post<{ result: string; sources?: string[] }>("/api/ai/web-search", {
        query: searchQuery.trim(),
      });
      setSearchResult(data.result);
      setSearchSources(data.sources || []);
    } catch (err: any) {
      setSearchResult("Search request failed. Please check your query or try again.");
    } finally {
      setSearchLoading(false);
    }
  };

  const handleRunCode = async () => {
    if (!codeSnippet.trim() || codeRunning) return;
    setCodeRunning(true);
    try {
      const { data } = await api.post<{ output: string; error?: string; executionTimeMs: number }>(
        "/api/ai/run-code",
        {
          language: codeLanguage,
          code: codeSnippet,
        }
      );
      if (data.error) {
        setCodeOutput(data.output ? `${data.output}\n\n[Error]\n${data.error}` : data.error);
      } else {
        setCodeOutput(data.output || "(No output returned)");
      }
    } catch (err: any) {
      setCodeOutput(err?.message || "Execution failed");
    } finally {
      setCodeRunning(false);
    }
  };

  const handleVoiceInputClick = async () => {
    let target = personalWorkspace || workspaces?.[0];
    if (!target) return;
    try {
      const chat = await createChat.mutateAsync({
        workspaceId: target._id,
        title: "Voice Session",
      });
      navigate(`/workspace/${target._id}/chat/${chat._id}?voice=true`);
    } catch (err) {
      console.error("Failed to start voice chat", err);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#080b11] p-6 lg:p-8 select-none">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Welcome Heading Banner */}
        <div className="pb-4 border-b border-white/[0.06]">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400 font-mono">
                Command Center
              </span>
              <span className="h-1 w-1 rounded-full bg-cyan-400" />
              <span className="text-xs text-ink-500 font-mono">
                {workspaces?.length || 1} Workspaces Active
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Welcome back,{" "}
              <span className="bg-gradient-to-r from-cyan-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
                {user?.name?.split(" ")[0] || "User"}
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-ink-300 mt-1 max-w-xl leading-relaxed">
              Start a private AI chat, collaborate with teammates in real-time workspaces, or launch the AI Intelligence Studio.
            </p>
          </div>
        </div>

        {/* Four Main Action Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Personal Chat */}
          <div className="group rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 p-5 shadow-xl backdrop-blur-xl flex flex-col justify-between hover:border-cyan-500/40 hover:bg-[#0e131d] hover:-translate-y-1 hover:shadow-[0_10px_25px_-5px_rgba(6,182,212,0.15)] transition-all duration-200">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white shadow-[0_0_15px_rgba(6,182,212,0.4)] group-hover:scale-105 transition-transform duration-200">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full text-cyan-300 bg-cyan-950/50 border border-cyan-500/30">
                  Private Workspace
                </span>
              </div>
              <h3 className="font-display text-base font-bold text-white tracking-tight mb-1.5 group-hover:text-cyan-300 transition-colors">
                Personal AI Chat
              </h3>
              <p className="text-xs text-ink-400 leading-relaxed mb-4">
                Private thought thread with Gemini 3.6 Flash & Groq. Fork conversations into non-destructive branches.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-white/[0.04]">
              <button
                onClick={handleNewPersonalChat}
                disabled={createChat.isPending}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 text-xs font-semibold text-white shadow-sm hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer focus-visible:ring-1 focus-visible:ring-cyan-400"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Chat</span>
              </button>
              <button
                onClick={handleResumeLastChat}
                className="px-3 py-2 rounded-xl border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] active:scale-[0.98] text-xs font-medium text-ink-300 hover:text-white transition-colors cursor-pointer focus-visible:ring-1 focus-visible:ring-cyan-400"
                title="Resume Recent"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Card 2: Collab Workspace */}
          <div className="group rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 p-5 shadow-xl backdrop-blur-xl flex flex-col justify-between hover:border-purple-500/40 hover:bg-[#0e131d] hover:-translate-y-1 hover:shadow-[0_10px_25px_-5px_rgba(168,85,247,0.15)] transition-all duration-200">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-[0_0_15px_rgba(168,85,247,0.4)] group-hover:scale-105 transition-transform duration-200">
                  <Users className="h-5 w-5" />
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full text-purple-300 bg-purple-950/50 border border-purple-500/30">
                  Real-time Team
                </span>
              </div>
              <h3 className="font-display text-base font-bold text-white tracking-tight mb-1.5 group-hover:text-purple-300 transition-colors">
                Collab Workspaces
              </h3>
              <p className="text-xs text-ink-400 leading-relaxed mb-4">
                Collaborate simultaneously with teammates. Live branch trees, team lounge chat, and shared contexts.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-white/[0.04]">
              <button
                onClick={() => setShowCreateWs(true)}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-xs font-semibold text-white shadow-sm hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer focus-visible:ring-1 focus-visible:ring-purple-400"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create Workspace</span>
              </button>
              {collabWorkspaces.length > 0 && (
                <button
                  onClick={() => navigate(`/workspace/${collabWorkspaces[0]._id}`)}
                  className="px-3 py-2 rounded-xl border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] active:scale-[0.98] text-xs font-medium text-ink-300 hover:text-white transition-colors cursor-pointer focus-visible:ring-1 focus-visible:ring-purple-400"
                  title="Open Active Workspace"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Card 3: AI Intelligence Studio */}
          <div className="group rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 p-5 shadow-xl backdrop-blur-xl flex flex-col justify-between hover:border-indigo-500/40 hover:bg-[#0e131d] hover:-translate-y-1 hover:shadow-[0_10px_25px_-5px_rgba(99,102,241,0.15)] transition-all duration-200">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-purple-600 to-cyan-500 text-white shadow-[0_0_15px_rgba(99,102,241,0.4)] group-hover:scale-105 transition-transform duration-200">
                  <Sparkles className="h-5 w-5" />
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full text-indigo-300 bg-indigo-950/50 border border-indigo-500/30">
                  4 Intelligence Engines
                </span>
              </div>
              <h3 className="font-display text-base font-bold text-white tracking-tight mb-1.5 group-hover:text-indigo-300 transition-colors">
                AI Intelligence Studio
              </h3>
              <p className="text-xs text-ink-400 leading-relaxed mb-4">
                Integrated suite for grounded web search, sandbox code runner, AI image generation, and token health economy.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-white/[0.04]">
              <Link
                to="/tools"
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 text-xs font-semibold text-white shadow-sm hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer focus-visible:ring-1 focus-visible:ring-indigo-400"
              >
                <span>Launch Studio</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 4: Resource & Asset Library */}
          <div className="group rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 p-5 shadow-xl backdrop-blur-xl flex flex-col justify-between hover:border-emerald-500/40 hover:bg-[#0e131d] hover:-translate-y-1 hover:shadow-[0_10px_25px_-5px_rgba(16,185,129,0.15)] transition-all duration-200">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 via-teal-600 to-cyan-500 text-white shadow-[0_0_15px_rgba(16,185,129,0.4)] group-hover:scale-105 transition-transform duration-200">
                  <BookOpen className="h-5 w-5" />
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full text-emerald-300 bg-emerald-950/50 border border-emerald-500/30">
                  {(savedImagesData?.images?.length || 0) + (attachmentFiles?.length || 0)} Assets
                </span>
              </div>
              <h3 className="font-display text-base font-bold text-white tracking-tight mb-1.5 group-hover:text-emerald-300 transition-colors">
                Resource Library
              </h3>
              <p className="text-xs text-ink-400 leading-relaxed mb-4">
                Saved AI visual assets, code artifacts, and attachments indexed across your personal & team sessions.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-white/[0.04]">
              <Link
                to={effectiveWorkspaceId ? `/workspace/${effectiveWorkspaceId}/library` : "/library"}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 text-xs font-semibold text-white shadow-sm hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer focus-visible:ring-1 focus-visible:ring-emerald-400"
              >
                <span>Browse Library</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Workspaces & Useful Tools Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Col 1 & 2: Active Workspaces */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <Folder className="h-4 w-4 text-cyan-400" />
                <h2 className="text-sm font-semibold text-white">Workspaces & Shared Spaces</h2>
              </div>
              <span className="text-[11px] font-mono text-ink-400">
                {workspaces?.length || 0} active
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {workspaces && workspaces.length > 0 ? (
                workspaces.map((ws) => {
                  const isPersonal = ws.type === "personal";
                  return (
                    <div
                      key={ws._id}
                      onClick={() => navigate(`/workspace/${ws._id}`)}
                      className="group p-4 rounded-xl border border-white/[0.08] bg-[#0c1017]/80 hover:bg-[#0f141f] hover:border-cyan-500/40 cursor-pointer transition-all space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                              isPersonal
                                ? "bg-cyan-500/20 text-cyan-300"
                                : "bg-purple-500/20 text-purple-300"
                            }`}
                          >
                            {isPersonal ? (
                              <MessageSquare className="h-4 w-4" />
                            ) : (
                              <Users className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-white group-hover:text-cyan-300 transition-colors truncate block">
                              {ws.name}
                            </span>
                            <span className="text-[10px] text-ink-500 capitalize">
                              {isPersonal
                                ? "personal workspace"
                                : `${ws.memberCount ?? 1} ${(ws.memberCount ?? 1) === 1 ? "member" : "members"}`}
                            </span>
                          </div>
                        </div>

                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                            isPersonal
                              ? "text-cyan-300 bg-cyan-950/40 border border-cyan-500/30"
                              : "text-purple-300 bg-purple-950/40 border border-purple-500/30"
                          }`}
                        >
                          {isPersonal
                            ? "Private"
                            : `${ws.memberCount ?? 1} ${(ws.memberCount ?? 1) === 1 ? "member" : "members"}`}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-ink-400 pt-2 border-t border-white/[0.04]">
                        <span className="text-xs text-ink-400 group-hover:text-white transition-colors">
                          Open Space →
                        </span>
                        {!isPersonal && (
                          <div className="flex -space-x-1.5 overflow-hidden">
                            {Array.from({ length: Math.min(ws.memberCount ?? 1, 4) }).map((_, i) => {
                              const colors = ["bg-cyan-400", "bg-indigo-500", "bg-purple-500", "bg-emerald-400"];
                              return (
                                <span
                                  key={i}
                                  className={`inline-block h-3.5 w-3.5 rounded-full ring-1 ring-[#080b11] ${colors[i % colors.length]}`}
                                />
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="col-span-2 p-6 rounded-xl border border-white/[0.06] bg-[#0c1017]/50 text-center text-xs text-ink-400">
                  Loading workspaces...
                </div>
              )}

              {/* Create New Workspace Card */}
              <button
                onClick={() => setShowCreateWs(true)}
                className="p-4 rounded-xl border border-dashed border-white/[0.1] hover:border-cyan-500/40 bg-white/[0.01] hover:bg-white/[0.03] transition-all flex flex-col items-center justify-center text-center gap-2 group cursor-pointer"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.05] group-hover:bg-cyan-500/20 text-ink-400 group-hover:text-cyan-300 transition-colors">
                  <Plus className="h-4 w-4" />
                </div>
                <span className="text-xs font-medium text-ink-300 group-hover:text-white transition-colors">
                  Create New Workspace
                </span>
              </button>
            </div>
          </div>

          {/* Col 3: Useful Tools */}
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-purple-400" />
                <h2 className="text-sm font-semibold text-white">Useful Tools</h2>
              </div>
              <Link to="/tools" className="text-[11px] text-cyan-400 hover:underline">
                View Studio →
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => {
                  setActiveTool("image");
                  setGeneratedImage(null);
                  setImageError(null);
                }}
                className="p-4 rounded-xl border border-white/[0.08] bg-[#0c1017]/80 hover:bg-[#0f141f] hover:border-indigo-500/40 flex flex-col items-center justify-center text-center gap-2 transition-all cursor-pointer group"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400 group-hover:scale-110 transition-transform">
                  <ImageIcon className="h-4 w-4" />
                </div>
                <span className="text-xs font-medium text-white group-hover:text-cyan-300 transition-colors">
                  Image Gen
                </span>
                <span className="text-[10px] text-ink-500">Flux & Imagen</span>
              </button>

              <button
                onClick={() => {
                  setActiveTool("web");
                  setSearchResult(null);
                }}
                className="p-4 rounded-xl border border-white/[0.08] bg-[#0c1017]/80 hover:bg-[#0f141f] hover:border-cyan-500/40 flex flex-col items-center justify-center text-center gap-2 transition-all cursor-pointer group"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-400 group-hover:scale-110 transition-transform">
                  <Globe className="h-4 w-4" />
                </div>
                <span className="text-xs font-medium text-white group-hover:text-cyan-300 transition-colors">
                  Web Search
                </span>
                <span className="text-[10px] text-ink-500">Grounded info</span>
              </button>

              <button
                onClick={() => {
                  setActiveTool("code");
                  setCodeOutput(null);
                }}
                className="p-4 rounded-xl border border-white/[0.08] bg-[#0c1017]/80 hover:bg-[#0f141f] hover:border-purple-500/40 flex flex-col items-center justify-center text-center gap-2 transition-all cursor-pointer group"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/20 text-purple-400 group-hover:scale-110 transition-transform">
                  <Code className="h-4 w-4" />
                </div>
                <span className="text-xs font-medium text-white group-hover:text-cyan-300 transition-colors">
                  Code Runner
                </span>
                <span className="text-[10px] text-ink-500">JS / Python</span>
              </button>

              <button
                onClick={handleVoiceInputClick}
                className="p-4 rounded-xl border border-white/[0.08] bg-[#0c1017]/80 hover:bg-[#0f141f] hover:border-emerald-500/40 flex flex-col items-center justify-center text-center gap-2 transition-all cursor-pointer group"
                title="Start Voice Chat"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 group-hover:scale-110 transition-transform">
                  <Mic className="h-4 w-4" />
                </div>
                <span className="text-xs font-medium text-white group-hover:text-cyan-300 transition-colors">
                  Voice Input
                </span>
                <span className="text-[10px] text-ink-500">Speech-to-text</span>
              </button>
            </div>

            <Link
              to={effectiveWorkspaceId ? `/workspace/${effectiveWorkspaceId}/library` : "/library"}
              className="mt-3 flex items-center justify-between p-3 rounded-xl border border-white/[0.08] bg-[#0c1017]/80 hover:bg-[#0f141f] hover:border-emerald-500/40 transition-all text-xs text-ink-300 hover:text-white group"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 group-hover:scale-105 transition-transform">
                  <BookOpen className="h-3.5 w-3.5" />
                </div>
                <div>
                  <span className="font-medium text-white group-hover:text-emerald-300 transition-colors block">
                    Resource Library
                  </span>
                  <span className="text-[10px] text-ink-500">
                    {(savedImagesData?.images?.length || 0) + (attachmentFiles?.length || 0)} Indexed Assets
                  </span>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-ink-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all" />
            </Link>
          </div>
        </div>

        {/* Recent Conversations Section */}
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-white">Recent Conversations</h2>
            </div>
            {personalWorkspace && (
              <button
                onClick={handleNewPersonalChat}
                className="text-[11px] text-cyan-400 hover:underline flex items-center gap-1"
              >
                <span>New Conversation</span>
                <Plus className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="space-y-2">
            {personalChats && personalChats.length > 0 ? (
              personalChats.slice(0, 5).map((chat) => (
                <div
                  key={chat._id}
                  onClick={() =>
                    navigate(
                      `/workspace/${chat.workspaceId || personalWorkspace?._id}/chat/${chat._id}`
                    )
                  }
                  className="flex items-center justify-between p-3.5 rounded-xl border border-white/[0.06] bg-[#0c1017]/70 hover:bg-[#0f141f] hover:border-cyan-500/30 cursor-pointer transition-all group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.04] text-ink-400 group-hover:text-cyan-300 group-hover:bg-cyan-500/10 transition-colors">
                      <MessageSquare className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-medium text-white group-hover:text-cyan-300 transition-colors truncate block">
                        {chat.title}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[10px] font-mono text-cyan-300/80 bg-cyan-950/40 border border-cyan-500/20 px-2 py-0.5 rounded-full">
                      ⎇ main
                    </span>
                    <span className="text-[10px] font-mono text-ink-500">
                      {getRelativeTime(chat.updatedAt || chat.createdAt)}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-ink-500 group-hover:text-white transition-colors" />
                  </div>
                </div>
              ))
            ) : (
              <div className="p-6 rounded-xl border border-white/[0.06] bg-[#0c1017]/50 text-center text-xs text-ink-400">
                No conversations yet. Click "New Personal Chat" above to begin.
              </div>
            )}
          </div>
        </div>

        {/* Resource Library & Assets Section */}
        <div className="space-y-4 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
                <BookOpen className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">Resource Library & Assets</h2>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full text-emerald-300 bg-emerald-950/40 border border-emerald-500/30">
                    {(savedImagesData?.images?.length || 0) + (attachmentFiles?.length || 0)} Indexed
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Tab Pills */}
              <div className="flex items-center p-1 rounded-xl bg-[#070a0f] border border-white/[0.08] text-xs">
                <button
                  type="button"
                  onClick={() => setLibraryTab("saved-images")}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all ${
                    libraryTab === "saved-images"
                      ? "bg-emerald-600/30 text-emerald-300 font-semibold border border-emerald-500/40 shadow-sm"
                      : "text-ink-400 hover:text-white"
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Images ({savedImagesData?.images?.length || 0})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLibraryTab("attachments")}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all ${
                    libraryTab === "attachments"
                      ? "bg-cyan-600/30 text-cyan-300 font-semibold border border-cyan-500/40 shadow-sm"
                      : "text-ink-400 hover:text-white"
                  }`}
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  <span>Attachments ({attachmentFiles?.length || 0})</span>
                </button>
              </div>

              <Link
                to={effectiveWorkspaceId ? `/workspace/${effectiveWorkspaceId}/library` : "/library"}
                className="hidden sm:flex items-center gap-1 text-[11px] text-cyan-400 hover:underline px-2 py-1"
              >
                <span>View Full Library</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>

          {/* Library Content */}
          {libraryTab === "saved-images" ? (
            <div className="animate-fade-in">
              {isSavedImagesLoading ? (
                <div className="p-8 rounded-2xl border border-white/[0.06] bg-[#0c1017]/50 flex flex-col items-center justify-center gap-2 text-ink-400">
                  <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
                  <span className="text-xs text-ink-500">Loading saved image library...</span>
                </div>
              ) : savedImagesData?.images && savedImagesData.images.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                  {savedImagesData.images.slice(0, 6).map((img) => (
                    <div
                      key={img._id}
                      onClick={() => setSelectedLibraryImage(img)}
                      className="group relative rounded-xl border border-white/[0.08] bg-[#0c1017]/90 hover:border-emerald-500/50 overflow-hidden cursor-pointer transition-all shadow-md flex flex-col"
                    >
                      <div className="relative aspect-square w-full overflow-hidden bg-black/40">
                        <img
                          src={img.url}
                          alt={img.title || img.prompt}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 p-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLibraryImage(img);
                            }}
                            className="p-1.5 rounded-lg bg-black/60 text-white hover:bg-emerald-600 transition-colors"
                            title="Full Screen View"
                          >
                            <Maximize2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleCopyPrompt(e, img.prompt, img._id)}
                            className="p-1.5 rounded-lg bg-black/60 text-white hover:bg-cyan-600 transition-colors"
                            title="Copy Prompt"
                          >
                            {copiedPromptId === img._id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              downloadImage({
                                url: img.url,
                                prompt: img.prompt,
                                fallbackFilename: img.title || "ai-image",
                                format: img.format || "png",
                              });
                            }}
                            className="p-1.5 rounded-lg bg-black/60 text-white hover:bg-purple-600 transition-colors"
                            title="Download Image"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="p-2.5 flex-1 flex flex-col justify-between">
                        <p className="text-[11px] font-medium text-white truncate" title={img.prompt}>
                          {img.prompt}
                        </p>
                        <div className="flex items-center justify-between text-[10px] text-ink-500 mt-1.5">
                          <span className="uppercase font-mono">{img.format || "PNG"}</span>
                          <span>{getRelativeTime(img.createdAt)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 rounded-2xl border border-white/[0.06] bg-[#0c1017]/50 text-center flex flex-col items-center justify-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <ImageIcon className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-white">No saved AI images yet</h3>
                    <p className="text-[11px] text-ink-400 mt-0.5 max-w-sm">
                      Generate images using our AI Image Gen model or save visualizations directly from conversations.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTool("image");
                      setGeneratedImage(null);
                      setImageError(null);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 border border-emerald-500/40 text-xs font-medium transition-all"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Generate an Image</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="animate-fade-in">
              {isAttachmentsLoading ? (
                <div className="p-8 rounded-2xl border border-white/[0.06] bg-[#0c1017]/50 flex flex-col items-center justify-center gap-2 text-ink-400">
                  <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
                  <span className="text-xs text-ink-500">Scanning chat attachments...</span>
                </div>
              ) : attachmentFiles && attachmentFiles.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {attachmentFiles.slice(0, 6).map((file, idx) => {
                    const fileName = file.attachment.publicId?.split("/").pop() || "Attachment";
                    const isCode =
                      file.attachment.mimeType?.includes("javascript") ||
                      file.attachment.mimeType?.includes("json") ||
                      file.attachment.url.endsWith(".ts") ||
                      file.attachment.url.endsWith(".js") ||
                      file.attachment.url.endsWith(".py");
                    const isImg = file.attachment.mimeType?.startsWith("image/");

                    return (
                      <div
                        key={`${file.messageId}-${idx}`}
                        className="p-3.5 rounded-xl border border-white/[0.08] bg-[#0c1017]/90 hover:border-cyan-500/40 transition-all flex items-center justify-between gap-3 group"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                            {isImg ? (
                              <ImageIcon className="h-4 w-4" />
                            ) : isCode ? (
                              <Code className="h-4 w-4" />
                            ) : (
                              <FileText className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="text-xs font-medium text-white group-hover:text-cyan-300 transition-colors truncate block" title={fileName}>
                              {fileName}
                            </span>
                            <div className="flex items-center gap-2 text-[10px] text-ink-500 mt-0.5">
                              <span>{formatSize(file.attachment.size)}</span>
                              <span>•</span>
                              <Link
                                to={`/workspace/${effectiveWorkspaceId}/chat/${file.chatId}`}
                                className="text-cyan-400/80 hover:underline truncate"
                                title={file.chatTitle}
                              >
                                {file.chatTitle}
                              </Link>
                            </div>
                          </div>
                        </div>
                        <a
                          href={file.attachment.url}
                          download={fileName}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] text-ink-400 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
                          title="Download file"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-8 rounded-2xl border border-white/[0.06] bg-[#0c1017]/50 text-center flex flex-col items-center justify-center gap-2 text-ink-400">
                  <FileText className="h-8 w-8 text-ink-500 opacity-40" />
                  <span className="text-xs font-semibold text-white">No chat files or attachments yet</span>
                  <p className="text-[11px] text-ink-500 max-w-sm">
                    Files, documents, and code snippets uploaded inside personal or collaborative chats will be indexed here.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create Workspace Modal */}
      <Modal open={showCreateWs} onClose={() => setShowCreateWs(false)} title="Create Workspace">
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-300">Workspace Name</label>
            <input
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/[0.08] bg-[#090d14] text-xs text-white placeholder-ink-500 focus:outline-none focus:border-cyan-500/50 transition-colors"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder="e.g. Study Group or Distributed Systems"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleCreateWorkspace()}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-ink-400 hover:text-white hover:bg-white/[0.05] transition-colors"
              onClick={() => setShowCreateWs(false)}
            >
              Cancel
            </button>
            <button
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-xs font-semibold text-white shadow-sm hover:brightness-110 transition-all disabled:opacity-50"
              onClick={handleCreateWorkspace}
              disabled={!wsName.trim() || createWorkspace.isPending}
            >
              {createWorkspace.isPending ? "Creating..." : "Create Workspace"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Image Gen Modal */}
      <Modal open={activeTool === "image"} onClose={() => setActiveTool(null)} title="AI Image Generation">
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-300">
              Describe the image you want to generate
            </label>
            <textarea
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/[0.08] bg-[#090d14] text-xs text-white placeholder-ink-500 focus:outline-none focus:border-cyan-500/50 transition-colors min-h-[85px] resize-none"
              placeholder="e.g. Holographic neural network architecture with cyan and purple nodes on dark navy..."
              value={imagePrompt}
              onChange={(e) => setImagePrompt(e.target.value)}
              autoFocus
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-xs font-semibold text-white shadow-sm hover:brightness-110 transition-all disabled:opacity-50"
              onClick={handleGenerateImage}
              disabled={imageLoading || !imagePrompt.trim()}
            >
              {imageLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImageIcon className="h-3.5 w-3.5" />
              )}
              <span>{imageLoading ? "Synthesizing..." : "Generate Image"}</span>
            </button>
          </div>

          {imageError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
              {imageError}
            </div>
          )}

          {generatedImage && (
            <div className="mt-4 flex flex-col items-center gap-3">
              <div className="relative group w-full flex justify-center bg-[#070a0f] rounded-xl p-2 border border-white/[0.08]">
                <img
                  src={generatedImage}
                  alt={imagePrompt}
                  className="max-h-72 w-full rounded-lg object-contain shadow-2xl"
                />
              </div>
              <div className="w-full flex flex-wrap justify-between items-center gap-2 bg-[#0c1017] border border-white/[0.08] rounded-xl p-2.5">
                <GeneratedImageActions
                  imageUrl={generatedImage}
                  prompt={imagePrompt}
                  workspaceId={personalWorkspace?._id || null}
                />
                <a
                  href={generatedImage}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-ink-400 hover:text-cyan-400 transition-colors flex items-center gap-1"
                >
                  <span>Direct URL</span> ↗
                </a>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Web Search Modal */}
      <Modal open={activeTool === "web"} onClose={() => setActiveTool(null)} title="AI Web Search & Verification">
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-white/[0.08] bg-[#090d14] text-xs text-white placeholder-ink-500 focus:outline-none focus:border-cyan-500/50 transition-colors"
              placeholder={`Search current ${new Date().getFullYear()} information, docs, or web...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleWebSearch()}
              autoFocus
            />
            <button
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 text-xs font-semibold text-white shadow-sm hover:brightness-110 transition-all disabled:opacity-50"
              onClick={handleWebSearch}
              disabled={searchLoading || !searchQuery.trim()}
            >
              {searchLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-ink-400">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
            <span>Grounded in live web data and verified contemporary facts ({new Date().getFullYear()}).</span>
          </div>

          {searchLoading && (
            <div className="p-8 flex flex-col items-center justify-center gap-2 text-ink-400">
              <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
              <span className="text-xs text-ink-500">Retrieving live web sources...</span>
            </div>
          )}

          {searchResult && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl border border-white/[0.08] max-h-80 overflow-y-auto whitespace-pre-wrap text-xs text-ink-200 bg-[#090d14] leading-relaxed select-text">
                {searchResult}
              </div>
              {searchSources.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {searchSources.map((source) => (
                    <span
                      key={source}
                      className="text-[10px] font-mono text-ink-400 bg-white/[0.04] border border-white/[0.08] px-2 py-0.5 rounded"
                    >
                      [{source}]
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>

      {/* Code Runner Modal */}
      <Modal open={activeTool === "code"} onClose={() => setActiveTool(null)} title="Code Interpreter & Sandbox">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-ink-300">Environment</label>
            <select
              className="px-3 py-1 rounded-lg border border-white/[0.08] bg-[#090d14] text-xs text-white focus:outline-none focus:border-cyan-500/50"
              value={codeLanguage}
              onChange={(e) => setCodeLanguage(e.target.value as any)}
            >
              <option value="javascript">JavaScript (Node.js)</option>
              <option value="python">Python 3.11</option>
            </select>
          </div>

          <textarea
            className="w-full px-3.5 py-2.5 rounded-xl border border-white/[0.08] bg-[#070a0f] font-mono text-xs text-cyan-300 placeholder-ink-600 focus:outline-none focus:border-cyan-500/50 min-h-[140px] resize-y leading-relaxed"
            value={codeSnippet}
            onChange={(e) => setCodeSnippet(e.target.value)}
            spellCheck={false}
          />

          <div className="flex justify-between items-center">
            <span className="text-[11px] text-ink-500">Runs in a subprocess with a 3s timeout</span>
            <button
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-xs font-semibold text-white shadow-sm hover:brightness-110 transition-all disabled:opacity-50"
              onClick={handleRunCode}
              disabled={codeRunning || !codeSnippet.trim()}
            >
              {codeRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              <span>{codeRunning ? "Running..." : "Run Code"}</span>
            </button>
          </div>

          {codeOutput !== null && (
            <div className="mt-2 space-y-1">
              <span className="text-[11px] font-semibold text-ink-400">Terminal Output:</span>
              <pre className="p-3.5 rounded-xl border border-white/[0.08] bg-[#070a0f] font-mono text-xs text-emerald-400 overflow-x-auto max-h-48 whitespace-pre-wrap leading-relaxed">
                {codeOutput}
              </pre>
            </div>
          )}
        </div>
      </Modal>

      {/* Full-view modal for library image preview */}
      {selectedLibraryImage && (
        <ImageViewerModal
          open={Boolean(selectedLibraryImage)}
          onClose={() => setSelectedLibraryImage(null)}
          imageUrl={selectedLibraryImage.url}
          prompt={selectedLibraryImage.prompt}
          title={selectedLibraryImage.title}
          dimensions={selectedLibraryImage.dimensions}
          format={selectedLibraryImage.format}
          size={selectedLibraryImage.size}
          createdAt={selectedLibraryImage.createdAt}
          imageId={selectedLibraryImage._id}
          workspaceId={effectiveWorkspaceId}
          isSaved={true}
        />
      )}
    </div>
  );
}
