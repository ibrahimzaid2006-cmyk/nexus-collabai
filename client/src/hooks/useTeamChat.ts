import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { getSocket, joinWorkspaceRoom, leaveWorkspaceRoom } from "@/services/socket";
import { TeamMessage, MessageAttachment } from "@/types";
import { useAuthStore } from "@/store/authStore";

export function useTeamChat(workspaceId?: string) {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const queryKey = useMemo(() => ["team-messages", workspaceId], [workspaceId]);

  const [typingUsers, setTypingUsers] = useState<Map<string, string>>(new Map()); // userId -> userName
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [isConnected, setIsConnected] = useState(() => getSocket().connected);

  // Fetch initial batch of messages
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      if (!workspaceId) return { messages: [], hasMore: false };
      const { data } = await api.get<{
        success: boolean;
        messages: TeamMessage[];
        hasMore: boolean;
      }>(`/api/workspaces/${workspaceId}/team-chat/messages`, {
        params: { limit: 40 },
      });
      setHasMore(data.hasMore);
      return data;
    },
    enabled: Boolean(workspaceId),
    staleTime: 1000 * 30, // 30 seconds
  });

  const messages = query.data?.messages ?? [];

  // Load older messages for pagination
  const loadOlderMessages = useCallback(async () => {
    if (!workspaceId || isLoadingOlder || !hasMore || messages.length === 0) return;
    setIsLoadingOlder(true);
    try {
      const oldestMessage = messages[0];
      const { data } = await api.get<{
        success: boolean;
        messages: TeamMessage[];
        hasMore: boolean;
      }>(`/api/workspaces/${workspaceId}/team-chat/messages`, {
        params: {
          limit: 30,
          before: oldestMessage.createdAt,
        },
      });

      setHasMore(data.hasMore);
      queryClient.setQueryData<{ messages: TeamMessage[]; hasMore: boolean }>(
        queryKey,
        (prev) => {
          if (!prev) return data;
          const existingIds = new Set(prev.messages.map((m) => m._id));
          const uniqueNewOlder = data.messages.filter((m) => !existingIds.has(m._id));
          return {
            messages: [...uniqueNewOlder, ...prev.messages],
            hasMore: data.hasMore,
          };
        }
      );
    } catch (err) {
      console.error("Failed to load older team messages:", err);
    } finally {
      setIsLoadingOlder(false);
    }
  }, [workspaceId, isLoadingOlder, hasMore, messages, queryClient, queryKey]);

  // Socket.IO real-time event listeners
  useEffect(() => {
    setTypingUsers(new Map());
    setIsAiGenerating(false);
    setAiError(null);
    if (!workspaceId) return;

    const socket = getSocket();
    setIsConnected(socket.connected);

    let active = true;
    let aiErrTimer: ReturnType<typeof setTimeout> | null = null;

    const onConnect = () => {
      if (!active) return;
      setIsConnected(true);
      // Refetch latest messages on reconnect to bridge any offline gap
      queryClient.invalidateQueries({ queryKey });
    };

    const onDisconnect = () => {
      if (!active) return;
      setIsConnected(false);
      setTypingUsers(new Map());
    };

    const onNewMessage = ({ message }: { message: TeamMessage }) => {
      if (message.workspaceId !== workspaceId) return;

      queryClient.setQueryData<{ messages: TeamMessage[]; hasMore: boolean }>(
        queryKey,
        (prev) => {
          if (!prev) return { messages: [message], hasMore: false };
          if (prev.messages.some((m) => m._id === message._id)) return prev;
          return {
            ...prev,
            messages: [...prev.messages, message],
          };
        }
      );
    };

    const onTypingStart = ({
      userId,
      userName,
      workspaceId: eventWsId,
    }: {
      userId: string;
      userName?: string;
      workspaceId: string;
    }) => {
      if (eventWsId !== workspaceId || userId === currentUser?.id) return;
      setTypingUsers((prev) => {
        const next = new Map(prev);
        next.set(userId, userName || "A team member");
        return next;
      });
    };

    const onTypingStop = ({
      userId,
      workspaceId: eventWsId,
    }: {
      userId: string;
      workspaceId: string;
    }) => {
      if (eventWsId !== workspaceId) return;
      setTypingUsers((prev) => {
        const next = new Map(prev);
        next.delete(userId);
        return next;
      });
    };

    const onAiStart = ({ workspaceId: eventWsId }: { workspaceId: string }) => {
      if (eventWsId === workspaceId) {
        setIsAiGenerating(true);
        setAiError(null);
      }
    };

    const onAiComplete = ({ workspaceId: eventWsId }: { workspaceId: string }) => {
      if (eventWsId === workspaceId) {
        setIsAiGenerating(false);
      }
    };

    const onAiError = ({
      workspaceId: eventWsId,
      error,
    }: {
      workspaceId: string;
      error: string;
    }) => {
      if (eventWsId === workspaceId) {
        setIsAiGenerating(false);
        setAiError(error);
        if (aiErrTimer) clearTimeout(aiErrTimer);
        aiErrTimer = setTimeout(() => setAiError(null), 6000);
      }
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("team:message:new", onNewMessage);
    socket.on("team:typing:start", onTypingStart);
    socket.on("team:typing:stop", onTypingStop);
    socket.on("team:ai:start", onAiStart);
    socket.on("team:ai:complete", onAiComplete);
    socket.on("team:ai:error", onAiError);
    joinWorkspaceRoom(workspaceId);

    return () => {
      active = false;
      if (aiErrTimer) clearTimeout(aiErrTimer);
      socket.emit("team:typing:stop", { workspaceId });
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("team:message:new", onNewMessage);
      socket.off("team:typing:start", onTypingStart);
      socket.off("team:typing:stop", onTypingStop);
      socket.off("team:ai:start", onAiStart);
      socket.off("team:ai:complete", onAiComplete);
      socket.off("team:ai:error", onAiError);
      leaveWorkspaceRoom(workspaceId);
    };
  }, [workspaceId, queryClient, queryKey, currentUser?.id]);

  // Debounced typing indicator emission
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notifyTyping = useCallback(() => {
    if (!workspaceId) return;
    const socket = getSocket();
    socket.emit("team:typing:start", {
      workspaceId,
      userName: currentUser?.name || "A team member",
    });

    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socket.emit("team:typing:stop", { workspaceId });
    }, 1800);
  }, [workspaceId, currentUser?.name]);

  // Send message mutation
  const sendMutation = useMutation({
    mutationFn: async ({
      content,
      attachments,
      askAi,
    }: {
      content: string;
      attachments?: MessageAttachment[];
      askAi?: boolean;
    }) => {
      const { data } = await api.post<{
        success: boolean;
        message: TeamMessage;
        aiTriggered: boolean;
      }>(`/api/workspaces/${workspaceId}/team-chat/messages`, {
        content,
        attachments,
        askAi,
      });
      return data;
    },
    onSuccess: (data) => {
      // Optimistic deduplication: ensure user's message is inserted immediately
      if (data?.message) {
        queryClient.setQueryData<{ messages: TeamMessage[]; hasMore: boolean }>(
          queryKey,
          (prev) => {
            if (!prev) return { messages: [data.message], hasMore: false };
            if (prev.messages.some((m) => m._id === data.message._id)) return prev;
            return {
              ...prev,
              messages: [...prev.messages, data.message],
            };
          }
        );
      }
      if (data.aiTriggered) {
        setIsAiGenerating(true);
      }
    },
  });

  return {
    messages,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    hasMore,
    isLoadingOlder,
    loadOlderMessages,
    sendMessage: sendMutation.mutateAsync,
    isSending: sendMutation.isPending,
    typingUsers: Array.from(typingUsers.values()),
    isAiGenerating,
    aiError,
    notifyTyping,
    isConnected,
  };
}

