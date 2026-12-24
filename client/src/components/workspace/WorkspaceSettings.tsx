import { useState, useEffect } from "react";
import { useWorkspace, useUpdateWorkspace, useDeleteWorkspace } from "@/hooks/useWorkspaces";
import { useWorkspaceContext, useUpdateWorkspaceContext } from "@/hooks/useWorkspaceContext";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useNavigate } from "react-router-dom";
import { useUIStore } from "@/store/uiStore";

interface Props { workspaceId: string; canManage: boolean; isOwner: boolean; }

export function WorkspaceSettings({ workspaceId, canManage, isOwner }: Props) {
  const navigate = useNavigate();
  const { data: workspaceData } = useWorkspace(workspaceId);
  const { data: contextData } = useWorkspaceContext(workspaceId);
  
  const updateWorkspace = useUpdateWorkspace(workspaceId);
  const updateContext = useUpdateWorkspaceContext(workspaceId);
  const deleteWorkspace = useDeleteWorkspace();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [knowledgeBase, setKnowledgeBase] = useState("");
  const [showDelete, setShowDelete] = useState(false);

  useEffect(() => {
    if (workspaceData?.workspace) {
      setName(workspaceData.workspace.name || "");
      setDescription(workspaceData.workspace.description || "");
    }
  }, [workspaceData]);

  useEffect(() => {
    if (contextData) {
      setInstructions(contextData.instructions || "");
      setKnowledgeBase(contextData.knowledgeBase || "");
    }
  }, [contextData]);

  const addNotification = useUIStore((s) => s.addNotification);

  const handleSave = async () => {
    if (!canManage) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      addNotification("Workspace name cannot be empty", "error");
      return;
    }
    try {
      await updateWorkspace.mutateAsync({ name: trimmedName, description: description.trim() });
      await updateContext.mutateAsync({ instructions, knowledgeBase });
      addNotification("Workspace settings saved successfully", "success");
    } catch (err: any) {
      addNotification(
        err?.response?.data?.message || err?.message || "Failed to save workspace settings",
        "error"
      );
    }
  };

  return (
    <div className="flex flex-col gap-6 p-6 max-w-3xl">
      <div className="panel p-5">
        <h3 className="font-medium text-ink-100 mb-4">Workspace Info</h3>
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-ink-400">Workspace Name</label>
            <input 
              className="input" 
              value={name} 
              onChange={e => setName(e.target.value)} 
              disabled={!canManage} 
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-ink-400">Description</label>
            <textarea 
              className="input min-h-[80px]" 
              value={description} 
              onChange={e => setDescription(e.target.value)} 
              disabled={!canManage} 
            />
          </div>
        </div>
      </div>

      <div className="panel p-5">
        <h3 className="font-medium text-ink-100 mb-4">AI Context</h3>
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-ink-400">Shared Instructions</label>
            <textarea 
              className="input min-h-[100px]" 
              placeholder="Tell the AI what the team works on..."
              value={instructions} 
              onChange={e => setInstructions(e.target.value)} 
              disabled={!canManage} 
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-ink-400">Knowledge Base</label>
            <textarea 
              className="input min-h-[100px]" 
              placeholder="Shared notes or docs..."
              value={knowledgeBase} 
              onChange={e => setKnowledgeBase(e.target.value)} 
              disabled={!canManage} 
            />
          </div>
        </div>
      </div>

      {canManage && (
        <div className="flex justify-end">
          <button 
            className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed" 
            onClick={handleSave} 
            disabled={!name.trim() || updateWorkspace.isPending || updateContext.isPending}
          >
            {updateWorkspace.isPending || updateContext.isPending ? "Saving..." : "Save Changes"}
          </button>
        </div>
      )}

      {isOwner && (
        <div className="panel p-5 border-red-500/20 bg-red-500/5 mt-4">
          <h3 className="font-medium text-red-400 mb-2">Danger Zone</h3>
          <p className="text-sm text-ink-400 mb-4">Permanently delete this workspace and all its data.</p>
          <button className="btn-secondary !text-red-400 !border-red-500/30" onClick={() => setShowDelete(true)}>
            Delete Workspace
          </button>
        </div>
      )}

      <ConfirmDialog
        open={showDelete}
        title="Delete Workspace"
        message="Are you sure? This cannot be undone. All chats and files will be lost."
        confirmLabel={deleteWorkspace.isPending ? "Deleting..." : "Delete"}
        danger
        confirmDisabled={deleteWorkspace.isPending}
        onCancel={() => setShowDelete(false)}
        onConfirm={async () => {
          try {
            await deleteWorkspace.mutateAsync(workspaceId);
            setShowDelete(false);
            addNotification("Workspace deleted successfully", "info");
            navigate("/dashboard");
          } catch (err: any) {
            setShowDelete(false);
            addNotification(
              err?.response?.data?.message || err?.message || "Failed to delete workspace",
              "error"
            );
          }
        }}
      />
    </div>
  );
}
