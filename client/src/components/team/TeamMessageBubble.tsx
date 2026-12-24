import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Bot, Check, Clock, Copy, Sparkles, User as UserIcon, GitBranch } from "lucide-react";
import { Link } from "react-router-dom";
import { TeamMessage, TeamMessageSender } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { useAuthStore } from "@/store/authStore";
import { ChatImageAttachment } from "@/components/image/ChatImageAttachment";
import { FileAttachmentCard } from "../chat/FileAttachmentCard";

function formatMessageTime(dateString: string) {
  try {
    const date = new Date(dateString);
    const now = new Date();
    const isToday =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();
    const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return isToday ? `Today, ${time}` : `${date.toLocaleDateString([], { month: "short", day: "numeric" })} ${time}`;
  } catch {
    return "";
  }
}

export function TeamMessageBubble({ message }: { message: TeamMessage }) {
  const [copied, setCopied] = useState(false);
  const currentUser = useAuthStore((s) => s.user);

  const sender =
    typeof message.senderId === "object" && message.senderId !== null
      ? (message.senderId as TeamMessageSender)
      : null;

  const senderIdString =
    typeof message.senderId === "string"
      ? message.senderId
      : sender?._id || "";

  const isSelf = Boolean(currentUser?.id && senderIdString === currentUser.id);
  const isAi = message.role === "assistant" || Boolean(message.isAiResponse);
  const isSystem = message.role === "system";

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isSystem) {
    return (
      <div className="my-3 flex justify-center">
        <span className="rounded-full bg-[#0c1017]/90 border border-white/[0.08] px-3 py-1 text-xs text-ink-400">
          {message.content}
        </span>
      </div>
    );
  }

  // Pre-process content to highlight @Nexus mentions in user messages if needed
  const displayName = isAi
    ? "Nexus"
    : isSelf
    ? `${currentUser?.name || "You"} (You)`
    : sender?.name || "Team Member";

  return (
    <div
      className={`group flex gap-3 py-3 px-2 rounded-xl transition-colors hover:bg-ink-900/20 ${
        isSelf ? "flex-row-reverse" : "flex-row"
      }`}
    >
      {/* Avatar column */}
      <div className="mt-0.5 shrink-0">
        {isAi ? (
          <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-nebula-500 via-signal-500 to-electric-500 text-white font-bold text-xs shadow-glow-nebula ring-2 ring-nebula-400/40">
            <Sparkles className="h-4 w-4" />
            <span className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-ink-950 text-[9px] text-nebula-300 border border-nebula-500/50">
              ⚡
            </span>
          </div>
        ) : (
          <Avatar
            name={sender?.name || (isSelf ? currentUser?.name || "You" : "User")}
            src={sender?.profileImage || (isSelf ? currentUser?.profileImage : undefined)}
            size={32}
          />
        )}
      </div>

      {/* Content column */}
      <div
        className={`flex max-w-[85%] sm:max-w-[75%] flex-col gap-1 ${
          isSelf ? "items-end" : "items-start"
        }`}
      >
        {/* Header: Sender Name, Badges, and Timestamp */}
        <div
          className={`flex items-center gap-2 text-xs ${
            isSelf ? "flex-row-reverse" : "flex-row"
          }`}
        >
          <span
            className={`font-medium ${
              isAi
                ? "bg-gradient-to-r from-nebula-300 via-signal-300 to-electric-300 bg-clip-text text-transparent font-semibold"
                : isSelf
                ? "text-signal-300"
                : "text-ink-200"
            }`}
          >
            {displayName}
          </span>

          {isAi && (
            <span className="flex items-center gap-1 rounded bg-nebula-500/20 border border-nebula-500/40 px-1.5 py-0.2 text-[10px] font-medium text-nebula-300">
              <Bot className="h-3 w-3" /> AI Teammate
            </span>
          )}

          {isAi && message.aiMetadata?.model && (
            <span className="rounded bg-white/[0.05] border border-white/[0.08] px-1.5 py-0.2 text-[10px] text-ink-400">
              {message.aiMetadata.model}
            </span>
          )}

          <span className="text-[11px] text-ink-500">
            {formatMessageTime(message.createdAt)}
          </span>
        </div>

        {/* Message Bubble Body */}
        <div
          className={`relative rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
            isAi
              ? "bg-[#0b0f17]/90 border border-purple-500/30 text-ink-100 rounded-tl-sm shadow-xl"
              : isSelf
              ? "bg-[#131927]/90 border border-indigo-500/30 text-white rounded-tr-sm shadow-lg"
              : "panel text-ink-100 rounded-tl-sm border-white/[0.08] bg-[#0c1017]/90"
          }`}
        >
          {/* Attachments */}
          {message.attachments && message.attachments.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2.5">
              {message.attachments.map((a, idx) => {
                const isImg = a.mimeType?.startsWith("image/");
                if (isImg) {
                  return (
                    <ChatImageAttachment
                      key={a.publicId || idx}
                      url={a.url}
                      size={a.size}
                      workspaceId={message.workspaceId}
                      prompt={a.name || message.content.slice(0, 80)}
                    />
                  );
                }
                return (
                  <FileAttachmentCard
                    key={a.publicId || idx}
                    attachment={a}
                  />
                );
              })}
            </div>
          )}

          {/* Markdown / Text Content */}
          <div className="prose-invert prose-sm max-w-none break-words [&_p]:m-0 [&_pre]:my-3 [&_pre]:rounded-xl [&_pre]:bg-[#070a0f] [&_pre]:border [&_pre]:border-white/[0.08] [&_pre]:p-3 [&_pre]:shadow-inner [&_code]:text-purple-300 [&_pre_code]:text-ink-200 [&_blockquote]:border-l-2 [&_blockquote]:border-purple-500 [&_blockquote]:pl-3 [&_blockquote]:text-ink-400">
            <ReactMarkdown
              components={{
                // Custom renderer to highlight @Nexus mentions
                p: ({ children }) => {
                  return <p className="mb-1.5 last:mb-0">{children}</p>;
                },
              }}
            >
              {message.content}
            </ReactMarkdown>
          </div>

          {/* Branch Reference Card (only rendered when genuine branch metadata is attached) */}
          {Boolean((message as any).branchId && (message as any).branchName) && (
            <div className="mt-2.5 rounded-xl border border-white/[0.08] bg-[#090d14] p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <GitBranch className="h-4 w-4 text-cyan-400 shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-white truncate block">
                    Branch: {(message as any).branchName}
                  </span>
                  {typeof (message as any).branchMessageCount === "number" && (
                    <span className="text-[10px] text-ink-500 font-mono block">
                      {(message as any).branchMessageCount} {(message as any).branchMessageCount === 1 ? "message" : "messages"}
                    </span>
                  )}
                </div>
              </div>
              <Link
                to={
                  (message as any).chatId
                    ? `/workspace/${message.workspaceId}/chat/${(message as any).chatId}/branch/${(message as any).branchId}`
                    : `/workspace/${message.workspaceId}`
                }
                className="shrink-0 px-2.5 py-1 rounded-lg border border-white/[0.08] bg-white/[0.04] text-xs font-medium text-ink-200 hover:text-white hover:bg-white/[0.08] transition-colors"
              >
                View Branch
              </Link>
            </div>
          )}
        </div>

        {/* Action toolbar on hover */}
        <div
          className={`flex items-center gap-2 mt-0.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100 ${
            isSelf ? "flex-row-reverse" : "flex-row"
          }`}
        >
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 text-[11px] text-ink-500 hover:text-ink-300 transition-colors px-1 py-0.5 rounded"
            title="Copy message text"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
