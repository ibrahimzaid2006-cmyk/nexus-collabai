import { useUIStore } from "@/store/uiStore";
import { Search, Bell, Settings } from "lucide-react";
import { Link } from "react-router-dom";
import { Avatar } from "@/components/ui/Avatar";
import { useAuthStore } from "@/store/authStore";

export function TopBar() {
  const { sidebarOpen, toggleSidebar } = useUIStore();
  const user = useAuthStore(s => s.user);

  return (
    <div className="flex h-14 items-center justify-between border-b border-ink-800/70 bg-ink-950/50 backdrop-blur-md px-4">
      <div className="flex items-center gap-3">
        <button
          onClick={toggleSidebar}
          className="text-ink-400 hover:text-ink-100 mr-2 p-1 rounded-md hover:bg-ink-800/50 transition-colors"
          title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
        </button>
        <div className="text-sm text-ink-300 font-medium">
          Personal Chat <span className="text-ink-500 mx-1">›</span> Overview
        </div>
      </div>
      
      <div className="flex items-center gap-4">
        <div className="relative hidden md:block">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-400" />
          <input 
            type="text" 
            placeholder="Search..." 
            className="h-8 w-48 rounded-full border border-ink-700 bg-ink-900/50 pl-9 pr-3 text-sm text-ink-100 placeholder:text-ink-500 focus:border-signal focus:outline-none focus:ring-1 focus:ring-signal"
          />
        </div>
        <button className="text-ink-400 hover:text-ink-100">
          <Bell className="h-5 w-5" />
        </button>
        <Link to="/settings" className="text-ink-400 hover:text-ink-100">
          <Settings className="h-5 w-5" />
        </Link>
        <Avatar name={user?.name ?? "?"} src={user?.profileImage} size={28} />
      </div>
    </div>
  );
}
