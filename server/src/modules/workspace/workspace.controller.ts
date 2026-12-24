import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/ApiError";
import {
  Workspace,
  WorkspaceMember,
  WorkspaceContext,
  Chat,
  Message,
  Branch,
  ConversationHealth,
  TeamMessage,
  Invitation,
} from "../../models";
import { assertWorkspaceAccess } from "../../middleware/workspaceAccess";
import { listWorkspacesForUser } from "./workspace.service";

export const createWorkspaceSchema = z.object({
  body: z.object({ name: z.string().trim().min(1, "Workspace name is required").max(80) }),
});

export const updateWorkspaceSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(1, "Workspace name is required").max(80).optional(),
      description: z.string().trim().max(500).optional(),
    })
    .refine((v) => v.name !== undefined || v.description !== undefined, {
      message: "At least one field (name or description) must be provided",
    }),
});

export const createWorkspace = asyncHandler(async (req: Request, res: Response) => {
  const { name } = req.body as { name: string };
  const workspace = await Workspace.create({ name, ownerId: req.userId, type: "collaborative" });
  await WorkspaceMember.create({ workspaceId: workspace._id, userId: req.userId, role: "owner" });
  await WorkspaceContext.create({ workspaceId: workspace._id });
  res.status(201).json({ workspace });
});

export const listWorkspaces = asyncHandler(async (req: Request, res: Response) => {
  const workspaces = await listWorkspacesForUser(req.userId as string);
  res.json({ workspaces });
});

export const getWorkspace = asyncHandler(async (req: Request, res: Response) => {
  const membership = await assertWorkspaceAccess(req.params.workspaceId, req.userId as string);
  const workspace = await Workspace.findById(req.params.workspaceId).lean();
  if (!workspace) throw ApiError.notFound("Workspace not found");
  const memberCount = await WorkspaceMember.countDocuments({ workspaceId: req.params.workspaceId });
  res.json({ workspace: { ...workspace, memberCount }, myRole: membership.role });
});

export const updateWorkspace = asyncHandler(async (req: Request, res: Response) => {
  await assertWorkspaceAccess(req.params.workspaceId, req.userId as string, "admin");
  const { name, description } = req.body as { name?: string; description?: string };
  const updates: { name?: string; description?: string } = {};
  if (name !== undefined) updates.name = name;
  if (description !== undefined) updates.description = description;
  const workspace = await Workspace.findByIdAndUpdate(
    req.params.workspaceId,
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!workspace) throw ApiError.notFound("Workspace not found");
  res.json({ workspace });
});

export const deleteWorkspace = asyncHandler(async (req: Request, res: Response) => {
  await assertWorkspaceAccess(req.params.workspaceId, req.userId as string, "owner");
  const workspace = await Workspace.findById(req.params.workspaceId);
  if (!workspace) throw ApiError.notFound("Workspace not found");
  if (workspace.type === "personal") {
    throw ApiError.badRequest("Personal workspaces cannot be deleted");
  }

  const workspaceId = req.params.workspaceId;
  const chats = await Chat.find({ workspaceId }).select("_id").lean();
  const chatIds = chats.map((c) => c._id);

  if (chatIds.length > 0) {
    await Message.deleteMany({ chatId: { $in: chatIds } });
    await Branch.deleteMany({ chatId: { $in: chatIds } });
    await ConversationHealth.deleteMany({ chatId: { $in: chatIds } });
    await Chat.deleteMany({ _id: { $in: chatIds } });
  }

  await TeamMessage.deleteMany({ workspaceId });
  await Invitation.deleteMany({ workspaceId });
  await WorkspaceMember.deleteMany({ workspaceId });
  await WorkspaceContext.deleteOne({ workspaceId });
  await Workspace.findByIdAndDelete(workspaceId);

  res.status(204).send();
});
