import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Search,
  Bell,
  BellOff,
  Settings,
  X,
  CheckCircle2,
  AlertCircle,
  Info,
} from "lucide-react";
import { useUIStore } from "@/store/uiStore";
import { useAuthStore } from "@/store/authStore";
import { useWorkspaces } from "@/hooks/useWorkspaces";
import { Avatar } from "@/components/ui/Avatar";

export function TopBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const { sidebarOpen, toggleSidebar, notifications, removeNotification } = useUIStore();
  const user = useAuthStore((s) => s.user);
  const { data: workspaces, isLoading: isWorkspacesLoading } = useWorkspaces();

  // Parse current route to identify workspace and sub-section
  const match = location.pathname.match(/^\/workspace\/([^/]+)(?:\/(.*))?$/);
  const activeWorkspaceId = match ? match[1] : undefined;
  const subpath = match ? match[2] || "" : "";

  // Controlled TopBar search state
  const [searchQuery, setSearchQuery] = useState("");

  // Keep search input in sync if currently on search page
  useEffect(() => {
    if (subpath === "search") {
      setSearchQuery(searchParams.get("q") || "");
    }
  }, [subpath, searchParams]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();

    // Determine target workspace
    let targetWsId = activeWorkspaceId;
    if (!targetWsId) {
      const validWs = workspaces?.find((w) => w.type === "personal") || workspaces?.[0];
      if (validWs) {
        targetWsId = validWs._id;
      }
    }

    if (!targetWsId) {
      // If no valid workspace exists at all, redirect to dashboard
      navigate("/dashboard");
      return;
    }

    if (trimmed) {
      navigate(`/workspace/${targetWsId}/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate(`/workspace/${targetWsId}/search`);
    }
  };

  // Notification popover state & click-outside / escape listeners
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNotifOpen(false);
      }
    };
    if (notifOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [notifOpen]);

  // Dynamic breadcrumbs based on actual route and workspace data
  const renderBreadcrumbs = () => {
    if (location.pathname === "/dashboard") {
      return <span className="text-ink-100 font-medium">Dashboard</span>;
    }

    if (location.pathname === "/settings") {
      return (
        <div className="flex items-center gap-1.5">
          <Link to="/settings" className="hover:text-ink-100 transition-colors">
            Settings
          </Link>
          <span className="text-ink-500">›</span>
          <span className="text-ink-400">Account & Preferences</span>
        </div>
      );
    }

    if (activeWorkspaceId) {
      const workspace = workspaces?.find((w) => w._id === activeWorkspaceId);
      const workspaceLabel = isWorkspacesLoading
        ? "Loading..."
        : workspace?.type === "personal"
        ? "Personal Space"
        : workspace?.name || "Workspace";

      let sectionLabel = "Overview";
      if (subpath === "team-chat" || subpath === "team") {
        sectionLabel = "Team Chat";
      } else if (subpath === "search") {
        sectionLabel = "Search";
      } else if (subpath === "library") {
        sectionLabel = "Library";
      } else if (subpath.startsWith("chat/")) {
        sectionLabel = subpath.includes("/branch/") ? "Chat › Branch" : "Chat";
      } else if (subpath) {
        sectionLabel = subpath.charAt(0).toUpperCase() + subpath.slice(1);
      }

      return (
        <div className="flex items-center gap-1.5">
          <Link
            to={`/workspace/${activeWorkspaceId}`}
            className="hover:text-ink-100 transition-colors"
          >
            {workspaceLabel}
          </Link>
          <span className="text-ink-500">›</span>
          <span className="text-ink-400">{sectionLabel}</span>
        </div>
      );
    }

    return <span className="text-ink-300 font-medium">Nexus CollabAI</span>;
  };

  return (
    <div className="flex h-14 items-center justify-between border-b border-ink-800/70 bg-ink-950/50 backdrop-blur-md px-4">
      <div className="flex items-center gap-3">
        <button
          onClick={toggleSidebar}
          className="text-ink-400 hover:text-ink-100 mr-2 p-1 rounded-md hover:bg-ink-800/50 transition-colors"
          title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>
        <div className="text-sm text-ink-300 font-medium">{renderBreadcrumbs()}</div>
      </div>

      <div className="flex items-center gap-4">
        <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-400" />
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 w-48 rounded-full border border-ink-700 bg-ink-900/50 pl-9 pr-3 text-sm text-ink-100 placeholder:text-ink-500 focus:border-signal focus:outline-none focus:ring-1 focus:ring-signal"
          />
        </form>

        {/* Notifications Bell & Popover */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setNotifOpen((prev) => !prev)}
            className={`relative p-1.5 rounded-lg text-ink-400 hover:text-ink-100 hover:bg-ink-800/50 transition-colors ${
              notifOpen ? "bg-ink-800/60 text-ink-100" : ""
            }`}
            title="Notifications & Alerts"
            aria-label="Notifications & Alerts"
            aria-expanded={notifOpen}
          >
            <Bell className="h-5 w-5" />
            {notifications.length > 0 && (
              <span className="absolute top-1 right-1 flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-signal-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-signal-500" />
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-ink-800/80 bg-ink-950/95 p-3 shadow-2xl backdrop-blur-xl z-50">
              <div className="flex items-center justify-between border-b border-ink-800/60 pb-2 mb-2">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-ink-300" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-ink-200">
                    Active Alerts
                  </span>
                </div>
                {notifications.length > 0 && (
                  <span className="rounded-full bg-signal-500/15 px-2 py-0.5 text-[10px] font-medium text-signal-soft">
                    {notifications.length} new
                  </span>
                )}
              </div>

              {user?.preferences?.notifications?.inApp === false && (
                <div className="mb-2.5 rounded-lg border border-amber-500/20 bg-amber-500/10 p-2 text-xs text-amber-300 flex items-start gap-2">
                  <BellOff className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
                  <div className="flex-1 text-[11px]">
                    In-app notifications are muted in your{" "}
                    <Link
                      to="/settings"
                      onClick={() => setNotifOpen(false)}
                      className="underline font-medium hover:text-white"
                    >
                      preferences
                    </Link>
                    .
                  </div>
                </div>
              )}

              {notifications.length > 0 ? (
                <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className="group flex items-start justify-between gap-2 rounded-lg border border-ink-800/50 bg-ink-900/60 p-2 text-xs transition-colors hover:border-ink-700"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        {n.type === "success" && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400 mt-0.5" />
                        )}
                        {n.type === "error" && (
                          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400 mt-0.5" />
                        )}
                        {n.type === "info" && (
                          <Info className="h-3.5 w-3.5 shrink-0 text-sky-400 mt-0.5" />
                        )}
                        <span className="text-ink-200 break-words text-[11px] leading-relaxed">
                          {n.message}
                        </span>
                      </div>
                      <button
                        onClick={() => removeNotification(n.id)}
                        className="text-ink-500 hover:text-ink-200 p-0.5 rounded transition-colors"
                        title="Dismiss"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center">
                  <div className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-ink-900 text-ink-500">
                    <Bell className="h-4 w-4" />
                  </div>
                  <p className="text-xs font-medium text-ink-300">No active alerts</p>
                  <p className="mt-0.5 text-[11px] text-ink-500">
                    There are no active toasts or system alerts.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <Link to="/settings" className="text-ink-400 hover:text-ink-100">
          <Settings className="h-5 w-5" />
        </Link>
        <Avatar name={user?.name ?? "?"} src={user?.profileImage} size={28} />
      </div>
    </div>
  );
}
