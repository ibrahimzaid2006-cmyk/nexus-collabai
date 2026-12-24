import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { disconnectSocket } from "@/services/socket";
import { useAuthStore } from "@/store/authStore";
import { useUIStore } from "@/store/uiStore";
import { User } from "@/types";
import { getSafeRedirectPath } from "@/utils/safeRedirect";

function disableGoogleAutoSelect() {
  try {
    (window as any)?.google?.accounts?.id?.disableAutoSelect?.();
  } catch (e) {
    console.warn("disableAutoSelect error", e);
  }
}

export function useCurrentUser() {
  const setUser = useAuthStore((s) => s.setUser);
  const setStatus = useAuthStore((s) => s.setStatus);

  const query = useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      const { data } = await api.get<{ user: User }>("/api/auth/me");
      return data.user;
    },
    retry: false,
  });

  useEffect(() => {
    if (query.isLoading) {
      setStatus("loading");
    } else if (query.isError) {
      setUser(null);
    } else if (query.data) {
      setUser(query.data);
    }
  }, [query.isLoading, query.isError, query.data, setUser, setStatus]);

  return query;
}

export function useGoogleLogin() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);
  const setStatus = useAuthStore((s) => s.setStatus);

  return useMutation({
    mutationFn: async (idToken: string) => {
      setStatus("loading");
      const { data } = await api.post<{ user: User }>("/api/auth/google", { idToken });
      return data.user;
    },
    onSuccess: (user) => {
      // Tear down any prior socket connection and isolate cached queries for the new user
      disconnectSocket();
      queryClient.clear();
      setUser(user);
      setStatus("authenticated");
      queryClient.setQueryData(["auth", "me"], user);
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      queryClient.invalidateQueries({ queryKey: ["invitation"] });
    },
    onError: () => {
      setStatus("unauthenticated");
    },
  });
}

export interface LogoutOptions {
  redirectTo?: string;
}

export function useLogout() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);
  const setStatus = useAuthStore((s) => s.setStatus);
  const addNotification = useUIStore((s) => s.addNotification);

  return useMutation({
    mutationFn: async (_options?: LogoutOptions) => {
      // Propagate server/network failures so callers never claim logout succeeded
      // while the HttpOnly session cookie may still be active on the server.
      await api.post("/api/auth/logout");
    },
    onSuccess: (_data, options) => {
      // 1. Prevent Google Identity Services from auto-reselecting previous account
      disableGoogleAutoSelect();

      // 2. Explicitly close the Socket.IO connection before clearing session state
      disconnectSocket();

      // 3. Clear frontend user and auth state
      setUser(null);
      setStatus("unauthenticated");

      // 4. Clear all user-specific queries and cached data
      queryClient.setQueryData(["auth", "me"], null);
      queryClient.clear();

      // 5. Redirect to /login (preserving only validated internal return paths)
      const safeReturn = getSafeRedirectPath(options?.redirectTo, "");
      const target = safeReturn
        ? `/login?redirect=${encodeURIComponent(safeReturn)}`
        : "/login";
      window.location.href = target;
    },
    onError: (err: any) => {
      // Safe local cleanup without falsely claiming server logout succeeded
      // or redirecting away while the HttpOnly session cookie may still be live.
      disableGoogleAutoSelect();
      disconnectSocket();
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" });

      const detail = err?.message ? ` (${err.message})` : "";
      addNotification(
        `Sign out failed${detail}. Your session may still be active — please retry.`,
        "error"
      );
    },
  });
}
