import { useEffect } from "react";
import { useUIStore } from "@/store/uiStore";
import { useNavigate } from "react-router-dom";

export function useKeyboardShortcuts() {
  const { toggleSidebar } = useUIStore();
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K or Cmd+K
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        // Focus search in TopBar (assuming we add an id to it later, or handle it via a global state)
        const searchInput = document.querySelector('input[placeholder="Search..."]') as HTMLInputElement;
        if (searchInput) searchInput.focus();
      }
      
      // Ctrl+N or Cmd+N
      if ((e.ctrlKey || e.metaKey) && e.key === "n") {
        e.preventDefault();
        // Just an example, would need to know which workspace to create the chat in
        // Could open a modal instead
      }

      // Ctrl+B or Cmd+B
      if ((e.ctrlKey || e.metaKey) && e.key === "b") {
        e.preventDefault();
        toggleSidebar();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar, navigate]);
}
