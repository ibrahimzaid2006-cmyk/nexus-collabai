import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;
const workspaceRoomRefs = new Map<string, number>();
const chatRoomRefs = new Map<string, number>();

/** Lazily creates a single shared Socket.IO connection. The session cookie
 * rides along automatically because withCredentials mirrors the REST client. */
export function getSocket(): Socket {
  if (!socket) {
    const isRemote =
      typeof window !== "undefined" &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1";
    const socketUrl = isRemote ? window.location.origin : (import.meta.env.VITE_API_URL ?? window.location.origin);

    socket = io(socketUrl, {
      withCredentials: true,
      autoConnect: true,
    });

    socket.on("connect", () => {
      for (const [wsId, count] of workspaceRoomRefs) {
        if (count > 0) {
          socket?.emit("workspace:join", wsId);
        }
      }
      for (const [chatId, count] of chatRoomRefs) {
        if (count > 0) {
          socket?.emit("chat:join", chatId);
        }
      }
    });
  }
  return socket;
}

/** Refcounted workspace room join so multiple hooks (e.g. MemberList,
 * TeamChatPanel, TeamLoungeWidget) sharing one socket do not kick each other
 * out of the room when one component unmounts. */
export function joinWorkspaceRoom(workspaceId: string) {
  const s = getSocket();
  const prev = workspaceRoomRefs.get(workspaceId) ?? 0;
  workspaceRoomRefs.set(workspaceId, prev + 1);
  if (prev === 0 && s.connected) {
    s.emit("workspace:join", workspaceId);
  } else if (!s.connected) {
    s.connect();
  }
}

export function leaveWorkspaceRoom(workspaceId: string) {
  const prev = workspaceRoomRefs.get(workspaceId) ?? 0;
  if (prev <= 1) {
    workspaceRoomRefs.delete(workspaceId);
    if (socket?.connected) {
      socket.emit("workspace:leave", workspaceId);
    }
  } else {
    workspaceRoomRefs.set(workspaceId, prev - 1);
  }
}

export function joinChatRoom(chatId: string) {
  const s = getSocket();
  const prev = chatRoomRefs.get(chatId) ?? 0;
  chatRoomRefs.set(chatId, prev + 1);
  if (prev === 0 && s.connected) {
    s.emit("chat:join", chatId);
  } else if (!s.connected) {
    s.connect();
  }
}

export function leaveChatRoom(chatId: string) {
  const prev = chatRoomRefs.get(chatId) ?? 0;
  if (prev <= 1) {
    chatRoomRefs.delete(chatId);
    if (socket?.connected) {
      socket.emit("chat:leave", chatId);
    }
  } else {
    chatRoomRefs.set(chatId, prev - 1);
  }
}

export function disconnectSocket() {
  workspaceRoomRefs.clear();
  chatRoomRefs.clear();
  socket?.disconnect();
  socket = null;
}
