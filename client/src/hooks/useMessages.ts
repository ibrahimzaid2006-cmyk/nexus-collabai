import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { getSocket, joinChatRoom, leaveChatRoom } from "@/services/socket";
import { Message, MessageAttachment } from "@/types";

export function useMessages(chatId?: string, branchId?: string | null) {
  const queryClient = useQueryClient();
  const queryKey = ["messages", chatId, branchId ?? "main"];
  const [typingUserIds, setTypingUserIds] = useState<string[]>([]);

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data } = await api.get<{ messages: Message[] }>(`/api/chats/${chatId}/messages`, {
        params: { branchId: branchId ?? undefined },
      });
      return data.messages;
    },
    enabled: Boolean(chatId),
  });

  useEffect(() => {
    setTypingUserIds([]);
    if (!chatId) return;
    const socket = getSocket();
    joinChatRoom(chatId);

    const onNewMessage = ({ message }: { message: Message }) => {
      if (message.chatId !== chatId) return;
      if ((message.branchId ?? null) !== (branchId ?? null)) return;
      queryClient.setQueryData<Message[]>(queryKey, (prev) => {
        if (!prev) return [message];
        if (prev.some((m) => m._id === message._id)) return prev;
        return [...prev, message];
      });
    };

    const onTypingStart = ({ userId, chatId: eventChatId }: { userId: string; chatId?: string }) => {
      if (eventChatId && eventChatId !== chatId) return;
      setTypingUserIds((prev) => (prev.includes(userId) ? prev : [...prev, userId]));
    };
    const onTypingStop = ({ userId, chatId: eventChatId }: { userId: string; chatId?: string }) => {
      if (eventChatId && eventChatId !== chatId) return;
      setTypingUserIds((prev) => prev.filter((id) => id !== userId));
    };

    socket.on("message:new", onNewMessage);
    socket.on("typing:start", onTypingStart);
    socket.on("typing:stop", onTypingStop);

    return () => {
      leaveChatRoom(chatId);
      socket.off("message:new", onNewMessage);
      socket.off("typing:start", onTypingStart);
      socket.off("typing:stop", onTypingStop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, branchId]);

  return { ...query, typingUserIds };
}

import { useUIStore } from "@/store/uiStore";

export function useSendMessage(chatId: string, branchId: string | null) {
  const queryClient = useQueryClient();
  const addNotification = useUIStore((s) => s.addNotification);
  return useMutation({
    mutationFn: async ({
      content,
      attachments,
      model,
    }: {
      content: string;
      attachments?: MessageAttachment[];
      model?: string;
    }) => {
      const { data } = await api.post<{ userMessage: Message; assistantMessage: Message }>(
        `/api/chats/${chatId}/messages`,
        { content, branchId, attachments, model }
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages", chatId, branchId ?? "main"] });
      queryClient.invalidateQueries({ queryKey: ["chats", "detail", chatId] });
      queryClient.invalidateQueries({ queryKey: ["chats"] });
    },
    onError: (err: any) => {
      addNotification(
        err?.message || "Failed to send message. Please try again.",
        "error"
      );
    },
  });
}

/** Debounced typing-indicator emitter: call notifyTyping() on every
 * keystroke, it handles start/stop timing on its own. */
export function useTypingIndicator(chatId?: string) {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notifyTyping = () => {
    if (!chatId) return;
    const socket = getSocket();
    socket.emit("typing:start", { chatId });
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      socket.emit("typing:stop", { chatId });
    }, 1500);
  };

  useEffect(() => () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
      if (chatId) getSocket().emit("typing:stop", { chatId });
    }
  }, [chatId]);

  return { notifyTyping };
}
