import ReactMarkdown from "react-markdown";
import { GitBranch, User as UserIcon, Copy, Clock, Check, Sparkles } from "lucide-react";
import { Message } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { useState } from "react";
import { ChatImageAttachment } from "@/components/image/ChatImageAttachment";
import { FileAttachmentCard } from "./FileAttachmentCard";
import { CodeBlockWithRunner } from "./CodeBlockWithRunner";

function formatMessageTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  const isToday = date.getDate() === now.getDate() && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return isToday ? `Today, ${time}` : `${date.toLocaleDateString()} ${time}`;
}

function getModelBadge(aiMetadata?: { model?: string; provider?: string; fallbackFrom?: string; status?: string }) {
  if (!aiMetadata?.model) {
    return { name: "AI Assistant", isFallback: false };
  }
  const m = aiMetadata.model.toLowerCase();
  let name = "Gemini 3.6 Flash";
  if (m === "openai/gpt-oss-20b" || m.includes("gpt-oss")) {
    name = "GPT OSS 20B";
  } else if (m.includes("llama")) {
    name = "Llama 3.3";
  } else if (m.includes("gemini")) {
    name = "Gemini 3.6 Flash";
  } else {
    name = aiMetadata.model;
  }
  return {
    name,
    isFallback: Boolean(aiMetadata.fallbackFrom),
    fallbackFrom: aiMetadata.fallbackFrom,
  };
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

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable or denied
    }
  };

  if (isSystem) {
    return <p className="my-2 text-center text-xs text-ink-500">{message.content}</p>;
  }

  return (
    <div className={`group flex gap-3 py-3 w-full ${isUser ? "flex-row-reverse" : ""}`}>
      {/* Avatar */}
      <div className="mt-0.5 shrink-0">
        {isUser ? (
          <Avatar name={userName ?? "Developer"} size={32} />
        ) : (
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-purple-600 to-cyan-400 text-white font-bold text-xs shadow-[0_0_14px_rgba(99,102,241,0.4)]">
            N
          </div>
        )}
      </div>

      <div className={`flex max-w-[92%] sm:max-w-[85%] flex-col gap-1.5 ${isUser ? "items-end" : "items-start"}`}>
        {/* Name and Model Badge */}
        <div className="flex items-center gap-2 px-1">
          <span className="text-xs font-medium text-ink-200">
            {isUser ? (userName ? userName : "You") : "Nexus CollabAI"}
          </span>
          {!isUser && (() => {
            const badge = getModelBadge(message.aiMetadata);
            return (
              <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-cyan-300 border border-cyan-500/30 bg-cyan-950/40 px-1.5 py-0.5 rounded font-mono">
                <span>{badge.name}</span>
                {badge.isFallback && (
                  <span
                    className="text-[9px] text-amber-300 font-sans normal-case bg-amber-500/20 border border-amber-500/30 px-1 rounded"
                    title={`Fell back from ${badge.fallbackFrom}`}
                  >
                    Fallback
                  </span>
                )}
              </span>
            );
          })()}
          <span className="text-[10px] text-ink-500">
            {formatMessageTime(message.createdAt)}
          </span>
        </div>

        {/* Message Bubble Card */}
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed relative w-full ${
            isUser
              ? "bg-[#131927]/90 border border-indigo-500/30 text-white rounded-tr-sm shadow-lg"
              : "bg-[#0b0f17]/90 border border-white/[0.08] text-ink-100 rounded-tl-sm shadow-xl hover:border-indigo-500/30 transition-colors"
          }`}
        >
          {message.attachments?.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2.5">
              {message.attachments.map((a, idx) => {
                const isImg = a.mimeType?.startsWith("image/");
                if (isImg) {
                  return (
                    <ChatImageAttachment
                      key={a.publicId || idx}
                      url={a.url}
                      size={a.size}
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

          <div className="prose-invert prose-sm max-w-none text-ink-100 [&_p]:my-1.5 [&_ul]:my-2 [&_ol]:my-2 [&_li]:my-0.5 [&_h1]:text-white [&_h2]:text-white [&_h3]:text-white">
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
                code({ node, inline, className, children, ...props }: any) {
                  const match = /language-(\w+)/.exec(className || "");
                  const codeString = String(children).replace(/\n$/, "");
                  if (!inline && (match || codeString.includes("\n"))) {
                    return (
                      <CodeBlockWithRunner
                        language={match ? match[1] : "typescript"}
                        code={codeString}
                      />
                    );
                  }
                  return (
                    <code
                      className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-cyan-300 text-xs"
                      {...props}
                    >
                      {children}
                    </code>
                  );
                },
              }}
            >
              {message.content}
            </ReactMarkdown>
          </div>
        </div>

        {/* Action Buttons (Copy, Fork) */}
        <div className="flex items-center gap-3 px-1 mt-0.5 opacity-80 group-hover:opacity-100 transition-opacity">
          <button
            className="flex items-center gap-1 text-[11px] text-ink-400 hover:text-cyan-300 transition-colors"
            onClick={handleCopy}
            title="Copy message"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>

          {onFork && (
            <button
              className="flex items-center gap-1 text-[11px] text-ink-400 hover:text-cyan-300 transition-colors"
              onClick={() => onFork(message)}
              title="Branch from this message"
            >
              <GitBranch className="h-3 w-3 text-cyan-400" />
              <span>Branch</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function MessageBubbleIcon() {
  return <UserIcon className="h-4 w-4" />;
}

