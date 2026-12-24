import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler";
import { assertChatOwnership } from "../../middleware/workspaceAccess";
import * as healthService from "./health.service";

export const analyzeHealthSchema = z.object({
  body: z.object({
    branchId: z.string().nullable().optional(),
  }),
});

export const optimizeHealthSchema = z.object({
  body: z.object({
    branchId: z.string().nullable().optional(),
  }),
});

export const updateItemSchema = z.object({
  body: z.object({
    branchId: z.string().nullable().optional(),
    action: z.enum(["resolve", "ignore", "open"]),
  }),
});

export const getHealth = asyncHandler(async (req: Request, res: Response) => {
  const { chatId } = req.params;
  const branchId = typeof req.query.branchId === "string" ? req.query.branchId : null;

  await assertChatOwnership(chatId, req.userId!);

  const health = await healthService.getConversationHealth(chatId, branchId, req.userId!);
  return res.json({ success: true, data: health });
});

export const analyzeHealth = asyncHandler(async (req: Request, res: Response) => {
  const { chatId } = req.params;
  const { branchId } = req.body as { branchId?: string | null };

  await assertChatOwnership(chatId, req.userId!);

  const health = await healthService.analyzeConversation(chatId, branchId || null, req.userId!);
  return res.json({ success: true, data: health });
});

export const optimizeHealth = asyncHandler(async (req: Request, res: Response) => {
  const { chatId } = req.params;
  const { branchId } = req.body as { branchId?: string | null };

  await assertChatOwnership(chatId, req.userId!);

  const summary = await healthService.optimizeConversation(chatId, branchId || null, req.userId!);
  return res.json({ success: true, data: summary });
});

export const updateFindingItem = asyncHandler(async (req: Request, res: Response) => {
  const { chatId, itemId } = req.params;
  const { branchId, action } = req.body as {
    branchId?: string | null;
    action: "resolve" | "ignore" | "open";
  };

  await assertChatOwnership(chatId, req.userId!);

  const health = await healthService.updateItemStatus(chatId, branchId || null, itemId, action, req.userId!);
  return res.json({ success: true, data: health });
});
