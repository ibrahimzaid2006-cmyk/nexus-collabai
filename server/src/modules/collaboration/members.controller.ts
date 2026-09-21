import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/ApiError";
import { WorkspaceMember } from "../../models";
import { assertWorkspaceAccess } from "../../middleware/workspaceAccess";
import { getIO } from "../../sockets";

export const updateMemberRoleSchema = z.object({
  body: z.object({ role: z.enum(["admin", "member"]) }),
});

export const listMembers = asyncHandler(async (req: Request, res: Response) => {
  await assertWorkspaceAccess(req.params.workspaceId, req.userId as string);
  const members = await WorkspaceMember.find({ workspaceId: req.params.workspaceId })
    .populate("userId", "name email profileImage")
    .lean();
  res.json({ members });
});

export const updateMemberRole = asyncHandler(async (req: Request, res: Response) => {
  await assertWorkspaceAccess(req.params.workspaceId, req.userId as string, "admin");
  const { role } = req.body as { role: "admin" | "member" };

  const member = await WorkspaceMember.findOneAndUpdate(
    { workspaceId: req.params.workspaceId, userId: req.params.userId },
    { $set: { role } },
    { new: true }
  );
  if (!member) throw ApiError.notFound("Member not found");

  getIO().to(`workspace:${req.params.workspaceId}`).emit("member:updated", { member });
  res.json({ member });
});

export const removeMember = asyncHandler(async (req: Request, res: Response) => {
  const requesterMembership = await assertWorkspaceAccess(req.params.workspaceId, req.userId as string, "admin");

  const target = await WorkspaceMember.findOne({ workspaceId: req.params.workspaceId, userId: req.params.userId });
  if (!target) throw ApiError.notFound("Member not found");
  if (target.role === "owner") throw ApiError.forbidden("Cannot remove the workspace owner");
  if (target.userId.toString() === req.userId && requesterMembership.role !== "owner") {
    // Admins can leave voluntarily; that's just this same call from themselves, which is fine.
  }

  await WorkspaceMember.deleteOne({ _id: target._id });
  getIO().to(`workspace:${req.params.workspaceId}`).emit("member:left", { userId: req.params.userId });
  res.status(204).send();
});
