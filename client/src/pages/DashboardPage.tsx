import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MessageSquare, Plus, Zap, Image as ImageIcon, Globe, Code, Mic, BookOpen, Clock, Play, Search, Loader2 } from "lucide-react";
import { useWorkspaces, useCreateWorkspace } from "@/hooks/useWorkspaces";
import { useCreateChat } from "@/hooks/useChats";
import { useAuthStore } from "@/store/authStore";
import { Modal } from "@/components/ui/Modal";
import { api } from "@/services/api";
import { GeneratedImageActions } from "@/components/image/GeneratedImageActions";

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const { data: workspaces } = useWorkspaces();
  const personalWorkspace = workspaces?.find((w) => w.type === "personal");
  const createWorkspace = useCreateWorkspace();
  const createChat = useCreateChat();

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
  const [searchLoading, setSearchLoading] = useState(false);

  // Code Runner State
  const [codeSnippet, setCodeSnippet] = useState("console.log('Hello from Nexus CollabAI!');\nconst numbers = [1, 2, 3, 4, 5];\nconsole.log('Sum:', numbers.reduce((a, b) => a + b, 0));");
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
    } catch (err) {
      console.error("Failed to create workspace", err);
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

  const handleBrowseLibrary = () => {
    if (personalWorkspace) {
      navigate(`/workspace/${personalWorkspace._id}/library`);
    } else if (workspaces && workspaces.length > 0) {
      navigate(`/workspace/${workspaces[0]._id}/library`);
    }
  };

  // Tool Handlers
  const handleGenerateImage = async () => {
    if (!imagePrompt.trim()) return;
    setImageLoading(true);
    setImageError(null);
    try {
      const { data } = await api.post<{ imageUrl: string }>("/api/ai/generate-image", { prompt: imagePrompt.trim() });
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
    try {
      const { data } = await api.post<{ result: string }>("/api/ai/web-search", { query: searchQuery.trim() });
      setSearchResult(data.result);
    } catch (err: any) {
      setSearchResult("Search request failed. Please check your query or try again.");
    } finally {
      setSearchLoading(false);
    }
  };

  const handleRunCode = async () => {
    if (!codeSnippet.trim()) return;
    setCodeRunning(true);
    try {
      const { data } = await api.post<{ output: string; error?: string; executionTimeMs: number }>("/api/ai/run-code", {
        language: codeLanguage,
        code: codeSnippet,
      });
      setCodeOutput(data.output || data.error || "(No output returned)");
    } catch (err: any) {
      setCodeOutput(err.response?.data?.error || err.response?.data?.message || "Execution failed");
    } finally {
      setCodeRunning(false);
    }
  };

  const handleVoiceInputClick = async () => {
    if (!personalWorkspace) return;
    try {
      const chat = await createChat.mutateAsync({
        workspaceId: personalWorkspace._id,
        title: "Voice Chat",
      });
      navigate(`/workspace/${personalWorkspace._id}/chat/${chat._id}?voice=true`);
    } catch (err) {
      console.error("Failed to start voice chat", err);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-8 relative">
      <div className="mx-auto max-w-5xl relative z-10">
        <h1 className="font-display text-3xl font-semibold text-ink-100 mb-2">
          Welcome back, <span className="brand-text">{user?.name?.split(" ")[0]}</span>
        </h1>
        <p className="text-ink-400 mb-10 text-lg">What are we working on today?</p>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
          <button
            onClick={handleNewPersonalChat}
            disabled={createChat.isPending}
            className="panel p-5 hover:border-signal/50 group transition-all text-left"
          >
            <div className="h-10 w-10 rounded-lg bg-signal/20 text-signal flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
              <Zap className="h-5 w-5" />
            </div>
            <h3 className="font-medium text-ink-100 mb-1">New Personal Chat</h3>
            <p className="text-sm text-ink-400">Start a fresh conversation</p>
          </button>

          <button
            onClick={() => setShowCreateWs(true)}
            className="panel p-5 hover:border-signal/50 group transition-all text-left"
          >
            <div className="h-10 w-10 rounded-lg bg-nebula/20 text-nebula flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
              <Plus className="h-5 w-5" />
            </div>
            <h3 className="font-medium text-ink-100 mb-1">Create Workspace</h3>
            <p className="text-sm text-ink-400">Collaborate with your team</p>
          </button>

          <button
            onClick={handleBrowseLibrary}
            className="panel p-5 hover:border-signal/50 group transition-all text-left"
          >
            <div className="h-10 w-10 rounded-lg bg-aurora/20 text-aurora flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
              <BookOpen className="h-5 w-5" />
            </div>
            <h3 className="font-medium text-ink-100 mb-1">Browse Library</h3>
            <p className="text-sm text-ink-400">Access saved files & prompts</p>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Workspaces & Recent Overview */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between text-ink-300 font-medium pb-2 border-b border-ink-800/70">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4" /> Workspaces & Overview
              </div>
              <span className="text-xs text-ink-500">{(workspaces ?? []).length} active</span>
            </div>

            <div className="space-y-2">
              {workspaces && workspaces.length > 0 ? (
                workspaces.map((ws) => (
                  <Link
                    key={ws._id}
                    to={`/workspace/${ws._id}`}
                    className="panel p-3.5 flex items-center gap-4 hover:bg-ink-800/50 hover:border-signal/40 transition-all cursor-pointer block"
                  >
                    <div className="h-9 w-9 rounded-lg bg-ink-800 flex items-center justify-center text-signal">
                      <MessageSquare className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ink-100 truncate">{ws.name}</p>
                      <p className="text-xs text-ink-500 capitalize">{ws.type} workspace</p>
                    </div>
                    <span className="text-xs text-ink-400 hover:text-signal">Open →</span>
                  </Link>
                ))
              ) : (
                <div className="panel p-6 text-center text-ink-500 text-sm">
                  Loading workspaces...
                </div>
              )}
            </div>
          </div>

          {/* Useful Tools */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-ink-300 font-medium pb-2 border-b border-ink-800/70">
              <Zap className="h-4 w-4" /> Useful Tools
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => { setActiveTool("image"); setGeneratedImage(null); }}
                className="panel p-4 flex flex-col items-center justify-center text-center hover:border-signal/50 cursor-pointer gap-2 transition-all hover:scale-105"
              >
                <ImageIcon className="h-6 w-6 text-signal" />
                <span className="text-xs font-medium text-ink-200">Image Gen</span>
              </button>

              <button
                onClick={() => { setActiveTool("web"); setSearchResult(null); }}
                className="panel p-4 flex flex-col items-center justify-center text-center hover:border-signal/50 cursor-pointer gap-2 transition-all hover:scale-105"
              >
                <Globe className="h-6 w-6 text-nebula" />
                <span className="text-xs font-medium text-ink-200">Web Search</span>
              </button>

              <button
                onClick={() => { setActiveTool("code"); setCodeOutput(null); }}
                className="panel p-4 flex flex-col items-center justify-center text-center hover:border-signal/50 cursor-pointer gap-2 transition-all hover:scale-105"
              >
                <Code className="h-6 w-6 text-branch" />
                <span className="text-xs font-medium text-ink-200">Code Runner</span>
              </button>

              <button
                onClick={handleVoiceInputClick}
                className="panel p-4 flex flex-col items-center justify-center text-center hover:border-signal/50 cursor-pointer gap-2 transition-all hover:scale-105"
                title="Start Voice Chat"
              >
                <Mic className="h-6 w-6 text-aurora" />
                <span className="text-xs font-medium text-ink-200">Voice Input</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Create Workspace Modal */}
      <Modal open={showCreateWs} onClose={() => setShowCreateWs(false)} title="Create Workspace">
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-ink-400">Workspace Name</label>
            <input
              className="input"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder="e.g. Engineering Team"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleCreateWorkspace()}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setShowCreateWs(false)}>
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={handleCreateWorkspace}
              disabled={!wsName.trim() || createWorkspace.isPending}
            >
              {createWorkspace.isPending ? "Creating..." : "Create"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Image Gen Modal */}
      <Modal open={activeTool === "image"} onClose={() => setActiveTool(null)} title="AI Image Generation">
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-ink-400">Describe the image you want to generate</label>
            <textarea
              className="input min-h-[70px] resize-none"
              placeholder="e.g. A futuristic space station with purple nebulae in background..."
              value={imagePrompt}
              onChange={(e) => setImagePrompt(e.target.value)}
              autoFocus
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              className="btn-primary flex items-center gap-2"
              onClick={handleGenerateImage}
              disabled={imageLoading || !imagePrompt.trim()}
            >
              {imageLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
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
              <div className="relative group w-full flex justify-center bg-ink-950/60 rounded-xl p-2 border border-ink-800">
                <img
                  src={generatedImage}
                  alt={imagePrompt}
                  className="max-h-72 w-full rounded-lg object-contain shadow-glow"
                />
              </div>
              <div className="w-full flex flex-wrap justify-between items-center gap-2 bg-ink-900/70 border border-ink-800/80 rounded-xl p-2.5">
                <GeneratedImageActions
                  imageUrl={generatedImage}
                  prompt={imagePrompt}
                  workspaceId={personalWorkspace?._id || null}
                />
                <a
                  href={generatedImage}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-ink-400 hover:text-signal transition-colors flex items-center gap-1"
                >
                  <span>Direct URL</span> ↗
                </a>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Web Search Modal */}
      <Modal open={activeTool === "web"} onClose={() => setActiveTool(null)} title="AI Web Search">
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              className="input flex-1"
              placeholder="Search current information, docs, or web..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleWebSearch()}
              autoFocus
            />
            <button
              className="btn-primary"
              onClick={handleWebSearch}
              disabled={searchLoading || !searchQuery.trim()}
            >
              {searchLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            </button>
          </div>

          {searchLoading && (
            <div className="p-6 flex justify-center text-ink-400">
              <Loader2 className="h-6 w-6 animate-spin text-nebula" />
            </div>
          )}

          {searchResult && (
            <div className="panel p-4 max-h-80 overflow-y-auto whitespace-pre-wrap text-sm text-ink-200 bg-ink-950/60 leading-relaxed">
              {searchResult}
            </div>
          )}
        </div>
      </Modal>

      {/* Code Runner Modal */}
      <Modal open={activeTool === "code"} onClose={() => setActiveTool(null)} title="Interactive Code Runner">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-xs text-ink-400">Language</label>
            <select
              className="input !py-1 text-xs max-w-[140px]"
              value={codeLanguage}
              onChange={(e) => setCodeLanguage(e.target.value as any)}
            >
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
            </select>
          </div>

          <textarea
            className="input font-mono text-xs min-h-[140px] resize-y bg-ink-950/80 leading-relaxed"
            value={codeSnippet}
            onChange={(e) => setCodeSnippet(e.target.value)}
            spellCheck={false}
          />

          <div className="flex justify-between items-center">
            <span className="text-[11px] text-ink-500">Executes in an isolated environment with timeout</span>
            <button
              className="btn-primary flex items-center gap-2 !py-1.5"
              onClick={handleRunCode}
              disabled={codeRunning || !codeSnippet.trim()}
            >
              {codeRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              {codeRunning ? "Running..." : "Run Code"}
            </button>
          </div>

          {codeOutput !== null && (
            <div className="mt-2">
              <div className="text-[11px] font-semibold text-ink-400 mb-1">Output:</div>
              <pre className="panel p-3 bg-ink-950 font-mono text-xs text-branch overflow-x-auto max-h-48 whitespace-pre-wrap">
                {codeOutput}
              </pre>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
