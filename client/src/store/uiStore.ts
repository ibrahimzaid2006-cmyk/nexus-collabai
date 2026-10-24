import { create } from "zustand";

interface UIState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  activeBranchId: string | null;
  setActiveBranchId: (id: string | null) => void;
  contextPanelOpen: boolean;
  toggleContextPanel: () => void;
  activeSection: "personal" | "collab";
  setActiveSection: (s: "personal" | "collab") => void;
  selectedModel: string;
  setSelectedModel: (m: string) => void;
  notifications: Array<{ id: string; message: string; type: "success" | "error" | "info" }>;
  addNotification: (message: string, type?: "success" | "error" | "info") => void;
  removeNotification: (id: string) => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarOpen: true,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  activeBranchId: null,
  setActiveBranchId: (id) => set({ activeBranchId: id }),
  contextPanelOpen: true,
  toggleContextPanel: () => set((s) => ({ contextPanelOpen: !s.contextPanelOpen })),
  activeSection: "personal",
  setActiveSection: (s) => set({ activeSection: s }),
  selectedModel: "gemini-3.6-flash",
  setSelectedModel: (m) => set({ selectedModel: m }),
  notifications: [],
  addNotification: (message, type = "info") => {
    const id = Math.random().toString(36).substring(2, 9);
    set((s) => ({ notifications: [...s.notifications, { id, message, type }] }));
  },
  removeNotification: (id) =>
    set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) })),
}));
