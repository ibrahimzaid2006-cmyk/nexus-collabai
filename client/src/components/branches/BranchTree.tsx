import { useState } from "react";
import { GitBranch, GitCommit, Lock, Users, Plus, CheckCircle2, Trash2 } from "lucide-react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { BranchNode } from "@/types";
import { useDeleteBranch } from "@/hooks/useBranches";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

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
    <div className="flex flex-col p-4 w-full h-full bg-ink-950/30 overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-sm font-semibold text-ink-200 flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-branch" /> Conversation Branches
        </h2>
        {onCreateBranch && (
          <button
            onClick={onCreateBranch}
            className="flex items-center gap-1 text-xs text-branch hover:text-branch-300 hover:bg-branch/10 px-2 py-1 rounded transition"
            title="Create new branch"
          >
            <Plus className="h-3.5 w-3.5" /> New
          </button>
        )}
      </div>

      <div className="relative flex flex-col gap-4">
        {/* Main Branch */}
        <Link
          to={basePath}
          className={`panel flex items-center justify-between p-4 rounded-xl transition-all border ${
            isMainActive 
              ? "border-signal-500/50 bg-signal-900/20 shadow-glow-signal" 
              : "border-ink-800 hover:border-ink-600 hover:bg-ink-900/50"
          }`}
        >
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${isMainActive ? "bg-signal-500/20 text-signal-400" : "bg-ink-800 text-ink-400"}`}>
              <GitCommit className="h-5 w-5" />
            </div>
            <div>
              <h3 className={`font-medium ${isMainActive ? "text-signal-100" : "text-ink-200"}`}>Main Branch</h3>
              <p className="text-xs text-ink-500">Original conversation thread</p>
            </div>
          </div>
          {isMainActive && (
            <span className="flex items-center gap-1 text-xs font-medium text-signal-400 bg-signal-900/50 px-2 py-1 rounded-md border border-signal-700/50">
              <CheckCircle2 className="h-3.5 w-3.5" /> Current
            </span>
          )}
        </Link>

        {/* Tree container */}
        <div className="relative ml-6 pl-6 border-l-2 border-ink-800/80 mt-2 pb-4">
          {nodes.length > 0 ? (
            <div className="flex flex-col gap-4">
              {nodes.map((node) => (
                <BranchNodeCard
                  key={node.branch._id}
                  node={node}
                  basePath={basePath}
                  activeBranchId={activeBranchId}
                  depth={0}
                  chatId={chatId}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-500 py-4 italic">No branches yet. Fork a message to start.</p>
          )}

          {/* Connect to Create Button */}
          <div className="absolute left-[-2px] bottom-6 w-6 h-0.5 bg-ink-800/80"></div>
          
          <button
            onClick={onCreateBranch}
            className="panel w-full flex flex-col items-center justify-center p-4 rounded-xl mt-4 border border-dashed border-branch/40 hover:border-branch hover:bg-branch/5 transition-all text-branch group relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-branch/0 via-branch/5 to-branch/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000"></div>
            <Plus className="h-6 w-6 mb-1 opacity-70 group-hover:opacity-100 transition-opacity" />
            <span className="text-sm font-medium">Create New Branch</span>
          </button>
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
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleDelete = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = () => {
    deleteBranch.mutate(node.branch._id, {
      onSuccess: () => {
        if (active) {
          navigate(basePath);
        }
      },
    });
    setShowDeleteConfirm(false);
  };
  
  return (
    <div className="relative group/card">
      {/* Horizontal connector line */}
      <div className="absolute left-[-24px] top-1/2 w-6 h-0.5 bg-ink-800/80 -translate-y-1/2"></div>
      
      <Link
        to={`${basePath}/branch/${node.branch._id}`}
        className={`panel flex items-center justify-between p-3 rounded-lg transition-all border ${
          active 
            ? "border-branch/60 bg-branch/10 shadow-glow-branch" 
            : "border-ink-800 hover:border-ink-600 hover:bg-ink-900/50"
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
        <div className="relative ml-4 pl-5 border-l-2 border-ink-800/80 mt-3 pt-1 pb-1 flex flex-col gap-3">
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
        confirmLabel="Delete Branch"
        danger
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
