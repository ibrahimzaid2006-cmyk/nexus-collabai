import { useEffect, useRef, useState, useMemo } from "react";
import { Sparkles, ArrowDown } from "lucide-react";
import { Message } from "@/types";
import { MessageBubble } from "./MessageBubble";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";

function formatDateDivider(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  
  const isToday = date.getDate() === now.getDate() && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday = date.getDate() === yesterday.getDate() && date.getMonth() === yesterday.getMonth() && date.getFullYear() === yesterday.getFullYear();
  
  if (isToday) return "Today";
  if (isYesterday) return "Yesterday";
  return date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

export function MessageList({
  messages,
  isLoading,
  userName,
  onFork,
}: {
  messages: Message[];
  isLoading: boolean;
  userName?: string;
  onFork?: (message: Message) => void;
}) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const isScrolledUpRef = useRef(false);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    // Auto-scroll when new messages arrive only if the user is already near the bottom
    if (!isScrolledUpRef.current) {
      scrollToBottom();
    }
  }, [messages.length]);

  const handleScroll = () => {
    if (!listRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = listRef.current;
    // Show button if scrolled up more than 200px
    const isScrolledUp = scrollHeight - scrollTop - clientHeight > 200;
    isScrolledUpRef.current = isScrolledUp;
    setShowScrollToBottom(isScrolledUp);
  };

  const messageGroups = useMemo(() => {
    const groups: { date: string; messages: Message[] }[] = [];
    let currentDate = "";

    messages.forEach((m) => {
      const dateStr = new Date(m.createdAt).toDateString();
      if (dateStr !== currentDate) {
        currentDate = dateStr;
        groups.push({ date: m.createdAt, messages: [m] });
      } else {
        groups[groups.length - 1].messages.push(m);
      }
    });

    return groups;
  }, [messages]);

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <EmptyState
          icon={<Sparkles className="h-6 w-6 text-nebula-400" />}
          title="Start the conversation"
          description="Ask a question, paste some code, or drop in an image. Nexus will pick up from here."
        />
      </div>
    );
  }

  return (
    <div 
      className="flex-1 overflow-y-auto px-4 py-2 md:px-8 relative scroll-smooth"
      ref={listRef}
      onScroll={handleScroll}
    >
      <div className="mx-auto max-w-3xl pb-4">
        {messageGroups.map((group, i) => (
          <div key={`group-${i}`}>
            <div className="flex justify-center my-6">
              <span className="text-xs font-medium text-ink-400 bg-[#0c1017]/90 px-3 py-1 rounded-full border border-white/[0.08] shadow-sm">
                {formatDateDivider(group.date)}
              </span>
            </div>
            {group.messages.map((m) => (
              <MessageBubble key={m._id} message={m} userName={userName} onFork={onFork} />
            ))}
          </div>
        ))}
        <div ref={bottomRef} className="h-4" />
      </div>
      
      {showScrollToBottom && (
        <button
          onClick={scrollToBottom}
          className="fixed bottom-24 right-8 p-3 rounded-full bg-[#0c1017] border border-cyan-500/40 text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.3)] hover:border-cyan-400 hover:text-white transition-all z-10 flex items-center justify-center"
          title="Jump to bottom"
        >
          <ArrowDown className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
