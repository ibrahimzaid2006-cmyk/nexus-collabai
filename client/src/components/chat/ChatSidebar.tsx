import { Link, useParams, useNavigate } from "react-router-dom";
import { FolderOpen, Pin, Plus, Search, SearchCode, MoreVertical, Edit2, Trash2, GitBranch, ChevronDown, ChevronRight, Lock, MessagesSquare, MessageSquare, Users, Folder, PanelLeftClose } from "lucide-react";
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

export function ChatSidebar({
  workspaceId,
  basePath,
  onSwitchToWorkspaces,
}: {
  workspaceId: string;
  basePath: string;
  onSwitchToWorkspaces?: () => void;
}) {
  const { sidebarOpen, addNotification } = useUIStore();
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
        onError: (err: any) => {
          addNotification(err?.message || "Failed to create chat", "error");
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
    <aside className="flex h-full w-64 flex-col border-r border-white/[0.06] bg-[#0c1017]/95 backdrop-blur-xl shrink-0 select-none">
      {/* Header & Controls matching Reference Screenshot */}
      <div className="p-3 border-b border-white/[0.06] space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-display font-semibold text-white tracking-tight">
            Chats
          </h2>
          <button
            className="flex items-center gap-1.5 py-1 px-2.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-purple-600 hover:brightness-110 shadow-[0_0_12px_rgba(99,102,241,0.4)] transition-all active:scale-[0.98]"
            onClick={handleCreateChat}
            disabled={createChat.isPending}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{createChat.isPending ? "Creating..." : "New Chat"}</span>
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-ink-500" />
          <input
            className="w-full rounded-lg bg-white/[0.03] border border-white/[0.08] focus:border-indigo-500/50 pl-8 pr-3 py-1.5 text-xs text-ink-100 placeholder:text-ink-500 focus:outline-none transition-colors"
            placeholder="Search chats..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex bg-[#080b11] border border-white/[0.08] p-1 rounded-xl">
          {(["all", "pinned", "recent"] as TabType[]).map((tab) => (
            <button
              key={tab}
              className={`flex-1 text-xs py-1 font-medium capitalize rounded-lg transition-all ${
                activeTab === tab
                  ? "bg-[#1e293b] text-white shadow-sm font-semibold"
                  : "text-ink-400 hover:text-ink-200"
              }`}
              onClick={() => setActiveTab(tab)}
            >
              {tab === "all" ? "All" : tab === "pinned" ? "Pinned" : "Recent"}
            </button>
          ))}
        </div>
      </div>

      {isCollaborative && (
        <div className="px-2.5 py-2 border-b border-white/[0.06]">
          <Link
            to={`/workspace/${workspaceId}?tab=team`}
            className="flex items-center justify-between rounded-lg bg-cyan-950/25 hover:bg-cyan-950/50 border border-cyan-500/20 px-3 py-2 text-xs font-medium text-cyan-300 transition-colors shadow-[0_0_10px_rgba(6,182,212,0.1)]"
          >
            <div className="flex items-center gap-2">
              <MessagesSquare className="h-4 w-4 text-cyan-400" />
              <span>Workspace Team Chat</span>
            </div>
            <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          </Link>
        </div>
      )}

      <div className="flex items-center gap-1 border-b border-white/[0.06] px-2.5 py-1.5">
        <Link
          to={`/workspace/${workspaceId}/search`}
          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs text-ink-400 hover:text-cyan-300 hover:bg-white/[0.04] transition-colors"
        >
          <SearchCode className="h-3.5 w-3.5" /> Search
        </Link>
        <Link
          to={`/workspace/${workspaceId}/library`}
          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs text-ink-400 hover:text-cyan-300 hover:bg-white/[0.04] transition-colors"
        >
          <FolderOpen className="h-3.5 w-3.5" /> Library
        </Link>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {isLoading ? (
          <div className="space-y-2 p-1">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-12 rounded-xl skeleton-shimmer" />
            ))}
          </div>
        ) : filteredChats.length === 0 ? (
          <div className="px-3 py-8 text-center flex flex-col items-center justify-center gap-2 animate-fade-in">
            <div className="h-8 w-8 rounded-xl bg-white/[0.04] flex items-center justify-center text-ink-500">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-200">
                {search ? "No matching chats" : "No conversations yet"}
              </p>
              <p className="text-[11px] text-ink-500 mt-0.5 max-w-[180px]">
                {search ? "Try a different search term" : "Start a new conversation thread to begin"}
              </p>
            </div>
            {!search && (
              <button
                onClick={handleCreateChat}
                disabled={createChat.isPending}
                className="mt-2 text-xs text-cyan-400 hover:text-cyan-300 hover:underline flex items-center gap-1 font-medium transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create chat</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-1 animate-fade-in">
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

      {/* Bottom Workspace Switch Card */}
      <div className="p-2.5 border-t border-white/[0.06] bg-[#090d14]/90">
        <button
          onClick={() => {
            if (onSwitchToWorkspaces) {
              onSwitchToWorkspaces();
            } else {
              navigate("/dashboard");
            }
          }}
          className="w-full group flex items-center justify-between p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] hover:border-cyan-500/30 transition-all text-left"
          title="Switch Workspace"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-cyan-500/20 to-indigo-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
              {isCollaborative ? <Users className="h-4 w-4" /> : <Folder className="h-4 w-4" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-ink-100 truncate group-hover:text-cyan-300 transition-colors">
                {wsData?.workspace.name || "Personal Space"}
              </div>
              <div className="text-[10px] text-ink-400 truncate flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block" />
                <span>{isCollaborative ? "Team Workspace" : "Personal Workspace"}</span>
              </div>
            </div>
          </div>
          <div className="p-1 rounded-md text-ink-400 group-hover:text-white transition-colors">
            <ChevronRight className="h-3.5 w-3.5" />
          </div>
        </button>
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
  const addNotification = useUIStore((s) => s.addNotification);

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
    if (!trimmed) {
      addNotification("Conversation title cannot be empty", "error");
      return;
    }
    if (trimmed !== chat.title) {
      updateChat.mutate(
        { chatId: chat._id, title: trimmed },
        {
          onSuccess: () => setShowRenameModal(false),
          onError: (err: any) =>
            addNotification(err?.message || "Failed to rename conversation", "error"),
        }
      );
      return;
    }
    setShowRenameModal(false);
  };

  const handleTogglePin = () => {
    updateChat.mutate(
      { chatId: chat._id, isPinned: !chat.isPinned },
      {
        onError: (err: any) =>
          addNotification(err?.message || "Failed to update pin status", "error"),
      }
    );
  };

  const handleDelete = () => {
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = () => {
    deleteChat.mutate(chat._id, {
      onSuccess: () => {
        setShowDeleteConfirm(false);
        if (isChatActive) {
          navigate(basePath.replace(/\/chat$/, ""));
        }
      },
      onError: (err: any) => {
        setShowDeleteConfirm(false);
        addNotification(err?.message || "Failed to delete conversation", "error");
      },
    });
  };

  const handleDeleteBranch = (branch: Branch, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setBranchToDelete(branch);
  };

  const handleConfirmDeleteBranch = () => {
    if (!branchToDelete) return;
    const branchId = branchToDelete._id;
    const branchName = branchToDelete.name;
    deleteBranch.mutate(branchId, {
      onSuccess: () => {
        setBranchToDelete(null);
        addNotification(`Branch "${branchName}" deleted`, "info");
        if (activeBranchId === branchId) {
          navigate(`${basePath}/${chat._id}`);
        }
      },
      onError: (err: any) => {
        setBranchToDelete(null);
        addNotification(err?.message || "Failed to delete branch", "error");
      },
    });
  };

  return (
    <div className="flex flex-col">
      <div
        className={`group relative flex items-center justify-between rounded-xl px-3 py-2.5 text-xs transition-all ${
          isMainActive
            ? "bg-[#0f1422] text-white font-medium border border-cyan-400/80 shadow-[0_0_15px_rgba(6,182,212,0.25)] ring-1 ring-cyan-400/30"
            : hasActiveChildBranch
            ? "bg-white/[0.05] text-ink-100 border border-white/[0.06]"
            : "text-ink-300 hover:bg-white/[0.04] hover:text-white border border-transparent"
        }`}
      >
        <Link
          to={`${basePath}/${chat._id}`}
          className="flex flex-1 flex-col overflow-hidden min-w-0 pr-1"
        >
          <div className="flex items-center gap-2 truncate">
            {chat.isPinned && <Pin className="h-3 w-3 shrink-0 text-cyan-400" />}
            <span className="truncate font-semibold text-white">{chat.title}</span>
          </div>
          <div className="flex items-center gap-1.5 mt-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-950/40 border border-cyan-500/30 text-cyan-300 text-[10px] font-mono font-medium">
              <GitBranch className="h-2.5 w-2.5 text-cyan-400" />
              <span>main</span>
            </span>
            {branches.length > 0 && (
              <span className="text-[10px] text-ink-500 font-mono">({branches.length} {branches.length === 1 ? "branch" : "branches"})</span>
            )}
          </div>
        </Link>

        <div className="flex items-center gap-1 shrink-0 ml-1">
          {branches.length > 0 && (
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsExpanded((prev) => !prev);
              }}
              className="p-0.5 text-ink-400 hover:text-cyan-300 rounded transition"
              title={isExpanded ? "Collapse branches" : "Expand branches"}
            >
              {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          )}

          <span className="text-[10px] text-ink-500 group-hover:hidden">
            {getRelativeTime(chat.updatedAt || chat.createdAt || new Date().toISOString())}
          </span>

          <div className="hidden group-hover:flex" onClick={(e) => e.preventDefault()}>
            <Dropdown
              trigger={
                <button className="p-0.5 text-ink-400 hover:text-white rounded hover:bg-white/[0.06] transition">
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
        <div className="ml-3 pl-2 border-l border-cyan-500/20 my-0.5 flex flex-col gap-0.5">
          {branches.map(({ branch, depth }) => {
            const isBranchActive = isChatActive && activeBranchId === branch._id;
            return (
              <div
                key={branch._id}
                className={`group/branch relative flex items-center justify-between rounded-md py-1 px-2 text-xs transition ${
                  isBranchActive
                    ? "bg-cyan-500/20 text-cyan-200 font-medium border-l-2 border-cyan-400"
                    : "text-ink-400 hover:text-ink-200 hover:bg-white/[0.03]"
                }`}
                style={{ paddingLeft: `${Math.max(8, depth * 8 + 8)}px` }}
              >
                <Link
                  to={`${basePath}/${chat._id}/branch/${branch._id}`}
                  className="flex flex-1 items-center gap-1.5 overflow-hidden truncate transition"
                  title={branch.description || branch.name}
                >
                  <GitBranch className={`h-3 w-3 shrink-0 ${isBranchActive ? "text-cyan-400" : "text-ink-500"}`} />
                  <span className="truncate">{branch.name}</span>
                  {branch.visibility === "private" && (
                    <span title="Private branch"><Lock className="h-2.5 w-2.5 text-ink-500 shrink-0" /></span>
                  )}
                </Link>

                <div className="flex items-center gap-1 shrink-0 ml-1">
                  {isBranchActive && (
                    <span className="text-[9px] font-semibold text-cyan-300 bg-cyan-500/20 px-1 py-0.2 rounded border border-cyan-500/40">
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
        confirmLabel={deleteChat.isPending ? "Deleting..." : "Delete"}
        danger
        confirmDisabled={deleteChat.isPending}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleConfirmDelete}
      />

      {/* Delete Branch Confirmation */}
      <ConfirmDialog
        open={Boolean(branchToDelete)}
        title="Delete Branch"
        message={`Are you sure you want to delete branch "${branchToDelete?.name}"? All descendant sub-branches and messages will be removed.`}
        confirmLabel={deleteBranch.isPending ? "Deleting..." : "Delete Branch"}
        danger
        confirmDisabled={deleteBranch.isPending}
        onCancel={() => setBranchToDelete(null)}
        onConfirm={handleConfirmDeleteBranch}
      />
    </div>
  );
}

