import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  Bot,
  Info,
  Loader2,
  MessageSquare,
  MessagesSquare,
  Sparkles,
  Users,
  WifiOff,
} from "lucide-react";
import { useTeamChat } from "@/hooks/useTeamChat";
import { usePresence } from "@/hooks/usePresence";
import { TeamMessageBubble } from "./TeamMessageBubble";
import { TeamChatComposer } from "./TeamChatComposer";
import { Spinner } from "@/components/ui/Spinner";
import { MessageAttachment } from "@/types";
import { useUIStore } from "@/store/uiStore";

export function TeamChatPanel({ workspaceId }: { workspaceId: string }) {
  const {
    messages,
    isLoading,
    isError,
    error,
    hasMore,
    isLoadingOlder,
    loadOlderMessages,
    sendMessage,
    isSending,
    typingUsers,
    isAiGenerating,
    aiError,
    notifyTyping,
    isConnected,
  } = useTeamChat(workspaceId);

  const { onlineUserIds } = usePresence(workspaceId);
  const addNotification = useUIStore((s) => s.addNotification);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [isAutoScrollLocked, setIsAutoScrollLocked] = useState(true);

  // Auto-scroll logic: scroll to bottom on initial load and when new messages arrive if locked
  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  useEffect(() => {
    if (isAutoScrollLocked) {
      scrollToBottom("auto");
    }
  }, [messages.length, isAiGenerating, aiError]);

  // Track scroll position to determine if user scrolled up
  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const { scrollTop, scrollHeight, clientHeight } = container;
    const distanceFromBottom = scrollHeight - (scrollTop + clientHeight);

    const isNearBottom = distanceFromBottom < 100;
    setIsAutoScrollLocked(isNearBottom);
    setShowScrollBottom(!isNearBottom);
  };

  const handleSend = async (
    content: string,
    attachments: MessageAttachment[],
    askAi?: boolean
  ) => {
    try {
      setIsAutoScrollLocked(true);
      await sendMessage({ content, attachments, askAi });
      setTimeout(() => scrollToBottom("smooth"), 50);
    } catch (err: any) {
      console.error("Failed to send team message:", err);
      addNotification(err?.message || "Failed to send message. Please try again.", "error");
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-ink-400">
        <Spinner />
        <p className="mt-3 text-sm">Loading workspace team chat...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-ink-300">
        <AlertCircle className="h-10 w-10 text-red-400 mb-2" />
        <h3 className="text-base font-semibold text-ink-100">Failed to load Team Chat</h3>
        <p className="mt-1 text-sm text-ink-400">
          {(error as any)?.message || "You may not have permission to access this workspace."}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-ink-950/40 relative">
      {/* Team Chat Subheader */}
      <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#0c1017]/80 px-6 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 shadow-[0_0_10px_rgba(6,182,212,0.2)]">
            <MessagesSquare className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-ink-100">Team Chat</h2>
              <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {onlineUserIds.length || 1} online
              </span>
            </div>
            <p className="text-xs text-ink-400">
              Shared workspace channel for real-time team collaboration
            </p>
          </div>
        </div>

        {/* AI Teammate Pill */}
        <div className="hidden sm:flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-purple-500/30 bg-purple-500/10 px-2.5 py-1 text-xs text-purple-300">
            <Sparkles className="h-3.5 w-3.5 text-purple-400" />
            <span className="font-medium">Nexus AI Teammate:</span>
            <span className="text-ink-400">Mention @Nexus to summon</span>
          </div>
        </div>
      </div>

      {/* Disconnected / Reconnecting banner */}
      {!isConnected && (
        <div className="flex items-center justify-center gap-2 bg-amber-500/10 border-b border-amber-500/20 px-4 py-1.5 text-xs text-amber-300">
          <WifiOff className="h-3.5 w-3.5" />
          <span>Reconnecting to real-time chat server...</span>
        </div>
      )}

      {/* AI Error Alert */}
      {aiError && (
        <div className="mx-6 mt-3 flex items-center justify-between rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-300">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{aiError}</span>
          </div>
        </div>
      )}

      {/* Messages Scroll Area */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-1"
      >
        {/* Pagination: Load older messages */}
        {hasMore && (
          <div className="flex justify-center pb-3">
            <button
              onClick={loadOlderMessages}
              disabled={isLoadingOlder}
              className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-ink-300 hover:text-white hover:bg-white/[0.08] transition-colors disabled:opacity-50"
            >
              {isLoadingOlder ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Loading earlier messages...</span>
                </>
              ) : (
                <span>Load earlier messages</span>
              )}
            </button>
          </div>
        )}

        {/* Empty State */}
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-16 text-center animate-fade-in">
            <div className="relative mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-signal-500/20 to-nebula-500/20 border border-signal-500/30">
              <MessagesSquare className="h-7 w-7 text-signal-400" />
              <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink-950 border border-nebula-500 text-nebula-300">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
            </div>
            <h3 className="text-base font-semibold text-ink-100">Welcome to Workspace Team Chat</h3>
            <p className="mt-1 max-w-md text-xs sm:text-sm text-ink-400 leading-relaxed">
              This is the shared channel for everyone in this workspace. All members see messages in real time.
              Type <span className="text-nebula-300 font-medium">@Nexus</span> or click{" "}
              <span className="text-nebula-300 font-medium">Ask AI</span> whenever you want the AI teammate to weigh in!
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-2 max-w-lg">
              <button
                onClick={() => handleSend("Hey team! Welcome to our workspace channel. 👋", [])}
                className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-ink-300 hover:border-cyan-500/40 hover:text-white transition-all"
              >
                👋 Say hi to the team
              </button>
              <button
                onClick={() =>
                  handleSend(
                    "@Nexus what should our team focus on first based on our workspace goals?",
                    [],
                    true
                  )
                }
                className="rounded-xl border border-nebula-500/30 bg-nebula-500/10 px-3 py-1.5 text-xs text-nebula-300 hover:bg-nebula-500/20 transition-all flex items-center gap-1.5"
              >
                <Sparkles className="h-3 w-3" />
                Ask @Nexus for project guidance
              </button>
            </div>
          </div>
        ) : (
          messages.map((msg) => <TeamMessageBubble key={msg._id} message={msg} />)
        )}

        {/* AI Generating Indicator Banner */}
        {isAiGenerating && (
          <div className="flex items-center gap-3 py-2 px-3 my-2 rounded-xl border border-nebula-500/30 bg-nebula-950/40 text-nebula-200 animate-pulse max-w-md shadow-glow-subtle">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-nebula-500 to-signal-500 text-white font-bold text-xs">
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-medium text-nebula-300">Nexus</span>
              <span className="text-ink-400">is thinking and generating a reply...</span>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-nebula-400" />
            </div>
          </div>
        )}

        {/* AI Error Banner */}
        {aiError && (
          <div className="flex items-center justify-between gap-3 py-2 px-3 my-2 rounded-xl border border-amber-500/30 bg-amber-950/30 text-amber-200 max-w-lg shadow-sm">
            <div className="flex items-center gap-2 text-xs">
              <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
              <span>{aiError}</span>
            </div>
            <button
              onClick={() => handleSend("@Nexus please try again", [], true)}
              className="shrink-0 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 px-2.5 py-1 text-xs font-medium text-amber-300 transition-colors"
            >
              Retry AI
            </button>
          </div>
        )}

        {/* Member Typing Indicator */}
        {typingUsers.length > 0 && (
          <div className="flex items-center gap-2 px-3 py-1 text-xs text-ink-400 italic">
            <div className="flex gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-signal-400 animate-bounce" style={{ animationDelay: "0ms" }} />
              <span className="h-1.5 w-1.5 rounded-full bg-signal-400 animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="h-1.5 w-1.5 rounded-full bg-signal-400 animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
            <span>
              {typingUsers.length === 1
                ? `${typingUsers[0]} is typing...`
                : `${typingUsers.slice(0, 2).join(", ")} and others are typing...`}
            </span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Floating Scroll to Bottom Button */}
      {showScrollBottom && (
        <button
          onClick={() => {
            setIsAutoScrollLocked(true);
            scrollToBottom("smooth");
          }}
          className="absolute bottom-24 right-8 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-[#0c1017] text-cyan-300 border border-cyan-500/40 shadow-[0_0_15px_rgba(6,182,212,0.3)] hover:border-cyan-400 hover:text-white transition-all animate-scale-in"
          title="Scroll to latest messages"
        >
          <ArrowDown className="h-4 w-4" />
        </button>
      )}

      {/* Message Composer */}
      <TeamChatComposer
        onSend={handleSend}
        onType={notifyTyping}
        sending={isSending}
        disabled={!isConnected}
      />
    </div>
  );
}

