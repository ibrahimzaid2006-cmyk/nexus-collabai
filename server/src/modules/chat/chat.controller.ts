import { Request, Response } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/ApiError";
import { Chat, Message, Workspace, Branch, ConversationHealth, User } from "../../models";
import { assertChatOwnership, assertWorkspaceAccess } from "../../middleware/workspaceAccess";
import { sendMessageAndGenerateReply } from "./chat.service";
import { getIO } from "../../sockets";
import { aiRateLimiter } from "../../middleware/rateLimiter";

export const createChatSchema = z.object({
  body: z.object({
    workspaceId: z.string().trim().min(1),
    title: z.string().trim().min(1, "Chat title cannot be empty").max(120).optional(),
    model: z.string().trim().min(1).max(60).optional(),
  }),
});

export const updateChatSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(1, "Chat title cannot be empty").max(120).optional(),
      isPinned: z.boolean().optional(),
      model: z.string().trim().min(1).max(60).optional(),
    })
    .refine((v) => v.title !== undefined || v.isPinned !== undefined || v.model !== undefined, {
      message: "At least one field must be provided",
    }),
});

export const createMessageSchema = z.object({
  body: z.object({
    content: z.string().trim().min(1, "Message cannot be empty").max(8000),
    branchId: z.string().nullable().optional(),
    model: z.string().trim().min(1).max(60).optional(),
    attachments: z
      .array(
        z.object({
          name: z.string().optional(),
          url: z.string().min(1),
          publicId: z.string().optional(),
          mimeType: z.string(),
          size: z.number(),
          extractedText: z.string().optional(),
          status: z.enum(["processed", "scanned_or_empty", "error"]).optional(),
        })
      )
      .optional(),
  }),
});

export const createChat = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId, title, model } = req.body as { workspaceId: string; title?: string; model?: string };
  await assertWorkspaceAccess(workspaceId, req.userId as string);

  let resolvedModel = model;
  if (!resolvedModel) {
    const userDoc = await User.findById(req.userId).select("preferences.defaultModel").lean();
    if (userDoc?.preferences?.defaultModel) {
      resolvedModel = userDoc.preferences.defaultModel;
    }
  }

  const chat = await Chat.create({ workspaceId, createdBy: req.userId, title: title ?? "New chat", model: resolvedModel });
  res.status(201).json({ chat });
});

export const listChats = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId, search, pinned } = req.query as { workspaceId?: string; search?: string; pinned?: string };
  if (!workspaceId) throw ApiError.badRequest("workspaceId query param is required");
  await assertWorkspaceAccess(workspaceId, req.userId as string);

  const filter: Record<string, unknown> = { workspaceId };
  if (search) {
    const escaped = search.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
    filter.title = { $regex: escaped, $options: "i" };
  }
  if (pinned === "true") filter.isPinned = true;

  const workspace = await Workspace.findById(workspaceId);
  if (workspace?.type === "collaborative") {
    filter.createdBy = req.userId;
  }

  const chats = await Chat.find(filter).sort({ isPinned: -1, updatedAt: -1 });
  res.json({ chats });
});

export const getChat = asyncHandler(async (req: Request, res: Response) => {
  const { chat } = await assertChatOwnership(req.params.chatId, req.userId as string);
  res.json({ chat });
});

export const updateChat = asyncHandler(async (req: Request, res: Response) => {
  await assertChatOwnership(req.params.chatId, req.userId as string);
  const { title, isPinned, model } = req.body as { title?: string; isPinned?: boolean; model?: string };
  const updates: { title?: string; isPinned?: boolean; model?: string } = {};
  if (title !== undefined) updates.title = title;
  if (isPinned !== undefined) updates.isPinned = isPinned;
  if (model !== undefined) updates.model = model;
  const chat = await Chat.findByIdAndUpdate(
    req.params.chatId,
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!chat) throw ApiError.notFound("Chat not found");
  res.json({ chat });
});

export const deleteChat = asyncHandler(async (req: Request, res: Response) => {
  await assertChatOwnership(req.params.chatId, req.userId as string);
  await Chat.findByIdAndDelete(req.params.chatId);
  await Message.deleteMany({ chatId: req.params.chatId });
  await Branch.deleteMany({ chatId: req.params.chatId });
  await ConversationHealth.deleteMany({ chatId: req.params.chatId });
  res.status(204).send();
});

export const listMessages = asyncHandler(async (req: Request, res: Response) => {
  await assertChatOwnership(req.params.chatId, req.userId as string);
  const { branchId } = req.query as { branchId?: string };

  if (!branchId) {
    const messages = await Message.find({ chatId: req.params.chatId, branchId: null }).sort({ createdAt: 1 });
    return res.json({ messages });
  }

  // Branch requested: validate ID, existence, chat ownership, and privacy
  if (!Types.ObjectId.isValid(branchId)) {
    throw ApiError.badRequest("Invalid branch ID");
  }
  const branch = await Branch.findById(branchId);
  if (!branch || branch.chatId.toString() !== req.params.chatId) {
    throw ApiError.notFound("Branch not found in this chat");
  }

  // Private branches are only accessible by their creator
  if (branch.visibility === "private" && branch.createdBy.toString() !== req.userId) {
    throw ApiError.forbidden("This branch is private");
  }

  // Build the branch ancestor chain: from root branch down to current branch
  const chain: any[] = [];
  let curr: any = branch;
  while (curr) {
    chain.unshift(curr);
    curr = curr.parentBranchId ? await Branch.findById(curr.parentBranchId) : null;
  }

  // Inherit main chat messages up to the root branch's fork point
  const rootForkMsg = await Message.findById(chain[0].forkMessageId);
  const ancestorMessages: any[] = [];
  if (rootForkMsg) {
    const mainMsgs = await Message.find({
      chatId: req.params.chatId,
      branchId: null,
      createdAt: { $lte: rootForkMsg.createdAt },
    }).sort({ createdAt: 1 });
    ancestorMessages.push(...mainMsgs);
  }

  // For each intermediate branch in the chain, inherit messages up to next branch's fork point
  for (let i = 0; i < chain.length - 1; i++) {
    const currentB = chain[i];
    const nextB = chain[i + 1];
    const nextForkMsg = await Message.findById(nextB.forkMessageId);
    const filter: Record<string, unknown> = {
      chatId: req.params.chatId,
      branchId: currentB._id,
    };
    if (nextForkMsg) {
      filter.createdAt = { $lte: nextForkMsg.createdAt };
    }
    const bMsgs = await Message.find(filter).sort({ createdAt: 1 });
    ancestorMessages.push(...bMsgs);
  }

  // Target branch messages
  const targetBranchMessages = await Message.find({
    chatId: req.params.chatId,
    branchId: branch._id,
  }).sort({ createdAt: 1 });

  // Merge while preserving unique messages
  const seenIds = new Set<string>();
  const messages: any[] = [];
  for (const m of [...ancestorMessages, ...targetBranchMessages]) {
    const id = m._id.toString();
    if (!seenIds.has(id)) {
      seenIds.add(id);
      messages.push(m);
    }
  }

  res.json({ messages });
});

export const createMessage = asyncHandler(async (req: Request, res: Response) => {
  const { chat } = await assertChatOwnership(req.params.chatId, req.userId as string);
  const { content, branchId, attachments, model } = req.body as {
    content: string;
    branchId?: string | null;
    attachments?: {
      name?: string;
      url: string;
      publicId?: string;
      mimeType: string;
      size: number;
      extractedText?: string;
      status?: "processed" | "scanned_or_empty" | "error";
    }[];
    model?: string;
  };

  if (branchId) {
    if (!Types.ObjectId.isValid(branchId)) {
      throw ApiError.badRequest("Invalid branch ID");
    }
    const branch = await Branch.findById(branchId);
    if (!branch || branch.chatId.toString() !== req.params.chatId) {
      throw ApiError.notFound("Branch not found in this chat");
    }
    if (branch.visibility === "private" && branch.createdBy.toString() !== req.userId) {
      throw ApiError.forbidden("This branch is private");
    }
  }

  const selectedModel = model || chat.model;
  if (model && model !== chat.model) {
    await Chat.findByIdAndUpdate(req.params.chatId, { model });
  }

  const result = await sendMessageAndGenerateReply({
    chatId: req.params.chatId,
    branchId: branchId ?? null,
    senderId: req.userId as string,
    content,
    attachments,
    model: selectedModel,
  });

  // Collaborative workspaces get the same message broadcast to the room
  // that Socket.IO clients use, so REST-originated sends stay in sync.
  getIO().to(`chat:${req.params.chatId}`).emit("message:new", { message: result.userMessage });
  getIO().to(`chat:${req.params.chatId}`).emit("message:new", { message: result.assistantMessage });

  res.status(201).json(result);
});

export { aiRateLimiter };
