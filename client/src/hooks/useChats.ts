import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { Chat } from "@/types";

export function useChats(workspaceId?: string, search?: string) {
  return useQuery({
    queryKey: ["chats", workspaceId, search],
    queryFn: async () => {
      const { data } = await api.get<{ chats: Chat[] }>("/api/chats", {
        params: { workspaceId, search: search || undefined },
      });
      return data.chats;
    },
    enabled: Boolean(workspaceId),
  });
}

export function useChat(chatId?: string) {
  return useQuery({
    queryKey: ["chats", "detail", chatId],
    queryFn: async () => {
      const { data } = await api.get<{ chat: Chat }>(`/api/chats/${chatId}`);
      return data.chat;
    },
    enabled: Boolean(chatId),
    retry: false,
  });
}

export function useCreateChat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ workspaceId, title }: { workspaceId: string; title?: string }) => {
      const { data } = await api.post<{ chat: Chat }>("/api/chats", { workspaceId, title });
      return data.chat;
    },
    onSuccess: (chat) => queryClient.invalidateQueries({ queryKey: ["chats", chat.workspaceId] }),
  });
}

export function useUpdateChat(workspaceId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ chatId, ...patch }: { chatId: string; title?: string; isPinned?: boolean; model?: string }) => {
      const { data } = await api.patch<{ chat: Chat }>(`/api/chats/${chatId}`, patch);
      return data.chat;
    },
    onSuccess: (chat) => {
      queryClient.invalidateQueries({ queryKey: ["chats"] });
      if (workspaceId) {
        queryClient.invalidateQueries({ queryKey: ["chats", workspaceId] });
      }
      queryClient.invalidateQueries({ queryKey: ["chats", "detail", chat._id] });
    },
  });
}

export function useDeleteChat(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (chatId: string) => {
      await api.delete(`/api/chats/${chatId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chats"] });
      if (workspaceId) {
        queryClient.invalidateQueries({ queryKey: ["chats", workspaceId] });
      }
    },
  });
}
