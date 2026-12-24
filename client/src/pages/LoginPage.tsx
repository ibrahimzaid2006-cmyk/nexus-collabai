import { useEffect, useRef } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { Starfield } from "@/components/layout/Starfield";
import { useCurrentUser, useGoogleLogin } from "@/hooks/useAuth";
import { useUIStore } from "@/store/uiStore";
import { getSafeRedirectPath } from "@/utils/safeRedirect";
import { clearActiveGsiCallback, renderGoogleButtonOnce, GsiCredentialCallback } from "@/features/auth/gsi";

const FEATURES = [
  {
    title: "Personal & shared chats",
    body: "Keep a private workspace for your own thinking, and open a collaborative one when the team needs to reason together.",
  },
  {
    title: "Branch without breaking anything",
    body: "Fork a conversation at any message to chase an idea. The main thread stays untouched the whole time.",
  },
  {
    title: "Real teamwork, not turn-taking",
    body: "Invite teammates, see who's online, watch responses land live — the same conversation, everyone present.",
  },
  {
    title: "Prompt help built in",
    body: "Turn a rough idea into a well-formed prompt in one click, then send it straight into the conversation.",
  },
];

const STARTER_PROMPTS = [
  "Explain Redis token caching",
  "Build a React 19 server action",
  "Debug async Python loop",
];

export function LoginPage() {
  const { data: user, isLoading } = useCurrentUser();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = getSafeRedirectPath(searchParams.get("redirect"), "/dashboard");
  const login = useGoogleLogin();
  const addNotification = useUIStore((s) => s.addNotification);
  const googleBtnContainerRef = useRef<HTMLDivElement>(null);
  const loginMutateRef = useRef(login.mutateAsync);
  const navigateRef = useRef(navigate);
  const addNotificationRef = useRef(addNotification);
  const redirectRef = useRef(redirect);

  useEffect(() => {
    loginMutateRef.current = login.mutateAsync;
    navigateRef.current = navigate;
    addNotificationRef.current = addNotification;
    redirectRef.current = redirect;
  }, [login.mutateAsync, navigate, addNotification, redirect]);

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) return;

    let cancelled = false;
    let timer: number | undefined;
    let attempts = 0;

    const handleCredential: GsiCredentialCallback = async (response) => {
      try {
        await loginMutateRef.current(response.credential);
        navigateRef.current(redirectRef.current);
      } catch (err: any) {
        addNotificationRef.current(err?.message || "Google Sign-In failed", "error");
      }
    };

    const initGsi = () => {
      if (cancelled || !googleBtnContainerRef.current) return false;
      try {
        return renderGoogleButtonOnce(
          googleBtnContainerRef.current,
          clientId,
          handleCredential,
          {
            theme: "filled_black",
            size: "large",
            shape: "pill",
            width: 200,
          }
        );
      } catch (e) {
        console.warn("Google identity initialization warning", e);
        return true;
      }
    };

    if (!initGsi()) {
      timer = window.setInterval(() => {
        attempts += 1;
        if (initGsi() || attempts >= 25) {
          if (timer !== undefined) window.clearInterval(timer);
        }
      }, 200);
    }

    return () => {
      cancelled = true;
      clearActiveGsiCallback(handleCredential);
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, []);

  if (!isLoading && user) {
    return <Navigate to={redirect} replace />;
  }

  const handleSelectStarterPrompt = (prompt: string) => {
    navigate(`/guest?prompt=${encodeURIComponent(prompt)}`);
  };

  const handleGoogleClick = () => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (clientId && window.google?.accounts?.id?.prompt) {
      window.google.accounts.id.prompt();
    } else {
      // If no Google Client ID configured in local environment, gracefully direct to guest experience
      navigate("/guest");
    }
  };

  return (
    <div className="min-h-screen bg-[#080b11] text-ink-100 flex flex-col justify-between relative overflow-x-hidden selection:bg-indigo-500/30 selection:text-white">
      <Starfield />

      {/* Top Navbar matching Image */}
      <div className="w-full px-4 sm:px-6 pt-5 sm:pt-6 z-20">
        <nav className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 sm:px-6 py-2.5 rounded-2xl border border-white/[0.08] bg-[#0c1017]/80 backdrop-blur-xl shadow-xl">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            <span className="font-display text-sm font-semibold text-white tracking-tight">Nexus CollabAI</span>
          </div>
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              onClick={handleGoogleClick}
              className="px-4 py-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] text-xs font-medium text-ink-200 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              Sign in
            </button>
            <button
              onClick={handleGoogleClick}
              className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 text-xs font-semibold text-white shadow-[0_0_15px_rgba(99,102,241,0.4)] hover:shadow-[0_0_20px_rgba(99,102,241,0.6)] transition-all cursor-pointer"
            >
              Get started
            </button>
          </div>
        </nav>
      </div>

      {/* Hero Section with Symmetrical Branching Curves matching Image */}
      <header className="relative w-full max-w-[1400px] mx-auto flex items-center justify-between px-2 sm:px-4 pt-6 sm:pt-8 pb-8 sm:pb-10 z-10">
        {/* Left Branching Graphic */}
        <div className="hidden lg:flex flex-1 items-center justify-end pr-3 select-none pointer-events-none relative h-36">
          <svg className="w-full h-full overflow-visible" viewBox="0 0 350 120" fill="none" preserveAspectRatio="none">
            <defs>
              <filter id="glow-cyan-left-login" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#06b6d4" floodOpacity="0.8" />
              </filter>
              <filter id="glow-purple-left-login" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#8b5cf6" floodOpacity="0.8" />
              </filter>
            </defs>
            {/* Top Cyan Trail */}
            <path
              d="M 0 20 C 180 20, 260 60, 350 60"
              stroke="#06b6d4"
              strokeWidth="2.5"
              strokeOpacity="0.9"
              filter="url(#glow-cyan-left-login)"
            />
            {/* Middle Teal/Cyan Trail */}
            <path
              d="M 0 60 C 160 60, 240 60, 350 60"
              stroke="#22d3ee"
              strokeWidth="2"
              strokeOpacity="0.8"
            />
            {/* Bottom Violet Trail */}
            <path
              d="M 0 100 C 180 100, 260 60, 350 60"
              stroke="#8b5cf6"
              strokeWidth="2.5"
              strokeOpacity="0.9"
              filter="url(#glow-purple-left-login)"
            />
          </svg>
          <div className="absolute right-0 flex items-center gap-1.5 px-3 py-1 rounded-full border border-cyan-500/40 bg-[#0d1424] text-xs font-medium text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.35)]">
            <Sparkles className="h-3 w-3 text-cyan-400" />
            <span>Prompt</span>
          </div>
        </div>

        {/* Center Hero Content */}
        <div className="w-full max-w-2xl mx-auto flex flex-col items-center text-center px-4 shrink-0">
          <h1 className="font-display text-3xl sm:text-4xl md:text-[50px] font-bold tracking-tight text-white leading-[1.12] mb-3.5 sm:mb-4">
            One conversation.
            <br />
            <span className="bg-gradient-to-r from-cyan-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
              Every direction it could go.
            </span>
          </h1>
          <p className="max-w-xl text-xs sm:text-[13px] text-ink-300 leading-relaxed mb-6 sm:mb-7">
            Nexus CollabAI is where you and your team think out loud with an AI — together, in the open, or quietly forked off into your own line of thought when you need the room.
          </p>

          {/* CTA Buttons matching Image */}
          <div className="flex flex-wrap items-center justify-center gap-3 relative">
            <div className="relative inline-flex items-center overflow-hidden rounded-xl shadow-[0_0_20px_rgba(99,102,241,0.5)] hover:shadow-[0_0_28px_rgba(99,102,241,0.7)] transition-all hover:scale-[1.02] active:scale-[0.98]">
              <button
                type="button"
                onClick={handleGoogleClick}
                className="flex items-center gap-2.5 px-5 sm:px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 text-xs sm:text-sm font-semibold text-white cursor-pointer"
              >
                {/* Google 4-Color Icon */}
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Sign in with Google</span>
              </button>
              {/* Invisible Google GIS container layer if enabled */}
              <div
                ref={googleBtnContainerRef}
                className="absolute inset-0 opacity-0 pointer-events-auto cursor-pointer flex items-center justify-center overflow-hidden"
              />
            </div>

            <Link
              to="/guest"
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-white/[0.1] bg-[#0c1017]/90 text-xs sm:text-sm font-medium text-ink-200 hover:text-white hover:bg-white/[0.06] hover:border-white/20 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              <span>Continue as guest</span>
            </Link>
          </div>
        </div>

        {/* Right Branching Graphic */}
        <div className="hidden lg:flex flex-1 items-center justify-start pl-3 select-none pointer-events-none relative h-36">
          <svg className="w-full h-full overflow-visible" viewBox="0 0 350 120" fill="none" preserveAspectRatio="none">
            <defs>
              <filter id="glow-cyan-right-login" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#06b6d4" floodOpacity="0.8" />
              </filter>
              <filter id="glow-purple-right-login" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#a855f7" floodOpacity="0.8" />
              </filter>
            </defs>
            {/* Top Cyan Trail */}
            <path
              d="M 0 60 C 90 60, 170 20, 350 20"
              stroke="#22d3ee"
              strokeWidth="2.5"
              strokeOpacity="0.9"
              filter="url(#glow-cyan-right-login)"
            />
            {/* Middle Purple Trail */}
            <path
              d="M 0 60 C 90 60, 180 60, 350 60"
              stroke="#a855f7"
              strokeWidth="2"
              strokeOpacity="0.8"
              filter="url(#glow-purple-right-login)"
            />
            {/* Bottom Cyan Trail */}
            <path
              d="M 0 60 C 90 60, 170 100, 350 100"
              stroke="#06b6d4"
              strokeWidth="2.5"
              strokeOpacity="0.9"
              filter="url(#glow-cyan-right-login)"
            />
          </svg>
        </div>
      </header>

      {/* Core Features 4-Grid matching Image */}
      <section className="mx-auto w-full max-w-5xl px-4 sm:px-6 pb-6 z-10">
        <div className="mb-3">
          <h2 className="text-sm font-semibold text-white tracking-tight">Core Features</h2>
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-white/[0.08] bg-[#0c1017]/80 p-4 sm:p-5 shadow-xl backdrop-blur-xl transition-all duration-300 hover:border-indigo-500/30 hover:bg-[#0c1017]"
            >
              <h3 className="mb-2 text-xs sm:text-[13px] font-semibold text-white tracking-tight">{f.title}</h3>
              <p className="text-[11px] leading-relaxed text-ink-400">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Guest Mode Quick AI Chat Inset Card matching Image */}
      <section className="mx-auto w-full max-w-xl px-4 sm:px-6 pb-8 z-10">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 p-4 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs sm:text-sm font-semibold text-white">Guest Mode Quick AI Chat</span>
            <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium text-cyan-300 bg-cyan-950/50 border border-cyan-500/30">
              <Sparkles className="h-3 w-3 text-cyan-400" />
              <span>Gemini 3.6 Flash</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                onClick={() => handleSelectStarterPrompt(prompt)}
                className="px-3.5 py-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] hover:border-cyan-500/40 text-xs text-ink-300 hover:text-white transition-all text-left cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
