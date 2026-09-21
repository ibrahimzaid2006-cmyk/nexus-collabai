import { Link, useParams, useNavigate } from "react-router-dom";
import { FolderOpen, Pin, Plus, Search, SearchCode, MoreVertical, Edit2, Trash2 } from "lucide-react";
import { useMemo, useState, useEffect } from "react";
import { useChats, useCreateChat, useUpdateChat, useDeleteChat } from "@/hooks/useChats";
import { Spinner } from "@/components/ui/Spinner";
import { Dropdown } from "@/components/ui/Dropdown";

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
  const diffInWeeks = Math.floor(diffInDays / 7);
  if (diffInWeeks < 4) return `${diffInWeeks}w ago`;
  const diffInMonths = Math.floor(diffInDays / 30);
  if (diffInMonths < 12) return `${diffInMonths}mo ago`;
  return `${Math.floor(diffInDays / 365)}y ago`;
}

type TabType = "all" | "pinned" | "recent";

export function ChatSidebar({ workspaceId, basePath }: { workspaceId: string; basePath: string }) {
  const { chatId: activeChatId } = useParams();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeTab, setActiveTab] = useState<TabType>("all");
  
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: chats, isLoading } = useChats(workspaceId, debouncedSearch);
  const createChat = useCreateChat();

  const handleCreateChat = () => {
    createChat.mutate(
      { workspaceId, title: "New chat" },
      {
        onSuccess: (newChat) => {
          navigate(`${basePath}/${newChat._id}`);
        },
      }
    );
  };

  const filteredChats = useMemo(() => {
    const all = chats ?? [];
    if (activeTab === "pinned") return all.filter((c) => c.isPinned);
    if (activeTab === "recent") return all.filter((c) => !c.isPinned);
    return all;
  }, [chats, activeTab]);

  return (
    <aside className="flex h-full w-72 flex-col border-r border-ink-700/70 bg-ink-900/60 backdrop-blur-xl">
      <div className="p-3 border-b border-ink-700/70">
        <button
          className="btn-primary w-full flex items-center justify-center gap-2 mb-3"
          onClick={handleCreateChat}
          disabled={createChat.isPending}
        >
          <Plus className="h-4 w-4" /> {createChat.isPending ? "Creating..." : "New Chat"}
        </button>

        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-ink-500" />
          <input
            className="input pl-8 w-full"
            placeholder="Search chats..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex bg-ink-950 p-1 rounded-lg">
          {(["all", "pinned", "recent"] as TabType[]).map((tab) => (
            <button
              key={tab}
              className={`flex-1 text-xs py-1.5 capitalize rounded-md transition ${
                activeTab === tab ? "bg-ink-800 text-ink-100" : "text-ink-400 hover:text-ink-200"
              }`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1 border-b border-ink-700/70 px-2 py-1.5">
        <Link to={`/workspace/${workspaceId}/search`} className="btn-ghost flex-1 !justify-start gap-2 !px-2 text-xs">
          <SearchCode className="h-3.5 w-3.5" /> Search chat
        </Link>
        <Link to={`/workspace/${workspaceId}/library`} className="btn-ghost flex-1 !justify-start gap-2 !px-2 text-xs">
          <FolderOpen className="h-3.5 w-3.5" /> Library
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Spinner />
          </div>
        ) : filteredChats.length === 0 ? (
          <p className="px-2 py-4 text-sm text-ink-500 text-center">No chats found.</p>
        ) : (
          <div className="flex flex-col gap-1">
            {filteredChats.map((chat) => (
              <ChatListItem 
                key={chat._id} 
                chat={chat} 
                basePath={basePath} 
                active={chat._id === activeChatId} 
                workspaceId={workspaceId}
              />
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}

function ChatListItem({
  chat,
  basePath,
  active,
  workspaceId,
}: {
  chat: any;
  basePath: string;
  active: boolean;
  workspaceId: string;
}) {
  const updateChat = useUpdateChat(workspaceId);
  const deleteChat = useDeleteChat(workspaceId);

  const navigate = useNavigate();

  const handleRename = () => {
    const newTitle = window.prompt("New chat name:", chat.title);
    if (newTitle && newTitle !== chat.title) {
      updateChat.mutate({ chatId: chat._id, title: newTitle });
    }
  };

  const handleTogglePin = () => {
    updateChat.mutate({ chatId: chat._id, isPinned: !chat.isPinned });
  };

  const handleDelete = () => {
    if (window.confirm("Are you sure you want to delete this chat?")) {
      deleteChat.mutate(chat._id, {
        onSuccess: () => {
          if (active) {
            navigate(basePath.replace(/\/chat$/, ""));
          }
        },
      });
    }
  };

  return (
    <Link
      to={`${basePath}/${chat._id}`}
      className={`group relative flex flex-col gap-1 rounded-lg px-2.5 py-2 text-sm transition ${
        active ? "bg-signal-dim text-signal-soft" : "text-ink-300 hover:bg-ink-800 hover:text-ink-100"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 overflow-hidden">
          {chat.isPinned && <Pin className="h-3 w-3 shrink-0 text-signal-soft" />}
          <span className="truncate font-medium">{chat.title}</span>
        </div>
        
        <div className="flex items-center">
          <span className="text-[10px] text-ink-500 group-hover:hidden">
            {getRelativeTime(chat.createdAt || chat.updatedAt || new Date().toISOString())}
          </span>
          
          <div className="hidden group-hover:flex" onClick={(e) => e.preventDefault()}>
            <Dropdown
              trigger={
                <button className="p-0.5 text-ink-400 hover:text-ink-100 rounded hover:bg-ink-700 transition">
                  <MoreVertical className="h-3.5 w-3.5" />
                </button>
              }
              items={[
                {
                  label: "Rename",
                  icon: <Edit2 className="h-4 w-4" />,
                  onClick: handleRename,
                },
                {
                  label: chat.isPinned ? "Unpin" : "Pin",
                  icon: <Pin className="h-4 w-4" />,
                  onClick: handleTogglePin,
                },
                {
                  label: "Delete",
                  icon: <Trash2 className="h-4 w-4" />,
                  onClick: handleDelete,
                  danger: true,
                },
              ]}
            />
          </div>
        </div>
      </div>
    </Link>
  );
}
