import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { useWorkspaces, useCreateWorkspace } from "@/hooks/useWorkspaces";
import { useChats } from "@/hooks/useChats";
import { useLogout } from "@/hooks/useAuth";
import { Avatar } from "@/components/ui/Avatar";
import {
  MessageSquare,
  Settings,
  LogOut,
  Plus,
  Folder,
  Users,
  Clock,
  ChevronDown,
  MoreVertical,
  Bot,
  Sparkles,
  LayoutDashboard,
  BookOpen,
} from "lucide-react";
import { useState } from "react";
import { useUIStore } from "@/store/uiStore";
import { Modal } from "@/components/ui/Modal";
import { ChatSidebar } from "@/components/chat/ChatSidebar";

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

export function Sidebar() {
  const user = useAuthStore((s) => s.user);
  const { data: workspaces } = useWorkspaces();
  const createWorkspace = useCreateWorkspace();
  const logout = useLogout();
  const navigate = useNavigate();
  const location = useLocation();
  const { workspaceId: activeWorkspaceId, chatId: activeChatId } = useParams();

  const [personalOpen, setPersonalOpen] = useState(true);
  const [collabOpen, setCollabOpen] = useState(true);
  const [recentOpen, setRecentOpen] = useState(true);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newWsName, setNewWsName] = useState("");

  const personalWorkspace = workspaces?.find((w) => w.type === "personal");
  const collabWorkspaces = workspaces?.filter((w) => w.type === "collaborative") || [];
  const effectiveWorkspaceId =
    activeWorkspaceId || personalWorkspace?._id || workspaces?.[0]?._id || "";

  const { data: personalChats } = useChats(personalWorkspace?._id);
  const { data: currentWorkspaceChats } = useChats(effectiveWorkspaceId);

  const displayedChats =
    activeWorkspaceId && activeWorkspaceId !== personalWorkspace?._id
      ? (currentWorkspaceChats || [])
      : (personalChats || currentWorkspaceChats || []);

  const { sidebarOpen, toggleSidebar, selectedModel, setSelectedModel } = useUIStore();

  const handleNav = (path: string) => {
    navigate(path);
    if (typeof window !== "undefined" && window.innerWidth < 1024 && sidebarOpen) {
      toggleSidebar();
    }
  };

  const handleCreateWorkspace = async () => {
    if (!newWsName.trim()) return;
    try {
      const ws = await createWorkspace.mutateAsync(newWsName.trim());
      setShowCreateModal(false);
      setNewWsName("");
      handleNav(`/workspace/${ws._id}`);
    } catch (err) {
      console.error("Failed to create workspace", err);
    }
  };

  const isSettingsRoute = location.pathname === "/settings";
  const isDashboardRoute = location.pathname === "/dashboard";
  const isToolsRoute = location.pathname.startsWith("/tools");
  const isChatRoute = location.pathname.includes("/chat");
  const isLibraryRoute = location.pathname.includes("/library");

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden animate-fade-in"
          onClick={() => toggleSidebar()}
          aria-hidden="true"
        />
      )}

      <div
        className={`fixed inset-y-0 left-0 z-40 lg:static lg:z-30 flex h-full shrink-0 select-none transition-all duration-300 ease-in-out overflow-hidden shadow-2xl lg:shadow-none ${
          sidebarOpen
            ? isChatRoute
              ? "w-[calc(100vw-3rem)] max-w-[31rem] lg:w-[31rem] opacity-100"
              : "w-60 opacity-100"
            : "w-0 opacity-0 pointer-events-none"
        }`}
      >
        {/* Tier 1: Primary Sidebar */}
        <aside className="w-60 min-w-[15rem] flex flex-col justify-between bg-[#080b11] border-r border-white/[0.06] shrink-0 h-full overflow-hidden">
          {/* User Profile Card */}
          <div className="p-3 border-b border-white/[0.06] flex items-center justify-between group">
            <button
              onClick={() => handleNav("/settings")}
              className="flex items-center gap-2.5 min-w-0 flex-1 hover:opacity-90 transition-opacity text-left outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 rounded-lg p-0.5"
            >
              <Avatar
                name={user?.name ?? "User"}
                src={user?.profileImage}
                size={34}
                className="ring-2 ring-indigo-500/30 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-white truncate tracking-tight">
                  {user?.name || "User"}
                </div>
                <div className="text-[11px] text-ink-500 truncate">
                  {user?.email || ""}
                </div>
              </div>
            </button>
            <button
              onClick={() => handleNav("/settings")}
              className="p-1.5 rounded-lg text-ink-500 hover:text-ink-200 hover:bg-white/[0.05] transition-colors focus-visible:ring-1 focus-visible:ring-cyan-400"
              title="Settings"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Middle Nav Sections: Personal, Collab Workspace, Recent */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden space-y-2 py-2">
            {/* Section: Personal */}
            <div className="px-2 pt-1 pb-1">
              <span className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-500 block">
                Personal
              </span>

              <div className="mt-1 space-y-1">
                <button
                  onClick={() => handleNav("/dashboard")}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all duration-150 active:scale-[0.98] outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                    isDashboardRoute
                      ? "bg-cyan-500/15 text-cyan-300 font-semibold border border-cyan-400/50 shadow-[0_0_15px_rgba(6,182,212,0.25)]"
                      : "text-ink-300 hover:text-white hover:bg-white/[0.04] font-medium border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <LayoutDashboard className={`h-4 w-4 shrink-0 transition-colors ${isDashboardRoute ? "text-cyan-400" : "text-ink-400"}`} />
                    <span className="truncate">Dashboard</span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    if (personalWorkspace) {
                      if (personalChats && personalChats.length > 0) {
                        handleNav(`/workspace/${personalWorkspace._id}/chat/${personalChats[0]._id}`);
                      } else {
                        handleNav(`/workspace/${personalWorkspace._id}`);
                      }
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all duration-150 active:scale-[0.98] outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                    activeWorkspaceId === personalWorkspace?._id && !isSettingsRoute && !isDashboardRoute && !isToolsRoute && !isLibraryRoute
                      ? "bg-cyan-500/15 text-cyan-300 font-semibold border border-cyan-400/50 shadow-[0_0_15px_rgba(6,182,212,0.25)]"
                      : "text-ink-300 hover:text-white hover:bg-white/[0.04] font-medium border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <MessageSquare className={`h-4 w-4 shrink-0 transition-colors ${activeWorkspaceId === personalWorkspace?._id && !isSettingsRoute && !isDashboardRoute && !isToolsRoute && !isLibraryRoute ? "text-cyan-400" : "text-ink-400"}`} />
                    <span className="truncate">Personal Chat</span>
                  </div>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full transition-colors ${
                      activeWorkspaceId === personalWorkspace?._id && !isSettingsRoute && !isDashboardRoute && !isToolsRoute && !isLibraryRoute
                        ? "bg-purple-600 text-white font-bold shadow-sm"
                        : "text-cyan-300 bg-cyan-950/50 border border-cyan-500/30"
                    }`}
                  >
                    {personalChats?.length ?? 0}
                  </span>
                </button>

                <button
                  onClick={() => handleNav("/tools")}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all duration-150 active:scale-[0.98] outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                    isToolsRoute
                      ? "bg-cyan-500/15 text-cyan-300 font-semibold border border-cyan-400/50 shadow-[0_0_15px_rgba(6,182,212,0.25)]"
                      : "text-ink-300 hover:text-white hover:bg-white/[0.04] font-medium border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Sparkles className={`h-4 w-4 shrink-0 transition-colors ${isToolsRoute ? "text-cyan-400" : "text-ink-400"}`} />
                    <span className="truncate">AI Tools Studio</span>
                  </div>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full transition-colors ${
                      isToolsRoute
                        ? "bg-purple-600 text-white font-bold shadow-sm"
                        : "text-indigo-300 bg-indigo-950/50 border border-indigo-500/30"
                    }`}
                  >
                    Studio
                  </span>
                </button>

                <button
                  onClick={() => {
                    const targetId = personalWorkspace?._id || workspaces?.[0]?._id;
                    if (targetId) {
                      handleNav(`/workspace/${targetId}/library`);
                    } else {
                      handleNav("/library");
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all duration-150 active:scale-[0.98] outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                    isLibraryRoute
                      ? "bg-cyan-500/15 text-cyan-300 font-semibold border border-cyan-400/50 shadow-[0_0_15px_rgba(6,182,212,0.25)]"
                      : "text-ink-300 hover:text-white hover:bg-white/[0.04] font-medium border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <BookOpen className={`h-4 w-4 shrink-0 transition-colors ${isLibraryRoute ? "text-cyan-400" : "text-ink-400"}`} />
                    <span className="truncate">Asset Library</span>
                  </div>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full transition-colors ${
                      isLibraryRoute
                        ? "bg-purple-600 text-white font-bold shadow-sm"
                        : "text-cyan-300 bg-cyan-950/50 border border-cyan-500/30"
                    }`}
                  >
                    Hub
                  </span>
                </button>

                <button
                  onClick={() => handleNav("/settings")}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all duration-150 active:scale-[0.98] outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                    isSettingsRoute
                      ? "bg-cyan-500/15 text-cyan-300 font-semibold border border-cyan-400/50 shadow-[0_0_15px_rgba(6,182,212,0.25)]"
                      : "text-ink-300 hover:text-white hover:bg-white/[0.04] font-medium border border-transparent"
                  }`}
                >
                  <Settings className={`h-4 w-4 shrink-0 transition-colors ${isSettingsRoute ? "text-cyan-400" : "text-ink-400"}`} />
                  <span>Settings</span>
                </button>
              </div>
            </div>

            {/* Section: Collab Workspace */}
            <div className="px-2 pt-1 pb-1">
              <span className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-500 block">
                Collab Workspace
              </span>

              <div className="mt-1 space-y-1">
                {collabWorkspaces.map((ws) => {
                  const isActive = activeWorkspaceId === ws._id && !isSettingsRoute;
                  const count = ws.memberCount ?? 1;
                  return (
                    <div
                      key={ws._id}
                      onClick={() => handleNav(`/workspace/${ws._id}`)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === "Enter" && handleNav(`/workspace/${ws._id}`)}
                      className={`group relative flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer text-xs transition-all duration-150 active:scale-[0.98] outline-none focus-visible:ring-1 focus-visible:ring-purple-400 ${
                        isActive
                          ? "bg-purple-950/40 text-purple-200 border border-purple-500/80 shadow-[0_0_15px_rgba(168,85,247,0.3)] font-semibold"
                          : "text-ink-300 hover:text-white hover:bg-white/[0.04] border border-transparent font-medium"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Users className={`h-4 w-4 shrink-0 transition-colors ${isActive ? "text-purple-400" : "text-ink-400"}`} />
                        <span className="truncate">{ws.name}</span>
                      </div>

                      {isActive ? (
                        <span className="text-[10px] font-mono text-purple-200 bg-purple-900/50 border border-purple-500/40 px-2 py-0.5 rounded-full shrink-0">
                          {count} {count === 1 ? "member" : "members"}
                        </span>
                      ) : (
                        <div className="flex -space-x-1.5 overflow-hidden shrink-0">
                          {Array.from({ length: Math.min(count, 4) }).map((_, i) => {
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
                  );
                })}

                <button
                  onClick={() => setShowCreateModal(true)}
                  className="w-full flex items-center gap-2 px-3 py-2 mt-1 text-xs text-ink-400 hover:text-cyan-300 hover:bg-white/[0.03] rounded-xl transition-colors outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create Workspace</span>
                </button>
              </div>
            </div>

            {/* Section: Recent */}
            <div className="px-2 pt-1 pb-1">
              <div className="flex items-center justify-between px-2.5 py-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-500 block">
                  Recent
                </span>
                {displayedChats.length > 0 && (
                  <span className="text-[10px] font-mono text-ink-500 bg-white/[0.04] px-1.5 py-0.5 rounded-full">
                    {displayedChats.length}
                  </span>
                )}
              </div>

              <div className="mt-1 space-y-0.5">
                {displayedChats.map((chat) => {
                  const isSelected = chat._id === activeChatId;
                  return (
                    <button
                      key={chat._id}
                      onClick={() =>
                        handleNav(
                          `/workspace/${chat.workspaceId || effectiveWorkspaceId}/chat/${chat._id}`
                        )
                      }
                      className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all duration-150 text-left outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                        isSelected
                          ? "bg-cyan-500/15 text-cyan-300 font-semibold border border-cyan-400/30 shadow-[0_0_10px_rgba(6,182,212,0.15)]"
                          : "text-ink-400 hover:text-ink-100 hover:bg-white/[0.04] border border-transparent"
                      }`}
                    >
                      <Clock className={`h-3.5 w-3.5 shrink-0 transition-colors ${isSelected ? "text-cyan-400" : "text-ink-500"}`} />
                      <span className="truncate flex-1">{chat.title}</span>
                    </button>
                  );
                })}
                {displayedChats.length === 0 && (
                  <div className="px-3 py-2 text-[11px] text-ink-500 italic">
                    No recent chats
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Widget: AI Model selector for Collab Workspace (Image 4) or Sign Out button (Image 2 & 5) */}
          {activeWorkspaceId && activeWorkspaceId !== personalWorkspace?._id ? (
            <div className="p-3 border-t border-white/[0.06] bg-[#070a0f]/80 shrink-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-500 px-1.5 block mb-1.5">
                AI Model
              </span>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setSelectedModel("gemini-3.6-flash")}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all text-left ${
                    selectedModel === "gemini-3.6-flash"
                      ? "bg-indigo-500/20 border border-indigo-500/50 text-white shadow-sm font-semibold"
                      : "text-ink-400 hover:text-ink-200 hover:bg-white/[0.04] border border-transparent"
                  }`}
                >
                  <Sparkles className={`h-3.5 w-3.5 ${selectedModel === "gemini-3.6-flash" ? "text-cyan-400" : "text-ink-500"}`} />
                  <span className="truncate flex-1">Gemini 3.6 Flash</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedModel("openai/gpt-oss-20b")}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all text-left ${
                    selectedModel === "openai/gpt-oss-20b"
                      ? "bg-indigo-500/20 border border-indigo-500/50 text-white shadow-sm font-semibold"
                      : "text-ink-400 hover:text-ink-200 hover:bg-white/[0.04] border border-transparent"
                  }`}
                >
                  <Bot className={`h-3.5 w-3.5 ${selectedModel === "openai/gpt-oss-20b" ? "text-cyan-400" : "text-ink-500"}`} />
                  <span className="truncate flex-1">GPT OSS 20B (Groq)</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-3 border-t border-white/[0.06] bg-[#090d14]/90 shrink-0">
              <button
                onClick={() => logout.mutate(undefined)}
                disabled={logout.isPending}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-rose-400/90 hover:text-rose-300 bg-rose-950/20 hover:bg-rose-950/40 border border-rose-900/30 rounded-xl transition-all shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>
                  {logout.isPending
                    ? "Signing out..."
                    : logout.isError
                      ? "Retry Sign Out"
                      : "Sign Out"}
                </span>
              </button>
            </div>
          )}
        </aside>

        {/* Tier 2: Adjacent Chats Drawer shown during conversation view matching Reference 1 */}
        {isChatRoute && (
          <ChatSidebar
            workspaceId={effectiveWorkspaceId}
            basePath={`/workspace/${effectiveWorkspaceId}/chat`}
          />
        )}
      </div>

      {/* Create Workspace Modal */}
      <Modal open={showCreateModal} onClose={() => setShowCreateModal(false)} title="Create Workspace">
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-ink-400">Workspace Name</label>
            <input
              className="input w-full"
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
              placeholder="e.g. Study Group"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleCreateWorkspace()}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setShowCreateModal(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={!newWsName.trim() || createWorkspace.isPending}
              onClick={handleCreateWorkspace}
            >
              {createWorkspace.isPending ? "Creating..." : "Create"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
