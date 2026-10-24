import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/ApiError";
import { WorkspaceContext, Workspace } from "../../models";
import { assertWorkspaceAccess } from "../../middleware/workspaceAccess";

export const getContext = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId } = req.params;
  await assertWorkspaceAccess(workspaceId, req.userId as string, "member");

  let context = await WorkspaceContext.findOne({ workspaceId });
  if (!context) {
    context = await WorkspaceContext.create({ workspaceId });
  }

  res.json({ context });
});

export const updateContext = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId } = req.params;
  await assertWorkspaceAccess(workspaceId, req.userId as string, "admin");

  const { instructions, knowledgeBase } = req.body;
  const updates: any = {};
  if (instructions !== undefined) updates.instructions = instructions;
  if (knowledgeBase !== undefined) updates.knowledgeBase = knowledgeBase;

  const context = await WorkspaceContext.findOneAndUpdate(
    { workspaceId },
    { $set: updates },
    { new: true, upsert: true }
  );

  res.json({ context });
});

export const addSharedFile = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId } = req.params;
  await assertWorkspaceAccess(workspaceId, req.userId as string, "member");

  const fileData = req.body;
  fileData.uploadedBy = req.userId;
  
  const context = await WorkspaceContext.findOneAndUpdate(
    { workspaceId },
    { $push: { sharedFiles: fileData } },
    { new: true, upsert: true }
  );

  res.json({ context });
});

export const removeSharedFile = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId, fileId } = req.params;
  const membership = await assertWorkspaceAccess(workspaceId, req.userId as string, "member");

  const context = await WorkspaceContext.findOne({ workspaceId });
  if (!context) throw ApiError.notFound("Context not found");

  const file = context.sharedFiles.find((f: any) => f._id.toString() === fileId);
  if (!file) throw ApiError.notFound("File not found");

  if (membership.role !== "admin" && membership.role !== "owner" && file.uploadedBy?.toString() !== req.userId) {
    throw ApiError.forbidden("You do not have permission to delete this file");
  }

  context.sharedFiles = context.sharedFiles.filter((f: any) => f._id.toString() !== fileId) as any;
  await context.save();

  res.status(204).send();
});
