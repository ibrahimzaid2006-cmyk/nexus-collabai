import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Search,
  Bell,
  BellOff,
  Settings,
  X,
  CheckCircle2,
  AlertCircle,
  Info,
  ChevronDown,
  Folder,
  MessageSquare,
  Sparkles,
  Users,
  Check,
  Zap,
  Bot,
  ChevronsLeft,
  ChevronsRight,
  SquarePen,
  BookOpen,
} from "lucide-react";
import { useUIStore } from "@/store/uiStore";
import { useAuthStore } from "@/store/authStore";
import { useWorkspaces, useWorkspace, useWorkspaceMembers } from "@/hooks/useWorkspaces";
import { useChat, useUpdateChat } from "@/hooks/useChats";
import { Avatar } from "@/components/ui/Avatar";

const AI_MODELS = [
  {
    id: "gemini-3.6-flash",
    name: "Gemini 3.6 Flash",
    provider: "Google AI",
    latency: "185ms",
    description: "Fast & Capable Multimodal",
  },
  {
    id: "openai/gpt-oss-20b",
    name: "GPT OSS 20B (Groq)",
    provider: "Groq Llama 3.3",
    latency: "210ms",
    description: "Ultra Low Latency Inference",
  },
];

export function TopBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const { sidebarOpen, toggleSidebar, notifications, removeNotification } = useUIStore();
  const user = useAuthStore((s) => s.user);
  const { data: workspaces, isLoading: isWorkspacesLoading } = useWorkspaces();

  // Active chat ID if currently inside a chat
  const chatMatch = location.pathname.match(/\/chat\/([^/]+)/);
  const activeChatId = chatMatch ? chatMatch[1] : undefined;
  const { data: currentChat } = useChat(activeChatId || "");
  const updateChat = useUpdateChat();
  const { selectedModel, setSelectedModel } = useUIStore();

  // Model selector dropdown state
  const [modelDropdownOpen, setModelDropdownOpen] = useState(false);
  const modelDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (modelDropdownRef.current && !modelDropdownRef.current.contains(e.target as Node)) {
        setModelDropdownOpen(false);
      }
    };
    if (modelDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [modelDropdownOpen]);

  useEffect(() => {
    if (currentChat?.model && currentChat.model !== selectedModel) {
      setSelectedModel(currentChat.model);
    }
  }, [currentChat?.model, selectedModel, setSelectedModel]);

  const currentModelMeta =
    AI_MODELS.find((m) => m.id === (currentChat?.model || selectedModel)) || AI_MODELS[0];

  const handleModelSelect = (modelId: string) => {
    setSelectedModel(modelId);
    if (activeChatId) {
      updateChat.mutate({ chatId: activeChatId, model: modelId });
    }
    setModelDropdownOpen(false);
  };

  // Parse current route to identify workspace and sub-section
  const match = location.pathname.match(/^\/workspace\/([^/]+)(?:\/(.*))?$/);
  const activeWorkspaceId = match ? match[1] : undefined;
  const subpath = match ? match[2] || "" : "";

  const { data: activeWsData } = useWorkspace(activeWorkspaceId);
  const activeWorkspace = workspaces?.find((w) => w._id === activeWorkspaceId);
  const isCollaborative = activeWorkspace?.type === "collaborative";
  const { data: membersData } = useWorkspaceMembers(activeWorkspaceId || "");
  const members = membersData || [];

  // Workspace picker dropdown state
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const wsDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wsDropdownRef.current && !wsDropdownRef.current.contains(e.target as Node)) {
        setWsDropdownOpen(false);
      }
    };
    if (wsDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [wsDropdownOpen]);

  // Controlled TopBar search state
  const [searchQuery, setSearchQuery] = useState("");
  const [pendingSearch, setPendingSearch] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Keep search input in sync if currently on search page
  useEffect(() => {
    if (subpath === "search") {
      setSearchQuery(searchParams.get("q") || "");
    }
  }, [subpath, searchParams]);

  // Complete a queued search submission once workspaces finish loading
  useEffect(() => {
    if (pendingSearch === null || isWorkspacesLoading) return;
    let targetWsId = activeWorkspaceId;
    if (!targetWsId) {
      const validWs = workspaces?.find((w) => w.type === "personal") || workspaces?.[0];
      if (validWs) targetWsId = validWs._id;
    }
    const q = pendingSearch;
    setPendingSearch(null);
    if (!targetWsId) {
      navigate("/dashboard");
      return;
    }
    navigate(q ? `/workspace/${targetWsId}/search?q=${encodeURIComponent(q)}` : `/workspace/${targetWsId}/search`);
  }, [pendingSearch, isWorkspacesLoading, activeWorkspaceId, workspaces, navigate]);

  // Ctrl+K keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();

    // Determine target workspace
    let targetWsId = activeWorkspaceId;
    if (!targetWsId) {
      const validWs = workspaces?.find((w) => w.type === "personal") || workspaces?.[0];
      if (validWs) {
        targetWsId = validWs._id;
      }
    }

    if (!targetWsId) {
      if (isWorkspacesLoading) {
        setPendingSearch(trimmed);
        return;
      }
      navigate("/dashboard");
      return;
    }

    if (trimmed) {
      navigate(`/workspace/${targetWsId}/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate(`/workspace/${targetWsId}/search`);
    }
  };

  // Notification popover state & listeners
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNotifOpen(false);
      }
    };
    if (notifOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [notifOpen]);

  const activeWorkspaceName = isWorkspacesLoading
    ? "Loading..."
    : activeWorkspace?.type === "personal"
    ? "Personal Workspace"
    : activeWorkspace?.name || "Select Workspace";

  // Contextual Title & Subtitle based on route matching reference screenshot
  let viewTitle = "Personal Chat";
  let viewSubtitle = "Your private AI assistant. Create multiple chats, save your history, and work at your own pace.";
  let ViewIcon = MessageSquare;

  if (location.pathname === "/dashboard") {
    viewTitle = "Dashboard";
    viewSubtitle = "Command center for personal chats, collaborative workspaces, and AI tools.";
    ViewIcon = Sparkles;
  } else if (location.pathname.startsWith("/tools") || location.pathname.includes("/tools")) {
    viewTitle = "AI Tools & Intelligence Studio";
    viewSubtitle = "Grounded search, code sandbox runner, and image generator studio.";
    ViewIcon = Sparkles;
  } else if (location.pathname.includes("/library")) {
    viewTitle = "Resource & Asset Library";
    viewSubtitle = "Saved AI images, attachments, prompts, and shared project assets.";
    ViewIcon = BookOpen;
  } else if (activeWorkspace?.type === "collaborative") {
    const memberCount = members.length || activeWorkspace.memberCount || 1;
    viewTitle = activeWorkspace.name;
    viewSubtitle = `${memberCount} ${memberCount === 1 ? "member" : "members"} • Collaborative AI workspace for your team.`;
    ViewIcon = Folder;
  } else if (location.pathname === "/settings") {
    viewTitle = "Settings";
    viewSubtitle = "Manage your profile, notifications, and AI preferences.";
    ViewIcon = Settings;
  }

  const renderNotificationBell = () => (
    <div className="relative" ref={notifRef}>
      <button
        onClick={() => setNotifOpen((prev) => !prev)}
        className={`relative p-1.5 rounded-lg text-ink-400 hover:text-ink-100 hover:bg-white/[0.06] transition-colors ${
          notifOpen ? "bg-white/[0.08] text-ink-100" : ""
        }`}
        title="Notifications & Alerts"
        aria-label="Notifications & Alerts"
      >
        <Bell className="h-4 w-4" />
        {notifications.length > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[9px] font-bold text-white shadow-sm">
            {notifications.length > 9 ? "9+" : notifications.length}
          </span>
        )}
      </button>

      {notifOpen && (
        <div className="absolute right-0 mt-2 w-80 rounded-xl border border-white/10 bg-[#0e131f]/95 p-3 shadow-2xl backdrop-blur-xl z-50 animate-dropdown">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-2 mb-2">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-ink-300" />
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-200">
                Active Alerts
              </span>
            </div>
            {notifications.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] font-medium text-indigo-300">
                  {notifications.length} new
                </span>
                <button
                  type="button"
                  onClick={() => notifications.forEach((n) => removeNotification(n.id))}
                  className="text-[10px] text-ink-400 hover:text-ink-200 hover:underline"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          {user?.preferences?.notifications?.inApp === false && (
            <div className="mb-2.5 rounded-lg border border-amber-500/20 bg-amber-500/10 p-2 text-xs text-amber-300 flex items-start gap-2">
              <BellOff className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
              <div className="flex-1 text-[11px]">
                In-app notifications are muted in your{" "}
                <Link
                  to="/settings"
                  onClick={() => setNotifOpen(false)}
                  className="underline font-medium hover:text-white"
                >
                  preferences
                </Link>
                .
              </div>
            </div>
          )}

          {notifications.length > 0 ? (
            <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="group flex items-start justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.03] p-2 text-xs transition-colors hover:border-white/15"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {n.type === "success" && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400 mt-0.5" />
                    )}
                    {n.type === "error" && (
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400 mt-0.5" />
                    )}
                    {n.type === "info" && (
                      <Info className="h-3.5 w-3.5 shrink-0 text-sky-400 mt-0.5" />
                    )}
                    <span className="text-ink-200 break-words text-[11px] leading-relaxed">
                      {n.message}
                    </span>
                  </div>
                  <button
                    onClick={() => removeNotification(n.id)}
                    className="text-ink-500 hover:text-ink-200 p-0.5 rounded transition-colors"
                    title="Dismiss"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center">
              <div className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.05] text-ink-500">
                <Bell className="h-4 w-4" />
              </div>
              <p className="text-xs font-medium text-ink-300">No active alerts</p>
              <p className="mt-0.5 text-[11px] text-ink-500">
                There are no active toasts or system alerts.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#090d15]/95 backdrop-blur-xl z-30 select-none">
      {location.pathname.startsWith("/tools") ? (
        /* Full-width TopBar for AI Tools & Intelligence Studio matching Reference 4 */
        <div className="flex w-full items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Link to="/dashboard" className="flex items-center gap-2" title="Nexus CollabAI">
              <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-purple-600 to-cyan-400 text-white font-bold text-xs shadow-[0_0_12px_rgba(99,102,241,0.5)]">
                N
              </div>
              <span className="font-display text-sm font-bold text-white tracking-tight">
                Nexus CollabAI
              </span>
            </Link>
            <span className="text-white/20">|</span>
            <span className="text-xs text-ink-300 font-medium">AI Tools & Intelligence Studio</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSelectedModel("gemini-3.6-flash")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-medium transition-all ${
                selectedModel === "gemini-3.6-flash"
                  ? "bg-cyan-950/60 border border-cyan-500/50 text-cyan-300 shadow-[0_0_10px_rgba(6,182,212,0.3)]"
                  : "bg-white/[0.03] border border-white/[0.08] text-ink-400 hover:text-white"
              }`}
            >
              <Sparkles className="h-3 w-3 text-cyan-400" />
              <span>Gemini 3.6 Flash</span>
              <span className="text-emerald-400 ml-1">● 175ms</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedModel("openai/gpt-oss-20b")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-medium transition-all ${
                selectedModel === "openai/gpt-oss-20b"
                  ? "bg-cyan-950/60 border border-cyan-500/50 text-cyan-300 shadow-[0_0_10px_rgba(6,182,212,0.3)]"
                  : "bg-white/[0.03] border border-white/[0.08] text-ink-400 hover:text-white"
              }`}
            >
              <Bot className="h-3 w-3 text-purple-400" />
              <span>GPT OSS 20B (Groq)</span>
            </button>

            {/* Profile Avatar */}
            <Link to="/settings" className="flex items-center pl-1 group cursor-pointer" title={user?.name || "Account Settings"}>
              <Avatar
                name={user?.name ?? "User"}
                src={user?.profileImage}
                size={30}
                className="ring-2 ring-indigo-500/30 group-hover:ring-indigo-500 transition-all shadow-[0_0_8px_rgba(99,102,241,0.2)]"
              />
            </Link>

            {/* Notifications Bell */}
            {renderNotificationBell()}
          </div>
        </div>
      ) : (
        /* Unified TopBar with synchronized sidebar anchor and breadcrumbs */
        <>
          {/* Left Column: Brand Header aligned with Sidebar directly underneath */}
          <div
            className={`transition-all duration-300 ease-in-out border-r border-white/[0.06] h-full flex items-center justify-between px-3 shrink-0 overflow-hidden ${
              sidebarOpen ? "w-60" : "w-14 justify-center"
            }`}
          >
            <Link
              to="/dashboard"
              className="flex items-center gap-2.5 group overflow-hidden"
              title="Nexus CollabAI"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-purple-600 to-cyan-400 text-white font-bold text-xs shadow-[0_0_12px_rgba(99,102,241,0.5)] shrink-0">
                N
              </div>
              {sidebarOpen && (
                <span className="font-display text-sm font-bold text-white tracking-tight truncate transition-opacity duration-200">
                  Nexus CollabAI
                </span>
              )}
            </Link>
            <button
              onClick={() => toggleSidebar()}
              className="p-1 rounded-lg text-ink-400 hover:text-white hover:bg-white/[0.05] transition-colors focus-visible:ring-1 focus-visible:ring-cyan-400"
              title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            >
              {sidebarOpen ? <ChevronsLeft className="h-3.5 w-3.5" /> : <ChevronsRight className="h-3.5 w-3.5" />}
            </button>
          </div>

          {/* Right Main Header Area */}
          <div className="flex-1 h-full flex items-center justify-between px-4 sm:px-6 min-w-0">
            {/* Left Context Title / Breadcrumb */}
            <div className="flex items-center min-w-0 pr-3">
              {location.pathname === "/settings" ? (
                <h1 className="font-display text-base font-bold text-white tracking-tight">
                  Settings & Preferences
                </h1>
              ) : isCollaborative && !activeChatId ? (
                <div className="flex items-center gap-2 text-xs font-mono">
                  <Link to="/dashboard" className="text-ink-400 hover:text-cyan-300 transition-colors">
                    Workspaces
                  </Link>
                  <span className="text-white/20">/</span>
                  <span className="text-white font-semibold truncate">{activeWorkspace?.name || "Study Group"}</span>
                  <span className="text-[10px] text-purple-300 bg-purple-950/40 border border-purple-500/30 px-1.5 py-0.2 rounded">
                    Team
                  </span>
                </div>
              ) : currentChat ? (
                <div className="flex items-center gap-2 text-xs truncate">
                  <Link
                    to={isCollaborative ? `/workspace/${activeWorkspaceId}` : "/dashboard"}
                    className="text-ink-400 hover:text-cyan-300 font-medium transition-colors shrink-0"
                    title={isCollaborative ? `Go to ${activeWorkspace?.name || "Workspace"}` : "Go to Dashboard"}
                  >
                    {isCollaborative ? activeWorkspace?.name || "Collab Workspace" : "Personal Chat"}
                  </Link>
                  <span className="text-white/20">/</span>
                  <span className="text-white font-semibold truncate max-w-[150px] sm:max-w-xs">{currentChat.title}</span>
                </div>
              ) : (
                <span className="text-xs font-semibold text-white tracking-tight truncate">
                  {viewTitle}
                </span>
              )}
            </div>

            {/* Right Controls: Search pill, Theme, Bell, Avatar */}
            <div className="flex items-center gap-2.5 shrink-0">
              {/* Search input pill */}
              <form onSubmit={handleSearchSubmit} className="relative hidden sm:block w-48 md:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-500" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder={
                    location.pathname.includes("/workspace/") && !location.pathname.includes("/chat/")
                      ? "Search workspace... [Ctrl+K]"
                      : location.pathname === "/settings"
                      ? "Search settings... [Ctrl+K]"
                      : "Search chats... [Ctrl+K]"
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 w-full rounded-xl border border-white/[0.08] bg-[#0c1220] pl-8 pr-3 text-xs text-ink-100 placeholder:text-ink-500 outline-none backdrop-blur transition-all focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/30"
                />
              </form>

              {/* Action Controls */}
              {location.pathname !== "/settings" && (!isCollaborative || activeChatId) && (
                <button
                  onClick={() => {
                    if (activeWorkspace?._id) {
                      navigate(`/workspace/${activeWorkspace._id}`);
                    } else {
                      navigate("/dashboard");
                    }
                  }}
                  className="p-1.5 rounded-lg text-ink-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                  title="New chat"
                >
                  <SquarePen className="h-4 w-4" />
                </button>
              )}

              {/* Notifications Bell */}
              {renderNotificationBell()}

              {/* User Profile Avatar */}
              <Link
                to="/settings"
                className="flex items-center pl-1 group cursor-pointer"
                title={user?.name || "Account Settings"}
              >
                <Avatar
                  name={user?.name ?? "User"}
                  src={user?.profileImage}
                  size={30}
                  className="ring-2 ring-indigo-500/30 group-hover:ring-indigo-500 transition-all shadow-[0_0_8px_rgba(99,102,241,0.2)]"
                />
              </Link>
            </div>
          </div>
        </>
      )}
    </header>
  );
}
