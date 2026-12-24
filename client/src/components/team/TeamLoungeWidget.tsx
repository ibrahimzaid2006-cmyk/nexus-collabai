import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { Users, Send, ChevronRight, Activity } from "lucide-react";
import { useTeamChat } from "@/hooks/useTeamChat";
import { usePresence } from "@/hooks/usePresence";
import { useWorkspaceMembers } from "@/hooks/useWorkspaces";
import { Avatar } from "@/components/ui/Avatar";
import { useAuthStore } from "@/store/authStore";
import { useUIStore } from "@/store/uiStore";
import { TeamMessageSender } from "@/types";

interface TeamLoungeWidgetProps {
  workspaceId: string;
  onOpenHealth?: () => void;
  healthScore?: number | null;
  healthStatus?: string | null;
}

export function TeamLoungeWidget({ workspaceId, onOpenHealth, healthScore = null, healthStatus = null }: TeamLoungeWidgetProps) {
  const currentUser = useAuthStore((s) => s.user);
  const addNotification = useUIStore((s) => s.addNotification);
  const { data: members = [] } = useWorkspaceMembers(workspaceId);
  const { onlineUserIds, isOnline } = usePresence(workspaceId);
  const { messages, sendMessage, isSending, notifyTyping, typingUsers } = useTeamChat(workspaceId);

  const [inputVal, setInputVal] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of messages container
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputVal.trim();
    if (!trimmed || isSending) return;

    try {
      await sendMessage({ content: trimmed });
      setInputVal("");
    } catch (err: any) {
      console.error("Failed to send team message", err);
      addNotification(err?.message || "Failed to send message. Please try again.", "error");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputVal(e.target.value);
    notifyTyping();
  };

  // Recent messages for the compact widget (latest 20)
  const recentMessages = messages.slice(-20);

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#0a0d15]/60">
      {/* Header Bar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.06] bg-[#0c1017]/90 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex h-5 w-5 items-center justify-center rounded bg-indigo-500/20 text-indigo-300">
            <Users className="h-3 w-3" />
          </div>
          <span className="text-xs font-semibold text-white tracking-tight">Team Lounge</span>
          <span className="text-[10px] text-emerald-400 font-mono bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.2 rounded-full flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {onlineUserIds.length} online
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {onOpenHealth && (
            <button
              onClick={onOpenHealth}
              className="hidden sm:inline-flex items-center gap-1 text-[10px] text-cyan-300 bg-cyan-950/40 border border-cyan-500/30 px-2 py-0.5 rounded-full hover:bg-cyan-900/40 transition-colors shadow-[0_0_8px_rgba(6,182,212,0.15)]"
              title="View Conversation Health & Token Economy"
            >
              <Activity className="h-2.5 w-2.5 text-cyan-400" />
              <span>
                {typeof healthScore === "number" && Number.isFinite(healthScore)
                  ? `${Math.round(healthScore)}% ${healthStatus || "Health"}`
                  : "Health"}
              </span>
            </button>
          )}
          <Link
            to={`/workspace/${workspaceId}?tab=team`}
            className="text-[11px] text-ink-400 hover:text-cyan-300 flex items-center transition-colors font-medium ml-1"
            title="Open Full Team Lounge"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Online Collaborator Cursors & Avatars Strip */}
      <div className="px-3 py-1.5 border-b border-white/[0.04] bg-white/[0.01] shrink-0 flex items-center gap-2 overflow-x-auto scrollbar-none">
        <div className="flex items-center -space-x-1.5 shrink-0">
          {members.slice(0, 5).map((m: any, idx: number) => {
            const u = typeof m.userId === "object" && m.userId ? m.userId : m.user;
            const uId = u?._id || u?.id || m.userId;
            const online = isOnline(uId) || uId === currentUser?.id;
            return (
              <div
                key={m._id || idx}
                className="relative group cursor-pointer"
                title={`${u?.name || "Teammate"} (${m.role || "Member"}) - ${online ? "Online" : "Offline"}`}
              >
                <Avatar
                  name={u?.name || u?.email || "Teammate"}
                  src={u?.profileImage}
                  size={22}
                  className="ring-1 ring-[#090d15]"
                />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-1 ring-[#090d15] ${
                    online ? "bg-emerald-400 shadow-[0_0_4px_#34d399]" : "bg-ink-600"
                  }`}
                />
              </div>
            );
          })}
        </div>
        <div className="text-[11px] text-ink-300 truncate font-medium">
          {members
            .slice(0, 2)
            .map((m: any) => {
              const u = typeof m.userId === "object" && m.userId ? m.userId : m.user;
              return u?.name?.split(" ")[0] || "Member";
            })
            .join(", ")}
          {members.length > 2 ? ` +${members.length - 2}` : ""}
        </div>
      </div>

      {/* Real-time Message Stream */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {recentMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-2">
              <Users className="h-4 w-4" />
            </div>
            <p className="text-xs text-ink-300 font-medium">Team Lounge is active</p>
            <p className="text-[11px] text-ink-500 mt-0.5">
              Chat live with collaborators in this workspace.
            </p>
          </div>
        ) : (
          recentMessages.map((msg) => {
            const sender =
              typeof msg.senderId === "object" && msg.senderId !== null
                ? (msg.senderId as TeamMessageSender)
                : null;
            const senderIdString =
              typeof msg.senderId === "string" ? msg.senderId : sender?._id || "";
            const isMe = Boolean(currentUser?.id && senderIdString === currentUser.id);
            const isAi = msg.role === "assistant" || Boolean(msg.isAiResponse);
            const senderName = isAi ? "Nexus AI" : sender?.name || "Teammate";
            const time = new Date(msg.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <div
                key={msg._id}
                className={`flex gap-2 items-start text-xs ${
                  isMe ? "flex-row-reverse" : "flex-row"
                }`}
              >
                {!isMe && (
                  <div className="mt-0.5 shrink-0">
                    <Avatar
                      name={senderName}
                      src={sender?.profileImage}
                      size={20}
                    />
                  </div>
                )}
                <div
                  className={`flex flex-col max-w-[85%] ${
                    isMe ? "items-end" : "items-start"
                  }`}
                >
                  <div className="flex items-center gap-1.5 px-0.5 mb-0.5">
                    <span className="text-[10px] font-medium text-ink-400">
                      {isMe ? "You" : senderName}
                    </span>
                    <span className="text-[9px] text-ink-600 font-mono">{time}</span>
                  </div>
                  <div
                    className={`rounded-xl px-2.5 py-1.5 text-xs leading-relaxed break-words ${
                      isMe
                        ? "bg-indigo-600/30 border border-indigo-500/40 text-white rounded-tr-none"
                        : isAi
                        ? "bg-purple-950/40 border border-purple-500/30 text-ink-100 rounded-tl-none shadow-[0_0_8px_rgba(168,85,247,0.15)]"
                        : "bg-white/[0.04] border border-white/[0.08] text-ink-100 rounded-tl-none"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Typing indicator */}
      {typingUsers.length > 0 && (
        <div className="px-3 py-1 text-[10px] text-cyan-400 italic font-mono flex items-center gap-1 shrink-0">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
          <span>{typingUsers.slice(0, 2).join(", ")} typing...</span>
        </div>
      )}

      {/* Micro-Composer Input */}
      <form
        onSubmit={handleSend}
        className="p-2 border-t border-white/[0.06] bg-[#0c1017]/90 shrink-0"
      >
        <div className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 focus-within:border-indigo-500/50 focus-within:ring-1 focus-within:ring-indigo-500/30 transition-all">
          <input
            type="text"
            value={inputVal}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder="Message team lounge..."
            className="flex-1 bg-transparent text-xs text-ink-100 placeholder:text-ink-500 outline-none"
            disabled={isSending}
          />
          <button
            type="submit"
            disabled={!inputVal.trim() || isSending}
            className={`p-1 rounded-md transition-all ${
              inputVal.trim()
                ? "bg-indigo-600 text-white hover:bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)]"
                : "text-ink-600 hover:text-ink-400"
            }`}
            title="Send to team"
          >
            <Send className="h-3 w-3" />
          </button>
        </div>
      </form>
    </div>
  );
}
