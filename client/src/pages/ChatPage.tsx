import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { GitBranch, PanelRightClose, PanelRightOpen, Pin, Info, Wrench } from "lucide-react";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { MessageList } from "@/components/chat/MessageList";
import { PromptComposer } from "@/components/chat/PromptComposer";
import { TypingIndicator } from "@/components/chat/TypingIndicator";
import { ModelSelector } from "@/components/chat/ModelSelector";
import { BranchTree } from "@/components/branches/BranchTree";
import { CreateBranchDialog } from "@/components/branches/CreateBranchDialog";
import { useChat, useUpdateChat, useDeleteChat } from "@/hooks/useChats";
import { useMessages, useSendMessage, useTypingIndicator } from "@/hooks/useMessages";
import { useBranchTree } from "@/hooks/useBranches";
import { useAuthStore } from "@/store/authStore";
import { useUIStore } from "@/store/uiStore";
import { Message, MessageAttachment } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Tabs } from "@/components/ui/Tabs";

export function ChatPage() {
  const { workspaceId, chatId, branchId } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const { contextPanelOpen, toggleContextPanel } = useUIStore();
  const [activeTab, setActiveTab] = useState("context");
  const [forkMessage, setForkMessage] = useState<Message | null>(null);

  const { data: chat } = useChat(chatId);
  const { data: messages, isLoading, typingUserIds } = useMessages(chatId, branchId ?? null);
  const { data: branchTree } = useBranchTree(chatId);
  const sendMessage = useSendMessage(chatId as string, branchId ?? null);
  const updateChat = useUpdateChat(workspaceId as string);
  const deleteChat = useDeleteChat(workspaceId as string);
  const { notifyTyping } = useTypingIndicator(chatId);

  const handleRenameChat = () => {
    const newTitle = window.prompt("New chat name:", chat?.title);
    if (newTitle && newTitle !== chat?.title) {
      updateChat.mutate({ chatId: chatId as string, title: newTitle });
    }
  };

  const handleTogglePinChat = () => {
    if (chat) {
      updateChat.mutate({ chatId: chatId as string, isPinned: !chat.isPinned });
    }
  };

  const handleDeleteChat = () => {
    if (window.confirm("Are you sure you want to delete this chat?")) {
      deleteChat.mutate(chatId as string, {
        onSuccess: () => navigate(`/workspace/${workspaceId}`),
      });
    }
  };

  if (!workspaceId || !chatId) return null;

  const selectedModel =
    chat?.model === "openai/gpt-oss-20b"
      ? "openai/gpt-oss-20b"
      : "gemini-3.6-flash";

  const handleSend = (content: string, attachments: MessageAttachment[]) => {
    sendMessage.mutate({ content, attachments, model: selectedModel });
  };

  return (
    <div className="flex flex-1 overflow-hidden">
      <ChatSidebar workspaceId={workspaceId} basePath={`/workspace/${workspaceId}/chat`} />

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between border-b border-ink-800/70 bg-ink-950/20 px-5 py-3 backdrop-blur-xl">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate font-display text-base text-ink-100">{chat?.title}</h1>
            {branchId && <Badge variant="branch">on a branch</Badge>}
            <button
              className="btn-ghost !px-1.5"
              title={chat?.isPinned ? "Unpin chat" : "Pin chat"}
              onClick={() => updateChat.mutate({ chatId, isPinned: !chat?.isPinned })}
            >
              <Pin className={`h-3.5 w-3.5 ${chat?.isPinned ? "fill-signal-soft text-signal-soft" : ""}`} />
            </button>
          </div>
          <div className="flex items-center gap-2">
            {chat && <ModelSelector value={selectedModel} onChange={(model) => updateChat.mutate({ chatId, model })} />}
            <button className="btn-ghost !px-2" onClick={toggleContextPanel} title="Toggle context panel">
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
        <PromptComposer onSend={handleSend} onType={notifyTyping} sending={sendMessage.isPending} />
      </div>

      {contextPanelOpen && (
        <aside className="w-80 shrink-0 flex flex-col overflow-hidden border-l border-ink-800/70 bg-ink-950/20 backdrop-blur-xl">
          <Tabs
            className="px-2"
            active={activeTab}
            onChange={setActiveTab}
            tabs={[
              { key: "context", label: "Context", icon: <Info className="h-4 w-4" /> },
              { key: "branches", label: "Branches", icon: <GitBranch className="h-4 w-4" /> },
              { key: "tools", label: "Tools", icon: <Wrench className="h-4 w-4" /> },
            ]}
          />
          <div className="flex-1 overflow-y-auto p-4">
            {activeTab === "context" && (
              <div className="space-y-4">
                <div className="panel p-3">
                  <h3 className="text-sm font-medium text-ink-100 mb-2">Chat Context</h3>
                  <p className="text-xs text-ink-400">Created by {chat?.createdBy}</p>
                  <p className="text-xs text-ink-400">Model: {chat?.model}</p>
                </div>
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase text-ink-500">Quick Actions</h4>
                  <button onClick={handleRenameChat} className="btn-secondary w-full justify-start text-xs">
                    Rename Chat
                  </button>
                  <button onClick={handleTogglePinChat} className="btn-secondary w-full justify-start text-xs">
                    {chat?.isPinned ? "Unpin Chat" : "Pin Chat"}
                  </button>
                  <button
                    onClick={handleDeleteChat}
                    className="btn-secondary w-full justify-start text-xs text-red-400 hover:border-red-400/50 hover:bg-red-400/10"
                  >
                    Delete Chat
                  </button>
                </div>
              </div>
            )}
            {activeTab === "branches" && (
              <BranchTree nodes={branchTree ?? []} basePath={`/workspace/${workspaceId}/chat/${chatId}`} />
            )}
            {activeTab === "tools" && (
              <div className="space-y-4">
                <div className="panel p-3">
                  <h3 className="text-sm font-medium text-ink-100 mb-2">AI Prompt Refiner</h3>
                  <p className="text-xs text-ink-400 mb-3">Make your prompts clearer and more effective before sending.</p>
                  <button className="btn-primary w-full text-xs py-1.5">Enable Auto-Refine</button>
                </div>
              </div>
            )}
          </div>
        </aside>
      )}

      <CreateBranchDialog
        open={Boolean(forkMessage)}
        onClose={() => setForkMessage(null)}
        chatId={chatId}
        forkMessage={forkMessage}
        onCreated={(newBranchId) => navigate(`/workspace/${workspaceId}/chat/${chatId}/branch/${newBranchId}`)}
      />
    </div>
  );
}
