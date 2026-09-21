import { Link, Navigate } from "react-router-dom";
import { GoogleLoginButton } from "@/features/auth/GoogleLoginButton";
import { useCurrentUser } from "@/hooks/useAuth";
import { Starfield } from "@/components/layout/Starfield";

export function LoginPage() {
  const { data: user, isLoading } = useCurrentUser();

  if (!isLoading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <Starfield />
      <div className="panel w-full max-w-sm p-8 text-center">
        <span className="brand-text text-xl">Nexus CollabAI</span>
        <p className="mt-2 text-sm text-ink-400">
          Sign in to pick up your chats, or start a fresh conversation.
        </p>
        <div className="mt-6 flex justify-center">
          <GoogleLoginButton />
        </div>

        <div className="my-5 flex items-center gap-3 text-xs text-ink-600">
          <span className="h-px flex-1 bg-ink-700" />
          OR
          <span className="h-px flex-1 bg-ink-700" />
        </div>

        <Link to="/guest" className="btn-secondary w-full">
          Continue without account
        </Link>

        <p className="mt-6 text-xs text-ink-500">
          By continuing you agree this is a demo project and not a production login flow.
        </p>
      </div>
    </div>
  );
}
