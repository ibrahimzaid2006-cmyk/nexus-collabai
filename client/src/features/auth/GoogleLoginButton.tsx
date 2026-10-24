import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useGoogleLogin } from "@/hooks/useAuth";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: Record<string, unknown>) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
          prompt?: (momentListener?: (notification: unknown) => void) => void;
        };
      };
    };
  }
}

/**
 * Renders the real Google Identity Services button. Requires the GSI
 * script (loaded once in index.html) and VITE_GOOGLE_CLIENT_ID to be set;
 * see client/.env.example.
 */
export function GoogleLoginButton({ redirectTo = "/dashboard" }: { redirectTo?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const login = useGoogleLogin();
  const navigate = useNavigate();

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId || !window.google || !containerRef.current) return;

    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: async (response: { credential: string }) => {
        await login.mutateAsync(response.credential);
        navigate(redirectTo);
      },
    });

    window.google.accounts.id.renderButton(containerRef.current, {
      theme: "filled_black",
      size: "large",
      shape: "pill",
      width: 280,
    });
  }, [login, navigate, redirectTo]);

  if (!import.meta.env.VITE_GOOGLE_CLIENT_ID) {
    return (
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-300">
        Set VITE_GOOGLE_CLIENT_ID in client/.env to enable Google sign-in.
      </div>
    );
  }

  return <div ref={containerRef} />;
}
