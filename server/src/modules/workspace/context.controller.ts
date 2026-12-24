import { Request, Response } from "express";
import { Types } from "mongoose";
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

  const { url, publicId, fileName, mimeType, size } = req.body ?? {};
  if (typeof url !== "string" || !url.trim() || typeof fileName !== "string" || !fileName.trim()) {
    throw ApiError.badRequest("url and fileName are required");
  }
  if (typeof publicId !== "string" || !publicId.trim() || typeof mimeType !== "string" || !mimeType.trim()) {
    throw ApiError.badRequest("publicId and mimeType are required");
  }
  const numericSize = typeof size === "number" && Number.isFinite(size) && size >= 0 ? size : 0;

  const fileData = {
    url: url.trim(),
    publicId: publicId.trim(),
    fileName: fileName.trim(),
    mimeType: mimeType.trim(),
    size: numericSize,
    uploadedBy: req.userId,
    uploadedAt: new Date(),
  };

  const context = await WorkspaceContext.findOneAndUpdate(
    { workspaceId },
    { $push: { sharedFiles: fileData } },
    { new: true, upsert: true }
  );

  res.status(201).json({ context });
});

export const removeSharedFile = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId, fileId } = req.params;
  const membership = await assertWorkspaceAccess(workspaceId, req.userId as string, "member");
  if (!Types.ObjectId.isValid(fileId)) {
    throw ApiError.badRequest("Invalid file ID");
  }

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
