import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { MessageSquare, UserPlus, Users, Settings, Plus } from "lucide-react";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { MemberList } from "@/components/collaboration/MemberList";
import { InviteMemberModal } from "@/components/collaboration/InviteMemberModal";
import { useWorkspace } from "@/hooks/useWorkspaces";
import { useCreateChat } from "@/hooks/useChats";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { Tabs } from "@/components/ui/Tabs";
import { WorkspaceSettings } from "@/components/workspace/WorkspaceSettings";

export function WorkspacePage() {
  const { workspaceId } = useParams();
  const navigate = useNavigate();
  const { data, isLoading } = useWorkspace(workspaceId);
  const createChat = useCreateChat();
  const [showInvite, setShowInvite] = useState(false);
  const [activeTab, setActiveTab] = useState("chats");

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

  const isCollaborative = data?.workspace.type === "collaborative";
  const canManage = data?.myRole === "owner" || data?.myRole === "admin";
  const isOwner = data?.myRole === "owner";

  const tabs = [
    { key: "chats", label: "Chats", icon: <MessageSquare className="h-4 w-4" /> },
  ];
  if (isCollaborative) {
    tabs.push({ key: "members", label: "Members", icon: <Users className="h-4 w-4" /> });
  }
  if (canManage) {
    tabs.push({ key: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> });
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <header className="flex items-center justify-between border-b border-ink-800/70 bg-ink-950/20 px-6 py-3 backdrop-blur-xl">
        <div>
          <h1 className="font-display text-base text-ink-100">{data?.workspace.name}</h1>
          <p className="text-xs capitalize text-ink-500">{data?.workspace.type} workspace</p>
        </div>
        {isCollaborative && (
          <div className="flex items-center gap-2">
            <button className="btn-secondary !py-1.5 text-xs" onClick={() => setShowInvite(true)}>
              <UserPlus className="h-3.5 w-3.5" /> Invite
            </button>
          </div>
        )}
      </header>

      <div className="border-b border-ink-800/70 bg-ink-950/30 px-6">
        <Tabs tabs={tabs} active={activeTab} onChange={setActiveTab} />
      </div>

      <div className="flex flex-1 overflow-hidden">
        {activeTab === "chats" && (
          <div className="flex flex-1 overflow-hidden">
            <ChatSidebar workspaceId={workspaceId} basePath={`/workspace/${workspaceId}/chat`} />
            <div className="flex flex-1 items-center justify-center p-6 bg-ink-950/10">
              <EmptyState
                icon={<MessageSquare className="h-6 w-6" />}
                title="Pick a chat, or start one"
                description="Choose an existing conversation from the left, or create a new one to get going."
                action={
                  <button className="btn-primary mt-4" onClick={handleCreateChat} disabled={createChat.isPending}>
                    <Plus className="h-4 w-4 mr-2 inline" /> {createChat.isPending ? "Creating..." : "New Chat"}
                  </button>
                }
              />
            </div>
          </div>
        )}

        {activeTab === "members" && isCollaborative && (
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

        {activeTab === "settings" && canManage && (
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
