import { useState, useEffect } from "react";
import { useNavigate, useParams, useSearchParams, useLocation, Link } from "react-router-dom";
import { MessageSquare, MessagesSquare, UserPlus, Users, Settings, Plus, GitBranch, Clock, FolderOpen, ChevronLeft } from "lucide-react";
import { MemberList } from "@/components/collaboration/MemberList";
import { InviteMemberModal } from "@/components/collaboration/InviteMemberModal";
import { useWorkspace, useWorkspaceMembers } from "@/hooks/useWorkspaces";
import { useChats, useCreateChat } from "@/hooks/useChats";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { Tabs } from "@/components/ui/Tabs";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { WorkspaceSettings } from "@/components/workspace/WorkspaceSettings";
import { TeamChatPanel } from "@/components/team/TeamChatPanel";
import { LibraryPage } from "@/pages/LibraryPage";

export function WorkspacePage() {
  const { workspaceId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { data, isLoading } = useWorkspace(workspaceId);
  const { data: members } = useWorkspaceMembers(workspaceId);
  const { data: chats } = useChats(workspaceId);
  const createChat = useCreateChat();
  const [showInvite, setShowInvite] = useState(false);
  
  const isCollaborative = data?.workspace?.type === "collaborative";
  const canManage = Boolean(isCollaborative && (data?.myRole === "owner" || data?.myRole === "admin"));
  const isOwner = Boolean(isCollaborative && data?.myRole === "owner");

  const isTeamPath = location.pathname.endsWith("/team-chat") || location.pathname.endsWith("/team");
  const queryTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(
    isTeamPath ? "team" : queryTab || (isCollaborative ? "team" : "chats")
  );

  useEffect(() => {
    if (queryTab && queryTab !== activeTab) {
      setActiveTab(queryTab);
    }
  }, [queryTab]);

  useEffect(() => {
    if (data?.workspace) {
      const currentWsId = data.workspace._id;
      if (isCollaborative && !queryTab) {
        setActiveTab("team");
      } else if (!isCollaborative) {
        if (chats && chats.length > 0) {
          navigate(`/workspace/${currentWsId}/chat/${chats[0]._id}`, { replace: true });
        } else if (!createChat.isPending && !isLoading) {
          createChat.mutate(
            { workspaceId: currentWsId, title: "Study Plan for Final Year" },
            {
              onSuccess: (newChat) => {
                navigate(`/workspace/${currentWsId}/chat/${newChat._id}`, { replace: true });
              },
            }
          );
        }
      }
    }
  }, [data?.workspace, isCollaborative, chats, isLoading, createChat.isPending, queryTab, navigate]);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (tab === "chats") {
      searchParams.delete("tab");
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ tab }, { replace: true });
    }
  };

  const handleCreateChat = async () => {
    if (!workspaceId) return;
    try {
      const chat = await createChat.mutateAsync({ workspaceId, title: "New chat" });
      navigate(`/workspace/${workspaceId}/chat/${chat._id}`);
    } catch (err) {
      console.error("Failed to create chat", err);
    }
  };

  if (isLoading || !workspaceId) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (!data?.workspace) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-center">
        <EmptyState
          icon={<MessageSquare className="h-6 w-6" />}
          title="Workspace not found"
          description="The workspace you are looking for does not exist or you don't have access to it."
        />
      </div>
    );
  }

  // Keep Personal Chat dedicated strictly to private conversations.
  // Team Chat, Members, and Workspace Settings belong exclusively to Collab Workspaces.
  const tabs = [
    { key: "chats", label: "Chats", icon: <MessageSquare className="h-4 w-4" /> },
    { key: "library", label: "Library", icon: <FolderOpen className="h-4 w-4" /> },
  ];
  if (isCollaborative) {
    tabs.splice(1, 0, { key: "team", label: "Team Chat", icon: <MessagesSquare className="h-4 w-4" /> });
    tabs.splice(2, 0, { key: "members", label: "Members", icon: <Users className="h-4 w-4" /> });
    if (canManage) {
      tabs.push({ key: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> });
    }
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#080b11]">
      {/* Workspace Header */}
      <header className="flex items-center justify-between border-b border-white/[0.08] bg-[#090d15]/90 px-6 py-4 backdrop-blur-xl shrink-0">
        <div className="flex items-center gap-3.5">
          <Link
            to="/dashboard"
            className="p-2 -ml-2 text-ink-400 hover:text-white rounded-xl hover:bg-white/[0.06] transition-colors shrink-0 focus-visible:ring-1 focus-visible:ring-cyan-400"
            title="Back to Dashboard"
            aria-label="Back to Dashboard"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-600 to-cyan-500 text-white shadow-[0_0_20px_rgba(99,102,241,0.35)] shrink-0">
            {isCollaborative ? <Users className="h-6 w-6" /> : <MessageSquare className="h-6 w-6" />}
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-lg font-bold text-white tracking-tight">
                {isCollaborative ? data.workspace.name : "Personal Chat"}
              </h1>
              {isCollaborative && (
                <span className="text-[11px] font-medium text-cyan-300 bg-cyan-950/40 border border-cyan-500/30 px-2.5 py-0.5 rounded-full capitalize">
                  {members?.length || (data?.workspace?.memberCount ?? 1)} {(members?.length || data?.workspace?.memberCount) === 1 ? "member" : "members"} • {data.myRole || "Member"}
                </span>
              )}
            </div>
            <p className="text-xs text-ink-400 mt-0.5 leading-relaxed">
              {isCollaborative
                ? data.workspace.description || "Collaborative team workspace. Brainstorm, branch conversations, and build together."
                : "Your private AI assistant. Create multiple chats, save your history, and work at your own pace."}
            </p>
          </div>
        </div>
        {isCollaborative && canManage && (
          <div className="flex items-center gap-2">
            <button
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 hover:brightness-110 text-white text-xs font-semibold shadow-[0_0_18px_rgba(99,102,241,0.4)] transition-all cursor-pointer active:scale-95"
              onClick={() => setShowInvite(true)}
            >
              <Plus className="h-4 w-4" />
              <span>Invite Members</span>
            </button>
          </div>
        )}
      </header>

      <div className="border-b border-white/[0.06] bg-[#0c1017]/80 px-6">
        <Tabs tabs={tabs} active={activeTab} onChange={handleTabChange} />
      </div>

      <div className="flex flex-1 overflow-hidden">
        {activeTab === "chats" && (
          <div className="flex-1 overflow-y-auto p-6 bg-[#080b11]/80 animate-fade-in">
            <div className="max-w-5xl mx-auto space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    {isCollaborative ? "Workspace Conversations" : "Personal Chats"}
                  </h2>
                  <p className="text-xs text-ink-400">
                    {chats?.length || 0} active conversation threads in this workspace.
                  </p>
                </div>
                <button
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:brightness-110 text-white text-xs font-semibold shadow-[0_0_15px_rgba(6,182,212,0.35)] transition-all cursor-pointer active:scale-[0.98]"
                  onClick={handleCreateChat}
                  disabled={createChat.isPending}
                >
                  <Plus className="h-4 w-4" />
                  <span>{createChat.isPending ? "Creating..." : "New Chat"}</span>
                </button>
              </div>

              {chats && chats.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {chats.map((c) => (
                    <div
                      key={c._id}
                      onClick={() => navigate(`/workspace/${workspaceId}/chat/${c._id}`)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === "Enter" && navigate(`/workspace/${workspaceId}/chat/${c._id}`)}
                      className="p-4 rounded-xl border border-white/[0.08] bg-[#0c1017]/80 hover:bg-[#0f141d] hover:border-indigo-500/40 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg space-y-2 group outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white group-hover:text-cyan-300 transition-colors truncate flex-1 pr-2">
                          {c.title}
                        </span>
                        {c.isPinned && (
                          <span className="text-[10px] text-cyan-400 bg-cyan-950/40 border border-cyan-500/30 px-1.5 py-0.2 rounded font-mono">
                            Pinned
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-ink-500 pt-1 border-t border-white/[0.04]">
                        <span className="flex items-center gap-1 font-mono text-cyan-300/80">
                          <GitBranch className="h-3 w-3" />
                          main
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(c.updatedAt || c.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="max-w-md mx-auto text-center flex flex-col items-center p-8 rounded-2xl border border-white/[0.08] bg-[#0c1017]/80 shadow-2xl backdrop-blur-xl mt-8">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/20 via-cyan-500/20 to-purple-500/20 border border-white/[0.1] text-cyan-400 mb-4 shadow-[0_0_30px_rgba(6,182,212,0.2)]">
                    {isCollaborative ? <Users className="h-8 w-8" /> : <MessageSquare className="h-8 w-8" />}
                  </div>
                  <h3 className="text-base font-bold text-white tracking-tight mb-2">
                    {isCollaborative ? `Welcome to ${data.workspace.name}!` : "Your Personal AI Conversations"}
                  </h3>
                  <p className="text-xs text-ink-400 leading-relaxed max-w-sm mb-6">
                    {isCollaborative
                      ? "Create a new chat to start collaborating with your team on code, ideas, and architecture."
                      : "Start a fresh AI conversation to explore concepts, write code, or solve problems."}
                  </p>
                  <button
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:brightness-110 text-white text-xs font-semibold shadow-[0_0_20px_rgba(6,182,212,0.35)] transition-all cursor-pointer"
                    onClick={handleCreateChat}
                    disabled={createChat.isPending}
                  >
                    <Plus className="h-4 w-4" />
                    <span>{createChat.isPending ? "Creating..." : "New Chat"}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {isCollaborative && activeTab === "team" && (
          <div className="flex flex-1 overflow-hidden animate-fade-in">
            <TeamChatPanel workspaceId={workspaceId} />
            <div className="hidden lg:flex w-72 flex-col border-l border-white/[0.08] bg-[#0c1017]/90 backdrop-blur-xl shrink-0">
              <div className="flex items-center justify-between p-4 border-b border-white/[0.06]">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-white tracking-wide">
                    Team Members ({members?.length || (data?.workspace?.memberCount ?? 1)})
                  </span>
                </div>
                {canManage && (
                  <button
                    onClick={() => setShowInvite(true)}
                    className="text-ink-500 hover:text-white p-1 rounded transition-colors"
                    title="Member options"
                  >
                    <span className="text-sm tracking-widest leading-none font-bold">•••</span>
                  </button>
                )}
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                <ErrorBoundary fallbackTitle="Unable to load member list">
                  <MemberList workspaceId={workspaceId} canManage={canManage} myRole={data?.myRole} />
                </ErrorBoundary>
              </div>
            </div>
          </div>
        )}

        {isCollaborative && activeTab === "members" && (
          <div className="flex-1 overflow-y-auto p-6 bg-[#090d14]/60 animate-fade-in">
            <div className="max-w-3xl mx-auto">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-base font-semibold text-white">Workspace Members</h2>
                {canManage && (
                  <button
                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-all shadow-[0_0_15px_rgba(99,102,241,0.3)]"
                    onClick={() => setShowInvite(true)}
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Invite Members
                  </button>
                )}
              </div>
              <div className="rounded-2xl border border-white/[0.08] bg-[#0c1017]/80 p-5 backdrop-blur-xl">
                <ErrorBoundary fallbackTitle="Unable to load member list">
                  <MemberList workspaceId={workspaceId} canManage={canManage} myRole={data?.myRole} />
                </ErrorBoundary>
              </div>
            </div>
          </div>
        )}

        {activeTab === "library" && (
          <div className="flex-1 overflow-y-auto animate-fade-in">
            <LibraryPage />
          </div>
        )}

        {isCollaborative && activeTab === "settings" && canManage && (
          <div className="flex-1 overflow-y-auto bg-[#090d14]/60 animate-fade-in">
            <div className="max-w-3xl mx-auto py-6">
              <WorkspaceSettings workspaceId={workspaceId} canManage={canManage} isOwner={isOwner} />
            </div>
          </div>
        )}
      </div>

      {isCollaborative && canManage && (
        <ErrorBoundary fallbackTitle="Unable to load invitation modal">
          <InviteMemberModal
            open={showInvite}
            onClose={() => setShowInvite(false)}
            workspaceId={workspaceId}
            workspaceName={data?.workspace?.name}
          />
        </ErrorBoundary>
      )}
    </div>
  );
}
