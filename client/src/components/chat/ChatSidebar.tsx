import { Link, useParams, useNavigate } from "react-router-dom";
import { FolderOpen, Pin, Plus, Search, SearchCode, MoreVertical, Edit2, Trash2, GitBranch, ChevronDown, ChevronRight, Lock, MessagesSquare } from "lucide-react";
import { useMemo, useState, useEffect } from "react";
import { useChats, useCreateChat, useUpdateChat, useDeleteChat } from "@/hooks/useChats";
import { useWorkspace } from "@/hooks/useWorkspaces";
import { useBranchTree, useDeleteBranch } from "@/hooks/useBranches";
import { Branch, BranchNode } from "@/types";
import { Spinner } from "@/components/ui/Spinner";
import { Dropdown } from "@/components/ui/Dropdown";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useUIStore } from "@/store/uiStore";

function getRelativeTime(dateString: string) {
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
  const diffInWeeks = Math.floor(diffInDays / 7);
  if (diffInWeeks < 4) return `${diffInWeeks}w ago`;
  const diffInMonths = Math.floor(diffInDays / 30);
  if (diffInMonths < 12) return `${diffInMonths}mo ago`;
  return `${Math.floor(diffInDays / 365)}y ago`;
}

type TabType = "all" | "pinned" | "recent";

export function ChatSidebar({ workspaceId, basePath }: { workspaceId: string; basePath: string }) {
  const { sidebarOpen } = useUIStore();
  const { chatId: activeChatId, branchId: activeBranchId } = useParams();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeTab, setActiveTab] = useState<TabType>("all");
  
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: wsData } = useWorkspace(workspaceId);
  const isCollaborative = wsData?.workspace.type === "collaborative";

  const { data: chats, isLoading } = useChats(workspaceId, debouncedSearch);
  const createChat = useCreateChat();

  const handleCreateChat = () => {
    createChat.mutate(
      { workspaceId, title: "New chat" },
      {
        onSuccess: (newChat) => {
          navigate(`${basePath}/${newChat._id}`);
        },
      }
    );
  };

  const filteredChats = useMemo(() => {
    const all = chats ?? [];
    if (activeTab === "pinned") return all.filter((c) => c.isPinned);
    if (activeTab === "recent") return all.filter((c) => !c.isPinned);
    return all;
  }, [chats, activeTab]);

  if (!sidebarOpen) return null;

  return (
    <aside className="flex h-full w-72 flex-col border-r border-ink-700/70 bg-ink-900/60 backdrop-blur-xl">
      <div className="p-3 border-b border-ink-700/70">
        <button
          className="btn-primary w-full flex items-center justify-center gap-2 mb-3"
          onClick={handleCreateChat}
          disabled={createChat.isPending}
        >
          <Plus className="h-4 w-4" /> {createChat.isPending ? "Creating..." : "New Chat"}
        </button>

        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-ink-500" />
          <input
            className="input pl-8 w-full"
            placeholder="Search chats..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex bg-ink-950 p-1 rounded-lg">
          {(["all", "pinned", "recent"] as TabType[]).map((tab) => (
            <button
              key={tab}
              className={`flex-1 text-xs py-1.5 capitalize rounded-md transition ${
                activeTab === tab ? "bg-ink-800 text-ink-100" : "text-ink-400 hover:text-ink-200"
              }`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {isCollaborative && (
        <div className="px-2 py-1.5 border-b border-ink-700/70">
          <Link
            to={`/workspace/${workspaceId}?tab=team`}
            className="flex items-center justify-between rounded-lg bg-signal-500/10 hover:bg-signal-500/20 border border-signal-500/20 px-3 py-2 text-xs font-medium text-signal-300 transition-colors"
          >
            <div className="flex items-center gap-2">
              <MessagesSquare className="h-4 w-4 text-signal-400" />
              <span>Workspace Team Chat</span>
            </div>
            <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          </Link>
        </div>
      )}

      <div className="flex items-center gap-1 border-b border-ink-700/70 px-2 py-1.5">
        <Link to={`/workspace/${workspaceId}/search`} className="btn-ghost flex-1 !justify-start gap-2 !px-2 text-xs">
          <SearchCode className="h-3.5 w-3.5" /> Search chat
        </Link>
        <Link to={`/workspace/${workspaceId}/library`} className="btn-ghost flex-1 !justify-start gap-2 !px-2 text-xs">
          <FolderOpen className="h-3.5 w-3.5" /> Library
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Spinner />
          </div>
        ) : filteredChats.length === 0 ? (
          <p className="px-2 py-4 text-sm text-ink-500 text-center">No chats found.</p>
        ) : (
          <div className="flex flex-col gap-1">
            {filteredChats.map((chat) => (
              <ChatListItem 
                key={chat._id} 
                chat={chat} 
                basePath={basePath} 
                activeChatId={activeChatId}
                activeBranchId={activeBranchId} 
                workspaceId={workspaceId}
              />
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}

function ChatListItem({
  chat,
  basePath,
  activeChatId,
  activeBranchId,
  workspaceId,
}: {
  chat: any;
  basePath: string;
  activeChatId?: string;
  activeBranchId?: string;
  workspaceId: string;
}) {
  const isChatActive = chat._id === activeChatId;
  const isMainActive = isChatActive && !activeBranchId;
  const hasActiveChildBranch = isChatActive && Boolean(activeBranchId);

  const { data: branchTree } = useBranchTree(chat._id);
  const updateChat = useUpdateChat(workspaceId);
  const deleteChat = useDeleteChat(workspaceId);
  const deleteBranch = useDeleteBranch(chat._id);
  const navigate = useNavigate();

  const branches = useMemo(() => {
    function flatten(nodes: BranchNode[] = [], depth = 0): { branch: Branch; depth: number }[] {
      const res: { branch: Branch; depth: number }[] = [];
      for (const n of nodes) {
        res.push({ branch: n.branch, depth });
        if (n.children?.length) {
          res.push(...flatten(n.children, depth + 1));
        }
      }
      return res;
    }
    return flatten(branchTree);
  }, [branchTree]);

  const [isExpanded, setIsExpanded] = useState(true);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameTitle, setRenameTitle] = useState(chat.title);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [branchToDelete, setBranchToDelete] = useState<Branch | null>(null);

  // Auto-expand if a branch under this chat is active
  useEffect(() => {
    if (hasActiveChildBranch) {
      setIsExpanded(true);
    }
  }, [hasActiveChildBranch]);

  const handleRename = () => {
    setRenameTitle(chat.title);
    setShowRenameModal(true);
  };

  const handleConfirmRename = () => {
    const trimmed = renameTitle.trim();
    if (trimmed && trimmed !== chat.title) {
      updateChat.mutate({ chatId: chat._id, title: trimmed });
    }
    setShowRenameModal(false);
  };

  const handleTogglePin = () => {
    updateChat.mutate({ chatId: chat._id, isPinned: !chat.isPinned });
  };

  const handleDelete = () => {
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = () => {
    deleteChat.mutate(chat._id, {
      onSuccess: () => {
        if (isChatActive) {
          navigate(basePath.replace(/\/chat$/, ""));
        }
      },
    });
    setShowDeleteConfirm(false);
  };

  const handleDeleteBranch = (branch: Branch, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setBranchToDelete(branch);
  };

  const handleConfirmDeleteBranch = () => {
    if (!branchToDelete) return;
    const branchId = branchToDelete._id;
    deleteBranch.mutate(branchId, {
      onSuccess: () => {
        if (activeBranchId === branchId) {
          navigate(`${basePath}/${chat._id}`);
        }
      },
    });
    setBranchToDelete(null);
  };

  return (
    <div className="flex flex-col">
      <div
        className={`group relative flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition ${
          isMainActive
            ? "bg-signal-dim text-signal-soft"
            : hasActiveChildBranch
            ? "bg-ink-800/80 text-ink-200"
            : "text-ink-300 hover:bg-ink-800 hover:text-ink-100"
        }`}
      >
        <Link
          to={`${basePath}/${chat._id}`}
          className="flex flex-1 items-center gap-2 overflow-hidden min-w-0"
        >
          {chat.isPinned && <Pin className="h-3 w-3 shrink-0 text-signal-soft" />}
          <span className="truncate font-medium">{chat.title}</span>
          {branches.length > 0 && (
            <span
              className="flex items-center gap-0.5 text-[10px] font-medium text-branch bg-branch/15 border border-branch/30 px-1 py-0.5 rounded shrink-0"
              title={`${branches.length} ${branches.length === 1 ? "branch" : "branches"}`}
            >
              <GitBranch className="h-2.5 w-2.5" />
              {branches.length}
            </span>
          )}
        </Link>

        <div className="flex items-center gap-1 shrink-0 ml-1">
          {branches.length > 0 && (
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsExpanded((prev) => !prev);
              }}
              className="p-0.5 text-ink-400 hover:text-ink-200 rounded transition"
              title={isExpanded ? "Collapse branches" : "Expand branches"}
            >
              {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          )}

          <span className="text-[10px] text-ink-500 group-hover:hidden">
            {getRelativeTime(chat.createdAt || chat.updatedAt || new Date().toISOString())}
          </span>

          <div className="hidden group-hover:flex" onClick={(e) => e.preventDefault()}>
            <Dropdown
              trigger={
                <button className="p-0.5 text-ink-400 hover:text-ink-100 rounded hover:bg-ink-700 transition">
                  <MoreVertical className="h-3.5 w-3.5" />
                </button>
              }
              items={[
                {
                  label: "Rename",
                  icon: <Edit2 className="h-4 w-4" />,
                  onClick: handleRename,
                },
                {
                  label: chat.isPinned ? "Unpin" : "Pin",
                  icon: <Pin className="h-4 w-4" />,
                  onClick: handleTogglePin,
                },
                {
                  label: "Delete",
                  icon: <Trash2 className="h-4 w-4" />,
                  onClick: handleDelete,
                  danger: true,
                },
              ]}
            />
          </div>
        </div>
      </div>

      {/* Nested Branches List */}
      {isExpanded && branches.length > 0 && (
        <div className="ml-3 pl-2 border-l-2 border-ink-800/80 my-0.5 flex flex-col gap-0.5">
          {branches.map(({ branch, depth }) => {
            const isBranchActive = isChatActive && activeBranchId === branch._id;
            return (
              <div
                key={branch._id}
                className={`group/branch relative flex items-center justify-between rounded-md py-1.5 px-2 text-xs transition ${
                  isBranchActive
                    ? "bg-branch/20 text-branch-200 font-medium"
                    : "text-ink-400 hover:text-ink-200 hover:bg-ink-800/60"
                }`}
                style={{ paddingLeft: `${Math.max(8, depth * 10 + 8)}px` }}
              >
                <Link
                  to={`${basePath}/${chat._id}/branch/${branch._id}`}
                  className="flex flex-1 items-center gap-1.5 overflow-hidden truncate transition"
                >
                  <GitBranch className={`h-3 w-3 shrink-0 ${isBranchActive ? "text-branch" : "text-ink-500"}`} />
                  <span className="truncate">{branch.name}</span>
                  {branch.visibility === "private" && (
                    <span title="Private branch"><Lock className="h-2.5 w-2.5 text-ink-500 shrink-0" /></span>
                  )}
                </Link>

                <div className="flex items-center gap-1 shrink-0 ml-1">
                  {isBranchActive && (
                    <span className="text-[9px] font-semibold text-branch bg-branch/20 px-1 py-0.2 rounded border border-branch/30">
                      active
                    </span>
                  )}
                  <button
                    onClick={(e) => handleDeleteBranch(branch, e)}
                    className="opacity-0 group-hover/branch:opacity-100 p-0.5 hover:text-red-400 text-ink-500 rounded transition"
                    title="Delete branch"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
              disabled={!renameTitle.trim() || renameTitle.trim() === chat.title}
            >
              Save Title
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Chat Confirmation */}
      <ConfirmDialog
        open={showDeleteConfirm}
        title="Delete Conversation"
        message="Are you sure you want to permanently delete this conversation? All messages and branches in this chat will be lost."
        confirmLabel="Delete"
        danger
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleConfirmDelete}
      />

      {/* Delete Branch Confirmation */}
      <ConfirmDialog
        open={Boolean(branchToDelete)}
        title="Delete Branch"
        message={`Are you sure you want to delete branch "${branchToDelete?.name}"? All descendant sub-branches and messages will be removed.`}
        confirmLabel="Delete Branch"
        danger
        onCancel={() => setBranchToDelete(null)}
        onConfirm={handleConfirmDeleteBranch}
      />
    </div>
  );
}

