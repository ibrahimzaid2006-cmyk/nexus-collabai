import { useState } from "react";
import { GitBranch, GitCommit, Lock, Users, Plus, CheckCircle2, Trash2 } from "lucide-react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { BranchNode } from "@/types";
import { useDeleteBranch } from "@/hooks/useBranches";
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
  return `${Math.floor(diffInDays / 7)}w ago`;
}

export function BranchTree({
  nodes,
  basePath,
  onCreateBranch,
}: {
  nodes: BranchNode[];
  basePath: string;
  onCreateBranch?: () => void;
}) {
  const { branchId: activeBranchId, chatId } = useParams();
  const isMainActive = !activeBranchId;

  return (
    <div className="flex flex-col p-3 w-full h-full bg-[#0a0d14]/70 overflow-y-auto select-none">
      {/* Visual Header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <div className="flex h-5 w-5 items-center justify-center rounded bg-cyan-500/20 text-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.4)]">
            <GitBranch className="h-3 w-3" />
          </div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-200">
            Visual Branch Tree
          </h2>
        </div>
        {onCreateBranch && (
          <button
            onClick={onCreateBranch}
            className="flex items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-950/40 px-2 py-0.5 text-[11px] font-medium text-cyan-300 hover:border-cyan-400 hover:bg-cyan-900/40 transition shadow-[0_0_8px_rgba(6,182,212,0.2)]"
            title="Create new branch"
          >
            <Plus className="h-3 w-3" /> New Branch
          </button>
        )}
      </div>

      {/* Futuristic Graph Node Layout */}
      <div className="relative flex flex-col gap-2.5 p-2 rounded-xl border border-white/[0.06] bg-[#07090e]/80">
        {/* Main Branch Node */}
        <Link
          to={basePath}
          className={`group flex items-center justify-between px-3 py-2 rounded-lg transition-all duration-200 border outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
            isMainActive
              ? "border-cyan-400 bg-cyan-950/50 text-cyan-200 shadow-[0_0_15px_rgba(6,182,212,0.35)] ring-1 ring-cyan-400/50 font-medium"
              : "border-white/[0.08] bg-[#0c1017] text-ink-300 hover:border-cyan-500/40 hover:text-white hover:-translate-y-0.5"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`p-1 rounded-md ${
                isMainActive ? "bg-cyan-500/30 text-cyan-300" : "bg-white/[0.05] text-ink-400"
              }`}
            >
              <GitCommit className="h-3.5 w-3.5" />
            </div>
            <div>
              <span className="font-mono text-xs font-medium tracking-tight">main</span>
              <p className="text-[10px] text-ink-500">Root thread</p>
            </div>
          </div>
          {isMainActive && (
            <span className="flex items-center gap-1 text-[10px] font-mono text-cyan-300 bg-cyan-900/60 px-1.5 py-0.5 rounded border border-cyan-500/40">
              <CheckCircle2 className="h-3 w-3" /> active
            </span>
          )}
        </Link>

        {/* Tree Container with Neon Cyan Connecting Vector */}
        <div className="relative ml-4 pl-4 border-l-2 border-cyan-500/30 space-y-2 mt-1">
          {nodes.length > 0 ? (
            nodes.map((node) => (
              <BranchNodeCard
                key={node.branch._id}
                node={node}
                basePath={basePath}
                activeBranchId={activeBranchId}
                depth={0}
                chatId={chatId}
              />
            ))
          ) : (
            <p className="text-[11px] text-ink-500 py-2 italic">
              No sub-branches. Click "New Branch" to fork conversation.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function BranchNodeCard({
  node,
  basePath,
  activeBranchId,
  depth,
  chatId,
}: {
  node: BranchNode;
  basePath: string;
  activeBranchId?: string;
  depth: number;
  chatId?: string;
}) {
  const active = node.branch._id === activeBranchId;
  const createdDate = node.branch.createdAt || new Date().toISOString();
  const navigate = useNavigate();
  const deleteBranch = useDeleteBranch(chatId);
  const addNotification = useUIStore((s) => s.addNotification);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleDelete = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = () => {
    deleteBranch.mutate(node.branch._id, {
      onSuccess: () => {
        setShowDeleteConfirm(false);
        addNotification(`Branch "${node.branch.name}" deleted`, "info");
        if (active) {
          navigate(basePath);
        }
      },
      onError: (err: any) => {
        setShowDeleteConfirm(false);
        addNotification(err?.message || "Failed to delete branch", "error");
      },
    });
  };
  
  return (
    <div className="relative group/card">
      {/* Horizontal connector line */}
      <div className="absolute left-[-24px] top-1/2 w-6 h-0.5 bg-cyan-500/30 -translate-y-1/2"></div>
      
      <Link
        to={`${basePath}/branch/${node.branch._id}`}
        className={`panel flex items-center justify-between p-3 rounded-lg transition-all duration-200 border outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
          active 
            ? "border-cyan-400 bg-cyan-950/50 text-cyan-200 shadow-[0_0_15px_rgba(6,182,212,0.35)] ring-1 ring-cyan-400/50 font-medium" 
            : "border-white/[0.08] bg-[#0c1017] text-ink-300 hover:border-cyan-500/40 hover:text-white hover:-translate-y-0.5"
        }`}
      >
        <div className="flex items-center gap-3 overflow-hidden">
          <div className={`p-1.5 rounded-md shrink-0 ${active ? "bg-branch/20 text-branch" : "bg-ink-800 text-ink-400"}`}>
            <GitBranch className="h-4 w-4" />
          </div>
          <div className="overflow-hidden">
            <h3 className={`font-medium text-sm truncate ${active ? "text-branch-100" : "text-ink-200"}`}>
              {node.branch.name}
            </h3>
            {node.branch.description && (
              <p className="text-[11px] text-ink-400 truncate" title={node.branch.description}>
                {node.branch.description}
              </p>
            )}
            <p className="text-[10px] text-ink-500">Created {getRelativeTime(createdDate)}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 shrink-0">
          {node.branch.visibility === "private" ? (
            <span title="Private branch"><Lock className="h-3.5 w-3.5 text-ink-500" /></span>
          ) : (
            <span title="Shared with workspace"><Users className="h-3.5 w-3.5 text-ink-500" /></span>
          )}
          {active && (
            <span className="flex items-center gap-1 text-[10px] font-medium text-branch bg-branch/20 px-1.5 py-0.5 rounded border border-branch/30 ml-1">
              Current
            </span>
          )}
          <button
            onClick={handleDelete}
            className="opacity-0 group-hover/card:opacity-100 p-1 hover:text-red-400 text-ink-500 rounded transition"
            title="Delete branch"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </Link>
      
      {node.children.length > 0 && (
        <div className="relative ml-4 pl-5 border-l-2 border-cyan-500/30 mt-3 pt-1 pb-1 flex flex-col gap-3">
          {node.children.map((child) => (
            <BranchNodeCard
              key={child.branch._id}
              node={child}
              basePath={basePath}
              activeBranchId={activeBranchId}
              depth={depth + 1}
              chatId={chatId}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={showDeleteConfirm}
        title="Delete Branch"
        message={`Are you sure you want to delete branch "${node.branch.name}"? All descendant sub-branches and messages will be removed.`}
        confirmLabel={deleteBranch.isPending ? "Deleting..." : "Delete Branch"}
        danger
        confirmDisabled={deleteBranch.isPending}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
