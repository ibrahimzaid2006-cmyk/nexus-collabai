import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useGoogleLogin } from "@/hooks/useAuth";
import { useUIStore } from "@/store/uiStore";
import { getSafeRedirectPath } from "@/utils/safeRedirect";
import { clearActiveGsiCallback, renderGoogleButtonOnce, GsiCredentialCallback } from "./gsi";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: Record<string, unknown>) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
          prompt?: (momentListener?: (notification: unknown) => void) => void;
          disableAutoSelect?: () => void;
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
  const addNotification = useUIStore((s) => s.addNotification);
  const safeRedirectTo = getSafeRedirectPath(redirectTo, "/dashboard");
  const loginMutateRef = useRef(login.mutateAsync);
  const navigateRef = useRef(navigate);
  const addNotificationRef = useRef(addNotification);
  const redirectToRef = useRef(safeRedirectTo);

  useEffect(() => {
    loginMutateRef.current = login.mutateAsync;
    navigateRef.current = navigate;
    addNotificationRef.current = addNotification;
    redirectToRef.current = safeRedirectTo;
  }, [login.mutateAsync, navigate, addNotification, safeRedirectTo]);

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) return;

    let cancelled = false;
    let timer: number | undefined;
    let attempts = 0;

    const handleCredential: GsiCredentialCallback = async (response) => {
      try {
        await loginMutateRef.current(response.credential);
        if (redirectToRef.current) {
          navigateRef.current(redirectToRef.current);
        }
      } catch (err: any) {
        console.error("Google sign-in error:", err);
        addNotificationRef.current(err?.message || "Google Sign-In failed", "error");
      }
    };

    const initGsi = () => {
      if (cancelled || !containerRef.current) return false;
      return renderGoogleButtonOnce(
        containerRef.current,
        clientId,
        handleCredential,
        {
          theme: "filled_black",
          size: "large",
          shape: "pill",
          width: 280,
        }
      );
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

  if (!import.meta.env.VITE_GOOGLE_CLIENT_ID) {
    return (
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-300">
        Set VITE_GOOGLE_CLIENT_ID in client/.env to enable Google sign-in.
      </div>
    );
  }

  return <div ref={containerRef} />;
}
