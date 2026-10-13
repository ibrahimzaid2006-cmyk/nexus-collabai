import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler";
import { assertWorkspaceAccess } from "../../middleware/workspaceAccess";
import * as teamChatService from "./teamChat.service";

export const listTeamMessagesSchema = z.object({
  query: z.object({
    limit: z.coerce.number().min(1).max(100).optional(),
    before: z.string().optional(),
  }),
});

export const createTeamMessageSchema = z.object({
  body: z.object({
    content: z.string().min(1).max(8000),
    attachments: z
      .array(
        z.object({
          url: z.string().url(),
          publicId: z.string(),
          mimeType: z.string(),
          size: z.number(),
        })
      )
      .optional(),
    askAi: z.boolean().optional(),
  }),
});

export const listMessages = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId } = req.params;
  const limit = req.query.limit ? Number(req.query.limit) : 40;
  const before = typeof req.query.before === "string" ? req.query.before : undefined;

  await assertWorkspaceAccess(workspaceId, req.userId!);

  const data = await teamChatService.listTeamMessages(workspaceId, limit, before);
  return res.json({ success: true, ...data });
});

export const sendMessage = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId } = req.params;
  const { content, attachments, askAi } = req.body as {
    content: string;
    attachments?: Array<{
      url: string;
      publicId: string;
      mimeType: string;
      size: number;
    }>;
    askAi?: boolean;
  };

  await assertWorkspaceAccess(workspaceId, req.userId!);

  const result = await teamChatService.sendTeamMessage({
    workspaceId,
    senderId: req.userId!,
    content,
    attachments,
    askAi,
  });

  return res.status(201).json({
    success: true,
    message: result.userMessage,
    aiTriggered: result.aiTriggered,
  });
});

