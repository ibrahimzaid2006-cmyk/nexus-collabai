import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { Chat, Message, MessageAttachment } from "@/types";

export interface LibraryFile {
  attachment: MessageAttachment;
  chatId: string;
  chatTitle: string;
  messageId: string;
  createdAt: string;
}

/**
 * There is no dedicated "list files" endpoint on the server, so this
 * builds the library entirely on the client: it loads every chat in the
 * workspace, pulls each chat's messages, and collects whatever attachments
 * turn up. That keeps this feature working without adding any new backend
 * route — it just re-uses the existing chats/messages endpoints. It does
 * one request per chat, so it's fine for a normal workspace but will get
 * slower if a workspace ever accumulates hundreds of chats.
 */
export function useLibrary(workspaceId?: string) {
  return useQuery({
    queryKey: ["library", workspaceId],
    queryFn: async (): Promise<LibraryFile[]> => {
      const { data: chatsRes } = await api.get<{ chats: Chat[] }>("/api/chats", {
        params: { workspaceId },
      });

      const perChat = await Promise.all(
        chatsRes.chats.map(async (chat) => {
          const { data } = await api.get<{ messages: Message[] }>(`/api/chats/${chat._id}/messages`);
          return data.messages
            .filter((m) => m.attachments.length > 0)
            .flatMap((m) =>
              m.attachments.map((attachment) => ({
                attachment,
                chatId: chat._id,
                chatTitle: chat.title,
                messageId: m._id,
                createdAt: m.createdAt,
              }))
            );
        })
      );

      return perChat.flat().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    },
    enabled: Boolean(workspaceId),
  });
}
