import { Link } from "react-router-dom";
import { GitBranch, MessagesSquare, Sparkles, Users } from "lucide-react";
import { Starfield } from "@/components/layout/Starfield";

const FEATURES = [
  {
    icon: MessagesSquare,
    title: "Personal & shared chats",
    body: "Keep a private workspace for your own thinking, and open a collaborative one when the team needs to reason together.",
  },
  {
    icon: GitBranch,
    title: "Branch without breaking anything",
    body: "Fork a conversation at any message to chase an idea. The main thread stays untouched the whole time.",
  },
  {
    icon: Users,
    title: "Real teamwork, not turn-taking",
    body: "Invite teammates, see who's online, watch responses land live — the same conversation, everyone present.",
  },
  {
    icon: Sparkles,
    title: "Prompt help built in",
    body: "Turn a rough idea into a well-formed prompt in one click, then send it straight into the conversation.",
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen">
      <Starfield />
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="brand-text text-lg tracking-tight">Nexus CollabAI</span>
        <div className="flex items-center gap-3">
          <Link to="/login" className="btn-ghost">
            Sign in
          </Link>
          <Link to="/login" className="btn-primary">
            Get started
          </Link>
        </div>
      </nav>

      <header className="relative mx-auto flex max-w-6xl flex-col items-start gap-6 overflow-hidden px-6 pb-24 pt-16 md:pt-24">
        <BranchSignature />
        <h1 className="max-w-2xl font-display text-4xl leading-[1.1] text-ink-50 md:text-6xl">
          One conversation.
          <br />
          Every direction it could go.
        </h1>
        <p className="max-w-xl text-base text-ink-300 md:text-lg">
          Nexus CollabAI is where you and your team think out loud with an AI — together, in the open, or
          quietly forked off into your own line of thought when you need the room.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/login" className="btn-primary px-6 py-3 text-base">
            Sign in with Google
          </Link>
          <Link to="/guest" className="btn-secondary px-6 py-3 text-base">
            Continue as guest
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-6 md:grid-cols-2">
          {FEATURES.map((f) => (
            <div key={f.title} className="panel p-6 border-ink-800 bg-ink-900/60 backdrop-blur-sm transition-all duration-300 hover:shadow-glow hover:-translate-y-1 hover:border-signal-500/50 cursor-default group">
              <f.icon className="mb-4 h-6 w-6 text-signal-soft transition-transform group-hover:scale-110 group-hover:text-signal" />
              <h3 className="mb-2 font-display text-lg text-ink-100 group-hover:text-white transition-colors">{f.title}</h3>
              <p className="text-sm leading-relaxed text-ink-400 group-hover:text-ink-300 transition-colors">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-ink-800 py-8 text-center text-xs text-ink-500">
        Nexus CollabAI — built as a full-stack collaborative AI platform.
      </footer>
    </div>
  );
}

/** The page's signature element: a literal branching line, since forking a
 * conversation without disturbing the original is the product's core idea. */
function BranchSignature() {
  return (
    <svg
      viewBox="0 0 600 160"
      className="pointer-events-none absolute -right-16 -top-6 hidden w-[560px] opacity-70 md:block"
      aria-hidden="true"
    >
      <path d="M0 40 H220" stroke="#6C7CFF" strokeWidth="2" fill="none" />
      <circle cx="220" cy="40" r="4" fill="#6C7CFF" />
      <path d="M220 40 C 280 40, 300 40, 340 20 H 560" stroke="#A855F7" strokeWidth="2" fill="none" />
      <path d="M220 40 C 280 40, 300 40, 340 80 H 520" stroke="#F472B6" strokeWidth="2" fill="none" opacity="0.5" />
      <path d="M340 80 C 380 80, 390 80, 420 110 H 560" stroke="#F472B6" strokeWidth="2" fill="none" opacity="0.3" />
      <circle cx="340" cy="20" r="3" fill="#A855F7" />
      <circle cx="340" cy="80" r="3" fill="#F472B6" opacity="0.6" />
    </svg>
  );
}
