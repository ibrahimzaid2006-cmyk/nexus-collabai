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
  const createBranch = useCreateBranch(chatId);

  const handleCreate = async () => {
    if (!forkMessage || !name.trim()) return;
    const branch = await createBranch.mutateAsync({
      forkMessageId: forkMessage._id,
      name: name.trim(),
      description: description.trim(),
      visibility: isShared ? "shared" : "private",
    } as any); // cast in case type doesn't have description yet
    setName("");
    setDescription("");
    setIsShared(false);
    onClose();
    onCreated?.(branch._id);
  };

  const truncateMessage = (text: string, length: number = 100) => {
    if (!text) return "";
    return text.length > length ? text.substring(0, length) + "..." : text;
  };

  return (
    <Modal open={open} onClose={onClose} title="Fork into a new branch">
      <div className="flex flex-col gap-4">
        {forkMessage && (
          <div className="panel p-3 border-ink-800 bg-ink-900/50 rounded-lg">
            <div className="flex items-center gap-1.5 text-xs text-branch font-medium mb-1.5">
              <MessageSquareQuote className="h-3.5 w-3.5" /> Forking from:
            </div>
            <p className="text-sm text-ink-300 italic line-clamp-2">
              "{truncateMessage(forkMessage.content)}"
            </p>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-ink-300">Branch Name</label>
          <div className="relative">
            <GitBranch className="absolute left-3 top-2.5 h-4 w-4 text-ink-500" />
            <input
              className="input pl-9"
              placeholder="e.g. Authentication implementation"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
        </div>
        
        <div>
          <label className="mb-1 block text-xs font-medium text-ink-300">Description (Optional)</label>
          <textarea
            className="input min-h-[80px] py-2 resize-none"
            placeholder="Briefly describe what this branch is for..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="bg-ink-900/30 p-3 rounded-lg border border-ink-800/50">
          <Toggle 
            checked={isShared} 
            onChange={setIsShared} 
            label="Share with Workspace" 
            description={isShared ? "Visible to all workspace members" : "Only you can see this branch"}
          />
        </div>

        <div className="flex justify-end gap-3 mt-2">
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button 
            className="btn-primary bg-branch border-branch hover:bg-branch-400 hover:border-branch-400 text-ink-950" 
            onClick={handleCreate} 
            disabled={!name.trim() || createBranch.isPending}
          >
            Create Branch
          </button>
        </div>
      </div>
    </Modal>
  );
}
