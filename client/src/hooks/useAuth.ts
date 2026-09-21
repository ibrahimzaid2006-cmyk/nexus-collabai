import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { User } from "@/types";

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

  return useMutation({
    mutationFn: async (idToken: string) => {
      const { data } = await api.post<{ user: User }>("/api/auth/google", { idToken });
      return data.user;
    },
    onSuccess: (user) => {
      setUser(user);
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);

  return useMutation({
    mutationFn: async () => {
      await api.post("/api/auth/logout");
    },
    onSuccess: () => {
      setUser(null);
      queryClient.clear();
    },
  });
}
