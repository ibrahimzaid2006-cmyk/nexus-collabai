import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { getSocket } from "@/services/socket";
import { Branch, BranchNode } from "@/types";

export function useBranchTree(chatId?: string) {
  const queryClient = useQueryClient();
  const queryKey = ["branches", chatId];

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data } = await api.get<{ tree: BranchNode[] }>(`/api/chats/${chatId}/branches`);
      return data.tree;
    },
    enabled: Boolean(chatId),
  });

  useEffect(() => {
    if (!chatId) return;
    const socket = getSocket();
    const invalidate = () => queryClient.invalidateQueries({ queryKey: ["branches", chatId] });
    socket.on("branch:created", invalidate);
    socket.on("branch:deleted", invalidate);
    return () => {
      socket.off("branch:created", invalidate);
      socket.off("branch:deleted", invalidate);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId]);

  return query;
}

export function useCreateBranch(chatId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      forkMessageId: string;
      name: string;
      description?: string;
      visibility: "private" | "shared";
    }) => {
      const { data } = await api.post<{ branch: Branch }>(`/api/chats/${chatId}/branches`, params);
      return data.branch;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["branches", chatId] }),
  });
}

export function useDeleteBranch(chatId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (branchId: string) => {
      await api.delete(`/api/branches/${branchId}`);
    },
    onSuccess: () => {
      if (chatId) {
        queryClient.invalidateQueries({ queryKey: ["branches", chatId] });
      } else {
        queryClient.invalidateQueries({ queryKey: ["branches"] });
      }
    },
  });
}

