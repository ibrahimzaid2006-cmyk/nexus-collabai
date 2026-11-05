import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import cookie from "cookie";
import { env } from "../config/env";
import { verifySessionToken } from "../utils/token";
import { SESSION_COOKIE_NAME } from "../middleware/auth";
import { WorkspaceMember, Chat, Workspace } from "../models";
import { sendMessageAndGenerateReply } from "../modules/chat/chat.service";
import { logger } from "../config/logger";

let io: Server | null = null;
const onlineUsers = new Map<string, Set<string>>(); // workspaceId -> Set<userId>

interface AuthedSocket extends Socket {
  userId?: string;
}

export function getIO(): Server {
  if (!io) throw new Error("Socket.IO server has not been initialized yet");
  return io;
}

function extractToken(socket: Socket): string | undefined {
  const fromAuth = socket.handshake.auth?.token as string | undefined;
  if (fromAuth) return fromAuth;

  const rawCookie = socket.handshake.headers.cookie;
  if (!rawCookie) return undefined;
  const parsed = cookie.parse(rawCookie);
  return parsed[SESSION_COOKIE_NAME];
}

async function canAccessChat(userId: string, chatId: string): Promise<boolean> {
  const chat = await Chat.findById(chatId);
  if (!chat) return false;
  const membership = await WorkspaceMember.findOne({ workspaceId: chat.workspaceId, userId });
  if (!membership) return false;
  const workspace = await Workspace.findById(chat.workspaceId);
  if (workspace?.type === "collaborative" && chat.createdBy.toString() !== userId) {
    return false;
  }
  return true;
}

async function canAccessWorkspace(userId: string, workspaceId: string): Promise<boolean> {
  const membership = await WorkspaceMember.findOne({ workspaceId, userId });
  return Boolean(membership);
}


export function initSocketServer(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: { origin: env.clientUrl, credentials: true },
  });

  io.use((socket: AuthedSocket, next) => {
    const token = extractToken(socket);
    if (!token) {
      next(new Error("Authentication required"));
      return;
    }
    try {
      const payload = verifySessionToken(token);
      socket.userId = payload.userId;
      next();
    } catch {
      next(new Error("Invalid or expired session"));
    }
  });

  io.on("connection", (socket: AuthedSocket) => {
    const userId = socket.userId as string;
    logger.debug({ userId, socketId: socket.id }, "socket connected");

    socket.on("chat:join", async (chatId: string) => {
      if (await canAccessChat(userId, chatId)) {
        socket.join(`chat:${chatId}`);
        socket.to(`chat:${chatId}`).emit("member:joined", { userId, chatId });
      }
    });

    socket.on("chat:leave", (chatId: string) => {
      socket.leave(`chat:${chatId}`);
    });

    socket.on("branch:join", (branchId: string) => {
      socket.join(`branch:${branchId}`);
    });

    socket.on("typing:start", (payload: { chatId: string }) => {
      socket.to(`chat:${payload.chatId}`).emit("typing:start", { userId, chatId: payload.chatId });
    });

    socket.on("typing:stop", (payload: { chatId: string }) => {
      socket.to(`chat:${payload.chatId}`).emit("typing:stop", { userId, chatId: payload.chatId });
    });

    socket.on(
      "message:send",
      async (payload: {
        chatId: string;
        branchId?: string | null;
        content: string;
        attachments?: Array<{
          name?: string;
          url: string;
          publicId?: string;
          mimeType: string;
          size: number;
          extractedText?: string;
          status?: "processed" | "scanned_or_empty" | "error";
        }>;
        model?: string;
      }) => {
        try {
          if (!(await canAccessChat(userId, payload.chatId))) {
            socket.emit("error", { message: "Not authorized for this chat" });
            return;
          }

          const room = `chat:${payload.chatId}`;
          io!.to(room).emit("ai:response:start", { chatId: payload.chatId });

          const { userMessage, assistantMessage } = await sendMessageAndGenerateReply({
            chatId: payload.chatId,
            branchId: payload.branchId ?? null,
            senderId: userId,
            content: payload.content,
            attachments: payload.attachments,
            model: payload.model,
          });

          io!.to(room).emit("message:new", { message: userMessage });
          io!.to(room).emit("message:new", { message: assistantMessage });
          // The provider call above is not chunked in the MVP, so we emit the
          // whole reply as a single "complete" event; a future streaming
          // provider can emit ai:response:chunk before this instead.
          io!.to(room).emit("ai:response:complete", { message: assistantMessage });
        } catch (err) {
          logger.error({ err }, "message:send failed");
          socket.emit("error", { message: "Failed to send message" });
        }
      }
    );

    socket.on("workspace:join", async (workspaceId: string) => {
      if (await canAccessWorkspace(userId, workspaceId)) {
        socket.join(`workspace:${workspaceId}`);
        if (!onlineUsers.has(workspaceId)) onlineUsers.set(workspaceId, new Set());
        onlineUsers.get(workspaceId)!.add(userId);
        io!.to(`workspace:${workspaceId}`).emit("presence:update", {
          workspaceId,
          onlineUserIds: Array.from(onlineUsers.get(workspaceId)!),
        });
      }
    });

    socket.on("workspace:leave", (workspaceId: string) => {
      socket.leave(`workspace:${workspaceId}`);
      onlineUsers.get(workspaceId)?.delete(userId);
      io!.to(`workspace:${workspaceId}`).emit("presence:update", {
        workspaceId,
        onlineUserIds: Array.from(onlineUsers.get(workspaceId) ?? []),
      });
    });

    socket.on("team:typing:start", async (payload: { workspaceId: string; userName?: string }) => {
      if (payload?.workspaceId && (await canAccessWorkspace(userId, payload.workspaceId))) {
        socket.to(`workspace:${payload.workspaceId}`).emit("team:typing:start", {
          userId,
          userName: payload.userName,
          workspaceId: payload.workspaceId,
        });
      }
    });

    socket.on("team:typing:stop", (payload: { workspaceId: string }) => {
      if (payload?.workspaceId) {
        socket.to(`workspace:${payload.workspaceId}`).emit("team:typing:stop", {
          userId,
          workspaceId: payload.workspaceId,
        });
      }
    });

    socket.on("presence:list", (workspaceId: string) => {
      socket.emit("presence:update", {
        workspaceId,
        onlineUserIds: Array.from(onlineUsers.get(workspaceId) ?? []),
      });
    });

    socket.on("disconnect", () => {
      logger.debug({ userId, socketId: socket.id }, "socket disconnected");
      for (const [wsId, users] of onlineUsers) {
        if (users.delete(userId)) {
          io!.to(`workspace:${wsId}`).emit("presence:update", {
            workspaceId: wsId,
            onlineUserIds: Array.from(users),
          });
        }
      }
    });
  });

  return io;
}
