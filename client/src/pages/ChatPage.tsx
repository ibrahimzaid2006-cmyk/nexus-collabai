import { useState, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { GitBranch, PanelRightClose, PanelRightOpen, Pin, Info, Wrench, Activity, Image as ImageIcon, Sparkles, Loader2 } from "lucide-react";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { MessageList } from "@/components/chat/MessageList";
import { PromptComposer } from "@/components/chat/PromptComposer";
import { TypingIndicator } from "@/components/chat/TypingIndicator";
import { ModelSelector } from "@/components/chat/ModelSelector";
import { BranchTree } from "@/components/branches/BranchTree";
import { CreateBranchDialog } from "@/components/branches/CreateBranchDialog";
import { ConversationHealthPanel } from "@/components/health/ConversationHealthPanel";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { GeneratedImageActions } from "@/components/image/GeneratedImageActions";
import { api } from "@/services/api";
import { useChat, useUpdateChat, useDeleteChat } from "@/hooks/useChats";
import { useMessages, useSendMessage, useTypingIndicator } from "@/hooks/useMessages";
import { useBranchTree } from "@/hooks/useBranches";
import { useAuthStore } from "@/store/authStore";
import { useUIStore } from "@/store/uiStore";
import { Message, MessageAttachment, Branch, BranchNode } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Tabs } from "@/components/ui/Tabs";

export function ChatPage() {
  const { workspaceId, chatId, branchId } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const { contextPanelOpen, toggleContextPanel, addNotification } = useUIStore();
  const [activeTab, setActiveTab] = useState("context");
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

  const { data: chat } = useChat(chatId);
  const { data: messages, isLoading, typingUserIds } = useMessages(chatId, branchId ?? null);
  const { data: branchTree } = useBranchTree(chatId);
  const sendMessage = useSendMessage(chatId as string, branchId ?? null);
  const updateChat = useUpdateChat(workspaceId as string);
  const deleteChat = useDeleteChat(workspaceId as string);
  const { notifyTyping } = useTypingIndicator(chatId);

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
    if (trimmed && trimmed !== chat?.title) {
      updateChat.mutate({ chatId: chatId as string, title: trimmed });
    }
    setShowRenameModal(false);
  };

  const handleTogglePinChat = () => {
    if (chat) {
      updateChat.mutate({ chatId: chatId as string, isPinned: !chat.isPinned });
    }
  };

  const handleDeleteChat = () => {
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = () => {
    deleteChat.mutate(chatId as string, {
      onSuccess: () => navigate(`/workspace/${workspaceId}`),
    });
    setShowDeleteModal(false);
  };

  if (!workspaceId || !chatId) return null;

  const selectedModel =
    chat?.model === "openai/gpt-oss-20b"
      ? "openai/gpt-oss-20b"
      : "gemini-3.6-flash";

  const handleSend = (content: string, attachments: MessageAttachment[]) => {
    sendMessage.mutate({ content, attachments, model: selectedModel });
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

  return (
    <div className="flex flex-1 overflow-hidden">
      <ChatSidebar workspaceId={workspaceId} basePath={`/workspace/${workspaceId}/chat`} />

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between border-b border-ink-800/70 bg-ink-950/20 px-5 py-3 backdrop-blur-xl">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate font-display text-base text-ink-100">{chat?.title}</h1>
            {branchId && (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-ink-500 text-xs">/</span>
                <span className="flex items-center gap-1 text-xs text-branch font-medium truncate max-w-[150px]">
                  <GitBranch className="h-3 w-3 shrink-0" />
                  <span className="truncate">{activeBranch?.name ?? "Branch"}</span>
                </span>
                <Badge variant="branch">branch</Badge>
              </div>
            )}
            <button
              className="btn-ghost !px-1.5"
              title={chat?.isPinned ? "Unpin chat" : "Pin chat"}
              onClick={() => updateChat.mutate({ chatId, isPinned: !chat?.isPinned })}
            >
              <Pin className={`h-3.5 w-3.5 ${chat?.isPinned ? "fill-signal-soft text-signal-soft" : ""}`} />
            </button>
            <button
              className="btn-ghost !px-1.5 text-ink-400 hover:text-branch"
              title="Branch from latest message"
              onClick={handleCreateBranch}
            >
              <GitBranch className="h-3.5 w-3.5" />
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
              { key: "health", label: "Health", icon: <Activity className="h-4 w-4" /> },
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
                  <button onClick={handleCreateBranch} className="btn-secondary w-full justify-start text-xs text-branch border-branch/30 hover:bg-branch/10">
                    <GitBranch className="h-3.5 w-3.5 mr-1.5" /> Fork / Create Branch
                  </button>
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
            {activeTab === "health" && (
              <ConversationHealthPanel chatId={chatId} branchId={branchId ?? null} />
            )}
            {activeTab === "branches" && (
              <BranchTree
                nodes={branchTree ?? []}
                basePath={`/workspace/${workspaceId}/chat/${chatId}`}
                onCreateBranch={handleCreateBranch}
              />
            )}
            {activeTab === "tools" && (
              <div className="space-y-4">
                <div className="panel p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-nebula-500/20 text-nebula-400">
                      <ImageIcon className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-medium text-ink-100">AI Image Generator</h3>
                  </div>
                  <p className="text-xs text-ink-400 mb-3">
                    Generate high-resolution visuals from text descriptions and save them to your library.
                  </p>
                  <button
                    onClick={() => {
                      setGeneratedImage(null);
                      setImageError(null);
                      setShowImageModal(true);
                    }}
                    className="btn-primary w-full text-xs py-2 flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Generate Image</span>
                  </button>
                </div>

                <div className="panel p-3">
                  <h3 className="text-sm font-medium text-ink-100 mb-2">AI Prompt Refiner</h3>
                  <p className="text-xs text-ink-400 leading-relaxed">
                    Make your prompts clearer and more effective before sending. Click the Sparkles icon directly in the prompt composer below to preview and apply AI refinements.
                  </p>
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
                  workspaceId={workspaceId || null}
                />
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
        confirmLabel="Delete"
        danger
        onCancel={() => setShowDeleteModal(false)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
