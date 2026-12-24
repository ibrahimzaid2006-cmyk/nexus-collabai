import { Request, Response } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/ApiError";
import { Branch, Message } from "../../models";
import { assertChatOwnership } from "../../middleware/workspaceAccess";
import { getBranchTree } from "./branch.service";
import { getIO } from "../../sockets";

export const createBranchSchema = z.object({
  body: z.object({
    forkMessageId: z.string().trim().min(1, "forkMessageId is required"),
    name: z.string().trim().min(1, "Branch name is required").max(80),
    description: z.string().trim().max(500).optional(),
    visibility: z.enum(["private", "shared"]).default("private"),
    parentBranchId: z.string().trim().nullable().optional(),
  }),
});

export const createBranch = asyncHandler(async (req: Request, res: Response) => {
  const { chat } = await assertChatOwnership(req.params.chatId, req.userId as string);
  const { forkMessageId, name, description, visibility, parentBranchId } = req.body as {
    forkMessageId: string;
    name: string;
    description?: string;
    visibility: "private" | "shared";
    parentBranchId?: string | null;
  };

  if (!Types.ObjectId.isValid(forkMessageId)) {
    throw ApiError.badRequest("Invalid forkMessageId");
  }
  const forkMessage = await Message.findOne({ _id: forkMessageId, chatId: chat._id });
  if (!forkMessage) throw ApiError.notFound("Fork message not found in this chat");

  const resolvedParentId = parentBranchId ?? (forkMessage.branchId ? String(forkMessage.branchId) : null);
  if (resolvedParentId) {
    if (!Types.ObjectId.isValid(resolvedParentId)) {
      throw ApiError.badRequest("Invalid parentBranchId");
    }
    const parentBranch = await Branch.findOne({ _id: resolvedParentId, chatId: chat._id });
    if (!parentBranch) {
      throw ApiError.notFound("Parent branch not found in this chat");
    }
    if (parentBranch.visibility === "private" && parentBranch.createdBy.toString() !== req.userId) {
      throw ApiError.forbidden("Cannot fork from another user's private branch");
    }
  }

  const branch = await Branch.create({
    chatId: chat._id,
    parentBranchId: resolvedParentId,
    forkMessageId,
    createdBy: req.userId,
    name,
    description: description ?? "",
    visibility,
  });

  getIO().to(`chat:${chat._id}`).emit("branch:created", { branch });
  res.status(201).json({ branch });
});

export const listBranches = asyncHandler(async (req: Request, res: Response) => {
  const { workspace } = await assertChatOwnership(req.params.chatId, req.userId as string);
  const userIdFilter = workspace.type === "collaborative" ? (req.userId as string) : undefined;
  const tree = await getBranchTree(req.params.chatId, userIdFilter);
  res.json({ tree });
});

export const getBranch = asyncHandler(async (req: Request, res: Response) => {
  if (!Types.ObjectId.isValid(req.params.branchId)) {
    throw ApiError.badRequest("Invalid branch ID");
  }
  const branch = await Branch.findById(req.params.branchId);
  if (!branch) throw ApiError.notFound("Branch not found");
  await assertChatOwnership(branch.chatId.toString(), req.userId as string);

  // Private branches are only visible to their creator.
  if (branch.visibility === "private" && branch.createdBy.toString() !== req.userId) {
    throw ApiError.forbidden("This branch is private");
  }
  res.json({ branch });
});

export const deleteBranch = asyncHandler(async (req: Request, res: Response) => {
  if (!Types.ObjectId.isValid(req.params.branchId)) {
    throw ApiError.badRequest("Invalid branch ID");
  }
  const branch = await Branch.findById(req.params.branchId);
  if (!branch) throw ApiError.notFound("Branch not found");
  await assertChatOwnership(branch.chatId.toString(), req.userId as string);

  if (branch.createdBy.toString() !== req.userId) {
    throw ApiError.forbidden("Only the branch creator can delete it");
  }
  const branchIdsToDelete = [String(branch._id)];
  let currentParentIds = [String(branch._id)];

  while (currentParentIds.length > 0) {
    const children = await Branch.find({
      chatId: branch.chatId,
      parentBranchId: { $in: currentParentIds },
    })
      .select("_id")
      .lean();
    if (children.length === 0) break;
    const childIds = children.map((c) => String(c._id));
    branchIdsToDelete.push(...childIds);
    currentParentIds = childIds;
  }

  await Branch.deleteMany({ chatId: branch.chatId, _id: { $in: branchIdsToDelete } });
  await Message.deleteMany({ chatId: branch.chatId, branchId: { $in: branchIdsToDelete } });

  getIO().to(`chat:${branch.chatId}`).emit("branch:deleted", {
    branchId: String(branch._id),
    deletedBranchIds: branchIdsToDelete,
  });

  res.status(204).send();
});
