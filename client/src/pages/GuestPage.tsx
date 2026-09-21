import { FormEvent, useRef, useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Send, Settings, SquarePen, LogIn, Sparkles, Loader2, Bot, User } from "lucide-react";
import { Starfield } from "@/components/layout/Starfield";
import { api } from "@/services/api";

interface GuestMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export function GuestPage() {
  const [messages, setMessages] = useState<GuestMessage[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: GuestMessage = {
      id: Date.now().toString(),
      role: "user",
      content: trimmed,
    };

    const updatedHistory = [...messages, userMsg];
    setMessages(updatedHistory);
    setText("");
    setLoading(true);
    setError(null);

    try {
      const { data } = await api.post<{ reply: string; model?: string }>("/api/ai/guest", {
        message: trimmed,
        history: updatedHistory.map((m) => ({ role: m.role, content: m.content })),
      });

      const aiMsg: GuestMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.reply,
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      console.error("Guest AI chat error:", err);
      setError(
        err.response?.data?.message ||
          "Sorry, couldn't get a response right now. Please try again or sign in."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleNewChat = () => {
    setMessages([]);
    setText("");
    setError(null);
  };

  return (
    <div className="flex h-screen overflow-hidden">
      <Starfield />

      {/* Left Navigation */}
      <nav className="flex w-16 flex-col items-center gap-3 border-r border-ink-800/70 bg-ink-950/50 py-4 backdrop-blur-xl z-20 shrink-0">
        <Link to="/" className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-cosmic-gradient font-display text-sm font-semibold text-white shadow-glow">
          N
        </Link>
        <button
          title="New chat"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-800/70 text-ink-300 hover:bg-ink-700 hover:text-ink-100 transition-colors"
          onClick={handleNewChat}
        >
          <SquarePen className="h-4 w-4" />
        </button>
        <Link
          to="/login"
          title="Settings (Sign in required)"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-500 hover:bg-ink-800/70 hover:text-ink-200 transition-colors"
        >
          <Settings className="h-4 w-4" />
        </Link>
        <Link
          to="/login"
          title="Sign in to save chats"
          className="mt-auto flex h-10 w-10 items-center justify-center rounded-xl text-ink-500 hover:bg-ink-800/70 hover:text-signal transition-colors"
        >
          <LogIn className="h-4 w-4" />
        </Link>
      </nav>

      {/* Main Chat Area */}
      <div className="flex flex-1 flex-col overflow-hidden relative z-10">
        {/* Guest Banner */}
        <header className="flex items-center justify-between border-b border-ink-800/70 bg-ink-950/40 px-6 py-2.5 backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs text-ink-400">
            <span className="flex h-2 w-2 rounded-full bg-branch animate-pulse" />
            <span>Guest Mode — Explore Nexus CollabAI</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-ink-500 hidden sm:inline">Guest chats are temporary</span>
            <Link to="/login" className="btn-primary !py-1 !px-3 text-xs">
              Sign in to save
            </Link>
          </div>
        </header>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center px-4">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-cosmic-gradient shadow-glow">
                <span className="font-display text-2xl font-semibold text-white">N</span>
              </div>
              <h1 className="brand-text font-display text-3xl font-semibold mb-2">Nexus CollabAI</h1>
              <p className="max-w-md text-sm text-ink-400 mb-8">
                Welcome to Guest Mode! Ask any question, test AI responses, or brainstorm code right here.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg w-full">
                {[
                  "Explain quantum computing in simple terms",
                  "Write a JavaScript function to reverse a string",
                  "How do gravitational waves work in space?",
                  "Give me 5 creative ideas for a team project",
                ].map((sample, i) => (
                  <button
                    key={i}
                    onClick={() => setText(sample)}
                    className="panel p-3 text-left text-xs text-ink-300 hover:text-ink-100 hover:border-signal/50 transition-colors"
                  >
                    "{sample}"
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-4">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {m.role === "assistant" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cosmic-gradient text-white shadow-glow">
                      <Sparkles className="h-4 w-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-signal text-white rounded-br-none shadow-glow"
                        : "panel bg-ink-900/80 text-ink-100 rounded-bl-none border-ink-700/80"
                    }`}
                  >
                    {m.content}
                  </div>
                  {m.role === "user" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-800 text-ink-300">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="flex gap-3 justify-start">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cosmic-gradient text-white shadow-glow animate-pulse">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div className="panel bg-ink-900/80 p-3 rounded-2xl rounded-bl-none border-ink-700 flex items-center gap-2 text-ink-400 text-xs">
                    <Loader2 className="h-4 w-4 animate-spin text-signal" />
                    <span>Thinking...</span>
                  </div>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 text-center">
                  {error}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="border-t border-ink-800/70 bg-ink-950/60 p-4 backdrop-blur-xl">
          <form onSubmit={handleSubmit} className="mx-auto max-w-3xl">
            <div className="panel flex items-center gap-2 p-2">
              <input
                className="flex-1 bg-transparent px-3 py-2 text-sm text-ink-100 outline-none placeholder:text-ink-500"
                placeholder="Type your message to Nexus AI…"
                value={text}
                onChange={(e) => setText(e.target.value)}
                autoFocus
                disabled={loading}
              />
              <button
                type="submit"
                className="btn-primary !px-3"
                disabled={!text.trim() || loading}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
            <div className="mt-2 flex justify-between items-center text-[11px] text-ink-500 px-1">
              <span>Nexus CollabAI Guest Session</span>
              <Link to="/" className="hover:text-ink-300 transition-colors">
                ← Back to home
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
