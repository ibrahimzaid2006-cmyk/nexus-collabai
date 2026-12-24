import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/ApiError";
import { WorkspaceMember } from "../../models";
import { assertWorkspaceAccess } from "../../middleware/workspaceAccess";
import { getIO, evictUserFromWorkspace } from "../../sockets";

export const updateMemberRoleSchema = z.object({
  body: z.object({ role: z.enum(["admin", "member"]) }),
});

export const listMembers = asyncHandler(async (req: Request, res: Response) => {
  await assertWorkspaceAccess(req.params.workspaceId, req.userId as string);
  const rawMembers = await WorkspaceMember.find({ workspaceId: req.params.workspaceId }).lean();

  // Preserve raw userId string for each member in case population fails (e.g. deleted/orphaned user)
  const rawUserIdMap = new Map<string, string>();
  for (const m of rawMembers) {
    if (m.userId) {
      rawUserIdMap.set(String(m._id), String(m.userId));
    }
  }

  const populatedMembers = await WorkspaceMember.populate(rawMembers, {
    path: "userId",
    select: "name email profileImage",
  });

  const members = populatedMembers.map((member) => {
    if (!member.userId) {
      const originalUserId = rawUserIdMap.get(String(member._id)) || "unknown";
      return {
        ...member,
        userId: {
          _id: originalUserId,
          name: "Deactivated User",
          email: "unavailable",
          isDeactivated: true,
        },
        isOrphaned: true,
      };
    }
    return member;
  });

  res.json({ members });
});

export const updateMemberRole = asyncHandler(async (req: Request, res: Response) => {
  const requesterMembership = await assertWorkspaceAccess(req.params.workspaceId, req.userId as string, "admin");
  const { role } = req.body as { role: "admin" | "member" };

  let target = await WorkspaceMember.findOne({ workspaceId: req.params.workspaceId, userId: req.params.userId });
  if (!target) {
    target = await WorkspaceMember.findOne({ workspaceId: req.params.workspaceId, _id: req.params.userId });
  }
  if (!target) throw ApiError.notFound("Member not found");
  if (target.role === "owner") throw ApiError.forbidden("Cannot modify the workspace owner's role");
  if (target.role === "admin" && requesterMembership.role !== "owner") {
    throw ApiError.forbidden("Only the workspace owner can modify an admin's role");
  }

  target.role = role;
  await target.save();

  getIO().to(`workspace:${req.params.workspaceId}`).emit("member:updated", { member: target });
  res.json({ member: target });
});

export const removeMember = asyncHandler(async (req: Request, res: Response) => {
  const isSelf = req.params.userId === req.userId;
  const requesterMembership = await assertWorkspaceAccess(
    req.params.workspaceId,
    req.userId as string,
    isSelf ? "member" : "admin"
  );

  let target = await WorkspaceMember.findOne({ workspaceId: req.params.workspaceId, userId: req.params.userId });
  if (!target) {
    target = await WorkspaceMember.findOne({ workspaceId: req.params.workspaceId, _id: req.params.userId });
  }
  if (!target) throw ApiError.notFound("Member not found");
  if (target.role === "owner") throw ApiError.forbidden("Cannot remove the workspace owner");
  if (!isSelf && target.role === "admin" && target.userId?.toString() !== req.userId && requesterMembership.role !== "owner") {
    throw ApiError.forbidden("Only the workspace owner can remove another administrator");
  }

  await WorkspaceMember.deleteOne({ _id: target._id });
  const removedUserId = target.userId ? target.userId.toString() : req.params.userId;
  getIO().to(`workspace:${req.params.workspaceId}`).emit("member:left", { userId: removedUserId });
  await evictUserFromWorkspace(req.params.workspaceId, removedUserId);
  res.status(204).send();
});
