import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  Globe,
  Terminal,
  Image as ImageIcon,
  Play,
  Copy,
  Check,
  Download,
  Sparkles,
  Loader2,
  ExternalLink,
  ShieldCheck,
  BookmarkPlus,
  GitFork,
  ArrowRight,
  Bell,
  Search,
} from "lucide-react";
import { api } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { useUIStore } from "@/store/uiStore";
import { useChat, useChats, useCreateChat } from "@/hooks/useChats";
import { useWorkspaces } from "@/hooks/useWorkspaces";
import { Avatar } from "@/components/ui/Avatar";
import { GeneratedImageActions } from "@/components/image/GeneratedImageActions";

export function ToolsStudioPage() {
  const { workspaceId, chatId } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const addNotification = useUIStore((s) => s.addNotification);
  const { data: chat } = useChat(chatId);
  const { data: workspaces } = useWorkspaces();
  const personalWorkspace = workspaces?.find((w) => w.type === "personal") || workspaces?.[0];
  const targetWorkspaceId = workspaceId || personalWorkspace?._id;
  const { data: chats } = useChats(targetWorkspaceId);
  const createChat = useCreateChat();
  const [isInserting, setIsInserting] = useState(false);

  // Active Model State
  const [activeModel, setActiveModel] = useState<"gemini-3.6-flash" | "openai/gpt-oss-20b">("gemini-3.6-flash");

  const currentYear = new Date().getFullYear();

  // Panel 1: Web Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResult, setSearchResult] = useState<string | null>(null);
  const [searchSources, setSearchSources] = useState<string[]>([]);
  const [searchGrounded, setSearchGrounded] = useState<boolean | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchCopied, setSearchCopied] = useState(false);

  // Panel 2: Code Runner State
  const [codeLang, setCodeLang] = useState<"typescript" | "python" | "javascript">("typescript");
  const [code, setCode] = useState(
    `// Nexus CollabAI Code Runner\nconst data = [12, 24, 36, 48, 60];\nconst stats = {\n  count: data.length,\n  total: data.reduce((a, b) => a + b, 0),\n  average: data.reduce((a, b) => a + b, 0) / data.length,\n};\n\nconsole.log(JSON.stringify(stats, null, 2));`
  );
  const [codeOutput, setCodeOutput] = useState<{ output: string; error?: string; executionTimeMs: number } | null>(null);
  const [codeLoading, setCodeLoading] = useState(false);

  // Panel 3: Image Generator State
  const [imagePrompt, setImagePrompt] = useState("Holographic architecture diagram of a real-time collaborative AI platform");
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);

  // Handlers
  const handleRunSearch = async () => {
    if (!searchQuery.trim() || searchLoading) return;
    setSearchLoading(true);
    setSearchResult(null);
    setSearchSources([]);
    setSearchGrounded(null);
    try {
      const { data } = await api.post<{
        result: string;
        query: string;
        grounded?: boolean;
        sources?: string[];
      }>("/api/ai/web-search", {
        query: searchQuery.trim(),
      });
      setSearchResult(data.result);
      setSearchGrounded(typeof data.grounded === "boolean" ? data.grounded : null);
      setSearchSources(Array.isArray(data.sources) ? data.sources : []);
    } catch (err: any) {
      addNotification(err?.message || "Failed to search the web", "error");
    } finally {
      setSearchLoading(false);
    }
  };

  const handleInsertIntoComposer = async () => {
    if (!searchResult) {
      addNotification("No search results to insert", "error");
      return;
    }

    const sourcesText =
      searchSources && searchSources.length > 0
        ? `\n\nSources: ${searchSources.map((s) => `[${s}]`).join(" ")}`
        : "";
    const textToInsert = `${searchResult}${sourcesText}`;

    // Case 1: If user is in guest mode (unauthenticated)
    if (!user) {
      navigate(`/guest?prompt=${encodeURIComponent(textToInsert)}`, {
        state: { prompt: textToInsert },
      });
      addNotification("Search context loaded into Guest composer", "info");
      return;
    }

    // Case 2: Explicit chat context exists in URL params
    if (workspaceId && chatId) {
      navigate(`/workspace/${workspaceId}/chat/${chatId}?prompt=${encodeURIComponent(textToInsert)}`, {
        state: { prompt: textToInsert },
      });
      addNotification("Search context loaded into active conversation", "info");
      return;
    }

    // Case 3: Authenticated user from /tools or /workspace/:workspaceId/tools
    setIsInserting(true);
    try {
      const wsId = targetWorkspaceId;
      if (!wsId) {
        navigate(`/dashboard`, { state: { prompt: textToInsert } });
        addNotification("Search context copied. Select a chat to continue.", "info");
        return;
      }

      // If existing chats exist in the workspace, route to the most recent one
      if (chats && chats.length > 0) {
        const targetChatId = chatId || chats[0]._id;
        navigate(`/workspace/${wsId}/chat/${targetChatId}?prompt=${encodeURIComponent(textToInsert)}`, {
          state: { prompt: textToInsert },
        });
        addNotification("Search context loaded into conversation", "info");
        return;
      }

      // Otherwise, create a new chat in this workspace
      const newChat = await createChat.mutateAsync({
        workspaceId: wsId,
        title: searchQuery ? `Search: ${searchQuery.slice(0, 25)}` : "New chat",
      });
      navigate(`/workspace/${wsId}/chat/${newChat._id}?prompt=${encodeURIComponent(textToInsert)}`, {
        state: { prompt: textToInsert },
      });
      addNotification("Search context loaded into new conversation", "info");
    } catch (err) {
      navigate(`/dashboard`, { state: { prompt: textToInsert } });
      addNotification("Navigated to dashboard", "info");
    } finally {
      setIsInserting(false);
    }
  };

  const handleRunCode = async () => {
    if (!code.trim() || codeLoading) return;
    setCodeLoading(true);
    setCodeOutput(null);
    try {
      const { data } = await api.post<{ output: string; error?: string; executionTimeMs: number }>("/api/ai/run-code", {
        language: codeLang,
        code: code.trim(),
      });
      setCodeOutput(data);
    } catch (err: any) {
      setCodeOutput({
        output: "",
        error: err?.message || "Execution failed",
        executionTimeMs: 0,
      });
    } finally {
      setCodeLoading(false);
    }
  };

  const handleGenerateImage = async () => {
    if (!imagePrompt.trim() || imageLoading) return;
    setImageLoading(true);
    try {
      const { data } = await api.post<{ imageUrl: string }>("/api/ai/generate-image", {
        prompt: imagePrompt.trim(),
      });
      setGeneratedImageUrl(data.imageUrl);
    } catch (err: any) {
      addNotification(err?.message || "Failed to generate image", "error");
    } finally {
      setImageLoading(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#080b11]">
      {/* 2x2 Tool Grid matching Reference 4 */}
      <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Panel 1: AI Web Search & Grounded Verification */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 p-5 flex flex-col justify-between shadow-2xl backdrop-blur-xl">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-cyan-400" />
                <h2 className="text-sm font-semibold text-white tracking-tight">AI Web Search & Grounded Verification</h2>
              </div>
              <span className="flex items-center gap-1.5 text-[10px] font-mono text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 px-2.5 py-0.5 rounded-full">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                <span>Live Present {currentYear}</span>
              </span>
            </div>

            {/* Search Input Bar */}
            <div className="relative flex items-center mb-4">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-500" />
              <input
                className="w-full pl-10 pr-12 py-2.5 rounded-xl border border-white/[0.08] bg-[#090d14] text-xs text-white placeholder-ink-500 focus:outline-none focus:border-cyan-500/50 transition-colors"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Ask web grounding engine for present-day (${currentYear}) facts, docs, or news...`}
                onKeyDown={(e) => e.key === "Enter" && handleRunSearch()}
              />
              <button
                onClick={handleRunSearch}
                disabled={searchLoading || !searchQuery.trim()}
                className="absolute right-1.5 h-8 w-8 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-white flex items-center justify-center shadow-[0_0_10px_rgba(6,182,212,0.4)] transition-all cursor-pointer"
                title="Search"
              >
                {searchLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              </button>
            </div>

            {/* Grounded Result Card */}
            <div className="rounded-xl border border-white/[0.06] bg-[#070a0f] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white block">
                  {searchGrounded === false ? "Model Fallback Response" : "Grounded Result"}
                </span>
                {searchGrounded === false && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300">
                    Not live web grounded
                  </span>
                )}
                {searchGrounded === true && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                    Live web grounded
                  </span>
                )}
              </div>
              <div className="text-xs text-ink-200 leading-relaxed space-y-1.5 select-text">
                {searchResult ? (
                  searchResult.split("\n").map((line, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-2">
                      <span className="flex-1">{line}</span>
                      {idx === searchResult.split("\n").length - 1 && (
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 shrink-0">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-ink-500">No search results loaded.</p>
                )}
              </div>

              {/* Bottom bar of Grounded Result */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/[0.06]">
                <div className="flex items-center gap-1.5">
                  {searchSources.map((source) => (
                    <span
                      key={source}
                      className="text-[10px] font-mono text-ink-400 bg-white/[0.04] border border-white/[0.08] px-2 py-0.5 rounded"
                    >
                      [{source}]
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleInsertIntoComposer}
                    disabled={isInserting || !searchResult}
                    className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:brightness-110 text-xs font-semibold text-white shadow-[0_0_12px_rgba(168,85,247,0.3)] transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {isInserting && <Loader2 className="h-3 w-3 animate-spin" />}
                    <span>Insert into Composer</span>
                  </button>

                  <button
                    onClick={() => {
                      if (searchResult) {
                        navigator.clipboard.writeText(searchResult);
                        setSearchCopied(true);
                        setTimeout(() => setSearchCopied(false), 2000);
                        addNotification("Search result copied to clipboard", "success");
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl border border-cyan-500/40 bg-cyan-950/20 text-xs font-medium text-cyan-300 hover:bg-cyan-900/30 transition-colors flex items-center gap-1.5"
                  >
                    {searchCopied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    <span>{searchCopied ? "Copied" : "Copy Result"}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Panel 2: Code Interpreter & Sandbox Runner */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 p-5 flex flex-col justify-between shadow-2xl backdrop-blur-xl">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-cyan-400" />
                <h2 className="text-sm font-semibold text-white tracking-tight">Code Interpreter & Sandbox Runner</h2>
              </div>
              <span className="flex items-center gap-1 text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                <ShieldCheck className="h-3 w-3" />
                <span>Isolated Sandbox</span>
              </span>
            </div>

            {/* Language Selector */}
            <div className="flex items-center gap-2 mb-3">
              {(["typescript", "python", "javascript"] as const).map((lang) => (
                <button
                  key={lang}
                  onClick={() => setCodeLang(lang)}
                  className={`px-2.5 py-0.5 rounded-lg text-[11px] font-mono capitalize transition-all ${
                    codeLang === lang
                      ? "bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 font-semibold"
                      : "text-ink-400 hover:text-white"
                  }`}
                >
                  [{lang === "typescript" ? "TypeScript" : lang === "python" ? "Python" : "JavaScript"}]
                </button>
              ))}
            </div>

            {/* Code Editor with Line Numbers matching Reference */}
            <div className="rounded-xl border border-white/[0.06] bg-[#070a0f] p-3 mb-3 flex gap-3 font-mono text-xs">
              <div className="select-none text-right text-ink-600 space-y-0.5 font-mono text-xs w-4 pt-0.5">
                {[1, 2, 3, 4, 5, 6, 7].map((num) => (
                  <div key={num}>{num}</div>
                ))}
              </div>
              <textarea
                className="flex-1 bg-transparent font-mono text-xs text-ink-100 outline-none resize-none leading-relaxed min-h-[120px]"
                rows={7}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>

            {/* Terminal Output */}
            {codeOutput && (
              <div className="rounded-xl border border-white/[0.06] bg-[#070a0f] p-3 text-xs font-mono space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border ${
                      codeOutput.error
                        ? "bg-red-500/20 text-red-400 border-red-500/30"
                        : "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                    }`}
                  >
                    {codeOutput.error ? "ERROR" : "SUCCESS"}
                  </span>
                  <span className="text-[10px] text-ink-500">
                    Executed in {codeOutput.executionTimeMs}ms
                  </span>
                </div>
                {codeOutput.output && (
                  <pre className="text-[11px] text-ink-200 pt-1 whitespace-pre-wrap break-words max-h-48 overflow-y-auto m-0 font-mono">
                    {codeOutput.output}
                  </pre>
                )}
                {codeOutput.error && (
                  <pre className="text-[11px] text-red-400 pt-1 whitespace-pre-wrap break-words max-h-48 overflow-y-auto m-0 font-mono">
                    {codeOutput.error}
                  </pre>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-white/[0.04] mt-4">
            <button
              onClick={handleRunCode}
              disabled={codeLoading}
              className="px-4 py-1.5 rounded-xl border border-cyan-500/30 bg-cyan-950/30 text-xs font-semibold text-cyan-300 hover:bg-cyan-900/40 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              {codeLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5 fill-cyan-400 text-cyan-400" />}
              <span>Run in Sandbox</span>
            </button>

            <button
              onClick={() => {
                navigator.clipboard.writeText(`\`\`\`${codeLang}\n${code}\n\`\`\``);
                addNotification("Code snippet copied as markdown block", "success");
              }}
              className="px-3.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-ink-200 transition-colors"
            >
              Insert Code into Chat
            </button>
          </div>
        </div>

        {/* Panel 3: AI Image Generator & Asset Studio */}
        <div className="lg:col-span-2 rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 p-5 flex flex-col justify-between shadow-2xl backdrop-blur-xl">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <ImageIcon className="h-4 w-4 text-indigo-400" />
              <h2 className="text-sm font-semibold text-white tracking-tight">AI Image Generator & Asset Studio</h2>
            </div>

            <div className="flex gap-2 mb-4">
              <input
                className="w-full px-3.5 py-2 rounded-xl border border-white/[0.08] bg-[#090d14] text-xs text-white placeholder-ink-500 focus:outline-none focus:border-indigo-500/50 transition-colors"
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                placeholder="Describe image to generate..."
              />
              <button
                onClick={handleGenerateImage}
                disabled={imageLoading || !imagePrompt.trim()}
                className="shrink-0 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:brightness-110 text-white text-xs font-semibold shadow-[0_0_12px_rgba(99,102,241,0.3)] transition-all cursor-pointer flex items-center gap-1.5"
              >
                {imageLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span>Generate Image</span>
              </button>
            </div>

            {/* Asset Visual Preview matching Reference 4 Isometric Hologram */}
            <div className="relative group rounded-xl border border-white/[0.06] bg-[#070a0f] p-3 flex flex-col items-center justify-center min-h-[170px] overflow-hidden">
              {generatedImageUrl ? (
                <img
                  src={generatedImageUrl}
                  alt={imagePrompt}
                  className="max-h-60 w-full object-contain rounded-lg shadow-glow"
                />
              ) : (
                <div className="w-full flex items-center justify-center py-4 relative">
                  {/* Holographic Isometric Architecture Graphic matching Reference 4 */}
                  <svg className="w-full max-w-md h-40 overflow-visible" viewBox="0 0 360 140" fill="none">
                    {/* Glowing Grid Foundation */}
                    <path d="M 180 15 L 340 70 L 180 125 L 20 70 Z" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.3" strokeDasharray="4 4" />
                    <path d="M 180 35 L 300 70 L 180 105 L 60 70 Z" stroke="#818cf8" strokeWidth="1" strokeOpacity="0.4" />
                    
                    {/* Circuit Connections */}
                    <path d="M 60 70 L 120 70 L 150 85 L 180 70" stroke="#06b6d4" strokeWidth="2" strokeOpacity="0.8" filter="drop-shadow(0 0 6px rgba(6,182,212,0.8))" />
                    <path d="M 300 70 L 240 70 L 210 85 L 180 70" stroke="#a855f7" strokeWidth="2" strokeOpacity="0.8" filter="drop-shadow(0 0 6px rgba(168,85,247,0.8))" />
                    <path d="M 180 70 L 180 115" stroke="#38bdf8" strokeWidth="2" strokeOpacity="0.9" />

                    {/* Central Core Hologram Cube */}
                    <polygon points="180,45 205,58 180,72 155,58" fill="#1e1b4b" stroke="#a855f7" strokeWidth="1.5" />
                    <polygon points="155,58 180,72 180,95 155,80" fill="#0f172a" stroke="#06b6d4" strokeWidth="1.5" />
                    <polygon points="205,58 180,72 180,95 205,80" fill="#1e1b4b" stroke="#818cf8" strokeWidth="1.5" />
                    
                    {/* Floating Core Glow */}
                    <circle cx="180" cy="70" r="12" fill="#38bdf8" fillOpacity="0.3" filter="drop-shadow(0 0 12px rgba(56,189,248,0.9))" />
                    <circle cx="180" cy="70" r="4" fill="#ffffff" />

                    {/* Left Terminal Node */}
                    <rect x="50" y="55" width="22" height="16" rx="3" fill="#0c1017" stroke="#38bdf8" strokeWidth="1.5" filter="drop-shadow(0 0 8px rgba(56,189,248,0.6))" />
                    <line x1="55" y1="62" x2="67" y2="62" stroke="#38bdf8" strokeWidth="1" />
                    <line x1="55" y1="66" x2="63" y2="66" stroke="#38bdf8" strokeWidth="1" />

                    {/* Right Server Terminal Node */}
                    <rect x="288" y="55" width="22" height="16" rx="3" fill="#0c1017" stroke="#a855f7" strokeWidth="1.5" filter="drop-shadow(0 0 8px rgba(168,85,247,0.6))" />
                    <line x1="293" y1="62" x2="305" y2="62" stroke="#a855f7" strokeWidth="1" />
                    <line x1="293" y1="66" x2="301" y2="66" stroke="#a855f7" strokeWidth="1" />

                    {/* Bottom Server Storage Stack */}
                    <rect x="170" y="105" width="20" height="6" rx="1.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1" />
                    <rect x="170" y="113" width="20" height="6" rx="1.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1" />
                    <circle cx="174" cy="108" r="1" fill="#34d399" />
                    <circle cx="174" cy="116" r="1" fill="#34d399" />
                  </svg>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/[0.04] mt-4">
            {generatedImageUrl ? (
              <GeneratedImageActions
                imageUrl={generatedImageUrl}
                prompt={imagePrompt}
                workspaceId={workspaceId || null}
              />
            ) : (
              <div className="flex items-center gap-2 text-xs text-ink-500 italic">
                <span>Enter a prompt and click "Generate Image" above to synthesize AI visuals</span>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(imagePrompt);
                    addNotification("Prompt copied to clipboard", "info");
                  } catch {
                    addNotification("Could not copy prompt to clipboard", "error");
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] text-xs text-ink-300 hover:text-white hover:bg-white/[0.06] transition-colors flex items-center gap-1"
              >
                <GitFork className="h-3.5 w-3.5" />
                <span>Copy Prompt</span>
              </button>
              {workspaceId && chatId && (
                <Link
                  to={`/workspace/${workspaceId}/chat/${chatId}`}
                  className="ml-1 px-3 py-1.5 rounded-lg border border-cyan-500/30 bg-cyan-950/30 text-xs font-semibold text-cyan-300 hover:bg-cyan-900/40 transition-all flex items-center gap-1.5"
                >
                  <span>Back to Conversation</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

