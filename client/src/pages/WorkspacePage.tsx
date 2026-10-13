import { useState, useEffect } from "react";
import { useNavigate, useParams, useSearchParams, useLocation } from "react-router-dom";
import { MessageSquare, MessagesSquare, UserPlus, Users, Settings, Plus } from "lucide-react";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { MemberList } from "@/components/collaboration/MemberList";
import { InviteMemberModal } from "@/components/collaboration/InviteMemberModal";
import { useWorkspace } from "@/hooks/useWorkspaces";
import { useCreateChat } from "@/hooks/useChats";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { Tabs } from "@/components/ui/Tabs";
import { WorkspaceSettings } from "@/components/workspace/WorkspaceSettings";
import { TeamChatPanel } from "@/components/team/TeamChatPanel";

export function WorkspacePage() {
  const { workspaceId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { data, isLoading } = useWorkspace(workspaceId);
  const createChat = useCreateChat();
  const [showInvite, setShowInvite] = useState(false);
  
  const isTeamPath = location.pathname.endsWith("/team-chat") || location.pathname.endsWith("/team");
  const queryTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(isTeamPath ? "team" : queryTab || "chats");

  useEffect(() => {
    if (queryTab && queryTab !== activeTab) {
      setActiveTab(queryTab);
    }
  }, [queryTab]);

  const isCollaborative = data?.workspace?.type === "collaborative";
  const canManage = Boolean(isCollaborative && (data?.myRole === "owner" || data?.myRole === "admin"));
  const isOwner = Boolean(isCollaborative && data?.myRole === "owner");

  useEffect(() => {
    if (data && !isCollaborative && activeTab !== "chats") {
      setActiveTab("chats");
    }
  }, [data, isCollaborative, activeTab]);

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
  ];
  if (isCollaborative) {
    tabs.push({ key: "team", label: "Team Chat", icon: <MessagesSquare className="h-4 w-4" /> });
    tabs.push({ key: "members", label: "Members", icon: <Users className="h-4 w-4" /> });
    if (canManage) {
      tabs.push({ key: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> });
    }
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <header className="flex items-center justify-between border-b border-ink-800/70 bg-ink-950/20 px-6 py-3 backdrop-blur-xl">
        <div>
          <h1 className="font-display text-base text-ink-100">
            {isCollaborative ? data.workspace.name : "Personal Chat"}
          </h1>
          <p className="text-xs capitalize text-ink-500">
            {isCollaborative ? `${data.workspace.type} workspace` : "Private AI conversations"}
          </p>
        </div>
        {isCollaborative && (
          <div className="flex items-center gap-2">
            <button className="btn-secondary !py-1.5 text-xs" onClick={() => setShowInvite(true)}>
              <UserPlus className="h-3.5 w-3.5" /> Invite
            </button>
          </div>
        )}
      </header>

      {isCollaborative ? (
        <div className="border-b border-ink-800/70 bg-ink-950/30 px-6">
          <Tabs tabs={tabs} active={activeTab} onChange={handleTabChange} />
        </div>
      ) : (
        <div className="border-b border-ink-800/70 bg-ink-950/30 px-6 flex items-center">
          <div className="flex items-center gap-2 border-b-2 border-signal px-3 py-2.5 text-sm font-medium text-signal">
            <MessageSquare className="h-4 w-4" />
            <span>Chats</span>
          </div>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        {activeTab === "chats" && (
          <div className="flex flex-1 overflow-hidden">
            <ChatSidebar workspaceId={workspaceId} basePath={`/workspace/${workspaceId}/chat`} />
            <div className="flex flex-1 items-center justify-center p-6 bg-ink-950/10">
              <EmptyState
                icon={<MessageSquare className="h-6 w-6" />}
                title={isCollaborative ? "Pick a chat, or start one" : "Your Personal AI Conversations"}
                description={
                  isCollaborative
                    ? "Choose an existing conversation from the left, or create a new one to get going."
                    : "Select a private chat from the sidebar or start a fresh one."
                }
                action={
                  <button className="btn-primary mt-4" onClick={handleCreateChat} disabled={createChat.isPending}>
                    <Plus className="h-4 w-4 mr-2 inline" /> {createChat.isPending ? "Creating..." : "New Chat"}
                  </button>
                }
              />
            </div>
          </div>
        )}

        {isCollaborative && activeTab === "team" && (
          <TeamChatPanel workspaceId={workspaceId} />
        )}

        {isCollaborative && activeTab === "members" && (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-3xl mx-auto">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-medium text-ink-100">Workspace Members</h2>
                {canManage && (
                  <button className="btn-primary" onClick={() => setShowInvite(true)}>
                    <UserPlus className="h-4 w-4 mr-2 inline" /> Invite Members
                  </button>
                )}
              </div>
              <div className="panel p-4">
                <MemberList workspaceId={workspaceId} canManage={canManage} />
              </div>
            </div>
          </div>
        )}

        {isCollaborative && activeTab === "settings" && canManage && (
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-3xl mx-auto py-6">
              <WorkspaceSettings workspaceId={workspaceId} canManage={canManage} isOwner={isOwner} />
            </div>
          </div>
        )}
      </div>

      {isCollaborative && (
        <InviteMemberModal open={showInvite} onClose={() => setShowInvite(false)} workspaceId={workspaceId} />
      )}
    </div>
  );
}
