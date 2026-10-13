import ReactMarkdown from "react-markdown";
import { GitBranch, User as UserIcon, Copy, Clock, Check } from "lucide-react";
import { Message } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { useState } from "react";
import { ChatImageAttachment } from "@/components/image/ChatImageAttachment";

function formatMessageTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  const isToday = date.getDate() === now.getDate() && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return isToday ? `Today, ${time}` : `${date.toLocaleDateString()} ${time}`;
}

export function MessageBubble({
  message,
  userName,
  onFork,
}: {
  message: Message;
  userName?: string;
  onFork?: (message: Message) => void;
}) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const isSystem = message.role === "system";

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isSystem) {
    return <p className="my-2 text-center text-xs text-ink-500">{message.content}</p>;
  }

  return (
    <div className={`group flex gap-3 py-3 ${isUser ? "flex-row-reverse" : ""}`}>
      <div className="mt-0.5 shrink-0">
        {isUser ? (
          <Avatar name={userName ?? "You"} size={28} />
        ) : (
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-nebula-500 to-signal-500 text-white font-bold text-xs shadow-glow-nebula">
            N
          </div>
        )}
      </div>

      <div className={`flex max-w-[85%] flex-col gap-1 ${isUser ? "items-end" : "items-start"}`}>
        <div className="flex items-center gap-2 mb-0.5">
          {!isUser && message.aiMetadata?.model && (
            <span className="text-[10px] uppercase tracking-wider text-nebula-400 border border-nebula-500/30 bg-nebula-500/10 px-1.5 py-0.5 rounded">
              {message.aiMetadata.model}
            </span>
          )}
        </div>
        
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed relative ${
            isUser 
              ? "bg-gradient-to-br from-nebula-900/40 to-signal-900/40 border border-signal-700/50 text-ink-100 rounded-tr-sm" 
              : "panel text-ink-100 rounded-tl-sm border-ink-700/50"
          }`}
        >
          {message.attachments?.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {message.attachments.map((a) => (
                <ChatImageAttachment
                  key={a.publicId}
                  url={a.url}
                  size={a.size}
                  prompt={message.content.slice(0, 80)}
                />
              ))}
            </div>
          )}
          <div className="prose-invert prose-sm max-w-none [&_p]:m-0 [&_pre]:my-3 [&_pre]:rounded-xl [&_pre]:bg-ink-950 [&_pre]:border [&_pre]:border-ink-800 [&_pre]:p-4 [&_pre]:shadow-inner [&_code]:text-nebula-200 [&_pre_code]:text-ink-200">
            <ReactMarkdown
              components={{
                img: ({ src, alt }) =>
                  src ? (
                    <div className="my-2 inline-block">
                      <ChatImageAttachment
                        url={src}
                        alt={alt}
                        prompt={alt || message.content.slice(0, 80)}
                      />
                    </div>
                  ) : null,
              }}
            >
              {message.content}
            </ReactMarkdown>
          </div>
        </div>

        <div className="flex items-center gap-3 mt-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <span className="flex items-center gap-1 text-[11px] text-ink-500">
            <Clock className="h-3 w-3" />
            {formatMessageTime(message.createdAt)}
          </span>
          
          <div className="flex items-center gap-2">
            <button
              className="flex items-center gap-1 text-[11px] text-ink-500 hover:text-ink-200 transition-colors"
              onClick={handleCopy}
              title="Copy message"
            >
              {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
              {copied ? "Copied" : "Copy"}
            </button>
            
            {onFork && (
              <button
                className="flex items-center gap-1 text-[11px] text-ink-500 hover:text-branch transition-colors"
                onClick={() => onFork(message)}
                title="Branch from here"
              >
                <GitBranch className="h-3 w-3" /> Fork
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function MessageBubbleIcon() {
  return <UserIcon className="h-4 w-4" />;
}
