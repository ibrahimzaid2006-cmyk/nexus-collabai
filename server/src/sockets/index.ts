import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import { Types } from "mongoose";
import cookie from "cookie";
import { env } from "../config/env";
import { verifySessionToken } from "../utils/token";
import { SESSION_COOKIE_NAME } from "../middleware/auth";
import { WorkspaceMember, Chat, Workspace, Branch } from "../models";
import { sendMessageAndGenerateReply } from "../modules/chat/chat.service";
import { logger } from "../config/logger";

let io: Server | null = null;
// workspaceId -> Map<userId, Set<socketId>> so multi-tab / multi-device users stay online
const onlineUsers = new Map<string, Map<string, Set<string>>>();

interface AuthedSocket extends Socket {
  userId?: string;
}

export function getIO(): Server {
  if (!io) throw new Error("Socket.IO server has not been initialized yet");
  return io;
}

/** Removes all connected sockets belonging to `userId` from `workspace:{workspaceId}`,
 * clears their presence & typing indicators, and notifies remaining members. */
export async function evictUserFromWorkspace(workspaceId: string, userId: string): Promise<void> {
  if (!io) return;
  const room = `workspace:${workspaceId}`;
  try {
    const sockets = await io.in(room).fetchSockets();
    let presenceChanged = false;
    for (const s of sockets) {
      if ((s as unknown as AuthedSocket).userId === userId) {
        s.leave(room);
        if (removePresence(workspaceId, userId, s.id)) {
          presenceChanged = true;
        }
        io.to(room).emit("team:typing:stop", { userId, workspaceId });
      }
    }
    if (presenceChanged) {
      io.to(room).emit("presence:update", {
        workspaceId,
        onlineUserIds: getOnlineUserIds(workspaceId),
      });
    }
  } catch (err) {
    logger.warn({ err, workspaceId, userId }, "evictUserFromWorkspace failed");
  }
}

function getOnlineUserIds(workspaceId: string): string[] {
  const wsMap = onlineUsers.get(workspaceId);
  return wsMap ? Array.from(wsMap.keys()) : [];
}

function addPresence(workspaceId: string, userId: string, socketId: string): boolean {
  let wsMap = onlineUsers.get(workspaceId);
  if (!wsMap) {
    wsMap = new Map();
    onlineUsers.set(workspaceId, wsMap);
  }
  let sockets = wsMap.get(userId);
  const becameOnline = !sockets || sockets.size === 0;
  if (!sockets) {
    sockets = new Set();
    wsMap.set(userId, sockets);
  }
  sockets.add(socketId);
  return becameOnline;
}

function removePresence(workspaceId: string, userId: string, socketId: string): boolean {
  const wsMap = onlineUsers.get(workspaceId);
  if (!wsMap) return false;
  const sockets = wsMap.get(userId);
  if (!sockets || !sockets.delete(socketId)) return false;
  if (sockets.size === 0) {
    wsMap.delete(userId);
    if (wsMap.size === 0) onlineUsers.delete(workspaceId);
    return true;
  }
  return false;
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
  if (typeof chatId !== "string" || !Types.ObjectId.isValid(chatId)) return false;
  try {
    const chat = await Chat.findById(chatId);
    if (!chat) return false;
    const membership = await WorkspaceMember.findOne({ workspaceId: chat.workspaceId, userId });
    if (!membership) return false;
    const workspace = await Workspace.findById(chat.workspaceId);
    if (workspace?.type === "collaborative" && chat.createdBy.toString() !== userId) {
      return false;
    }
    return true;
  } catch (err) {
    logger.warn({ err, chatId }, "canAccessChat check failed");
    return false;
  }
}

async function canAccessWorkspace(userId: string, workspaceId: string): Promise<boolean> {
  if (typeof workspaceId !== "string" || !Types.ObjectId.isValid(workspaceId)) return false;
  try {
    const membership = await WorkspaceMember.findOne({ workspaceId, userId });
    return Boolean(membership);
  } catch (err) {
    logger.warn({ err, workspaceId }, "canAccessWorkspace check failed");
    return false;
  }
}

async function canAccessBranch(userId: string, branchId: string): Promise<boolean> {
  if (typeof branchId !== "string" || !Types.ObjectId.isValid(branchId)) return false;
  try {
    const branch = await Branch.findById(branchId);
    if (!branch) return false;
    if (!(await canAccessChat(userId, branch.chatId.toString()))) return false;
    if (branch.visibility === "private" && branch.createdBy.toString() !== userId) {
      return false;
    }
    return true;
  } catch (err) {
    logger.warn({ err, branchId }, "canAccessBranch check failed");
    return false;
  }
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
    const typingChats = new Set<string>();
    const typingWorkspaces = new Set<string>();
    logger.debug({ userId, socketId: socket.id }, "socket connected");

    socket.on("chat:join", async (chatId: string) => {
      if (await canAccessChat(userId, chatId)) {
        socket.join(`chat:${chatId}`);
        socket.to(`chat:${chatId}`).emit("member:joined", { userId, chatId });
      }
    });

    socket.on("chat:leave", (chatId: string) => {
      if (typeof chatId !== "string") return;
      if (typingChats.delete(chatId)) {
        socket.to(`chat:${chatId}`).emit("typing:stop", { userId, chatId });
      }
      socket.leave(`chat:${chatId}`);
    });

    socket.on("branch:join", async (branchId: string) => {
      if (await canAccessBranch(userId, branchId)) {
        socket.join(`branch:${branchId}`);
      }
    });

    socket.on("typing:start", async (payload: { chatId: string }) => {
      if (!payload || typeof payload.chatId !== "string") return;
      if (await canAccessChat(userId, payload.chatId)) {
        typingChats.add(payload.chatId);
        socket.to(`chat:${payload.chatId}`).emit("typing:start", { userId, chatId: payload.chatId });
      }
    });

    socket.on("typing:stop", async (payload: { chatId: string }) => {
      if (!payload || typeof payload.chatId !== "string") return;
      if (typingChats.delete(payload.chatId) || (await canAccessChat(userId, payload.chatId))) {
        socket.to(`chat:${payload.chatId}`).emit("typing:stop", { userId, chatId: payload.chatId });
      }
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
          if (!payload || typeof payload.chatId !== "string") {
            socket.emit("error", { message: "Invalid message payload" });
            return;
          }
          const trimmedContent = typeof payload.content === "string" ? payload.content.trim() : "";
          const hasAttachments = Array.isArray(payload.attachments) && payload.attachments.length > 0;
          if (!trimmedContent && !hasAttachments) {
            socket.emit("error", { message: "Message cannot be empty" });
            return;
          }
          if (!(await canAccessChat(userId, payload.chatId))) {
            socket.emit("error", { message: "Not authorized for this chat" });
            return;
          }
          if (payload.branchId) {
            if (!(await canAccessBranch(userId, payload.branchId))) {
              socket.emit("error", { message: "Not authorized for this branch" });
              return;
            }
          }

          const room = `chat:${payload.chatId}`;
          io!.to(room).emit("ai:response:start", { chatId: payload.chatId });

          const { userMessage, assistantMessage } = await sendMessageAndGenerateReply({
            chatId: payload.chatId,
            branchId: payload.branchId ?? null,
            senderId: userId,
            content: trimmedContent,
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
        addPresence(workspaceId, userId, socket.id);
        io!.to(`workspace:${workspaceId}`).emit("presence:update", {
          workspaceId,
          onlineUserIds: getOnlineUserIds(workspaceId),
        });
      }
    });

    socket.on("workspace:leave", (workspaceId: string) => {
      if (typeof workspaceId !== "string") return;
      if (typingWorkspaces.delete(workspaceId)) {
        socket.to(`workspace:${workspaceId}`).emit("team:typing:stop", {
          userId,
          workspaceId,
        });
      }
      socket.leave(`workspace:${workspaceId}`);
      if (removePresence(workspaceId, userId, socket.id)) {
        io!.to(`workspace:${workspaceId}`).emit("presence:update", {
          workspaceId,
          onlineUserIds: getOnlineUserIds(workspaceId),
        });
      }
    });

    socket.on("team:typing:start", async (payload: { workspaceId: string; userName?: string }) => {
      if (!payload || typeof payload.workspaceId !== "string") return;
      if (await canAccessWorkspace(userId, payload.workspaceId)) {
        typingWorkspaces.add(payload.workspaceId);
        socket.to(`workspace:${payload.workspaceId}`).emit("team:typing:start", {
          userId,
          userName: payload.userName,
          workspaceId: payload.workspaceId,
        });
      }
    });

    socket.on("team:typing:stop", async (payload: { workspaceId: string }) => {
      if (!payload || typeof payload.workspaceId !== "string") return;
      if (
        typingWorkspaces.delete(payload.workspaceId) ||
        (await canAccessWorkspace(userId, payload.workspaceId))
      ) {
        socket.to(`workspace:${payload.workspaceId}`).emit("team:typing:stop", {
          userId,
          workspaceId: payload.workspaceId,
        });
      }
    });

    socket.on("presence:list", async (workspaceId: string) => {
      if (!(await canAccessWorkspace(userId, workspaceId))) return;
      socket.emit("presence:update", {
        workspaceId,
        onlineUserIds: getOnlineUserIds(workspaceId),
      });
    });

    socket.on("disconnect", () => {
      logger.debug({ userId, socketId: socket.id }, "socket disconnected");
      for (const chatId of typingChats) {
        socket.to(`chat:${chatId}`).emit("typing:stop", { userId, chatId });
      }
      typingChats.clear();
      for (const wsId of typingWorkspaces) {
        socket.to(`workspace:${wsId}`).emit("team:typing:stop", { userId, workspaceId: wsId });
      }
      typingWorkspaces.clear();

      for (const wsId of Array.from(onlineUsers.keys())) {
        if (removePresence(wsId, userId, socket.id)) {
          io!.to(`workspace:${wsId}`).emit("presence:update", {
            workspaceId: wsId,
            onlineUserIds: getOnlineUserIds(wsId),
          });
        }
      }
    });
  });

  return io;
}
