import { useState, useEffect } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { MessageSquare, Search, Pin } from "lucide-react";
import { useChats } from "@/hooks/useChats";
import { useWorkspaces } from "@/hooks/useWorkspaces";
import { Spinner } from "@/components/ui/Spinner";
import { EmptyState } from "@/components/ui/EmptyState";

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days <= 0) return "Today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

export function SearchPage() {
  const { workspaceId: paramWsId } = useParams();
  const { data: workspaces } = useWorkspaces();
  const personalWorkspace = workspaces?.find((w) => w.type === "personal") || workspaces?.[0];
  const workspaceId = paramWsId || personalWorkspace?._id;
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);

  // Sync state if URL search param changes (e.g. navigation or TopBar search)
  useEffect(() => {
    const urlQ = searchParams.get("q") ?? "";
    setQuery(urlQ);
    setDebouncedQuery(urlQ);
  }, [searchParams]);

  // Debounce API calls and sync URL param
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = query.trim();
      setDebouncedQuery(trimmed);
      const currentUrlQ = searchParams.get("q") ?? "";
      if (trimmed !== currentUrlQ) {
        if (trimmed) {
          setSearchParams({ q: trimmed }, { replace: true });
        } else {
          setSearchParams({}, { replace: true });
        }
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, searchParams, setSearchParams]);

  const { data: chats, isLoading } = useChats(workspaceId, debouncedQuery);

  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-2xl text-ink-100">Search chat</h1>
        <p className="mt-1 text-sm text-ink-400">Find past conversations in this workspace by title.</p>

        <div className="relative mt-6">
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-ink-500" />
          <input
            autoFocus
            className="input py-3 pl-9 text-sm"
            placeholder="Search for chats or keywords…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {isLoading && (
          <div className="mt-10 flex justify-center">
            <Spinner />
          </div>
        )}

        {!isLoading && (chats?.length ?? 0) === 0 && (
          <div className="mt-8">
            <EmptyState
              icon={<Search className="h-6 w-6" />}
              title={query ? "No matches" : "Start typing to search"}
              description={query ? "Try a different word or phrase." : "Results will appear here as you type."}
            />
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {chats?.map((chat) => (
            <Link
              key={chat._id}
              to={`/workspace/${workspaceId}/chat/${chat._id}`}
              className="panel flex items-center gap-3.5 p-4 transition-all duration-200 border border-white/[0.08] bg-[#0c1017]/90 hover:border-cyan-500/40 hover:bg-white/[0.03] hover:shadow-[0_0_15px_rgba(6,182,212,0.15)] group"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-cyan-400 group-hover:border-cyan-500/40 group-hover:bg-cyan-950/30 transition-colors">
                <MessageSquare className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink-100 group-hover:text-white transition-colors">{chat.title}</p>
              </div>
              {chat.isPinned && <Pin className="h-3.5 w-3.5 shrink-0 text-cyan-400" />}
              <span className="shrink-0 text-xs font-mono text-ink-500">{timeAgo(chat.updatedAt)}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
