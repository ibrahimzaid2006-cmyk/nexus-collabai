import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { ConversationHealth, OptimizationSummary } from "@/types";

export function useConversationHealth(chatId?: string, branchId?: string | null) {
  return useQuery({
    queryKey: ["health", chatId, branchId ?? null],
    queryFn: async () => {
      if (!chatId) return null;
      const params = branchId ? { branchId } : {};
      const { data } = await api.get<{ success: boolean; data: ConversationHealth | null }>(
        `/api/chats/${chatId}/health`,
        { params }
      );
      return data.data;
    },
    enabled: Boolean(chatId),
  });
}

export function useAnalyzeConversation(chatId: string, branchId?: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.post<{ success: boolean; data: ConversationHealth }>(
        `/api/chats/${chatId}/health/analyze`,
        { branchId: branchId ?? null }
      );
      return data.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["health", chatId, branchId ?? null], data);
    },
  });
}

export function useOptimizeConversation(chatId: string, branchId?: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.post<{ success: boolean; data: OptimizationSummary }>(
        `/api/chats/${chatId}/health/optimize`,
        { branchId: branchId ?? null }
      );
      return data.data;
    },
    onSuccess: (summary) => {
      queryClient.setQueryData<ConversationHealth | null>(
        ["health", chatId, branchId ?? null],
        (old) => {
          if (!old) return old;
          return {
            ...old,
            optimizationSummary: summary,
          };
        }
      );
    },
  });
}

export function useUpdateHealthItem(chatId: string, branchId?: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      itemId,
      action,
    }: {
      itemId: string;
      action: "resolve" | "ignore" | "open";
    }) => {
      const { data } = await api.patch<{ success: boolean; data: ConversationHealth }>(
        `/api/chats/${chatId}/health/items/${itemId}`,
        { branchId: branchId ?? null, action }
      );
      return data.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["health", chatId, branchId ?? null], data);
    },
  });
}
