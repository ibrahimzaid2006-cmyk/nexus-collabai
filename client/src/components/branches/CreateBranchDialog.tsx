import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { useCreateBranch } from "@/hooks/useBranches";
import { Message } from "@/types";
import { Toggle } from "@/components/ui/Toggle";
import { GitBranch, MessageSquareQuote } from "lucide-react";

export function CreateBranchDialog({
  open,
  onClose,
  chatId,
  forkMessage,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  chatId: string;
  forkMessage: Message | null;
  onCreated?: (branchId: string) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isShared, setIsShared] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const createBranch = useCreateBranch(chatId);

  const handleCreate = async () => {
    if (!forkMessage || !name.trim() || createBranch.isPending) return;
    setError(null);
    try {
      const branch = await createBranch.mutateAsync({
        forkMessageId: forkMessage._id,
        name: name.trim(),
        description: description.trim(),
        visibility: isShared ? "shared" : "private",
      } as any);
      setName("");
      setDescription("");
      setIsShared(false);
      onClose();
      onCreated?.(branch._id);
    } catch (err: any) {
      console.error("Failed to create branch:", err);
      setError(err?.response?.data?.message || err?.message || "Failed to create branch. Please try again.");
    }
  };

  const truncateMessage = (text: string, length: number = 100) => {
    if (!text) return "";
    return text.length > length ? text.substring(0, length) + "..." : text;
  };

  const handleClose = () => {
    setError(null);
    onClose();
  };

  return (
    <Modal open={open} onClose={handleClose} title="Create New Branch">
      <div className="flex flex-col gap-4">
        {forkMessage && (
          <div className="p-3.5 rounded-xl border border-white/[0.08] bg-[#090d14]/80">
            <div className="flex items-center gap-1.5 text-xs text-cyan-400 font-semibold mb-1">
              <MessageSquareQuote className="h-3.5 w-3.5" /> Forking from point:
            </div>
            <p className="text-xs text-ink-300 italic line-clamp-2">
              "{truncateMessage(forkMessage.content)}"
            </p>
          </div>
        )}

        {error && (
          <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 p-2.5 rounded-xl">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-300">Branch Name</label>
          <div className="relative">
            <GitBranch className="absolute left-3 top-2.5 h-4 w-4 text-cyan-400" />
            <input
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-white/[0.08] bg-[#090d14] text-xs text-white placeholder-ink-500 focus:outline-none focus:border-cyan-500/50 transition-colors"
              placeholder="e.g. feat/jwt-auth-caching"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleCreate();
                }
              }}
              autoFocus
            />
          </div>
        </div>
        
        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-300">Description (Optional)</label>
          <textarea
            className="w-full px-3.5 py-2 rounded-xl border border-white/[0.08] bg-[#090d14] text-xs text-white placeholder-ink-500 focus:outline-none focus:border-cyan-500/50 transition-colors min-h-[75px] resize-none"
            placeholder="Briefly describe the experiment or sub-feature in this branch..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="bg-[#090d14]/70 p-3 rounded-xl border border-white/[0.06]">
          <Toggle 
            checked={isShared} 
            onChange={setIsShared} 
            label="Share with Workspace" 
            description={isShared ? "Visible to all workspace members" : "Only you can see this branch"}
          />
        </div>

        <div className="flex justify-end gap-2.5 mt-2">
          <button
            className="px-4 py-2 rounded-xl border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] text-xs font-medium text-ink-300 transition-colors"
            onClick={handleClose}
          >
            Cancel
          </button>
          <button 
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:brightness-110 text-xs font-semibold text-white shadow-[0_0_15px_rgba(6,182,212,0.3)] transition-all disabled:opacity-50 cursor-pointer" 
            onClick={handleCreate} 
            disabled={!name.trim() || createBranch.isPending}
          >
            {createBranch.isPending ? "Creating..." : "Create Branch"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
