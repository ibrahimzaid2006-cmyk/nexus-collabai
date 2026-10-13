import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { useWorkspaces, useCreateWorkspace } from "@/hooks/useWorkspaces";
import { useLogout } from "@/hooks/useAuth";
import { Avatar } from "@/components/ui/Avatar";
import { ChevronDown, ChevronRight, LogOut, MessageSquare, Plus, Settings, Folder, FolderOpen } from "lucide-react";
import { useState } from "react";
import { useUIStore } from "@/store/uiStore";
import { Modal } from "@/components/ui/Modal";

export function Sidebar() {
  const user = useAuthStore((s) => s.user);
  const { data: workspaces } = useWorkspaces();
  const createWorkspace = useCreateWorkspace();
  const logout = useLogout();
  const navigate = useNavigate();
  const { workspaceId: activeWorkspaceId } = useParams();
  
  const [collabOpen, setCollabOpen] = useState(true);
  const [personalOpen, setPersonalOpen] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newWsName, setNewWsName] = useState("");
  
  const personalWorkspace = workspaces?.find((w) => w.type === "personal");
  const collabWorkspaces = workspaces?.filter((w) => w.type === "collaborative") || [];
  
  const { sidebarOpen, toggleSidebar } = useUIStore();

  const handleCreateWorkspace = async () => {
    if (!newWsName.trim()) return;
    try {
      const ws = await createWorkspace.mutateAsync(newWsName.trim());
      setShowCreateModal(false);
      setNewWsName("");
      navigate(`/workspace/${ws._id}`);
    } catch (err) {
      console.error("Failed to create workspace", err);
    }
  };
  
  const handlePersonalNav = (path = "") => {
    const target = personalWorkspace || workspaces?.find((w) => w.type === "personal") || workspaces?.[0];
    if (target) {
      navigate(`/workspace/${target._id}${path}`);
    }
  };

  return (
    <>
      <div className="flex w-72 flex-col border-r border-ink-800/70 bg-ink-950/50 backdrop-blur-xl h-full">
        <div className="flex items-center justify-between p-4">
          <Link to="/dashboard" className="brand-text text-lg flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cosmic-gradient text-white shadow-glow">
              N
            </div>
            Nexus CollabAI
          </Link>
          <button
            onClick={toggleSidebar}
            className="text-ink-400 hover:text-ink-100 p-1 rounded-md hover:bg-ink-800/50 transition-colors"
            title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
          </button>
        </div>

        <div className="flex items-center gap-3 p-4 hover:bg-ink-900/50 cursor-pointer">
          <Avatar name={user?.name ?? "?"} src={user?.profileImage} size={36} />
          <div className="flex flex-col overflow-hidden">
            <span className="text-sm font-medium text-ink-100 truncate">{user?.name}</span>
            <span className="text-xs text-ink-400 truncate">{user?.email}</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-4">
          <div>
            <button 
              className="flex w-full items-center justify-between py-1 text-xs font-semibold uppercase tracking-wider text-ink-400 hover:text-ink-200"
              onClick={() => setPersonalOpen(!personalOpen)}
            >
              Personal
              {personalOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
            {personalOpen && (
              <div className="mt-1 space-y-1">
                <Link
                  to={personalWorkspace ? `/workspace/${personalWorkspace._id}` : "#"}
                  onClick={(e) => {
                    if (!personalWorkspace) {
                      e.preventDefault();
                      handlePersonalNav();
                    }
                  }}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm ${
                    activeWorkspaceId === personalWorkspace?._id ? "bg-signal-dim text-signal-soft border-l-2 border-signal" : "text-ink-200 hover:bg-ink-800"
                  }`}
                >
                  <MessageSquare size={16} /> Personal Chat
                </Link>
                <Link
                  to={personalWorkspace ? `/workspace/${personalWorkspace._id}/library` : "#"}
                  onClick={(e) => {
                    if (!personalWorkspace) {
                      e.preventDefault();
                      handlePersonalNav("/library");
                    }
                  }}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink-200 hover:bg-ink-800"
                >
                  <FolderOpen size={16} /> Library
                </Link>
                <Link to="/settings" className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink-200 hover:bg-ink-800">
                  <Settings size={16} /> Settings
                </Link>
              </div>
            )}
          </div>

          <div>
            <button 
              className="flex w-full items-center justify-between py-1 text-xs font-semibold uppercase tracking-wider text-ink-400 hover:text-ink-200"
              onClick={() => setCollabOpen(!collabOpen)}
            >
              Collab Workspace
              {collabOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
            {collabOpen && (
              <div className="mt-1 space-y-1">
                {collabWorkspaces.map(ws => (
                  <Link
                    key={ws._id}
                    to={`/workspace/${ws._id}`}
                    className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm ${
                      activeWorkspaceId === ws._id ? "bg-signal-dim text-signal-soft border-l-2 border-signal" : "text-ink-200 hover:bg-ink-800"
                    }`}
                  >
                    <Folder size={16} /> 
                    <span className="truncate flex-1">{ws.name}</span>
                  </Link>
                ))}
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink-400 hover:bg-ink-800 hover:text-ink-200"
                >
                  <Plus size={16} /> Create Workspace
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="p-3">
          <button 
            onClick={() => logout.mutate(undefined, { onSuccess: () => navigate("/login") })}
            className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-ink-400 hover:bg-ink-800 hover:text-ink-100"
          >
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </div>

      {/* Create Workspace Modal from Sidebar */}
      <Modal open={showCreateModal} onClose={() => setShowCreateModal(false)} title="Create Workspace">
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-ink-400">Workspace Name</label>
            <input
              className="input"
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
              placeholder="e.g. Design Team"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleCreateWorkspace()}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setShowCreateModal(false)}>
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={handleCreateWorkspace}
              disabled={!newWsName.trim() || createWorkspace.isPending}
            >
              {createWorkspace.isPending ? "Creating..." : "Create Workspace"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
